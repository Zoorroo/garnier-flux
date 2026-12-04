import "server-only";
import { randomUUID } from "node:crypto";
import { getRepository, getServiceRepository } from "../lib/data/repository";
import { appNowIso, appOrigin, appToday } from "../lib/demo";
import { planIntake, planLost, planPrepare, planReminders, planSend, planSignature, applyQuantities } from "../lib/domain/pipeline";
import { qualifyDemand } from "../lib/domain/qualify";
import { DomainError, type DemandSource, type Profile } from "../lib/domain/types";
import { deliverMail } from "../lib/mail";
import type { DemandInput } from "../lib/validation/schemas";

function ids(count: number): string[] {
  return Array.from({ length: count }, () => randomUUID());
}

export async function ingestDemand(input: DemandInput, source: DemandSource, owner?: Profile): Promise<string> {
  const repo = owner ? getRepository() : getServiceRepository();
  const company = await repo.getCompany();
  const profiles = await repo.listProfiles();
  const actor = owner ?? profiles[0];
  if (!actor) throw new DomainError("Aucun artisan n'est configuré.");
  const existing = await repo.findCustomerByEmail(input.email);
  const catalog = await repo.listCatalog();
  const qualification = await qualifyDemand(
    {
      workTypeHint: input.workType,
      description: input.description,
      postalCode: input.postalCode,
      hasPhoto: input.hasPhoto,
    },
    catalog,
  );
  const sequence = await repo.nextQuoteSequence();
  const plan = planIntake({
    companyId: company.id,
    ownerId: actor.id,
    existingCustomer: existing,
    input: {
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      postalCode: input.postalCode,
      description: input.description,
      workTypeHint: input.workType,
      hasPhoto: input.hasPhoto,
      photoName: input.photoName,
      source,
    },
    qualification,
    catalog,
    ids: {
      customerId: randomUUID(),
      demandId: randomUUID(),
      qualificationId: randomUUID(),
      dealId: randomUUID(),
      quoteId: randomUUID(),
      lineIds: ids(8),
      activityIds: ids(3),
      now: appNowIso(),
      sequence,
    },
  });
  await repo.saveIntake(plan);
  return plan.deal.id;
}

export async function prepareDeal(user: Profile, dealId: string): Promise<void> {
  const repo = getRepository();
  const view = await repo.getDeal(dealId, appToday());
  if (!view || view.deal.companyId !== user.companyId) throw new DomainError("Affaire introuvable.");
  const sequence = await repo.nextQuoteSequence();
  const plan = planPrepare({
    deal: view.deal,
    qualification: view.qualification,
    catalog: await repo.listCatalog(),
    kind: view.customer.kind,
    now: appNowIso(),
    sequence,
    ids: { quoteId: randomUUID(), lineIds: ids(8), activityId: randomUUID() },
  });
  await repo.savePrepare(plan);
}

export async function sendDeal(user: Profile, dealId: string, quantities: Record<string, number>): Promise<void> {
  const repo = getRepository();
  const view = await repo.getDeal(dealId, appToday());
  if (!view || !view.quote || view.deal.companyId !== user.companyId) throw new DomainError("Devis introuvable.");
  const lines = applyQuantities(view.lines, quantities);
  const plan = planSend({
    deal: view.deal,
    quote: view.quote,
    lines,
    customer: view.customer,
    today: appToday(),
    now: appNowIso(),
    actorName: user.firstName,
    appUrl: appOrigin(),
    activityId: randomUUID(),
    reminderIds: { j3: randomUUID(), j7: randomUUID() },
  });
  const delivery = await deliverMail(plan.mail);
  await repo.saveSend(plan, delivery);
}

export async function loseDeal(user: Profile, dealId: string, reason: string): Promise<void> {
  const repo = getRepository();
  const view = await repo.getDeal(dealId, appToday());
  if (!view || view.deal.companyId !== user.companyId) throw new DomainError("Affaire introuvable.");
  const plan = planLost({
    deal: view.deal,
    quote: view.quote,
    reminders: view.reminders,
    reason,
    now: appNowIso(),
    actorName: user.firstName,
    activityId: randomUUID(),
  });
  await repo.saveLost(plan);
}

export async function signDeal(token: string, signerName: string, accepted: boolean, ip: string, userAgent: string): Promise<void> {
  const repo = getServiceRepository();
  const view = await repo.getPublicQuote(token);
  if (!view) throw new DomainError("Ce devis n'est pas disponible.");
  const full = await repo.getDeal(view.quote.dealId, appToday());
  if (!full) throw new DomainError("Affaire introuvable.");
  const plan = planSignature({
    deal: full.deal,
    quote: view.quote,
    lines: view.lines,
    customer: full.customer,
    reminders: full.reminders,
    signerName,
    accepted,
    ip,
    userAgent,
    today: appToday(),
    now: appNowIso(),
    appUrl: appOrigin(),
    invoiceSequence: await repo.nextInvoiceSequence(),
    ids: {
      signature: randomUUID(),
      invoice: randomUUID(),
      intervention: randomUUID(),
      activities: ids(3),
    },
  });
  const delivery = await deliverMail(plan.mail);
  await repo.saveSignature(plan, delivery);
}

export async function runDueReminders(): Promise<number> {
  const repo = getServiceRepository();
  const candidates = await repo.listReminderCandidates();
  const hits = planReminders({
    today: appToday(),
    now: appNowIso(),
    appUrl: appOrigin(),
    items: candidates.map((item) => ({ ...item, activityId: randomUUID() })),
  }).map((hit) => ({ ...hit, activity: { ...hit.activity, id: randomUUID() } }));
  for (const hit of hits) {
    const delivery = await deliverMail(hit.mail);
    await repo.saveReminders([hit], delivery);
  }
  return hits.length;
}
