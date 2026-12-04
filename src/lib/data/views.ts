import { presentBadge, type Badge } from "../domain/present";
import { demandsThisWeek } from "../domain/pipeline";
import { priceQuote, type QuoteTotals } from "../domain/money";
import type {
  Activity,
  Customer,
  Database,
  Deal,
  Demand,
  Intervention,
  Invoice,
  Qualification,
  Quote,
  QuoteLine,
  Reminder,
  Signature,
  Stage,
} from "../domain/types";

export type BoardCard = {
  id: string;
  stage: Stage;
  title: string;
  subtitle: string;
  badge: string;
  badgeTone: Badge["tone"];
};

export type DealView = {
  deal: Deal;
  customer: Customer;
  demand: Demand;
  qualification: Qualification;
  quote: Quote | null;
  lines: QuoteLine[];
  signature: Signature | null;
  invoice: Invoice | null;
  intervention: Intervention | null;
  activities: Activity[];
  reminders: Reminder[];
  totals: QuoteTotals | null;
  badge: string;
  badgeTone: Badge["tone"];
};

export type InvoiceView = {
  invoice: Invoice;
  customerName: string;
  quoteNumber: string;
  companyName: string;
  lines: QuoteLine[];
  totals: QuoteTotals;
};

export type PublicQuote = {
  quote: Quote;
  lines: QuoteLine[];
  customerName: string;
  subtitle: string;
  totals: QuoteTotals;
  signature: Signature | null;
  invoice: Invoice | null;
  intervention: Intervention | null;
  companyName: string;
};

export type InterventionRow = {
  id: string;
  dealId: string;
  customerName: string;
  subtitle: string;
  scheduledOn: string;
  slotLabel: string;
  status: Intervention["status"];
};

function badgeFor(db: Database, deal: Deal, today: string): Badge {
  const quote = db.quotes.find((item) => item.dealId === deal.id) ?? null;
  const reminders = db.reminders.filter((item) => item.dealId === deal.id);
  const intervention = db.interventions.find((item) => item.dealId === deal.id) ?? null;
  const invoice = db.invoices.find((item) => item.dealId === deal.id) ?? null;
  return presentBadge({
    stage: deal.stage,
    badgeKey: deal.badgeKey,
    sentOn: quote?.sentAt ?? null,
    today,
    openedCount: quote?.openedCount ?? 0,
    j3Sent: reminders.some((item) => item.kind === "j3" && item.status === "sent"),
    j7Sent: reminders.some((item) => item.kind === "j7" && item.status === "sent"),
    scheduledOn: intervention?.scheduledOn ?? null,
    hasInvoice: Boolean(invoice),
    preferPlan: deal.preferPlan,
  });
}

export function boardCards(db: Database, today: string): BoardCard[] {
  return [...db.deals]
    .sort((a, b) => parseInt(a.id.slice(-12), 16) - parseInt(b.id.slice(-12), 16))
    .map((deal) => {
      const badge = badgeFor(db, deal, today);
      return {
        id: deal.id,
        stage: deal.stage,
        title: deal.title,
        subtitle: deal.subtitle,
        badge: badge.text,
        badgeTone: badge.tone,
      };
    });
}

export function weekDemandCount(db: Database, today: string): number {
  return demandsThisWeek(
    db.demands.map((demand) => demand.createdAt),
    today,
  );
}

export function dealView(db: Database, id: string, today: string): DealView | null {
  const deal = db.deals.find((item) => item.id === id);
  if (!deal) return null;
  const customer = db.customers.find((item) => item.id === deal.customerId);
  const demand = db.demands.find((item) => item.id === deal.demandId);
  const qualification = db.qualifications.find((item) => item.demandId === deal.demandId);
  if (!customer || !demand || !qualification) return null;
  const quote = db.quotes.find((item) => item.dealId === deal.id) ?? null;
  const lines = quote ? db.lines.filter((line) => line.quoteId === quote.id).sort((a, b) => a.position - b.position) : [];
  const badge = badgeFor(db, deal, today);
  return {
    deal,
    customer,
    demand,
    qualification,
    quote,
    lines,
    signature: quote ? (db.signatures.find((item) => item.quoteId === quote.id) ?? null) : null,
    invoice: db.invoices.find((item) => item.dealId === deal.id) ?? null,
    intervention: db.interventions.find((item) => item.dealId === deal.id) ?? null,
    activities: db.activities.filter((item) => item.dealId === deal.id).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    reminders: db.reminders.filter((item) => item.dealId === deal.id),
    totals: quote ? priceQuote(lines, quote.vatRate, quote.depositRate) : null,
    badge: badge.text,
    badgeTone: badge.tone,
  };
}

export function publicQuote(db: Database, token: string): PublicQuote | null {
  const quote = db.quotes.find((item) => item.publicToken === token);
  if (!quote || quote.status === "brouillon" || quote.status === "perdu") return null;
  const deal = db.deals.find((item) => item.id === quote.dealId);
  const customer = deal ? db.customers.find((item) => item.id === deal.customerId) : undefined;
  if (!deal || !customer) return null;
  const lines = db.lines.filter((line) => line.quoteId === quote.id).sort((a, b) => a.position - b.position);
  return {
    quote,
    lines,
    customerName: customer.name,
    subtitle: deal.subtitle,
    totals: priceQuote(lines, quote.vatRate, quote.depositRate),
    signature: db.signatures.find((item) => item.quoteId === quote.id) ?? null,
    invoice: db.invoices.find((item) => item.quoteId === quote.id) ?? null,
    intervention: db.interventions.find((item) => item.dealId === deal.id) ?? null,
    companyName: db.company.name,
  };
}

export function invoiceView(db: Database, token: string): InvoiceView | null {
  const invoice = db.invoices.find((item) => item.publicToken === token);
  if (!invoice) return null;
  const quote = db.quotes.find((item) => item.id === invoice.quoteId);
  const deal = db.deals.find((item) => item.id === invoice.dealId);
  if (!quote || !deal) return null;
  const lines = db.lines.filter((line) => line.quoteId === quote.id).sort((a, b) => a.position - b.position);
  return {
    invoice,
    customerName: deal.title,
    quoteNumber: quote.number,
    companyName: db.company.name,
    lines,
    totals: priceQuote(lines, quote.vatRate, quote.depositRate),
  };
}

export function interventionRows(db: Database): InterventionRow[] {
  return db.interventions
    .map((item) => {
      const deal = db.deals.find((entry) => entry.id === item.dealId);
      return {
        id: item.id,
        dealId: item.dealId,
        customerName: deal?.title ?? "Client",
        subtitle: deal?.subtitle ?? "",
        scheduledOn: item.scheduledOn,
        slotLabel: item.slotLabel,
        status: item.status,
      };
    })
    .sort((a, b) => a.scheduledOn.localeCompare(b.scheduledOn));
}

export function stageCounts(cards: BoardCard[]): Record<Stage, number> {
  return {
    nouvelle_demande: cards.filter((card) => card.stage === "nouvelle_demande").length,
    devis_a_valider: cards.filter((card) => card.stage === "devis_a_valider").length,
    devis_envoye: cards.filter((card) => card.stage === "devis_envoye").length,
    signe: cards.filter((card) => card.stage === "signe").length,
    perdu: cards.filter((card) => card.stage === "perdu").length,
  };
}
