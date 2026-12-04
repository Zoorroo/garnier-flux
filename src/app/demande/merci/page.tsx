import Link from "next/link";
import { Suspense } from "react";
import { Ribbon } from "../../../components/ribbon";
import { getServiceRepository } from "../../../lib/data/repository";
import { appToday } from "../../../lib/demo";
import { qualificationPayload } from "../../../lib/domain/qualify";

export const instant = false;

export default function MerciPage({ searchParams }: { searchParams: Promise<{ affaire?: string }> }) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-paper" />}>
      <Merci searchParams={searchParams} />
    </Suspense>
  );
}

async function Merci({ searchParams }: { searchParams: Promise<{ affaire?: string }> }) {
  const { affaire } = await searchParams;
  const view = affaire ? await getServiceRepository().getDeal(affaire, appToday()) : null;
  const payload = view ? qualificationPayload(view.qualification) : null;
  return (
    <main id="contenu" className="min-h-screen bg-paper px-4 py-16 pb-28">
      <div className="mx-auto max-w-xl rounded-[14px] border border-line bg-white p-8">
        <p className="font-display text-sm font-bold text-navy">Garnier Plomberie</p>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-navy">Demande enregistrée.</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Marc la voit dans le pipeline. Aucun devis ne part sans sa validation, le jour même quand le dossier est complet.
        </p>
        {payload ? (
          <pre className="mt-5 overflow-auto rounded-lg bg-[#1b1c22] p-3 font-mono text-[12px] leading-relaxed text-[#c5c7d4]">{JSON.stringify(payload, null, 2)}</pre>
        ) : null}
        <Link href="/demande" className="mt-6 inline-block text-sm font-semibold text-navy underline">
          Nouvelle demande
        </Link>
      </div>
      <Ribbon />
    </main>
  );
}
