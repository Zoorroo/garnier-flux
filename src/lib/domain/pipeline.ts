import { productByCode, suggestedLineLabels, TEMPLATES, workLabel } from "./catalog";
import { addDays, nextInterventionWindow } from "./dates";
import { quoteMail, reminderMail, signatureMail, type OutboundMail } from "./messages";
import { DEPOSIT_RATE, invoiceNumber, priceQuote, quoteNumber, vatRateFor } from "./money";
import { canDraft, urgencyLabel, type QualificationCore } from "./qualify";
import { assertCanLose, assertCanPrepare, assertCanSend, assertCanSign } from "./state";
import { DomainError, type Activity, type BadgeKey, type CatalogItem, type Customer, type CustomerKind, type Deal, type Demand, type DemandSource, type Intervention, type Invoice, type Qualification, type Quote, type QuoteLine, type Reminder, type Signature, type WorkType } from "./types";

export type IntakeInput = {
  fullName: string;
  email: string;
  phone: string;
  postalCode: string;
  description: string;
  workTypeHint: WorkType;
  hasPhoto: boolean;
  photoName: string | null;
  source: DemandSource;
  kind?: CustomerKind;
};

export type IntakeIds = {
  customerId: string;
  demandId: string;
  qualificationId: string;
  dealId: string;
  quoteId: string;
  lineIds: string[];
  activityIds: string[];
  now: string;
  sequence: number;
};

export type IntakePlan = {
  customer: Customer | null;
  demand: Demand;
  qualification: Qualification;
  deal: Deal;
  quote: Quote | null;
  lines: QuoteLine[];
  activities: Activity[];
};

export function buildLines(workType: WorkType, catalog: readonly CatalogItem[], quoteId: string, lineIds: string[]): QuoteLine[] | null {
  const codes = TEMPLATES[workType];
  if (!codes) return null;
  return codes.map((code, index) => {
    const product = productByCode(catalog, code);
    const id = lineIds[index];
    if (!id) throw new Error("Identifiant de ligne manquant.");
    return {
      id,
      quoteId,
      label: product.label,
      quantity: 1,
      unitPriceCents: product.unitPriceCents,
      position: index,
      kind: "item" as const,
    };
  });
}

function badgeFor(qualification: QualificationCore, source: DemandSource, drafted: boolean): BadgeKey | null {
  if (drafted) return null;
  if (qualification.missing.some((item) => item.startsWith("photo"))) return "photo_manquante";
  if (qualification.missing.includes("rappel syndic")) return "a_rappeler";
  if (source === "telephone") return "telephone";
  return "qualifiee";
}

function subtitle(input: IntakeInput, qualification: QualificationCore): string {
  const place = input.postalCode;
  if (qualification.workType === "chauffe_eau") return `Chauffe-eau · ${place} · ${urgencyLabel(qualification.urgency)}`;
  if (qualification.workType === "fuite") return `Fuite · ${urgencyLabel(qualification.urgency)}`;
  if (qualification.workType === "colonne") return "Colonne d'eau · copropriété";
  return `${workLabel(qualification.workType)} · ${urgencyLabel(qualification.urgency)}`;
}

