import { catalogFromProducts, PRODUCTS } from "../domain/catalog";
import { atHour, addDays } from "../domain/dates";
import { quoteMail, signatureMail } from "../domain/messages";
import { priceQuote, vatRateFor } from "../domain/money";
import { buildLines } from "../domain/pipeline";
import { qualifyWithRules } from "../domain/qualify";
import { formatEuro } from "../domain/money";
import type { Activity, Database, MailMessage, Quote, QuoteLine, Reminder } from "../domain/types";
import { COMPANY_ID, LEA_ID, MARC_ID, entityId } from "./ids";
import { STORY } from "./story";

const ORIGIN = "http://localhost:3000";

export function createSeed(): Database {
  const catalog = catalogFromProducts(COMPANY_ID, (code) => entityId("catalog", PRODUCTS.findIndex((item) => item.code === code) + 1));
  let lineCounter = 0;
  let activityCounter = 0;
  let reminderCounter = 0;
  let emailCounter = 0;
  const nextLine = () => {
    lineCounter += 1;
    return entityId("line", lineCounter);
  };
  const nextActivity = () => {
    activityCounter += 1;
    return entityId("activity", activityCounter);
  };
  const nextReminder = () => {
    reminderCounter += 1;
    return entityId("reminder", reminderCounter);
  };
  const nextEmail = () => {
    emailCounter += 1;
    return entityId("email", emailCounter);
  };

  const customers = STORY.map((deal) => ({
    id: entityId("customer", deal.n),
    companyId: COMPANY_ID,
    name: deal.name,
    email: deal.email,
    phone: deal.phone,
    postalCode: deal.postalCode,
    kind: deal.kind,
  }));

  const demands = STORY.map((deal) => ({
    id: entityId("demand", deal.n),
    companyId: COMPANY_ID,
    customerId: entityId("customer", deal.n),
    source: deal.source,
    workTypeHint: deal.workType,
    description: deal.description,
    postalCode: deal.postalCode,
    hasPhoto: deal.hasPhoto,
    photoName: deal.hasPhoto ? "photo.jpg" : null,
    createdAt: atHour(deal.createdOn, 8),
  }));

  const qualifications = STORY.map((deal) => {
    const core = qualifyWithRules(
      {
        workTypeHint: deal.workType,
        description: deal.description,
        postalCode: deal.postalCode,
        hasPhoto: deal.hasPhoto,
      },
      catalog,
    );
    return {
      id: entityId("qualification", deal.n),
      demandId: entityId("demand", deal.n),
      ...core,
      createdAt: atHour(deal.createdOn, 8),
    };
  });

  const deals = STORY.map((deal) => ({
    id: entityId("deal", deal.n),
    companyId: COMPANY_ID,
    customerId: entityId("customer", deal.n),
    demandId: entityId("demand", deal.n),
    ownerId: MARC_ID,
    title: deal.name,
    subtitle: deal.subtitle,
    stage: deal.stage,
    badgeKey: deal.badgeKey,
    lostReason: deal.lostReason,
    preferPlan: deal.preferPlan,
    createdAt: atHour(deal.createdOn, 8),
    updatedAt: atHour(deal.signedOn ?? deal.sentOn ?? deal.createdOn, 18),
  }));

  const quotes: Quote[] = [];
  const lines: QuoteLine[] = [];
  const reminders: Reminder[] = [];
  const activities: Activity[] = [];
  const emails: MailMessage[] = [];
  const signatures = [];
  const invoices = [];
  const interventions = [];

  for (const deal of STORY) {
    const dealId = entityId("deal", deal.n);
    const createdAt = atHour(deal.createdOn, 8);
    activities.push({
      id: nextActivity(),
      companyId: COMPANY_ID,
      dealId,
      body: `Demande reçue par ${deal.source === "formulaire" ? "le formulaire" : deal.source === "telephone" ? "téléphone" : "e-mail"}.`,
      createdAt,
    });
    const qualification = qualifications.find((item) => item.demandId === entityId("demand", deal.n));
    if (qualification) {
      activities.push({
        id: nextActivity(),
        companyId: COMPANY_ID,
        dealId,
        body: `Qualification (rules) : ${qualification.summary}.`,
        createdAt,
      });
    }
    if (!deal.quoteNumber || !deal.quoteToken) {
      if (deal.stage === "perdu" && deal.lostReason) {
        activities.push({
          id: nextActivity(),
          companyId: COMPANY_ID,
          dealId,
          body: `Affaire classée perdue : ${deal.lostReason}.`,
          createdAt: atHour(deal.createdOn, 16),
        });
      }
      continue;
    }

    const quoteId = entityId("quote", deal.n);
    const built = buildLines(deal.workType, catalog, quoteId, [0, 1, 2, 3, 4].map(() => nextLine()));
    if (!built) throw new Error(`Modèle manquant pour ${deal.name}`);
    lines.push(...built);
    const status = deal.stage === "devis_a_valider" ? "brouillon" : deal.stage === "signe" ? "signe" : "envoye";
    const quote: Quote = {
      id: quoteId,
      companyId: COMPANY_ID,
      dealId,
      number: deal.quoteNumber,
      status,
      publicToken: deal.quoteToken,
      vatRate: vatRateFor(deal.kind),
      depositRate: 0.3,
      sentAt: deal.sentOn ? atHour(deal.sentOn, 18) : null,
      signedAt: deal.signedOn ? atHour(deal.signedOn, 11) : null,
      openedCount: deal.openedCount,
      createdAt,
    };
    quotes.push(quote);
    activities.push({
      id: nextActivity(),
      companyId: COMPANY_ID,
      dealId,
      body: `Brouillon ${quote.number} prêt.`,
      createdAt,
    });

    if (deal.sentOn) {
      activities.push({
        id: nextActivity(),
        companyId: COMPANY_ID,
        dealId,
        body: `Marc a validé et envoyé le devis ${quote.number}.`,
        createdAt: atHour(deal.sentOn, 18),
      });
      const totals = priceQuote(built, quote.vatRate, quote.depositRate);
      const mail = quoteMail({
        customerName: deal.name,
        subjectLabel: deal.subtitle.split("·")[0]?.trim() || "travaux",
        lines: built,
        totals,
        signUrl: `${ORIGIN}/devis/${quote.publicToken}`,
        interventionLabel: deal.slotLabel ?? "mardi 25 ou mercredi 26",
      });
      emails.push({
        id: nextEmail(),
        companyId: COMPANY_ID,
        dealId,
        to: deal.email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        delivery: "log",
        createdAt: atHour(deal.sentOn, 18),
      });
      const j3Status = deal.stage === "signe" ? "cancelled" : deal.j3Sent ? "sent" : "pending";
      const j7Status = deal.stage === "signe" ? "cancelled" : "pending";
      reminders.push(
        {
          id: nextReminder(),
          quoteId,
          dealId,
          kind: "j3",
          scheduledFor: addDays(deal.sentOn, 3),
          status: j3Status,
          sentAt: deal.j3Sent ? atHour(addDays(deal.sentOn, 3), 7) : null,
        },
        {
          id: nextReminder(),
          quoteId,
          dealId,
          kind: "j7",
          scheduledFor: addDays(deal.sentOn, 7),
          status: j7Status,
          sentAt: null,
        },
      );
      if (deal.j3Sent) {
        activities.push({
          id: nextActivity(),
          companyId: COMPANY_ID,
          dealId,
          body: "Relance J+3 envoyée.",
          createdAt: atHour(addDays(deal.sentOn, 3), 7),
        });
      }
    }

    if (deal.signedOn && deal.invoiceNumber && deal.invoiceToken && deal.scheduledOn && deal.slotLabel) {
      const totals = priceQuote(built, quote.vatRate, quote.depositRate);
      const invoice = {
        id: entityId("invoice", deal.n),
        companyId: COMPANY_ID,
        quoteId,
        dealId,
        number: deal.invoiceNumber,
        kind: "acompte" as const,
        amountCents: totals.deposit,
        publicToken: deal.invoiceToken,
        issuedAt: atHour(deal.signedOn, 11),
      };
      invoices.push(invoice);
      signatures.push({
        id: entityId("signature", deal.n),
        quoteId,
        signerName: deal.name,
        accepted: true,
        signedAt: atHour(deal.signedOn, 11),
        ip: "80.12.0.15",
        userAgent: "Mozilla/5.0 (demo)",
      });
      interventions.push({
        id: entityId("intervention", deal.n),
        companyId: COMPANY_ID,
        dealId,
        scheduledOn: deal.scheduledOn,
        slotLabel: deal.slotLabel,
        status: "planifie" as const,
        note: `Créneau confirmé pour ${deal.name}.`,
      });
      activities.push(
        {
          id: nextActivity(),
          companyId: COMPANY_ID,
          dealId,
          body: `Devis signé par ${deal.name}.`,
          createdAt: atHour(deal.signedOn, 11),
        },
        {
          id: nextActivity(),
          companyId: COMPANY_ID,
          dealId,
          body: `Facture d'acompte ${invoice.number} émise (${formatEuro(invoice.amountCents)}).`,
          createdAt: atHour(deal.signedOn, 11),
        },
        {
          id: nextActivity(),
          companyId: COMPANY_ID,
          dealId,
          body: `Intervention planifiée le ${deal.slotLabel}.`,
          createdAt: atHour(deal.signedOn, 11),
        },
      );
      const mail = signatureMail({
        customerName: deal.name,
        number: quote.number,
        invoiceNumber: invoice.number,
        deposit: formatEuro(invoice.amountCents),
        when: deal.slotLabel,
        invoiceUrl: `${ORIGIN}/factures/${invoice.publicToken}`,
      });
      emails.push({
        id: nextEmail(),
        companyId: COMPANY_ID,
        dealId,
        to: deal.email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        delivery: "log",
        createdAt: atHour(deal.signedOn, 11),
      });
    }
  }

  return {
    company: {
      id: COMPANY_ID,
      name: "Garnier Plomberie",
      city: "Annecy",
      email: "devis@garnier-plomberie.fr",
      phone: "04 50 10 20 30",
    },
    profiles: [
      {
        id: MARC_ID,
        companyId: COMPANY_ID,
        email: "marc.garnier@garnier-plomberie.fr",
        fullName: "Marc Garnier",
        firstName: "Marc",
        role: "artisan",
      },
      {
        id: LEA_ID,
        companyId: COMPANY_ID,
        email: "lea.garnier@garnier-plomberie.fr",
        fullName: "Léa Garnier",
        firstName: "Léa",
        role: "artisan",
      },
    ],
    customers,
    demands,
    qualifications,
    deals,
    catalog,
    quotes,
    lines,
    signatures,
    invoices,
    interventions,
    activities: activities.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    reminders,
    emails: emails.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
  };
}
