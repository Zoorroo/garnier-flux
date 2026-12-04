import { describe, expect, it } from "vitest";
import { catalogFromProducts } from "../src/lib/domain/catalog";
import { nextInterventionWindow } from "../src/lib/domain/dates";
import { priceQuote } from "../src/lib/domain/money";
import { planIntake, planReminders, planSend, planSignature, dueReminderKinds } from "../src/lib/domain/pipeline";
import { SAMPLE_DEMAND, qualificationPayload, qualifyDemand, qualifyWithRules } from "../src/lib/domain/qualify";
import { presentBadge } from "../src/lib/domain/present";
import { DomainError, type WorkType } from "../src/lib/domain/types";
import { createSeed } from "../src/lib/data/seed";
import { boardCards, stageCounts, weekDemandCount } from "../src/lib/data/views";
import { demandSchema } from "../src/lib/validation/schemas";
import { COMPANY_ID, MARC_ID } from "../src/lib/data/ids";

const catalog = catalogFromProducts(COMPANY_ID, (code) => code);
const today = "2025-11-21";

describe("qualification déterministe", () => {
  it("reproduit la sortie du flux pour un chauffe-eau sans plaque", () => {
    const result = qualifyWithRules(SAMPLE_DEMAND, catalog);
    expect(qualificationPayload(result)).toEqual({
      type: "remplacement chauffe-eau",
      urgence: "sous 7 jours",
      zone: "Annecy (74000) · couverte",
      pieces_manquantes: ["photo plaque signalétique"],
      lignes_devis: ["dépose", "fourniture 200 L", "pose", "mise en service"],
    });
    expect(result.provider).toBe("rules");
  });

  it("classe une fuite sans photo comme urgente et incomplète", () => {
    const result = qualifyWithRules(
      {
        workTypeHint: "fuite",
        description: "Fuite sous l'évier, l'eau coule au sol.",
        postalCode: "74000",
        hasPhoto: false,
      },
      catalog,
    );
    expect(result.workType).toBe("fuite");
    expect(result.urgency).toBe("urgent");
    expect(result.missing).toContain("photo de la fuite");
  });

  it("laisse un syndic en rappel, sans brouillon automatique", () => {
    const result = qualifyWithRules(
      {
        workTypeHint: "colonne",
        description: "Colonne d'eau, copropriété, rappeler le syndic.",
        postalCode: "74000",
        hasPhoto: false,
      },
      catalog,
    );
    expect(result.missing).toContain("rappel syndic");
    expect(result.suggestedLines).toEqual([]);
  });

  it("retombe sur les règles sans clé, même si le fournisseur demandé est openai", async () => {
    const previous = {
      demo: process.env.DEMO_MODE,
      provider: process.env.QUALIFIER_PROVIDER,
      key: process.env.OPENAI_API_KEY,
    };
    process.env.DEMO_MODE = "false";
    process.env.QUALIFIER_PROVIDER = "openai";
    delete process.env.OPENAI_API_KEY;
    try {
      const result = await qualifyDemand(SAMPLE_DEMAND, catalog);
      expect(result.provider).toBe("rules");
    } finally {
      if (previous.demo === undefined) delete process.env.DEMO_MODE;
      else process.env.DEMO_MODE = previous.demo;
      if (previous.provider === undefined) delete process.env.QUALIFIER_PROVIDER;
      else process.env.QUALIFIER_PROVIDER = previous.provider;
      if (previous.key) process.env.OPENAI_API_KEY = previous.key;
    }
  });
});