export function planIntake(args: {
  companyId: string;
  ownerId: string;
  existingCustomer: Customer | null;
  input: IntakeInput;
  qualification: QualificationCore;
  catalog: readonly CatalogItem[];
  ids: IntakeIds;
}): IntakePlan {
  const kind = args.existingCustomer?.kind ?? args.input.kind ?? (args.qualification.workType === "colonne" ? "syndic" : "particulier");
  const customer: Customer | null = args.existingCustomer
    ? null
    : {
        id: args.ids.customerId,
        companyId: args.companyId,
        name: args.input.fullName.trim(),
        email: args.input.email.trim().toLowerCase(),
        phone: args.input.phone.trim(),
        postalCode: args.input.postalCode,
        kind,
      };
  const customerId = args.existingCustomer?.id ?? args.ids.customerId;
  const demand: Demand = {
    id: args.ids.demandId,
    companyId: args.companyId,
    customerId,
    source: args.input.source,
    workTypeHint: args.input.workTypeHint,
    description: args.input.description.trim(),
    postalCode: args.input.postalCode,
    hasPhoto: args.input.hasPhoto,
    photoName: args.input.photoName,
    createdAt: args.ids.now,
  };
  const qualification: Qualification = {
    id: args.ids.qualificationId,
    demandId: demand.id,
    ...args.qualification,
    suggestedLines: suggestedLineLabels(args.qualification.workType, args.catalog),
    createdAt: args.ids.now,
  };
  const drafted = canDraft(qualification.workType, qualification.missing);
  const lines = drafted ? buildLines(qualification.workType, args.catalog, args.ids.quoteId, args.ids.lineIds) : null;
  const year = Number(args.ids.now.slice(0, 4));
  const quote: Quote | null =
    lines && lines.length > 0
      ? {
          id: args.ids.quoteId,
          companyId: args.companyId,
          dealId: args.ids.dealId,
          number: quoteNumber(year, args.ids.sequence),
          status: "brouillon",
          publicToken: `devis-${args.ids.quoteId.replaceAll("-", "").slice(0, 20)}`,
          vatRate: vatRateFor(kind),
          depositRate: DEPOSIT_RATE,
          sentAt: null,
          signedAt: null,
          openedCount: 0,
          createdAt: args.ids.now,
        }
      : null;
  const deal: Deal = {
    id: args.ids.dealId,
    companyId: args.companyId,
    customerId,
    demandId: demand.id,
    ownerId: args.ownerId,
    title: customer?.name ?? args.existingCustomer?.name ?? args.input.fullName.trim(),
    subtitle: subtitle(args.input, qualification),
    stage: quote ? "devis_a_valider" : "nouvelle_demande",
    badgeKey: badgeFor(qualification, args.input.source, Boolean(quote)),
    lostReason: null,
    preferPlan: false,
    createdAt: args.ids.now,
    updatedAt: args.ids.now,
  };
  const activities: Activity[] = [
    {
      id: args.ids.activityIds[0] ?? `${args.ids.dealId}-a1`,
      companyId: args.companyId,
      dealId: deal.id,
      body: `Demande reçue par ${sourceLabel(args.input.source)}.`,
      createdAt: args.ids.now,
    },
    {
      id: args.ids.activityIds[1] ?? `${args.ids.dealId}-a2`,
      companyId: args.companyId,
      dealId: deal.id,
      body: `Qualification (${qualification.provider}) : ${qualification.summary}.`,
      createdAt: args.ids.now,
    },
  ];
  if (quote) {
    activities.push({
      id: args.ids.activityIds[2] ?? `${args.ids.dealId}-a3`,
      companyId: args.companyId,
      dealId: deal.id,
      body: `Brouillon ${quote.number} prêt. Rien n'est envoyé au client tant que Marc n'a pas validé.`,
      createdAt: args.ids.now,
    });
  } else if (qualification.missing.length > 0) {
    activities.push({
      id: args.ids.activityIds[2] ?? `${args.ids.dealId}-a3`,
      companyId: args.companyId,
      dealId: deal.id,
      body: `En attente : ${qualification.missing.join(", ")}.`,
      createdAt: args.ids.now,
    });
  }
  return { customer, demand, qualification, deal, quote, lines: lines ?? [], activities };
}

export type SendPlan = {
  quote: Quote;
  deal: Deal;
  lines: QuoteLine[];
  reminders: Reminder[];
  mail: OutboundMail & { to: string };
  activity: Activity;
};

export function applyQuantities(lines: QuoteLine[], quantities: Record<string, number>): QuoteLine[] {
  return lines
    .map((line) => ({ ...line, quantity: quantities[line.id] ?? line.quantity }))
    .filter((line) => line.quantity > 0);
}

export function planSend(args: {
  deal: Deal;
  quote: Quote;
  lines: QuoteLine[];
  customer: Customer;
  today: string;
  now: string;
  actorName: string;
  appUrl: string;
  activityId: string;
  reminderIds: { j3: string; j7: string };
}): SendPlan {
  assertCanSend(args.deal.stage, args.quote.status);
  if (args.lines.length === 0) throw new DomainError("Le devis n'a plus de ligne.");
  const quote: Quote = { ...args.quote, status: "envoye", sentAt: args.now };
  const deal: Deal = { ...args.deal, stage: "devis_envoye", badgeKey: null, updatedAt: args.now };
  const totals = priceQuote(args.lines, quote.vatRate, quote.depositRate);
  const window = nextInterventionWindow(args.today);
  const signUrl = `${args.appUrl}/devis/${quote.publicToken}`;
  const mail = quoteMail({
    customerName: args.customer.name,
    subjectLabel: workLabelFromSubtitle(args.deal.subtitle),
    lines: args.lines,
    totals,
    signUrl,
    interventionLabel: window.label,
  });
  return {
    quote,
    deal,
    lines: args.lines,
    reminders: [
      {
        id: args.reminderIds.j3,
        quoteId: quote.id,
        dealId: deal.id,
        kind: "j3",
        scheduledFor: addDays(args.today, 3),
        status: "pending",
        sentAt: null,
      },
      {
        id: args.reminderIds.j7,
        quoteId: quote.id,
        dealId: deal.id,
        kind: "j7",
        scheduledFor: addDays(args.today, 7),
        status: "pending",
        sentAt: null,
      },
    ],
    mail: { ...mail, to: args.customer.email },
    activity: {
      id: args.activityId,
      companyId: deal.companyId,
      dealId: deal.id,
      body: `${args.actorName} a validé et envoyé le devis ${quote.number}.`,
      createdAt: args.now,
    },
  };
}

