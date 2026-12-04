import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OpenBeacon } from "../../../components/open-beacon";
import { Ribbon } from "../../../components/ribbon";
import { SignForm } from "../../../components/sign-form";
import { getServiceRepository } from "../../../lib/data/repository";
import { formatEuro, lineAmount } from "../../../lib/domain/money";
import { nextInterventionWindow } from "../../../lib/domain/dates";
import { appToday } from "../../../lib/demo";
import { signQuoteAction } from "../../../server/actions";
import { quoteTokenSchema } from "../../../lib/validation/schemas";

export const instant = false;

export default function QuotePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ signe?: string }>;
}) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-paper" />}>
      <Quote params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Quote({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ signe?: string }>;
}) {
  const { token } = await params;
  const { signe } = await searchParams;
  if (!quoteTokenSchema.safeParse(token).success) notFound();
  const view = await getServiceRepository().getPublicQuote(token);
  if (!view) notFound();
  const window = view.intervention?.slotLabel ?? nextInterventionWindow(appToday()).label;
  const signed = view.quote.status === "signe" || signe === "1";
  return (
    <main id="contenu" className="min-h-screen bg-paper pb-28">
      {view.quote.status === "envoye" ? <OpenBeacon token={token} /> : null}
      <header className="flex items-center justify-between bg-navy px-5 py-4 text-white md:px-12">
        <p className="font-display text-[22px] font-extrabold">
          Garnier<span className="text-yellow">.</span> Plomberie
        </p>
        <span className="text-sm">{view.quote.number}</span>
      </header>
      <article className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="font-display text-3xl font-extrabold text-navy">Devis pour {view.customerName}</h1>
        <p className="mt-2 text-sm text-muted">{view.subtitle}</p>
        <div className="mt-6 overflow-hidden rounded-[14px] border border-line bg-white">
          {view.lines.map((line) => (
            <div key={line.id} className="flex justify-between gap-4 border-b border-line px-4 py-3 text-sm">
              <span>
                {line.label} <span className="text-muted">× {line.quantity}</span>
              </span>
              <span>{formatEuro(lineAmount(line))}</span>
            </div>
          ))}
          <div className="space-y-1 bg-[#f7f9fc] px-4 py-3 text-sm">
            <p className="flex justify-between"><span>Intervention possible</span><span>{window}</span></p>
            <p className="flex justify-between"><span>Total HT</span><span>{formatEuro(view.totals.ht)}</span></p>
            <p className="flex justify-between"><span>TVA</span><span>{formatEuro(view.totals.vat)}</span></p>
            <p className="flex justify-between font-semibold"><span>Total TTC</span><span>{formatEuro(view.totals.ttc)}</span></p>
            <p className="flex justify-between font-semibold"><span>Acompte à la signature</span><span>{formatEuro(view.totals.deposit)}</span></p>
          </div>
        </div>
        <p className="mt-4 text-sm">
          <a className="font-semibold text-navy underline" href={`/devis/${token}/pdf`}>
            Télécharger le PDF
          </a>
        </p>
        {signed && view.signature ? (
          <div className="mt-6 rounded-[14px] border border-line bg-white p-5 text-sm">
            <h2 className="font-semibold">Devis signé</h2>
            <p className="mt-2">
              {view.signature.signerName} · {new Date(view.signature.signedAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })} · IP {view.signature.ip}
            </p>
            {view.invoice ? (
              <p className="mt-3">
                <Link className="font-semibold text-navy underline" href={`/factures/${view.invoice.publicToken}`}>
                  Facture d’acompte {view.invoice.number}
                </Link>
              </p>
            ) : (
              <p className="mt-3 text-muted">La facture d’acompte est en cours d’émission.</p>
            )}
            {view.intervention ? <p className="mt-2">Intervention : {view.intervention.slotLabel}.</p> : null}
          </div>
        ) : view.quote.status === "envoye" ? (
          <div className="mt-2 rounded-[14px] border border-line bg-white p-5">
            <SignForm token={token} action={signQuoteAction} />
          </div>
        ) : (
          <p className="mt-6 text-sm text-muted">Ce devis n’est plus ouvert à la signature.</p>
        )}
      </article>
      <Ribbon />
    </main>
  );
}
