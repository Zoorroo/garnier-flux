import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Ribbon } from "../../../components/ribbon";
import { getServiceRepository } from "../../../lib/data/repository";
import { formatEuro } from "../../../lib/domain/money";
import { invoiceTokenSchema } from "../../../lib/validation/schemas";

export const instant = false;

export default function InvoicePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-paper" />}>
      <Invoice params={params} />
    </Suspense>
  );
}

async function Invoice({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!invoiceTokenSchema.safeParse(token).success) notFound();
  const view = await getServiceRepository().getInvoice(token);
  if (!view) notFound();
  return (
    <main id="contenu" className="min-h-screen bg-paper px-4 py-12 pb-28">
      <article className="mx-auto max-w-xl rounded-[14px] border border-line bg-white p-8">
        <p className="font-display text-sm font-bold text-navy">{view.companyName}</p>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-navy">Facture d’acompte</h1>
        <p className="mt-2 text-sm text-muted">
          {view.invoice.number} · devis {view.quoteNumber} · {view.customerName}
        </p>
        <p className="mt-6 text-2xl font-semibold">{formatEuro(view.invoice.amountCents)}</p>
        <a className="mt-6 inline-block rounded-[9px] bg-navy px-4 py-3 text-sm font-semibold text-white" href={`/factures/${token}/pdf`}>
          Télécharger le PDF
        </a>
        <p className="mt-4 text-xs text-muted">Document fictif, émis pour la démonstration. Il n’est pas à payer.</p>
      </article>
      <Ribbon />
    </main>
  );
}
