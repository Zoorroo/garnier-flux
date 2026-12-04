import "server-only";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { io } from "next/cache";
import type { Database } from "../domain/types";
import type { Repository } from "./repository";
import { createSeed } from "./seed";
import { boardCards, dealView, interventionRows, invoiceView, publicQuote, weekDemandCount } from "./views";

const filePath = path.join(process.cwd(), ".data", "demo-db.json");

let memory: Database | null = null;
let chain: Promise<void> = Promise.resolve();

async function read(): Promise<Database> {
  await io();
  if (memory) return memory;
  try {
    memory = JSON.parse(readFileSync(filePath, "utf8")) as Database;
  } catch {
    memory = createSeed();
  }
  return memory;
}

function write(db: Database) {
  memory = db;
  mkdirSync(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.tmp`;
  writeFileSync(temporary, JSON.stringify(db));
  renameSync(temporary, filePath);
}

async function update(mutator: (db: Database) => Database): Promise<void> {
  const run = chain.then(async () => {
    const current = await read();
    write(mutator(structuredClone(current)));
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  await run;
}

function replaceById<T extends { id: string }>(rows: T[], next: T): T[] {
  return rows.map((row) => (row.id === next.id ? next : row));
}

export const demoRepository: Repository = {
  async getCompany() {
    return (await read()).company;
  },
  async listProfiles() {
    return (await read()).profiles;
  },
  async getProfile(id) {
    return (await read()).profiles.find((profile) => profile.id === id) ?? null;
  },
  async getBoard(today) {
    const db = await read();
    return { cards: boardCards(db, today), weekCount: weekDemandCount(db, today) };
  },
  async getDeal(id, today) {
    return dealView(await read(), id, today);
  },
  async getPublicQuote(token) {
    return publicQuote(await read(), token);
  },
  async getInvoice(token) {
    return invoiceView(await read(), token);
  },
  async listInterventions() {
    return interventionRows(await read());
  },
  async listCatalog() {
    return (await read()).catalog;
  },
  async listEmails() {
    return (await read()).emails;
  },
  async findCustomerByEmail(email) {
    const needle = email.trim().toLowerCase();
    return (await read()).customers.find((customer) => customer.email === needle) ?? null;
  },
  async nextQuoteSequence() {
    return nextSequence((await read()).quotes.map((quote) => quote.number));
  },
  async nextInvoiceSequence() {
    return nextSequence((await read()).invoices.map((invoice) => invoice.number));
  },
  async saveIntake(plan) {
    await update((db) => ({
      ...db,
      customers: plan.customer ? [...db.customers, plan.customer] : db.customers,
      demands: [...db.demands, plan.demand],
      qualifications: [...db.qualifications, plan.qualification],
      deals: [...db.deals, plan.deal],
      quotes: plan.quote ? [...db.quotes, plan.quote] : db.quotes,
      lines: [...db.lines, ...plan.lines],
      activities: [...plan.activities, ...db.activities],
    }));
  },
  async saveSend(plan, delivery) {
    await update((db) => ({
      ...db,
      quotes: replaceById(db.quotes, plan.quote),
      deals: replaceById(db.deals, plan.deal),
      lines: [...db.lines.filter((line) => line.quoteId !== plan.quote.id), ...plan.lines],
      reminders: [...db.reminders, ...plan.reminders],
      activities: [plan.activity, ...db.activities],
      emails: [
        {
          id: plan.activity.id,
          companyId: plan.deal.companyId,
          dealId: plan.deal.id,
          to: plan.mail.to,
          subject: plan.mail.subject,
          text: plan.mail.text,
          html: plan.mail.html,
          delivery,
          createdAt: plan.activity.createdAt,
        },
        ...db.emails,
      ],
    }));
  },
  async saveSignature(plan, delivery) {
    await update((db) => ({
      ...db,
      quotes: replaceById(db.quotes, plan.quote),
      deals: replaceById(db.deals, plan.deal),
      reminders: db.reminders.map((reminder) => plan.reminders.find((next) => next.id === reminder.id) ?? reminder),
      signatures: [...db.signatures, plan.signature],
      invoices: [...db.invoices, plan.invoice],
      interventions: [...db.interventions, plan.intervention],
      activities: [...plan.activities, ...db.activities],
      emails: [
        {
          id: plan.activities[0]?.id ?? plan.invoice.id,
          companyId: plan.deal.companyId,
          dealId: plan.deal.id,
          to: plan.mail.to,
          subject: plan.mail.subject,
          text: plan.mail.text,
          html: plan.mail.html,
          delivery,
          createdAt: plan.signature.signedAt,
        },
        ...db.emails,
      ],
    }));
  },
  async saveLost(result) {
    await update((db) => ({
      ...db,
      deals: replaceById(db.deals, result.deal),
      quotes: result.quote ? replaceById(db.quotes, result.quote) : db.quotes,
      reminders: db.reminders.map((reminder) => result.reminders.find((next) => next.id === reminder.id) ?? reminder),
      activities: [result.activity, ...db.activities],
    }));
  },
  async savePrepare(result) {
    await update((db) => ({
      ...db,
      deals: replaceById(db.deals, result.deal),
      quotes: [...db.quotes, result.quote],
      lines: [...db.lines, ...result.lines],
      activities: [result.activity, ...db.activities],
    }));
  },
  async saveReminders(hits, delivery) {
    if (hits.length === 0) return;
    await update((db) => ({
      ...db,
      reminders: db.reminders.map((reminder) => hits.find((hit) => hit.reminder.id === reminder.id)?.reminder ?? reminder),
      activities: [...hits.map((hit) => hit.activity), ...db.activities],
      emails: [
        ...hits.map((hit) => ({
          id: hit.activity.id,
          companyId: hit.activity.companyId,
          dealId: hit.activity.dealId,
          to: hit.mail.to,
          subject: hit.mail.subject,
          text: hit.mail.text,
          html: hit.mail.html,
          delivery,
          createdAt: hit.activity.createdAt,
        })),
        ...db.emails,
      ],
    }));
  },
  async listReminderCandidates() {
    const db = await read();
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
    await update((db) => ({
      ...db,
      quotes: db.quotes.map((quote) =>
        quote.publicToken === token && quote.status === "envoye" ? { ...quote, openedCount: quote.openedCount + 1 } : quote,
      ),
    }));
  },
  async resetDemo() {
    const run = chain.then(async () => {
      await io();
      write(createSeed());
    });
    chain = run.then(
      () => undefined,
      () => undefined,
    );
    await run;
  },
};

function nextSequence(numbers: string[]): number {
  return numbers.reduce((max, value) => {
    const parsed = Number(value.split("-").at(-1));
    return Number.isFinite(parsed) ? Math.max(max, parsed) : max;
  }, 0) + 1;
}
