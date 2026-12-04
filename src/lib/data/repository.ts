import "server-only";
import type { CatalogItem, Company, Customer, MailMessage, Profile, Quote, Reminder } from "../domain/types";
import type { IntakePlan, ReminderHit, SendPlan, SignaturePlan } from "../domain/pipeline";
import type { planLost, planPrepare } from "../domain/pipeline";
import { isDemoMode } from "../demo";
import type { BoardCard, DealView, InterventionRow, InvoiceView, PublicQuote } from "./views";
import { demoRepository } from "./demo-repository";
import { supabaseRepository, supabaseServiceRepository } from "./supabase-repository";

export type ReminderCandidate = {
  quote: Quote;
  customer: Customer;
  reminders: Reminder[];
};

export type Repository = {
  getCompany(): Promise<Company>;
  listProfiles(): Promise<Profile[]>;
  getProfile(id: string): Promise<Profile | null>;
  getBoard(today: string): Promise<{ cards: BoardCard[]; weekCount: number }>;
  getDeal(id: string, today: string): Promise<DealView | null>;
  getPublicQuote(token: string): Promise<PublicQuote | null>;
  getInvoice(token: string): Promise<InvoiceView | null>;
  listInterventions(): Promise<InterventionRow[]>;
  listCatalog(): Promise<CatalogItem[]>;
  listEmails(): Promise<MailMessage[]>;
  findCustomerByEmail(email: string): Promise<Customer | null>;
  nextQuoteSequence(): Promise<number>;
  nextInvoiceSequence(): Promise<number>;
  saveIntake(plan: IntakePlan): Promise<void>;
  saveSend(plan: SendPlan, delivery: "log" | "resend"): Promise<void>;
  saveSignature(plan: SignaturePlan, delivery: "log" | "resend"): Promise<void>;
  saveLost(result: ReturnType<typeof planLost>): Promise<void>;
  savePrepare(result: ReturnType<typeof planPrepare>): Promise<void>;
  saveReminders(hits: ReminderHit[], delivery: "log" | "resend"): Promise<void>;
  listReminderCandidates(): Promise<ReminderCandidate[]>;
  recordOpen(token: string): Promise<void>;
  resetDemo(): Promise<void>;
};

export function getRepository(): Repository {
  return isDemoMode() ? demoRepository : supabaseRepository;
}

/** Public signing links, webhooks and cron. Demo mode uses the same file store. */
export function getServiceRepository(): Repository {
  return isDemoMode() ? demoRepository : supabaseServiceRepository;
}
