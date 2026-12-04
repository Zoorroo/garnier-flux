import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { IntakePlan, ReminderHit, SendPlan, SignaturePlan } from "../domain/pipeline";
import type { planLost, planPrepare } from "../domain/pipeline";
import { DomainError, type CatalogItem, type Customer, type Database, type MailMessage, type Profile, type Quote } from "../domain/types";
import { createAdminClient } from "../supabase/admin";
import { createClient } from "../supabase/server";
import type { Repository } from "./repository";
import { boardCards, dealView, interventionRows, invoiceView, publicQuote, weekDemandCount } from "./views";

type Row = Record<string, unknown>;
type Scope = "user" | "admin";

function text(row: Row, key: string): string {
  const value = row[key];
  if (typeof value !== "string") throw new Error(`Colonne ${key} absente.`);
  return value;
}

function nullableText(row: Row, key: string): string | null {
  const value = row[key];
  return typeof value === "string" ? value : null;
}

function num(row: Row, key: string): number {
  const value = row[key];
  if (typeof value === "number") return value;
  if (typeof value === "string" && value !== "" && !Number.isNaN(Number(value))) return Number(value);
  throw new Error(`Colonne ${key} absente.`);
}

function strings(row: Row, key: string): string[] {
  const value = row[key];
  return Array.isArray(value) ? value.map(String) : [];
}

function asRows(data: unknown): Row[] {
  return Array.isArray(data) ? (data as Row[]) : [];
}

async function readRows(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<Row[]> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return asRows(data);
}

async function writeRow(query: PromiseLike<{ error: { message: string } | null }>): Promise<void> {
  const { error } = await query;
  if (error) throw new Error(error.message);
}

function mapDatabase(tables: {
  company: Row[];
  profiles: Row[];
  customers: Row[];
  demands: Row[];
  qualifications: Row[];
  deals: Row[];
  catalog: Row[];
  quotes: Row[];
  lines: Row[];
  signatures: Row[];
  invoices: Row[];
  interventions: Row[];
  activities: Row[];
  reminders: Row[];
  emails: Row[];
}): Database {
  const companyRow = tables.company[0];
  if (!companyRow) throw new Error("Entreprise introuvable.");
  return {
    company: {
      id: text(companyRow, "id"),
      name: text(companyRow, "name"),
      city: text(companyRow, "city"),
      email: text(companyRow, "email"),
      phone: text(companyRow, "phone"),
    },
    profiles: tables.profiles.map((row) => ({
      id: text(row, "id"),
      companyId: text(row, "company_id"),
      email: text(row, "email"),
      fullName: text(row, "full_name"),
      firstName: text(row, "first_name"),
      role: "artisan",
    })),
    customers: tables.customers.map(mapCustomer),
    demands: tables.demands.map((row) => ({
      id: text(row, "id"),
      companyId: text(row, "company_id"),
      customerId: text(row, "customer_id"),
      source: text(row, "source") as Database["demands"][number]["source"],
      workTypeHint: nullableText(row, "work_type_hint") as Database["demands"][number]["workTypeHint"],
      description: text(row, "description"),
      postalCode: text(row, "postal_code"),
      hasPhoto: Boolean(row.has_photo),
      photoName: nullableText(row, "photo_name"),
      createdAt: text(row, "created_at"),
    })),
    qualifications: tables.qualifications.map((row) => ({
      id: text(row, "id"),
      demandId: text(row, "demand_id"),
      workType: text(row, "work_type") as Database["qualifications"][number]["workType"],
      urgency: text(row, "urgency") as Database["qualifications"][number]["urgency"],
      zoneCovered: Boolean(row.zone_covered),
      zoneLabel: text(row, "zone_label"),
      missing: strings(row, "missing"),
      suggestedLines: strings(row, "suggested_lines"),
      summary: text(row, "summary"),
      provider: text(row, "provider") as "rules" | "llm",
      confidence: num(row, "confidence"),
      createdAt: text(row, "created_at"),
    })),
    deals: tables.deals.map((row) => ({
      id: text(row, "id"),
      companyId: text(row, "company_id"),
      customerId: text(row, "customer_id"),
      demandId: text(row, "demand_id"),
      ownerId: text(row, "owner_id"),
      title: text(row, "title"),
      subtitle: text(row, "subtitle"),
      stage: text(row, "stage") as Database["deals"][number]["stage"],
      badgeKey: nullableText(row, "badge_key") as Database["deals"][number]["badgeKey"],
      lostReason: nullableText(row, "lost_reason"),
      preferPlan: Boolean(row.prefer_plan),
      createdAt: text(row, "created_at"),
      updatedAt: text(row, "updated_at"),
    })),
    catalog: tables.catalog.map(mapCatalog),
    quotes: tables.quotes.map(mapQuote),
    lines: tables.lines.map((row) => ({
      id: text(row, "id"),
      quoteId: text(row, "quote_id"),
      label: text(row, "label"),
      quantity: num(row, "quantity"),
      unitPriceCents: num(row, "unit_price_cents"),
      position: num(row, "position"),
      kind: "item" as const,
    })),
    signatures: tables.signatures.map((row) => ({
      id: text(row, "id"),
      quoteId: text(row, "quote_id"),
      signerName: text(row, "signer_name"),
      accepted: Boolean(row.accepted),
      signedAt: text(row, "signed_at"),
      ip: text(row, "ip"),
      userAgent: text(row, "user_agent"),
    })),
    invoices: tables.invoices.map((row) => ({
      id: text(row, "id"),
      companyId: text(row, "company_id"),
      quoteId: text(row, "quote_id"),
      dealId: text(row, "deal_id"),
      number: text(row, "number"),
      kind: "acompte" as const,
      amountCents: num(row, "amount_cents"),
      publicToken: text(row, "public_token"),
      issuedAt: text(row, "issued_at"),
    })),
    interventions: tables.interventions.map((row) => ({
      id: text(row, "id"),
      companyId: text(row, "company_id"),
      dealId: text(row, "deal_id"),
      scheduledOn: text(row, "scheduled_on"),
      slotLabel: text(row, "slot_label"),
      status: text(row, "status") as "planifie" | "termine",
      note: text(row, "note"),
    })),
    activities: tables.activities.map((row) => ({
      id: text(row, "id"),
      companyId: text(row, "company_id"),
      dealId: text(row, "deal_id"),
      body: text(row, "body"),
      createdAt: text(row, "created_at"),
    })),
    reminders: tables.reminders.map((row) => ({
      id: text(row, "id"),
      quoteId: text(row, "quote_id"),
      dealId: text(row, "deal_id"),
      kind: text(row, "kind") as "j3" | "j7",
      scheduledFor: text(row, "scheduled_for"),
      status: text(row, "status") as "pending" | "sent" | "cancelled",
      sentAt: nullableText(row, "sent_at"),
    })),
    emails: tables.emails.map(mapEmail),
  };
}