describe("pipeline", () => {
  const baseInput: {
    fullName: string;
    email: string;
    phone: string;
    postalCode: string;
    description: string;
    workTypeHint: WorkType;
    hasPhoto: boolean;
    photoName: string | null;
    source: "formulaire";
  } = {
    fullName: "Mme Test",
    email: "test@clients.demo",
    phone: "06 00 00 00 99",
    postalCode: "74000",
    description: "Rénovation complète de la salle de bain, maison de 1980.",
    workTypeHint: "salle_de_bain",
    hasPhoto: true,
    photoName: "sdb.jpg",
    source: "formulaire",
  };

  function intake(over: Partial<typeof baseInput> = {}) {
    const input = { ...baseInput, ...over };
    const qualification = qualifyWithRules(
      { workTypeHint: input.workTypeHint, description: input.description, postalCode: input.postalCode, hasPhoto: input.hasPhoto },
      catalog,
    );
    return planIntake({
      companyId: COMPANY_ID,
      ownerId: MARC_ID,
      existingCustomer: null,
      input,
      qualification,
      catalog,
      ids: {
        customerId: "30000063-0000-4000-8000-000000000063",
        demandId: "40000063-0000-4000-8000-000000000063",
        qualificationId: "50000063-0000-4000-8000-000000000063",
        dealId: "60000063-0000-4000-8000-000000000063",
        quoteId: "80000063-0000-4000-8000-000000000063",
        lineIds: ["1", "2", "3", "4", "5", "6", "7", "8"].map((n) => `9000006${n}-0000-4000-8000-00000000006${n}`),
        activityIds: ["d1", "d2", "d3"].map((n, i) => `d000000${i}-0000-4000-8000-00000000000${i}`),
        now: "2025-11-21T09:00:00.000Z",
        sequence: 120,
      },
    });
  }

  it("ne prépare aucun envoi client tant que le brouillon n'est pas validé", () => {
    const plan = intake();
    expect(plan.quote?.status).toBe("brouillon");
    expect(plan.deal.stage).toBe("devis_a_valider");
    expect(JSON.stringify(plan)).not.toContain("Signer le devis");
  });

  it("laisse une fuite sans photo en nouvelle demande", () => {
    const plan = intake({
      workTypeHint: "fuite",
      description: "Fuite sous l'évier, urgent, eau au sol dans la cuisine.",
      hasPhoto: false,
      photoName: null,
    });
    expect(plan.quote).toBeNull();
    expect(plan.deal.stage).toBe("nouvelle_demande");
    expect(plan.deal.badgeKey).toBe("photo_manquante");
  });

  it("chiffre le chauffe-eau du catalogue, acompte 30 %", () => {
    const lines = intake({
      workTypeHint: "chauffe_eau",
      description: "Chauffe-eau électrique de 15 ans, plus d'eau chaude depuis hier.",
      hasPhoto: true,
    }).lines;
    const totals = priceQuote(lines, 0.1, 0.3);
    expect(totals.ht).toBe(171_000);
    expect(totals.vat).toBe(17_100);
    expect(totals.ttc).toBe(188_100);
    expect(totals.deposit).toBe(56_430);
  });

  it("refuse d'envoyer un brouillon qui n'est pas dans la colonne de validation", () => {
    const plan = intake();
    expect(plan.quote).not.toBeNull();
    expect(() =>
      planSend({
        deal: { ...plan.deal, stage: "nouvelle_demande" },
        quote: plan.quote!,
        lines: plan.lines,
        customer: plan.customer!,
        today,
        now: "2025-11-21T10:00:00.000Z",
        actorName: "Marc",
        appUrl: "http://localhost:3000",
        activityId: "d0000099-0000-4000-8000-000000000099",
        reminderIds: { j3: "e0000001-0000-4000-8000-000000000001", j7: "e0000002-0000-4000-8000-000000000002" },
      }),
    ).toThrow(DomainError);
  });

  it("valide puis signe : facture d'acompte, créneau, relances annulées", () => {
    const plan = intake();
    const sent = planSend({
      deal: plan.deal,
      quote: plan.quote!,
      lines: plan.lines,
      customer: plan.customer!,
      today,
      now: "2025-11-21T10:00:00.000Z",
      actorName: "Marc",
      appUrl: "http://localhost:3000",
      activityId: "d0000099-0000-4000-8000-000000000099",
      reminderIds: { j3: "e0000001-0000-4000-8000-000000000001", j7: "e0000002-0000-4000-8000-000000000002" },
    });
    expect(sent.deal.stage).toBe("devis_envoye");
    expect(sent.mail.to).toBe("test@clients.demo");
    expect(sent.mail.text).toContain("/devis/");
    expect(sent.reminders.map((item) => item.kind)).toEqual(["j3", "j7"]);
    expect(() =>
      planSignature({
        deal: sent.deal,
        quote: { ...sent.quote, status: "brouillon" },
        lines: sent.lines,
        customer: plan.customer!,
        reminders: sent.reminders,
        signerName: "Mme Test",
        accepted: true,
        ip: "127.0.0.1",
        userAgent: "vitest",
        today,
        now: "2025-11-21T11:00:00.000Z",
        appUrl: "http://localhost:3000",
        invoiceSequence: 43,
        ids: {
          signature: "a0000063-0000-4000-8000-000000000063",
          invoice: "b0000063-0000-4000-8000-000000000063",
          intervention: "c0000063-0000-4000-8000-000000000063",
          activities: ["d3", "d4", "d5"].map((id, index) => `d000006${index}-0000-4000-8000-00000000006${index}`),
        },
      }),
    ).toThrow(DomainError);
    const signed = planSignature({
      deal: sent.deal,
      quote: sent.quote,
      lines: sent.lines,
      customer: plan.customer!,
      reminders: sent.reminders,
      signerName: "Mme Test",
      accepted: true,
      ip: "127.0.0.1",
      userAgent: "vitest",
      today,
      now: "2025-11-21T11:00:00.000Z",
      appUrl: "http://localhost:3000",
      invoiceSequence: 43,
      ids: {
        signature: "a0000063-0000-4000-8000-000000000063",
        invoice: "b0000063-0000-4000-8000-000000000063",
        intervention: "c0000063-0000-4000-8000-000000000063",
        activities: ["0", "1", "2"].map((id) => `d100000${id}-0000-4000-8000-00000000000${id}`),
      },
    });
    expect(signed.deal.stage).toBe("signe");
    expect(signed.invoice.amountCents).toBe(priceQuote(sent.lines, sent.quote.vatRate).deposit);
    expect(signed.intervention.slotLabel).toBe("mardi 25 ou mercredi 26");
    expect(signed.reminders.every((item) => item.status === "cancelled")).toBe(true);
    expect(signed.signature.ip).toBe("127.0.0.1");
  });
});

