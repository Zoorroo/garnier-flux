"use client";

import { useState } from "react";
import { qualificationPayload, qualifyWithRules, SAMPLE_DEMAND } from "../lib/domain/qualify";

const nodes = [
  { title: "Formulaire du site", text: "Webhook · nouvelle demande de devis", icon: "⇢", color: "#3b5bdb" },
  { title: "Qualifier la demande", text: "Règles ou LLM : type, urgence, zone, pièces manquantes", icon: "✦", color: "#6f4cdb", accent: true },
  { title: "Créer l'affaire", text: "CRM intégré · colonne Nouvelle demande", icon: "◎", color: "#0ca678" },
  { title: "Préparer le devis", text: "Lignes du catalogue selon la qualification", icon: "▤", color: "#e8590c" },
  { title: "Validation par Marc", text: "Il ajuste et valide en 1 clic. Rien ne part avant.", icon: "✉", color: "#1c7ed6" },
  { title: "Envoyer au client", text: "E-mail · lien de signature", icon: "✍", color: "#1098ad" },
  { title: "Signé ?", text: "Attente, puis relance J+3 et J+7", icon: "⋔", color: "#5c5f73" },
  { title: "Facture d'acompte", text: "PDF 30 % · envoi automatique", icon: "▥", color: "#2f9e44" },
  { title: "Prévenir l'équipe", text: "Intervention au planning", icon: "⌁", color: "#495057" },
  { title: "Relance douce", text: "J+3 puis J+7, sans classer l'affaire seule", icon: "↻", color: "#f08c00" },
];

export function FluxBoard({ initial }: { initial: string }) {
  const [output, setOutput] = useState(initial);
  const [ran, setRan] = useState(false);
  return (
    <div className="relative min-h-[760px] bg-[#1E1F26] bg-[radial-gradient(#3a3b46_1px,transparent_1px)] bg-[size:22px_22px] text-[#E6E7EB]">
      <div className="flex h-14 items-center justify-between border-b border-[#34353f] bg-[#26272F] px-5">
        <p className="font-semibold">
          Garnier — Demande de devis → CRM → facture
          <small className="ml-2 font-normal text-[#9a9cab]">Flux · {nodes.length} nœuds</small>
        </p>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden md:inline">{ran ? "Dernière exécution : à l'instant · succès" : "Dernière exécution : il y a 4 min · succès"}</span>
          <span className="inline-flex items-center gap-2 rounded-lg bg-[#1f3b2c] px-3 py-1.5 text-[#6ce0a0]">
            <i className="h-2 w-2 rounded-full bg-[#3ddc84]" /> Actif
          </span>
          <button
            className="rounded-lg bg-[#ff6d5a] px-3 py-1.5 font-semibold text-white"
            onClick={() => {
              setOutput(JSON.stringify(qualificationPayload(qualifyWithRules(SAMPLE_DEMAND)), null, 2));
              setRan(true);
            }}
          >
            Tester le flux
          </button>
        </div>
      </div>
      <div className="grid gap-4 p-6 md:grid-cols-4">
        {nodes.slice(0, 4).map((node) => (
          <Node key={node.title} {...node} ok />
        ))}
      </div>
      <div className="grid gap-4 px-6 md:grid-cols-4">
        {nodes.slice(4).map((node) => (
          <Node key={node.title} {...node} ok={node.title !== "Relance douce"} />
        ))}
      </div>
      <div className="grid gap-4 p-6 md:grid-cols-[1.4fr_1fr]">
        <section className="rounded-xl border border-[#34353f] bg-[#26272F] p-4">
          <h2 className="text-sm font-semibold">Sortie — Qualifier la demande</h2>
          <pre className="mt-3 font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-[#c5c7d4]">{output}</pre>
        </section>
        <section className="rounded-xl border border-[#34353f] bg-[#26272F] p-4 text-sm">
          <h2 className="font-semibold">Garde-fous</h2>
          <p className="mt-3 leading-relaxed text-[#c5c7d4]">Rien ne part au client sans validation de l’artisan. Chaque exécution est journalisée. Hors démonstration, un LLM peut qualifier ; les règles déterministes restent le filet.</p>
          <p className="mt-6 text-xs text-[#9a9cab]">Données de démonstration · aucune donnée client réelle</p>
        </section>
      </div>
    </div>
  );
}

function Node({ title, text, icon, color, accent, ok }: { title: string; text: string; icon: string; color: string; accent?: boolean; ok?: boolean }) {
  return (
    <article className={`relative rounded-xl border bg-[#2B2C35] p-3.5 shadow-[0_8px_20px_rgba(0,0,0,0.3)] ${accent ? "border-[#9b7bff]" : "border-[#474857]"}`}>
      {ok ? <span className="absolute top-2.5 right-2.5 text-[11px] text-[#3ddc84]">✓</span> : null}
      <span className="mb-2 grid h-9 w-9 place-items-center rounded-[10px] text-lg" style={{ background: color }}>
        {icon}
      </span>
      <b className="block text-sm">{title}</b>
      <small className="mt-1 block text-xs leading-snug text-[#9a9cab]">{text}</small>
    </article>
  );
}