function mapCustomer(row: Row): Customer {
  return {
    id: text(row, "id"),
    companyId: text(row, "company_id"),
    name: text(row, "name"),
    email: text(row, "email"),
    phone: text(row, "phone"),
    postalCode: text(row, "postal_code"),
    kind: text(row, "kind") as Customer["kind"],
  };
}

function mapCatalog(row: Row): CatalogItem {
  return {
    id: text(row, "id"),
    companyId: text(row, "company_id"),
    code: text(row, "code"),
    label: text(row, "label"),
    shortLabel: text(row, "short_label"),
    unitPriceCents: num(row, "unit_price_cents"),
  };
}

function mapQuote(row: Row): Quote {
  return {
    id: text(row, "id"),
    companyId: text(row, "company_id"),
    dealId: text(row, "deal_id"),
    number: text(row, "number"),
    status: text(row, "status") as Quote["status"],
    publicToken: text(row, "public_token"),
    vatRate: num(row, "vat_rate"),
    depositRate: num(row, "deposit_rate"),
    sentAt: nullableText(row, "sent_at"),
    signedAt: nullableText(row, "signed_at"),
    openedCount: num(row, "opened_count"),
    createdAt: text(row, "created_at"),
  };
}

function mapEmail(row: Row): MailMessage {
  return {
    id: text(row, "id"),
    companyId: text(row, "company_id"),
    dealId: nullableText(row, "deal_id"),
    to: text(row, "to_address"),
    subject: text(row, "subject"),
    text: text(row, "body_text"),
    html: text(row, "body_html"),
    delivery: text(row, "delivery") as MailMessage["delivery"],
    createdAt: text(row, "created_at"),
  };
}

