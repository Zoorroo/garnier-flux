# n8n (optional)

Garnier Flux runs the pipeline itself: qualification, CRM, quote draft, human validation, email, signature, deposit invoice, planning and J+3 / J+7 reminders. This folder is the same story exported for n8n, if you want an external orchestrator to **create** demands.

Import `garnier-flux.json` into n8n (self-hosted). Set two variables:

| Variable | Example |
| --- | --- |
| `GARNIER_APP_URL` | `http://localhost:3000` |
| `GARNIER_WEBHOOK_SECRET` | the `WEBHOOK_SECRET` from `.env.local` (`demo-webhook` while `DEMO_MODE` is on) |

The live nodes are:

1. **Formulaire du site** — webhook `POST /webhook/garnier-demande`.
2. **Créer la demande** — `POST {GARNIER_APP_URL}/api/webhooks/demandes` with header `x-garnier-secret`. The app qualifies the demand, opens the deal and, when the file is complete, prepares the draft. The response is `{ id, stage, qualification }`.
3. **Pièce manquante ?** — branches on `qualification.pieces_manquantes`.
4. **Prévenir Marc** — email to the artisan with the deal URL. Marc still validates inside the app. This node does not email the customer.

Sticky notes document the steps the application already performs (signature, deposit invoice, planning, reminders). Do not add a second sender for those: a quote must leave only from the artisan's validation click.

The app also exposes:

- `GET` or `POST /api/cron/relances` with `Authorization: Bearer $CRON_SECRET` (Vercel Cron calls it daily at 07:00).
- Public pages `/devis/:token` and `/factures/:token`.

In demo mode the defaults are `demo-webhook` and `demo-cron`. Set real secrets and `DEMO_MODE=false` before exposing the deployment.