export type SignaturePlan = {
  signature: Signature;
  quote: Quote;
  deal: Deal;
  invoice: Invoice;
  intervention: Intervention;
  reminders: Reminder[];
  mail: OutboundMail & { to: string };
  activities: Activity[];
};

export function planSignature(args: {
  deal: Deal;
  quote: Quote;
  lines: QuoteLine[];
  customer: Customer;
  reminders: Reminder[];
  signerName: string;
  accepted: boolean;
  ip: string;
  userAgent: string;
  today: string;
  now: string;
  appUrl: string;
  invoiceSequence: number;
  ids: { signature: string; invoice: string; intervention: string; activities: string[] };
}): SignaturePlan {
  assertCanSign(args.quote.status);
  if (!args.accepted || args.signerName.trim().length < 2) {
    throw new DomainError("La signature demande un nom et la case d'acceptation.");
  }
  const window = nextInterventionWindow(args.today);
  const totals = priceQuote(args.lines, args.quote.vatRate, args.quote.depositRate);
  const year = Number(args.today.slice(0, 4));
  const invoice: Invoice = {
    id: args.ids.invoice,
    companyId: args.deal.companyId,
    quoteId: args.quote.id,
    dealId: args.deal.id,
    number: invoiceNumber(year, args.invoiceSequence),
    kind: "acompte",
    amountCents: totals.deposit,
    publicToken: `fac-${args.ids.invoice.replaceAll("-", "").slice(0, 20)}`,
    issuedAt: args.now,
  };
  const quote: Quote = { ...args.quote, status: "signe", signedAt: args.now };
  const deal: Deal = { ...args.deal, stage: "signe", preferPlan: false, updatedAt: args.now };
  const mail = signatureMail({
    customerName: args.customer.name,
    number: quote.number,
    invoiceNumber: invoice.number,
    deposit: new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(totals.deposit / 100),
    when: window.label,
    invoiceUrl: `${args.appUrl}/factures/${invoice.publicToken}`,
  });
  return {
    signature: {
      id: args.ids.signature,
      quoteId: quote.id,
      signerName: args.signerName.trim(),
      accepted: true,
      signedAt: args.now,
      ip: args.ip.slice(0, 64),
      userAgent: args.userAgent.slice(0, 240),
    },
    quote,
    deal,
    invoice,
    intervention: {
      id: args.ids.intervention,
      companyId: deal.companyId,
      dealId: deal.id,
      scheduledOn: window.start,
      slotLabel: window.label,
      status: "planifie",
      note: `Créneau proposé à la signature du devis ${quote.number}.`,
    },
    reminders: args.reminders.map((reminder) =>
      reminder.status === "pending" ? { ...reminder, status: "cancelled" as const } : reminder,
    ),
    mail: { ...mail, to: args.customer.email },
    activities: [
      {
        id: args.ids.activities[0] ?? `${deal.id}-sig`,
        companyId: deal.companyId,
        dealId: deal.id,
        body: `Devis signé par ${args.signerName.trim()}.`,
        createdAt: args.now,
      },
      {
        id: args.ids.activities[1] ?? `${deal.id}-fac`,
        companyId: deal.companyId,
        dealId: deal.id,
        body: `Facture d'acompte ${invoice.number} émise.`,
        createdAt: args.now,
      },
      {
        id: args.ids.activities[2] ?? `${deal.id}-plan`,
        companyId: deal.companyId,
        dealId: deal.id,
        body: `Intervention planifiée (${window.label}).`,
        createdAt: args.now,
      },
    ],
  };
}

export type ReminderHit = {
  reminder: Reminder;
  mail: OutboundMail & { to: string };
  activity: Activity;
};

export function dueReminderKinds(sentOn: string, today: string, already: ReadonlySet<"j3" | "j7">): Array<"j3" | "j7"> {
  const days = calendarDays(sentOn, today);
  const due: Array<"j3" | "j7"> = [];
  if (days >= 3 && !already.has("j3")) due.push("j3");
  if (days >= 7 && !already.has("j7")) due.push("j7");
  return due;
}

