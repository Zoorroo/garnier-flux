import Link from "next/link";
import { notFound } from "next/navigation";
import { TopBar } from "../../../../components/top-bar";
import { requireUser } from "../../../../lib/auth/current-user";
import { getRepository } from "../../../../lib/data/repository";
import { appOrigin, appToday } from "../../../../lib/demo";
import { formatEuro, lineAmount } from "../../../../lib/domain/money";
import { qualificationPayload } from "../../../../lib/domain/qualify";
import { LOST_REASONS } from "../../../../lib/domain/types";
import { TEMPLATES } from "../../../../lib/domain/catalog";
import { loseDealAction, prepareDraftAction, sendQuoteAction } from "../../../../server/actions";
import { DealForms } from "../../../../components/deal-forms";

export const instant = false;

export default async function DealPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erreur?: string }>;
}) {
  const { id } = await params;
  const { erreur } = await searchParams;
  const user = await requireUser();
  const view = await getRepository().getDeal(id, appToday());
  if (!view) notFound();
  const payload = qualificationPayload(view.qualification);
  const canPrepare = view.deal.stage === "nouvelle_demande" && !view.quote && TEMPLATES[view.qualification.workType] !== null;
  const canSend = view.deal.stage === "devis_a_valider" && view.quote?.status === "brouillon";
  const canLose = view.deal.stage !== "signe" && view.deal.stage !== "perdu";
  return (
    <>
      <TopBar
        userName={user.firstName}
        title={
          <div>
            <p className="text-sm text-muted">
              <Link href="/" className="underline-offset-2 hover:underline">
                Affaires
              </Link>
            </p>
            <h1 className="text-2xl font-semibold">{view.deal.title}</h1>
            <p className="text-sm text-muted">{view.deal.subtitle}</p>
          </div>
        }
        aside={
          <span className={`rounded-full px-3 py-1 text-xs ${view.badgeTone === "auto" ? "bg-auto-bg text-auto" : "bg-[#eef1f7] text-[#46506a]"}`}>
            {view.badgeTone === "auto" ? `✦ ${view.badge}` : view.badge}
          </span>
        }
      />
      <div className="grid gap-6 px-4 py-6 md:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)] md:px-7">
        <section className="space-y-4">
          {erreur ? <p className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">{erreur}</p> : null}
          <article className="rounded-[14px] border border-line bg-white p-5">
            <h2 className="text-sm font-semibold">Client</h2>
            <p className="mt-2 text-sm leading-relaxed">
              {view.customer.name}
              <br />
              {view.customer.email} · {view.customer.phone}
              <br />
              {view.customer.postalCode} · {view.customer.kind}
            </p>
            <p className="mt-3 text-sm text-muted">{view.demand.description}</p>
            <p className="mt-2 text-xs text-muted">Source : {view.demand.source}{view.demand.hasPhoto ? ` · photo ${view.demand.photoName ?? "jointe"}` : " · sans photo"}</p>
          </article>
          <article className="rounded-[14px] border border-line bg-white p-5">
            <h2 className="text-sm font-semibold">Qualification</h2>
            <pre className="mt-3 overflow-auto rounded-lg bg-[#1b1c22] p-3 font-mono text-[12px] leading-relaxed text-[#c5c7d4]">{JSON.stringify(payload, null, 2)}</pre>
            <p className="mt-2 text-xs text-muted">Fournisseur : {view.qualification.provider} · confiance {Math.round(view.qualification.confidence * 100)} %</p>
          </article>
          {view.quote && view.totals ? (
            <article className="rounded-[14px] border border-line bg-white p-5">
              <h2 className="text-sm font-semibold">
                Devis {view.quote.number} · {view.quote.status}
              </h2>
              {canSend ? (
                <DealForms quoteId={view.quote.id} dealId={view.deal.id} lines={view.lines} action={sendQuoteAction} />
              ) : (
                <ul className="mt-3 divide-y divide-line text-sm">
                  {view.lines.map((line) => (
                    <li key={line.id} className="flex justify-between gap-3 py-2">
                      <span>
                        {line.label} <span className="text-muted">× {line.quantity}</span>
                      </span>
                      <span>{formatEuro(lineAmount(line))}</span>
                    </li>
                  ))}
                </ul>
              )}
              <dl className="mt-3 space-y-1 text-sm">
                <div className="flex justify-between"><dt>Total HT</dt><dd>{formatEuro(view.totals.ht)}</dd></div>
                <div className="flex justify-between"><dt>TVA {Math.round(view.quote.vatRate * 100)} %</dt><dd>{formatEuro(view.totals.vat)}</dd></div>
                <div className="flex justify-between font-semibold"><dt>Total TTC</dt><dd>{formatEuro(view.totals.ttc)}</dd></div>
                <div className="flex justify-between"><dt>Acompte 30 %</dt><dd>{formatEuro(view.totals.deposit)}</dd></div>
              </dl>
              {view.quote.status !== "brouillon" ? (
                <p className="mt-4 text-sm">
                  <Link className="font-semibold text-navy underline" href={`/devis/${view.quote.publicToken}`}>
                    Ouvrir la page de signature
                  </Link>
                  <span className="text-muted"> · ouvert {view.quote.openedCount} fois</span>
                </p>
              ) : (
                <p className="mt-4 text-sm text-muted">Rien ne part au client tant que ce brouillon n’est pas validé.</p>
              )}
            </article>
          ) : null}
          {canPrepare ? (
            <form action={prepareDraftAction}>
              <input type="hidden" name="dealId" value={view.deal.id} />
              <button className="rounded-[10px] bg-yellow px-4 py-3 text-sm font-bold text-navy">Préparer le brouillon</button>
            </form>
          ) : null}
          {view.signature ? (
            <article className="rounded-[14px] border border-line bg-white p-5 text-sm">
              <h2 className="font-semibold">Signature</h2>
              <p className="mt-2">
                {view.signature.signerName} · {new Date(view.signature.signedAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })} · IP {view.signature.ip}
              </p>
              <p className="mt-2">
                <a className="font-semibold text-navy underline" href={`/devis/${view.quote?.publicToken}/pdf`}>
                  PDF du devis signé
                </a>
                {view.invoice ? (
                  <>
                    {" · "}
                    <a className="font-semibold text-navy underline" href={`/factures/${view.invoice.publicToken}`}>
                      Facture {view.invoice.number}
                    </a>
                  </>
                ) : null}
              </p>
            </article>
          ) : null}
          {view.intervention ? (
            <article className="rounded-[14px] border border-line bg-white p-5 text-sm">
              <h2 className="font-semibold">Intervention</h2>
              <p className="mt-2">
                {view.intervention.slotLabel} · {view.intervention.status}
              </p>
            </article>
          ) : null}
          {canLose ? <LoseForm dealId={view.deal.id} /> : null}
        </section>
        <aside className="rounded-[14px] border border-line bg-white p-5">
          <h2 className="text-sm font-semibold">Journal</h2>
          <ol className="mt-3 space-y-3">
            {view.activities.map((activity) => (
              <li key={activity.id} className="border-l-2 border-line pl-3 text-sm">
                <p>{activity.body}</p>
                <p className="text-xs text-muted">{new Date(activity.createdAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</p>
              </li>
            ))}
          </ol>
          {view.quote && view.quote.status !== "brouillon" ? (
            <p className="mt-4 break-all text-xs text-muted">
              Lien : {appOrigin()}/devis/{view.quote.publicToken}
            </p>
          ) : null}
        </aside>
      </div>
    </>
  );
}

function LoseForm({ dealId }: { dealId: string }) {
  return (
    <form action={loseDealAction} className="rounded-[14px] border border-line bg-white p-5">
      <h2 className="text-sm font-semibold">Classer perdue</h2>
      <input type="hidden" name="dealId" value={dealId} />
      <label className="field mt-3">
        Motif
        <select name="reason" defaultValue="délai trop long">
          {LOST_REASONS.map((reason) => (
            <option key={reason} value={reason}>
              {reason}
            </option>
          ))}
        </select>
      </label>
      <button className="mt-3 rounded-[10px] border border-line px-4 py-2 text-sm font-semibold">Marquer perdue</button>
    </form>
  );
}
