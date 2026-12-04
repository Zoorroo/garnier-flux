-- Garnier Flux schema.
-- Authorization lives in public.profiles, copied from raw_app_meta_data.
-- The public signing link is not an anon policy: the Next.js server reads one
-- quote with the secret key. anon has no grants on these tables.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role, supabase_auth_admin;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  email text not null,
  phone text not null,
  constraint companies_name_not_blank check (length(btrim(name)) > 0)
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete restrict,
  email text not null,
  full_name text not null,
  first_name text not null,
  role text not null,
  constraint profiles_email_unique unique (email),
  constraint profiles_role_check check (role = 'artisan')
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  name text not null,
  email text not null,
  phone text not null,
  postal_code text not null,
  kind text not null,
  constraint customers_kind_check check (kind in ('particulier', 'pro', 'syndic')),
  constraint customers_postal_check check (postal_code ~ '^\d{5}$'),
  constraint customers_email_company_unique unique (company_id, email)
);

create table public.demands (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  customer_id uuid not null references public.customers (id) on delete restrict,
  source text not null,
  work_type_hint text,
  description text not null,
  postal_code text not null,
  has_photo boolean not null default false,
  photo_name text,
  created_at timestamptz not null default now(),
  constraint demands_source_check check (source in ('formulaire', 'telephone', 'email', 'webhook')),
  constraint demands_work_type_check check (
    work_type_hint is null or work_type_hint in (
      'fuite', 'chauffe_eau', 'salle_de_bain', 'chaudiere', 'wc', 'colonne', 'adoucisseur', 'autre'
    )
  )
);

create table public.qualifications (
  id uuid primary key default gen_random_uuid(),
  demand_id uuid not null unique references public.demands (id) on delete cascade,
  work_type text not null,
  urgency text not null,
  zone_covered boolean not null,
  zone_label text not null,
  missing jsonb not null default '[]'::jsonb,
  suggested_lines jsonb not null default '[]'::jsonb,
  summary text not null,
  provider text not null,
  confidence numeric(3, 2) not null,
  created_at timestamptz not null default now(),
  constraint qualifications_work_type_check check (
    work_type in ('fuite', 'chauffe_eau', 'salle_de_bain', 'chaudiere', 'wc', 'colonne', 'adoucisseur', 'autre')
  ),
  constraint qualifications_urgency_check check (urgency in ('urgent', 'sous_7_jours', 'planifie')),
  constraint qualifications_provider_check check (provider in ('rules', 'llm')),
  constraint qualifications_confidence_check check (confidence >= 0 and confidence <= 1)
);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  customer_id uuid not null references public.customers (id) on delete restrict,
  demand_id uuid not null unique references public.demands (id) on delete restrict,
  owner_id uuid not null references public.profiles (id) on delete restrict,
  title text not null,
  subtitle text not null,
  stage text not null,
  badge_key text,
  lost_reason text,
  prefer_plan boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint deals_stage_check check (stage in ('nouvelle_demande', 'devis_a_valider', 'devis_envoye', 'signe', 'perdu')),
  constraint deals_badge_check check (badge_key is null or badge_key in ('qualifiee', 'photo_manquante', 'a_rappeler', 'telephone'))
);

create table public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  code text not null,
  label text not null,
  short_label text not null,
  unit_price_cents integer not null,
  constraint catalog_code_unique unique (company_id, code),
  constraint catalog_price_nonnegative check (unit_price_cents >= 0)
);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  deal_id uuid not null unique references public.deals (id) on delete cascade,
  number text not null,
  status text not null,
  public_token text not null,
  vat_rate numeric(4, 3) not null,
  deposit_rate numeric(4, 3) not null,
  sent_at timestamptz,
  signed_at timestamptz,
  opened_count integer not null default 0,
  created_at timestamptz not null default now(),
  constraint quotes_number_unique unique (company_id, number),
  constraint quotes_token_unique unique (public_token),
  constraint quotes_token_shape check (public_token ~ '^devis-[A-Za-z0-9]{12,80}$'),
  constraint quotes_status_check check (status in ('brouillon', 'envoye', 'signe', 'perdu')),
  constraint quotes_opened_nonnegative check (opened_count >= 0),
  constraint quotes_rates_check check (vat_rate >= 0 and vat_rate <= 1 and deposit_rate >= 0 and deposit_rate <= 1)
);

create table public.quote_lines (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  label text not null,
  quantity numeric(8, 2) not null,
  unit_price_cents integer not null,
  position integer not null,
  kind text not null default 'item',
  constraint quote_lines_quantity_check check (quantity > 0),
  constraint quote_lines_price_check check (unit_price_cents >= 0),
  constraint quote_lines_kind_check check (kind = 'item')
);