describe("relances", () => {
  it("programme J+3 puis J+7, et ignore un devis déjà signé", () => {
    expect(dueReminderKinds("2025-11-18", "2025-11-21", new Set())).toEqual(["j3"]);
    expect(dueReminderKinds("2025-11-18", "2025-11-21", new Set(["j3"]))).toEqual([]);
    expect(dueReminderKinds("2025-11-10", "2025-11-21", new Set(["j3"]))).toEqual(["j7"]);
    expect(nextInterventionWindow("2025-11-21").label).toBe("mardi 25 ou mercredi 26");
  });

  it("ne relance que Bernard le 21 novembre", () => {
    const db = createSeed();
    const hits = planReminders({
      today,
      now: "2025-11-21T07:00:00.000Z",
      appUrl: "http://localhost:3000",
      items: db.quotes
        .filter((quote) => quote.status === "envoye" && quote.sentAt)
        .map((quote) => {
          const deal = db.deals.find((item) => item.id === quote.dealId);
          const customer = db.customers.find((item) => item.id === deal?.customerId);
          if (!customer) throw new Error("client manquant");
          return { quote, customer, reminders: db.reminders.filter((item) => item.quoteId === quote.id), activityId: quote.id };
        }),
    });
    expect(hits.map((hit) => `${hit.reminder.kind}:${hit.mail.to}`)).toEqual(["j3:bernard@clients.demo"]);
    const sentHit = hits[0];
    if (!sentHit) throw new Error("relance absente");
    const again = planReminders({
      today,
      now: "2025-11-21T07:05:00.000Z",
      appUrl: "http://localhost:3000",
      items: [
        {
          quote: db.quotes.find((item) => item.id === sentHit.reminder.quoteId)!,
          customer: db.customers.find((item) => item.email === "bernard@clients.demo")!,
          reminders: db.reminders
            .filter((item) => item.quoteId === sentHit.reminder.quoteId)
            .map((item) => (item.id === sentHit.reminder.id ? sentHit.reminder : item)),
          activityId: "again",
        },
      ],
    });
    expect(again).toHaveLength(0);
  });
});

describe("semaine de démonstration", () => {
  it("aligne le kanban sur la maquette", () => {
    const db = createSeed();
    const cards = boardCards(db, today);
    expect(weekDemandCount(db, today)).toBe(14);
    expect(stageCounts(cards)).toEqual({
      nouvelle_demande: 4,
      devis_a_valider: 2,
      devis_envoye: 5,
      signe: 3,
      perdu: 1,
    });
    const byTitle = (title: string) => cards.find((card) => card.title === title);
    expect(byTitle("Mme Dupuis")).toMatchObject({ stage: "nouvelle_demande", badge: "qualifiée automatiquement", subtitle: "Chauffe-eau · 74000 · sous 7 jours" });
    expect(byTitle("M. Lefort")?.badge).toBe("photo manquante demandée");
    expect(byTitle("Syndic Arve")?.badge).toBe("à rappeler");
    expect(byTitle("M. Roche")?.badge).toBe("brouillon prêt");
    expect(byTitle("M. Bernard")?.badge).toBe("relance J+3 programmée");
    expect(byTitle("Boulangerie Favre")?.badge).toBe("ouvert 2 fois");
    expect(byTitle("Mme Martin")?.badge).toBe("acompte facturé");
    expect(byTitle("M. Girard")?.badge).toBe("planifié le 27/11");
    expect(byTitle("M. Noël")).toMatchObject({ stage: "perdu", badge: "archivé" });
    expect(presentBadge({
      stage: "devis_envoye",
      badgeKey: null,
      sentOn: "2025-11-17",
      today,
      openedCount: 1,
      j3Sent: true,
      j7Sent: false,
      scheduledOn: null,
      hasInvoice: false,
      preferPlan: false,
    }).text).toBe("relance J+7 programmée");
  });
});

describe("validation", () => {
  it("refuse une demande trop courte", () => {
    const parsed = demandSchema.safeParse({
      fullName: "A",
      email: "pas-un-email",
      phone: "1",
      workType: "fuite",
      description: "court",
      postalCode: "74",
      hasPhoto: false,
      photoName: null,
    });
    expect(parsed.success).toBe(false);
  });
});
