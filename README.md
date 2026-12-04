# Garnier Flux

> Garnier Flux est un projet de portfolio : un pipeline de devis pour une entreprise de plomberie fictive.

Portfolio web app for a final-year web engineering demo. The client, **Garnier Plomberie** (Annecy, two people: Marc and Léa), is fictional. Nothing here is a real company result. Requests used to arrive by phone, form and email, quotes were written at night, follow-ups never happened, and deposit invoices were typed by hand. The product keeps every request, answers the same day, and refuses to email a quote that Marc has not validated.

The interface is in French. The sample week is frozen on **Friday 21 November 2025**, so “envoyé il y a 3 j”, the J+3 reminder and “mardi 25 ou mercredi 26” stay coherent.

## Screenshots

Desktop pipeline, the public request form, the same form on a phone, the in-app flow, and a quote ready to sign.

![Affaires](docs/screenshots/affaires.png)

![Demande de devis](docs/screenshots/demande.png)

![Demande, mobile](docs/screenshots/demande-mobile.png)

![Flux](docs/screenshots/flux.png)

![Signature](docs/screenshots/devis.png)

## Features

- Public request form, usable on a phone. A live panel shows the email the client will receive **after** Marc validates.
- Qualification of type, urgency, zone and missing pieces. Rules are deterministic. An OpenAI-compatible model can replace them when `QUALIFIER_PROVIDER=openai`, `DEMO_MODE=false` and `OPENAI_API_KEY` are set. Demo mode and the tests always use the rules. A failed or unconfigured model falls back to the rules. The zone stays a postal-code rule, not a model guess.
- Built-in CRM kanban: nouvelle demande, devis à valider, devis envoyé, signé, perdu. Activity timeline on every deal.
- Quote draft from the price catalogue. Marc edits quantities and clicks **Valider et envoyer**. That click is the human gate. Nothing is emailed before it.
- Email via [Resend](https://resend.com) outside demo mode. Demo mode writes the same message to **Boîte**.
- Public signing page: typed name, checkbox, timestamp, IP, user agent, and a PDF. Opening the page is counted.
- On signature: 30% deposit invoice (HTML + PDF) and a slot on the planning (next Tuesday or Wednesday).
- Reminders at J+3 and J+7 for quotes that are still unsigned. `GET /api/cron/relances` is the Vercel Cron route. **Réglages** runs the same function. A second run does not send again. Signing cancels what is still pending.
- Optional n8n workflow in `/n8n`. It can create demands through a webhook. It does not send quotes.

## Architecture

```mermaid
flowchart LR
  Form[Public form] --> Actions[Server actions and webhooks]
  Actions --> Qualify[Qualifier]
  Qualify --> Rules[Rules]
  Qualify --> LLM[OpenAI-compatible API]
  Actions --> Domain[Pipeline rules]
  Domain --> Demo[Demo JSON store]
  Domain --> DB[(Supabase Postgres)]
  DB --> RLS[Row Level Security]
  Domain --> Mail[Resend or demo mailbox]
  Client[Signing page /devis/token] --> Secret[Server-only secret key]
  Secret --> DB
  Cron[Vercel Cron] --> Domain
```

`DEMO_MODE` is the default. The same repository interface talks to `.data/demo-db.json` or to Supabase. Domain rules (qualification, totals, state changes, reminders) are plain TypeScript and do not import the framework.

## Deal state machine

```mermaid
stateDiagram-v2
  [*] --> nouvelle_demande: request saved
  nouvelle_demande --> devis_a_valider: draft ready
  nouvelle_demande --> perdu: lost reason
  devis_a_valider --> devis_envoye: artisan validates and sends
  devis_a_valider --> perdu: lost reason
  devis_envoye --> devis_envoye: reminder J+3 or J+7
  devis_envoye --> signe: typed signature
  devis_envoye --> perdu: lost reason
  signe --> [*]
  perdu --> [*]
```

A complete, unblocked request (a price template exists and nothing is missing) is created directly in **devis à valider**. A leak without a photo, or a syndic that must be called back, stays in **nouvelle demande**. The seeded week also keeps Mme Dupuis in the first column: she is qualified, and Marc still has to press **Préparer le brouillon**. That is the snapshot, not a second code path for new form posts.

Signing a draft is rejected. Sending is rejected unless the deal is in **devis à valider** and the quote is still a draft.

## Data model

| Table | Role |
| --- | --- |
| `companies` | Garnier Plomberie. |
| `profiles` | 1:1 with `auth.users`. Artisan role, copied from `app_metadata`. |
| `customers` | Person or business. Kind drives the VAT rate. |
| `demands` | Raw request: source, text, postal code, photo flag. |
| `qualifications` | Type, urgency, zone, missing pieces, provider, confidence. |
| `deals` | Kanban card. Stage is stored, not inferred from dates. |
| `catalog_items` | Price list. Templates in code pick the lines. |
| `quotes` | Draft, sent, signed or lost. Unguessable `devis-…` token. |
| `quote_lines` | Label, quantity, unit price in cents. |
| `signatures` | Name, acceptance, time, IP, user agent. |
| `invoices` | Deposit invoice. Unguessable `fac-…` token. |
| `interventions` | Planned visit. |
| `reminders` | One J+3 and one J+7 per sent quote. |
| `activities` | Timeline. |
| `emails` | Outbox. Demo reads it in the app. Production also sends with Resend. |

IDs are UUID v4 so they can match `auth.users.id`. Totals are computed from lines (HT, VAT, TTC, 30% deposit), not stored, except the invoice amount which is the deposit at signature time.

VAT is a simplification: 10% for a private customer or a syndic, 20% for a business. It is not a full French tax engine.

## Row Level Security

Every public table has `ENABLE` and `FORCE ROW LEVEL SECURITY`. `anon` has no grants. Policies are `TO authenticated` and use `WITH CHECK` on writes. `auth.uid()` is wrapped in `(select auth.uid())`.

Helpers live in the non-exposed `private` schema, `SECURITY DEFINER`, `search_path = ''`. They only read the caller’s profile. `private.handle_new_user` copies `role` and `company_id` from `raw_app_meta_data` when an Auth user is created. Policies never read `user_metadata`. Signup is disabled in `supabase/config.toml`.

An artisan can read and write rows of their own company. There is no anon policy on quotes. The signing page checks the token shape (`devis-` plus 12–80 letters or digits), then a server-only client holding `SUPABASE_SECRET_KEY` loads that one quote and returns a small DTO. The same pattern serves the invoice PDF. Cron and the intake webhook use that client only after the bearer or `x-garnier-secret` header matches.

In demo mode there is no Postgres. The cookie is HMAC-signed, and the permission checks in the actions are the gate. That mode is a recruiter sandbox, not a security boundary. Turn Supabase on before treating the app as multi-user.

## Run it

Requirements: Node.js 22. Docker is required only for the local Supabase stack.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Demo mode needs no database. The first mutation creates `.data/demo-db.json` (gitignored). Réglages → **Réinitialiser les données** reloads the 21 November story.

### Demo accounts

Password for both mailboxes: `garnier-demo`.

| Person | Email | Role |
| --- | --- | --- |
| Marc Garnier | marc.garnier@garnier-plomberie.fr | Artisan, validates quotes |
| Léa Garnier | lea.garnier@garnier-plomberie.fr | Artisan, same pipeline |

The login screen offers both as one click. A public quote, no login: http://localhost:3000/devis/devis-bernard000001

### Local Supabase

```bash
npx supabase start
npx supabase db reset   # migrations + supabase/seed.sql
npx supabase status
```

Put the API URL, the publishable key and the secret key in `.env.local`, then set:

```bash
DEMO_MODE=false
APP_TODAY=2025-11-21
RESEND_API_KEY=re_...
MAIL_FROM="Garnier Plomberie <devis@garnier-plomberie.fr>"
CRON_SECRET=a-long-random-string
WEBHOOK_SECRET=another-long-random-string
```

Keep `APP_TODAY` if you want the seeded week. Unset it and the app uses today’s date in Europe/Paris, which will mark November 2025 quotes as late for reminders.

Regenerate `supabase/seed.sql` after changing the TypeScript seed:

```bash
npm run generate:seed
```

The seed file contains the demo password inside `extensions.crypt(...)`. It is a fictional password for local Auth users, not a production secret.

## Tests

```bash
npm run lint
npm run typecheck
npm run test          # Vitest: qualification, totals, state machine, reminders, Zod, RLS file checks
npm run test:e2e      # Playwright: incomplete request, validate, sign, invoice, planning, J+3
npm run build
```

GitHub Actions runs lint, typecheck, unit tests and the production build. Playwright stays local because it downloads a browser. `npm run test:e2e` starts `next start` against demo mode.

The unit tests lock the week: 14 demands, column counts 4 / 2 / 5 / 3 / 1, Mme Dupuis qualified, M. Lefort missing a photo, M. Bernard due for J+3 on 21 November, and a second reminder pass that sends nothing.

## Deploy

Vercel for the app, Supabase free tier for Postgres and Auth. Resend free tier for mail, once a domain is verified.

1. Create a Supabase project and push the migration: `npx supabase link` then `npx supabase db push`.
2. Run `supabase/seed.sql` in the SQL editor. It inserts Auth users. The migration’s trigger fills `profiles`.
3. In Authentication → URL configuration, allow the Vercel origin.
4. Set the Vercel env vars from `.env.example`. `DEMO_MODE=false`. `NEXT_PUBLIC_APP_URL` is the public origin used in quote links. Do not prefix the secret key with `NEXT_PUBLIC_`.
5. Set `CRON_SECRET`. `vercel.json` calls `/api/cron/relances` every day at 07:00 UTC. Vercel sends `Authorization: Bearer $CRON_SECRET`.
6. Deploy. `APP_TODAY=2025-11-21` keeps the demo week stable.

No secret belongs in git. `.env*` is ignored except `.env.example`.

## Decisions

- **Demo store beside Supabase.** A recruiter can click through the product with `npm install && npm run dev` and no Docker. The file store is single-process and not durable on serverless. Production uses Supabase.
- **One repository interface.** Actions do not know which store they talk to. Public reads (signing token, invoice, cron, webhook) use the service-role client, because `anon` has no grants and those callers have no session.
- **Human validation is a state, not a comment.** The send action throws unless the deal is `devis_a_valider` and the quote is a draft. The intake plan has no customer email. Tests lock that.
- **Rules first, model second.** Classification has to be stable in tests and in the demo. The model is selected with env vars, must return JSON that matches a Zod schema, and any failure uses the rules. The covered zone is always computed from the postal code.
- **Reminders are calendar days, J+3 and J+7.** The early static mock said J+5 / J+12. The app follows the brief: two reminders, idempotent, cancelled on signature, and not an automatic “lost”.
- **Prices in cents, totals computed.** The marketing preview shows quantities, like the mock. The quote that is actually emailed and signed shows HT, VAT and the deposit.
- **PDFs with pdf-lib.** No headless browser. Standard fonts cover the French characters used here. The PDF is rendered on demand from the stored rows.
- **Photos are a flag and a file name in demo mode.** The qualification uses “was a photo attached?”. Storing binaries in the JSON file, or adding a Storage bucket and its policies, is the production step and is called out rather than faked.
- **n8n is optional.** The equivalent workflow is exported, and it only creates demands plus an internal note to Marc. A second sender in n8n would bypass the validation gate.
- **Roles live in `profiles`, copied from `app_metadata`.** `user_metadata` is user-editable, so RLS does not read it. Signup is off.
- **UUID primary keys.** Required to match `auth.users`. A `bigint identity` key would be denser and is the better default when there is no auth foreign key.
- **Cache Components stay on**, as in the current Next.js starter. Session and demo-file reads go through `io()` and a Suspense boundary so the sample week is not baked into the static shell.