create table public.signatures (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null unique references public.quotes (id) on delete cascade,
  signer_name text not null,
  accepted boolean not null,
  signed_at timestamptz not null,
  ip text not null,
  user_agent text not null,
  constraint signatures_accepted_check check (accepted)
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  quote_id uuid not null unique references public.quotes (id) on delete cascade,
  deal_id uuid not null references public.deals (id) on delete cascade,
  number text not null,
  kind text not null,
  amount_cents integer not null,
  public_token text not null,
  issued_at timestamptz not null,
  constraint invoices_number_unique unique (company_id, number),
  constraint invoices_token_unique unique (public_token),
  constraint invoices_token_shape check (public_token ~ '^fac-[A-Za-z0-9]{12,80}$'),
  constraint invoices_kind_check check (kind = 'acompte'),
  constraint invoices_amount_check check (amount_cents >= 0)
);

create table public.interventions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  deal_id uuid not null unique references public.deals (id) on delete cascade,
  scheduled_on date not null,
  slot_label text not null,
  status text not null,
  note text not null default '',
  constraint interventions_status_check check (status in ('planifie', 'termine'))
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  deal_id uuid not null references public.deals (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  deal_id uuid not null references public.deals (id) on delete cascade,
  kind text not null,
  scheduled_for date not null,
  status text not null,
  sent_at timestamptz,
  constraint reminders_kind_unique unique (quote_id, kind),
  constraint reminders_kind_check check (kind in ('j3', 'j7')),
  constraint reminders_status_check check (status in ('pending', 'sent', 'cancelled'))
);

create table public.emails (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  deal_id uuid references public.deals (id) on delete set null,
  to_address text not null,
  subject text not null,
  body_text text not null,
  body_html text not null,
  delivery text not null,
  created_at timestamptz not null default now(),
  constraint emails_delivery_check check (delivery in ('log', 'resend'))
);

create index customers_company_id_idx on public.customers (company_id);
create index demands_company_id_idx on public.demands (company_id);
create index demands_customer_id_idx on public.demands (customer_id);
create index deals_company_stage_idx on public.deals (company_id, stage);
create index deals_customer_id_idx on public.deals (customer_id);
create index quotes_company_id_idx on public.quotes (company_id);
create index quote_lines_quote_id_idx on public.quote_lines (quote_id);
create index activities_deal_id_idx on public.activities (deal_id, created_at desc);
create index reminders_status_idx on public.reminders (status, scheduled_for);
create index emails_company_id_idx on public.emails (company_id, created_at desc);
create index interventions_scheduled_idx on public.interventions (scheduled_on);

-- ---------------------------------------------------------------------------
-- Identity helpers. security definer so policies can read profiles without
-- recursing through profiles RLS. Each function only returns the caller's row.
-- ---------------------------------------------------------------------------

create or replace function private.current_company_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.company_id from public.profiles p where p.id = (select auth.uid())
$$;

create or replace function private.is_artisan()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'artisan'
  )
$$;