function mapProfile(row: Row): Profile {
  return {
    id: text(row, "id"),
    companyId: text(row, "company_id"),
    email: text(row, "email"),
    fullName: text(row, "full_name"),
    firstName: text(row, "first_name"),
    role: "artisan",
  };
}

async function clientFor(scope: Scope): Promise<SupabaseClient> {
  return scope === "admin" ? createAdminClient() : createClient();
}

async function load(scope: Scope): Promise<Database> {
  const supabase = await clientFor(scope);
  const [company, profiles, customers, demands, qualifications, deals, catalog, quotes, lines, signatures, invoices, interventions, activities, reminders, emails] =
    await Promise.all([
      readRows(supabase.from("companies").select("*")),
      readRows(supabase.from("profiles").select("*")),
      readRows(supabase.from("customers").select("*")),
      readRows(supabase.from("demands").select("*")),
      readRows(supabase.from("qualifications").select("*")),
      readRows(supabase.from("deals").select("*")),
      readRows(supabase.from("catalog_items").select("*")),
      readRows(supabase.from("quotes").select("*")),
      readRows(supabase.from("quote_lines").select("*")),
      readRows(supabase.from("signatures").select("*")),
      readRows(supabase.from("invoices").select("*")),
      readRows(supabase.from("interventions").select("*")),
      readRows(supabase.from("activities").select("*")),
      readRows(supabase.from("reminders").select("*")),
      readRows(supabase.from("emails").select("*")),
    ]);
  return mapDatabase({ company, profiles, customers, demands, qualifications, deals, catalog, quotes, lines, signatures, invoices, interventions, activities, reminders, emails });
}

function sequence(numbers: string[]): number {
  return numbers.reduce((max, value) => {
    const parsed = Number(value.split("-").at(-1));
    return Number.isFinite(parsed) ? Math.max(max, parsed) : max;
  }, 0) + 1;
}