function calendarDays(sentOn: string, today: string): number {
  const start = Date.parse(`${sentOn.slice(0, 10)}T00:00:00Z`);
  const end = Date.parse(`${today.slice(0, 10)}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
}

export function planReminders(args: {
  today: string;
  now: string;
  appUrl: string;
  items: Array<{
    quote: Quote;
    customer: Customer;
    reminders: Reminder[];
    activityId: string;
  }>;
}): ReminderHit[] {
  const hits: ReminderHit[] = [];
  for (const item of args.items) {
    if (item.quote.status !== "envoye" || !item.quote.sentAt) continue;
    const sent = new Set(item.reminders.filter((reminder) => reminder.status === "sent").map((reminder) => reminder.kind));
    for (const kind of dueReminderKinds(item.quote.sentAt, args.today, sent)) {
      const reminder = item.reminders.find((entry) => entry.kind === kind && entry.status === "pending");
      if (!reminder) continue;
      const mail = reminderMail({
        customerName: item.customer.name,
        kind,
        number: item.quote.number,
        signUrl: `${args.appUrl}/devis/${item.quote.publicToken}`,
      });
      hits.push({
        reminder: { ...reminder, status: "sent", sentAt: args.now },
        mail: { ...mail, to: item.customer.email },
        activity: {
          id: `${item.activityId}-${kind}`,
          companyId: item.quote.companyId,
          dealId: item.quote.dealId,
          body: `Relance ${kind === "j3" ? "J+3" : "J+7"} envoyée.`,
          createdAt: args.now,
        },
      });
    }
  }
  return hits;
}

export function planLost(args: {
  deal: Deal;
  quote: Quote | null;
  reminders: Reminder[];
  reason: string;
  now: string;
  actorName: string;
  activityId: string;
}): { deal: Deal; quote: Quote | null; reminders: Reminder[]; activity: Activity } {
  assertCanLose(args.deal.stage);
  return {
    deal: { ...args.deal, stage: "perdu", lostReason: args.reason, subtitle: `Motif : ${args.reason}`, updatedAt: args.now },
    quote: args.quote && args.quote.status !== "signe" ? { ...args.quote, status: "perdu" } : args.quote,
    reminders: args.reminders.map((reminder) => (reminder.status === "pending" ? { ...reminder, status: "cancelled" as const } : reminder)),
    activity: {
      id: args.activityId,
      companyId: args.deal.companyId,
      dealId: args.deal.id,
      body: `${args.actorName} a classé l'affaire perdue : ${args.reason}.`,
      createdAt: args.now,
    },
  };
}

export function planPrepare(args: {
  deal: Deal;
  qualification: Qualification;
  catalog: readonly CatalogItem[];
  kind: CustomerKind;
  now: string;
  sequence: number;
  ids: { quoteId: string; lineIds: string[]; activityId: string };
}): { deal: Deal; quote: Quote; lines: QuoteLine[]; activity: Activity } {
  assertCanPrepare(args.deal.stage, false);
  if (!canDraft(args.qualification.workType, [])) {
    throw new DomainError("Pas de modèle de devis pour ce type de demande.");
  }
  const lines = buildLines(args.qualification.workType, args.catalog, args.ids.quoteId, args.ids.lineIds);
  if (!lines) throw new DomainError("Pas de modèle de devis pour ce type de demande.");
  const year = Number(args.now.slice(0, 4));
  const quote: Quote = {
    id: args.ids.quoteId,
    companyId: args.deal.companyId,
    dealId: args.deal.id,
    number: quoteNumber(year, args.sequence),
    status: "brouillon",
    publicToken: `devis-${args.ids.quoteId.replaceAll("-", "").slice(0, 20)}`,
    vatRate: vatRateFor(args.kind),
    depositRate: DEPOSIT_RATE,
    sentAt: null,
    signedAt: null,
    openedCount: 0,
    createdAt: args.now,
  };
  return {
    deal: { ...args.deal, stage: "devis_a_valider", badgeKey: null, updatedAt: args.now },
    quote,
    lines,
    activity: {
      id: args.ids.activityId,
      companyId: args.deal.companyId,
      dealId: args.deal.id,
      body: `Brouillon ${quote.number} préparé. En attente de validation.`,
      createdAt: args.now,
    },
  };
}

function sourceLabel(source: DemandSource): string {
  const labels: Record<DemandSource, string> = {
    formulaire: "le formulaire",
    telephone: "téléphone",
    email: "e-mail",
    webhook: "le webhook",
  };
  return labels[source];
}

function workLabelFromSubtitle(subtitleText: string): string {
  return subtitleText.split("·")[0]?.trim() || "travaux";
}

export function demandsThisWeek(dates: readonly string[], today: string): number {
  const start = monday(today);
  const end = addDays(start, 7);
  return dates.filter((value) => value.slice(0, 10) >= start && value.slice(0, 10) < end).length;
}

function monday(today: string): string {
  const date = new Date(`${today.slice(0, 10)}T12:00:00Z`);
  const day = date.getUTCDay();
  const diff = day === 0 ? 6 : day - 1;
  date.setUTCDate(date.getUTCDate() - diff);
  return date.toISOString().slice(0, 10);
}
