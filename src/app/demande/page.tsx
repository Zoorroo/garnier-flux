import { Suspense } from "react";
import { io } from "next/cache";
import { DemandForm } from "../../components/demand-form";
import { Ribbon } from "../../components/ribbon";
import { PRODUCTS, TEMPLATES } from "../../lib/domain/catalog";
import { nextInterventionWindow } from "../../lib/domain/dates";
import { appToday } from "../../lib/demo";
import type { WorkType } from "../../lib/domain/types";
import { createDemandAction } from "../../server/actions";

export const instant = false;

const kinds = Object.keys(TEMPLATES) as WorkType[];

export default function DemandPage() {
  const linesByType = Object.fromEntries(
    kinds.map((kind) => {
      const codes = TEMPLATES[kind] ?? [];
      return [kind, codes.map((code) => PRODUCTS.find((item) => item.code === code)?.label ?? code)];
    }),
  );
  return (
    <Suspense fallback={<main className="min-h-screen bg-paper" />}>
      <DemandScreen linesByType={linesByType} />
    </Suspense>
  );
}

async function DemandScreen({ linesByType }: { linesByType: Record<string, string[]> }) {
  await io();
  const window = nextInterventionWindow(appToday());
  return (
    <main id="contenu" className="min-h-screen bg-paper pb-28">
      <header className="flex items-center justify-between bg-navy px-5 py-4 text-white md:px-12">
        <p className="font-display text-[22px] font-extrabold">
          Garnier<span className="text-yellow">.</span> Plomberie
        </p>
        <span className="rounded-lg bg-yellow px-4 py-2.5 text-sm font-bold text-navy">Urgence : 7 j/7</span>
      </header>
      <div className="px-4 py-8 md:px-12 md:py-10">
        <DemandForm action={createDemandAction} linesByType={linesByType} interventionLabel={window.label} />
      </div>
      <Ribbon />
    </main>
  );
}