revoke all on function private.current_company_id() from public, anon;
revoke all on function private.is_artisan() from public, anon;
grant execute on function private.current_company_id() to authenticated, service_role;
grant execute on function private.is_artisan() to authenticated, service_role;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, company_id, email, full_name, first_name, role)
  values (
    new.id,
    (new.raw_app_meta_data ->> 'company_id')::uuid,
    new.email,
    coalesce(new.raw_app_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_app_meta_data ->> 'first_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_app_meta_data ->> 'role', 'artisan')
  );
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;
grant execute on function private.handle_new_user() to supabase_auth_admin;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

revoke all on table
  public.companies,
  public.profiles,
  public.customers,
  public.demands,
  public.qualifications,
  public.deals,
  public.catalog_items,
  public.quotes,
  public.quote_lines,
  public.signatures,
  public.invoices,
  public.interventions,
  public.activities,
  public.reminders,
  public.emails
from public, anon;

grant select on table public.companies, public.profiles to authenticated;
grant select, insert, update, delete on table
  public.customers,
  public.demands,
  public.qualifications,
  public.deals,
  public.catalog_items,
  public.quotes,
  public.quote_lines,
  public.signatures,
  public.invoices,
  public.interventions,
  public.activities,
  public.reminders,
  public.emails
to authenticated;

alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.demands enable row level security;
alter table public.qualifications enable row level security;
alter table public.deals enable row level security;
alter table public.catalog_items enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_lines enable row level security;
alter table public.signatures enable row level security;
alter table public.invoices enable row level security;
alter table public.interventions enable row level security;
alter table public.activities enable row level security;
alter table public.reminders enable row level security;
alter table public.emails enable row level security;

alter table public.companies force row level security;
alter table public.profiles force row level security;
alter table public.customers force row level security;
alter table public.demands force row level security;
alter table public.qualifications force row level security;
alter table public.deals force row level security;
alter table public.catalog_items force row level security;
alter table public.quotes force row level security;
alter table public.quote_lines force row level security;
alter table public.signatures force row level security;
alter table public.invoices force row level security;
alter table public.interventions force row level security;
alter table public.activities force row level security;
alter table public.reminders force row level security;
alter table public.emails force row level security;

-- ---------------------------------------------------------------------------
-- Policies. One company, artisans only. Public tokens use the secret key.
-- ---------------------------------------------------------------------------

create policy companies_select on public.companies
  for select to authenticated
  using (id = (select private.current_company_id()));

create policy profiles_select on public.profiles
  for select to authenticated
  using (company_id = (select private.current_company_id()) and (select private.is_artisan()));

create policy customers_all on public.customers
  for all to authenticated
  using (company_id = (select private.current_company_id()) and (select private.is_artisan()))
  with check (company_id = (select private.current_company_id()) and (select private.is_artisan()));

create policy demands_all on public.demands
  for all to authenticated
  using (company_id = (select private.current_company_id()) and (select private.is_artisan()))
  with check (company_id = (select private.current_company_id()) and (select private.is_artisan()));

create policy qualifications_all on public.qualifications
  for all to authenticated
  using (
    (select private.is_artisan())
    and exists (
      select 1 from public.demands d
      where d.id = demand_id and d.company_id = (select private.current_company_id())
    )
  )
  with check (
    (select private.is_artisan())
    and exists (
      select 1 from public.demands d
      where d.id = demand_id and d.company_id = (select private.current_company_id())
    )
  );

create policy deals_all on public.deals
  for all to authenticated
  using (company_id = (select private.current_company_id()) and (select private.is_artisan()))
  with check (company_id = (select private.current_company_id()) and (select private.is_artisan()));

create policy catalog_all on public.catalog_items
  for all to authenticated
  using (company_id = (select private.current_company_id()) and (select private.is_artisan()))
  with check (company_id = (select private.current_company_id()) and (select private.is_artisan()));

create policy quotes_all on public.quotes
  for all to authenticated
  using (company_id = (select private.current_company_id()) and (select private.is_artisan()))
  with check (company_id = (select private.current_company_id()) and (select private.is_artisan()));

create policy quote_lines_all on public.quote_lines
  for all to authenticated
  using (
    (select private.is_artisan())
    and exists (
      select 1 from public.quotes q
      where q.id = quote_id and q.company_id = (select private.current_company_id())
    )
  )
  with check (
    (select private.is_artisan())
    and exists (
      select 1 from public.quotes q
      where q.id = quote_id and q.company_id = (select private.current_company_id())
    )
  );

create policy signatures_all on public.signatures
  for all to authenticated
  using (
    (select private.is_artisan())
    and exists (
      select 1 from public.quotes q
      where q.id = quote_id and q.company_id = (select private.current_company_id())
    )
  )
  with check (
    (select private.is_artisan())
    and exists (
      select 1 from public.quotes q
      where q.id = quote_id and q.company_id = (select private.current_company_id())
    )
  );

create policy invoices_all on public.invoices
  for all to authenticated
  using (company_id = (select private.current_company_id()) and (select private.is_artisan()))
  with check (company_id = (select private.current_company_id()) and (select private.is_artisan()));

create policy interventions_all on public.interventions
  for all to authenticated
  using (company_id = (select private.current_company_id()) and (select private.is_artisan()))
  with check (company_id = (select private.current_company_id()) and (select private.is_artisan()));

create policy activities_all on public.activities
  for all to authenticated
  using (company_id = (select private.current_company_id()) and (select private.is_artisan()))
  with check (company_id = (select private.current_company_id()) and (select private.is_artisan()));

create policy reminders_all on public.reminders
  for all to authenticated
  using (
    (select private.is_artisan())
    and exists (
      select 1 from public.deals d
      where d.id = deal_id and d.company_id = (select private.current_company_id())
    )
  )
  with check (
    (select private.is_artisan())
    and exists (
      select 1 from public.deals d
      where d.id = deal_id and d.company_id = (select private.current_company_id())
    )
  );

create policy emails_all on public.emails
  for all to authenticated
  using (company_id = (select private.current_company_id()) and (select private.is_artisan()))
  with check (company_id = (select private.current_company_id()) and (select private.is_artisan()));