function build(scope: Scope): Repository {
  return {
    async getCompany() {
      return (await load(scope)).company;
    },
    async listProfiles() {
      return (await load(scope)).profiles;
    },
    async getProfile(id) {
      const supabase = await clientFor(scope);
      const rows = await readRows(supabase.from("profiles").select("*").eq("id", id));
      return rows[0] ? mapProfile(rows[0]) : null;
    },
    async getBoard(today) {
      const db = await load(scope);
      return { cards: boardCards(db, today), weekCount: weekDemandCount(db, today) };
    },
    async getDeal(id, today) {
      return dealView(await load(scope), id, today);
    },
    async getPublicQuote(token) {
      return publicQuote(await load("admin"), token);
    },
    async getInvoice(token) {
      return invoiceView(await load("admin"), token);
    },
    async listInterventions() {
      return interventionRows(await load(scope));
    },
    async listCatalog() {
      const supabase = await clientFor(scope);
      return (await readRows(supabase.from("catalog_items").select("*"))).map(mapCatalog);
    },
    async listEmails() {
      const supabase = await clientFor(scope);
      return (await readRows(supabase.from("emails").select("*").order("created_at", { ascending: false }))).map(mapEmail);
    },
    async findCustomerByEmail(email) {
      const supabase = await clientFor(scope);
      const rows = await readRows(supabase.from("customers").select("*").eq("email", email.trim().toLowerCase()));
      return rows[0] ? mapCustomer(rows[0]) : null;
    },
    async nextQuoteSequence() {
      const rows = await readRows((await clientFor(scope)).from("quotes").select("number"));
      return sequence(rows.map((row) => text(row, "number")));
    },
    async nextInvoiceSequence() {
      const rows = await readRows((await clientFor(scope)).from("invoices").select("number"));
      return sequence(rows.map((row) => text(row, "number")));
    },
    async saveIntake(plan) {
      const supabase = await clientFor(scope);
      if (plan.customer) {
        await writeRow(supabase.from("customers").insert(customerRow(plan.customer)));
      }
      await writeRow(supabase.from("demands").insert(demandRow(plan.demand)));
      await writeRow(supabase.from("qualifications").insert(qualificationRow(plan.qualification)));
      await writeRow(supabase.from("deals").insert(dealRow(plan.deal)));
      if (plan.quote) await writeRow(supabase.from("quotes").insert(quoteRow(plan.quote)));
      if (plan.lines.length > 0) await writeRow(supabase.from("quote_lines").insert(plan.lines.map(lineRow)));
      await writeRow(supabase.from("activities").insert(plan.activities.map(activityRow)));
    },
    async saveSend(plan, delivery) {
      const supabase = await clientFor(scope);
      await writeRow(supabase.from("quotes").update(quoteRow(plan.quote)).eq("id", plan.quote.id));
      await writeRow(supabase.from("deals").update(dealRow(plan.deal)).eq("id", plan.deal.id));
      await writeRow(supabase.from("quote_lines").delete().eq("quote_id", plan.quote.id));
      if (plan.lines.length > 0) await writeRow(supabase.from("quote_lines").insert(plan.lines.map(lineRow)));
      await writeRow(supabase.from("reminders").insert(plan.reminders.map(reminderRow)));
      await writeRow(supabase.from("activities").insert(activityRow(plan.activity)));
      await writeRow(supabase.from("emails").insert(emailRow(plan.activity.id, plan.deal.companyId, plan.deal.id, plan.mail, delivery, plan.activity.createdAt)));
    },
    async saveSignature(plan, delivery) {
      const supabase = await clientFor("admin");
      await writeRow(supabase.from("quotes").update(quoteRow(plan.quote)).eq("id", plan.quote.id));
      await writeRow(supabase.from("deals").update(dealRow(plan.deal)).eq("id", plan.deal.id));
      for (const reminder of plan.reminders) {
        await writeRow(supabase.from("reminders").update(reminderRow(reminder)).eq("id", reminder.id));
      }
      await writeRow(
        supabase.from("signatures").insert({
          id: plan.signature.id,
          quote_id: plan.signature.quoteId,
          signer_name: plan.signature.signerName,
          accepted: plan.signature.accepted,
          signed_at: plan.signature.signedAt,
          ip: plan.signature.ip,
          user_agent: plan.signature.userAgent,
        }),
      );
      await writeRow(
        supabase.from("invoices").insert({
          id: plan.invoice.id,
          company_id: plan.invoice.companyId,
          quote_id: plan.invoice.quoteId,
          deal_id: plan.invoice.dealId,
          number: plan.invoice.number,
          kind: plan.invoice.kind,
          amount_cents: plan.invoice.amountCents,
          public_token: plan.invoice.publicToken,
          issued_at: plan.invoice.issuedAt,
        }),
      );
      await writeRow(
        supabase.from("interventions").insert({
          id: plan.intervention.id,
          company_id: plan.intervention.companyId,
          deal_id: plan.intervention.dealId,
          scheduled_on: plan.intervention.scheduledOn,
          slot_label: plan.intervention.slotLabel,
          status: plan.intervention.status,
          note: plan.intervention.note,
        }),
      );
      await writeRow(supabase.from("activities").insert(plan.activities.map(activityRow)));
      const activity = plan.activities[0];
      if (activity) {
        await writeRow(supabase.from("emails").insert(emailRow(activity.id, plan.deal.companyId, plan.deal.id, plan.mail, delivery, plan.signature.signedAt)));
      }
    },
    async saveLost(result) {
      const supabase = await clientFor(scope);
      await writeRow(supabase.from("deals").update(dealRow(result.deal)).eq("id", result.deal.id));
      if (result.quote) await writeRow(supabase.from("quotes").update({ status: result.quote.status }).eq("id", result.quote.id));
      for (const reminder of result.reminders) {
        await writeRow(supabase.from("reminders").update({ status: reminder.status }).eq("id", reminder.id));
      }
      await writeRow(supabase.from("activities").insert(activityRow(result.activity)));
    },
    async savePrepare(result) {
      const supabase = await clientFor(scope);
      await writeRow(supabase.from("deals").update(dealRow(result.deal)).eq("id", result.deal.id));
      await writeRow(supabase.from("quotes").insert(quoteRow(result.quote)));
      await writeRow(supabase.from("quote_lines").insert(result.lines.map(lineRow)));
      await writeRow(supabase.from("activities").insert(activityRow(result.activity)));
    },
    async saveReminders(hits, delivery) {
      if (hits.length === 0) return;
      const supabase = await clientFor("admin");
      for (const hit of hits) {
        await writeRow(supabase.from("reminders").update(reminderRow(hit.reminder)).eq("id", hit.reminder.id));
        await writeRow(supabase.from("activities").insert(activityRow(hit.activity)));
        await writeRow(
          supabase.from("emails").insert(emailRow(hit.activity.id, hit.activity.companyId, hit.activity.dealId, hit.mail, delivery, hit.activity.createdAt)),
        );
      }
    },
    async listReminderCandidates() {
      const db = await load("admin");
      return db.quotes
        .filter((quote) => quote.status === "envoye" && quote.sentAt)
        .map((quote) => {
          const deal = db.deals.find((item) => item.id === quote.dealId);
          const customer = deal ? db.customers.find((item) => item.id === deal.customerId) : undefined;
          if (!customer) return null;
          return { quote, customer, reminders: db.reminders.filter((item) => item.quoteId === quote.id) };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
    },
    async recordOpen(token) {
      const supabase = await clientFor("admin");
      const rows = await readRows(supabase.from("quotes").select("*").eq("public_token", token));
      const quote = rows[0] ? mapQuote(rows[0]) : null;
      if (!quote || quote.status !== "envoye") return;
      await writeRow(supabase.from("quotes").update({ opened_count: quote.openedCount + 1 }).eq("id", quote.id));
    },
    async resetDemo() {
      throw new DomainError("La réinitialisation est réservée au mode démo.");
    },
  };
}

function customerRow(item: Customer) {
  return {
    id: item.id,
    company_id: item.companyId,
    name: item.name,
    email: item.email,
    phone: item.phone,
    postal_code: item.postalCode,
    kind: item.kind,
  };
}

function demandRow(item: IntakePlan["demand"]) {
  return {
    id: item.id,
    company_id: item.companyId,
    customer_id: item.customerId,
    source: item.source,
    work_type_hint: item.workTypeHint,
    description: item.description,
    postal_code: item.postalCode,
    has_photo: item.hasPhoto,
    photo_name: item.photoName,
    created_at: item.createdAt,
  };
}

function qualificationRow(item: IntakePlan["qualification"]) {
  return {
    id: item.id,
    demand_id: item.demandId,
    work_type: item.workType,
    urgency: item.urgency,
    zone_covered: item.zoneCovered,
    zone_label: item.zoneLabel,
    missing: item.missing,
    suggested_lines: item.suggestedLines,
    summary: item.summary,
    provider: item.provider,
    confidence: item.confidence,
    created_at: item.createdAt,
  };
}

function dealRow(item: Database["deals"][number]) {
  return {
    id: item.id,
    company_id: item.companyId,
    customer_id: item.customerId,
    demand_id: item.demandId,
    owner_id: item.ownerId,
    title: item.title,
    subtitle: item.subtitle,
    stage: item.stage,
    badge_key: item.badgeKey,
    lost_reason: item.lostReason,
    prefer_plan: item.preferPlan,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  };
}

function quoteRow(item: Quote) {
  return {
    id: item.id,
    company_id: item.companyId,
    deal_id: item.dealId,
    number: item.number,
    status: item.status,
    public_token: item.publicToken,
    vat_rate: item.vatRate,
    deposit_rate: item.depositRate,
    sent_at: item.sentAt,
    signed_at: item.signedAt,
    opened_count: item.openedCount,
    created_at: item.createdAt,
  };
}

function lineRow(item: Database["lines"][number]) {
  return {
    id: item.id,
    quote_id: item.quoteId,
    label: item.label,
    quantity: item.quantity,
    unit_price_cents: item.unitPriceCents,
    position: item.position,
    kind: item.kind,
  };
}

function reminderRow(item: Database["reminders"][number]) {
  return {
    id: item.id,
    quote_id: item.quoteId,
    deal_id: item.dealId,
    kind: item.kind,
    scheduled_for: item.scheduledFor,
    status: item.status,
    sent_at: item.sentAt,
  };
}

function activityRow(item: Database["activities"][number]) {
  return { id: item.id, company_id: item.companyId, deal_id: item.dealId, body: item.body, created_at: item.createdAt };
}

function emailRow(id: string, companyId: string, dealId: string | null, mail: { to: string; subject: string; text: string; html: string }, delivery: "log" | "resend", createdAt: string) {
  return {
    id,
    company_id: companyId,
    deal_id: dealId,
    to_address: mail.to,
    subject: mail.subject,
    body_text: mail.text,
    body_html: mail.html,
    delivery,
    created_at: createdAt,
  };
}

export const supabaseRepository = build("user");
export const supabaseServiceRepository = build("admin");

export type { planLost, planPrepare, SendPlan, SignaturePlan, ReminderHit };
