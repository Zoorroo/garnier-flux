import type { Database } from "../domain/types";
import { DEMO_PASSWORD } from "../auth/demo-login";

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function nullable(value: string | null): string {
  return value === null ? "null" : quote(value);
}

function bool(value: boolean): string {
  return value ? "true" : "false";
}

function num(value: number): string {
  return String(value);
}

function json(value: unknown): string {
  return `${quote(JSON.stringify(value))}::jsonb`;
}

function rows(values: string[]): string {
  return values.map((value) => `  (${value})`).join(",\n");
}

export function renderSeedSql(db: Database): string {
  const company = db.company;
  const users = db.profiles
    .map((profile) => {
      const meta = [
        `'provider', 'email'`,
        `'providers', jsonb_build_array('email')`,
        `'role', ${quote(profile.role)}`,
        `'company_id', ${quote(profile.companyId)}`,
        `'full_name', ${quote(profile.fullName)}`,
        `'first_name', ${quote(profile.firstName)}`,
      ].join(", ");
      return `insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, email_change_token_current, recovery_token,
  is_sso_user, is_anonymous
) values (
  '00000000-0000-0000-0000-000000000000',
  ${quote(profile.id)},
  'authenticated',
  'authenticated',
  ${quote(profile.email)},
  extensions.crypt(${quote(DEMO_PASSWORD)}, extensions.gen_salt('bf')),
  now(),
  jsonb_build_object(${meta}),
  '{}'::jsonb,
  now(), now(),
  '', '', '', '', '',
  false, false
);

insert into auth.identities (
  id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
) values (
  ${quote(profile.id)},
  ${quote(profile.id)},
  ${quote(profile.id)},
  jsonb_build_object('sub', ${quote(profile.id)}, 'email', ${quote(profile.email)}),
  'email', now(), now(), now()
);`;
    })
    .join("\n\n");

  const customers = rows(
    db.customers.map((item) =>
      [quote(item.id), quote(item.companyId), quote(item.name), quote(item.email), quote(item.phone), quote(item.postalCode), quote(item.kind)].join(", "),
    ),
  );
  const demands = rows(
    db.demands.map((item) =>
      [
        quote(item.id),
        quote(item.companyId),
        quote(item.customerId),
        quote(item.source),
        nullable(item.workTypeHint),
        quote(item.description),
        quote(item.postalCode),
        bool(item.hasPhoto),
        nullable(item.photoName),
        quote(item.createdAt),
      ].join(", "),
    ),
  );
  const qualifications = rows(
    db.qualifications.map((item) =>
      [
        quote(item.id),
        quote(item.demandId),
        quote(item.workType),
        quote(item.urgency),
        bool(item.zoneCovered),
        quote(item.zoneLabel),
        json(item.missing),
        json(item.suggestedLines),
        quote(item.summary),
        quote(item.provider),
        num(item.confidence),
        quote(item.createdAt),
      ].join(", "),
    ),
  );
  const deals = rows(
    db.deals.map((item) =>
      [
        quote(item.id),
        quote(item.companyId),
        quote(item.customerId),
        quote(item.demandId),
        quote(item.ownerId),
        quote(item.title),
        quote(item.subtitle),
        quote(item.stage),
        nullable(item.badgeKey),
        nullable(item.lostReason),
        bool(item.preferPlan),
        quote(item.createdAt),
        quote(item.updatedAt),
      ].join(", "),
    ),
  );
  const catalog = rows(
    db.catalog.map((item) =>
      [quote(item.id), quote(item.companyId), quote(item.code), quote(item.label), quote(item.shortLabel), num(item.unitPriceCents)].join(", "),
    ),
  );
  const quotes = rows(
    db.quotes.map((item) =>
      [
        quote(item.id),
        quote(item.companyId),
        quote(item.dealId),
        quote(item.number),
        quote(item.status),
        quote(item.publicToken),
        num(item.vatRate),
        num(item.depositRate),
        nullable(item.sentAt),
        nullable(item.signedAt),
        num(item.openedCount),
        quote(item.createdAt),
      ].join(", "),
    ),
  );
  const lines = rows(
    db.lines.map((item) =>
      [quote(item.id), quote(item.quoteId), quote(item.label), num(item.quantity), num(item.unitPriceCents), num(item.position), quote(item.kind)].join(", "),
    ),
  );
  const signatures = rows(
    db.signatures.map((item) =>
      [quote(item.id), quote(item.quoteId), quote(item.signerName), bool(item.accepted), quote(item.signedAt), quote(item.ip), quote(item.userAgent)].join(", "),
    ),
  );
  const invoices = rows(
    db.invoices.map((item) =>
      [
        quote(item.id),
        quote(item.companyId),
        quote(item.quoteId),
        quote(item.dealId),
        quote(item.number),
        quote(item.kind),
        num(item.amountCents),
        quote(item.publicToken),
        quote(item.issuedAt),
      ].join(", "),
    ),
  );
  const interventions = rows(
    db.interventions.map((item) =>
      [quote(item.id), quote(item.companyId), quote(item.dealId), quote(item.scheduledOn), quote(item.slotLabel), quote(item.status), quote(item.note)].join(", "),
    ),
  );
  const activities = rows(
    db.activities.map((item) => [quote(item.id), quote(item.companyId), quote(item.dealId), quote(item.body), quote(item.createdAt)].join(", ")),
  );
  const reminders = rows(
    db.reminders.map((item) =>
      [quote(item.id), quote(item.quoteId), quote(item.dealId), quote(item.kind), quote(item.scheduledFor), quote(item.status), nullable(item.sentAt)].join(", "),
    ),
  );
  const emails = rows(
    db.emails.map((item) =>
      [
        quote(item.id),
        quote(item.companyId),
        nullable(item.dealId),
        quote(item.to),
        quote(item.subject),
        quote(item.text),
        quote(item.html),
        quote(item.delivery),
        quote(item.createdAt),
      ].join(", "),
    ),
  );

  return `-- Generated by npm run generate:seed. Do not edit by hand.
-- Password for every seeded mailbox: ${DEMO_PASSWORD}
-- Profiles are created by private.handle_new_user from raw_app_meta_data.

insert into public.companies (id, name, city, email, phone)
values (${quote(company.id)}, ${quote(company.name)}, ${quote(company.city)}, ${quote(company.email)}, ${quote(company.phone)});

${users}

insert into public.customers (id, company_id, name, email, phone, postal_code, kind) values
${customers};

insert into public.catalog_items (id, company_id, code, label, short_label, unit_price_cents) values
${catalog};

insert into public.demands (
  id, company_id, customer_id, source, work_type_hint, description, postal_code, has_photo, photo_name, created_at
) values
${demands};

insert into public.qualifications (
  id, demand_id, work_type, urgency, zone_covered, zone_label, missing, suggested_lines, summary, provider, confidence, created_at
) values
${qualifications};

insert into public.deals (
  id, company_id, customer_id, demand_id, owner_id, title, subtitle, stage, badge_key, lost_reason, prefer_plan, created_at, updated_at
) values
${deals};

insert into public.quotes (
  id, company_id, deal_id, number, status, public_token, vat_rate, deposit_rate, sent_at, signed_at, opened_count, created_at
) values
${quotes};

insert into public.quote_lines (id, quote_id, label, quantity, unit_price_cents, position, kind) values
${lines};

insert into public.signatures (id, quote_id, signer_name, accepted, signed_at, ip, user_agent) values
${signatures};

insert into public.invoices (
  id, company_id, quote_id, deal_id, number, kind, amount_cents, public_token, issued_at
) values
${invoices};

insert into public.interventions (id, company_id, deal_id, scheduled_on, slot_label, status, note) values
${interventions};

insert into public.activities (id, company_id, deal_id, body, created_at) values
${activities};

insert into public.reminders (id, quote_id, deal_id, kind, scheduled_for, status, sent_at) values
${reminders};

insert into public.emails (
  id, company_id, deal_id, to_address, subject, body_text, body_html, delivery, created_at
) values
${emails};
`;
}
