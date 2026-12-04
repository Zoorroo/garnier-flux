"use client";

import { useActionState, useMemo, useState } from "react";
import type { WorkType } from "../lib/domain/types";
import type { ActionState } from "../server/actions";

const CHIPS: WorkType[] = ["fuite", "chauffe_eau", "salle_de_bain", "chaudiere", "autre"];
const CHIP_LABEL: Record<WorkType, string> = {
  fuite: "Fuite",
  chauffe_eau: "Chauffe-eau",
  salle_de_bain: "Salle de bain",
  chaudiere: "Chaudière",
  wc: "WC",
  colonne: "Colonne",
  adoucisseur: "Adoucisseur",
  autre: "Autre",
};

export function DemandForm({
  action,
  linesByType,
  interventionLabel,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  linesByType: Record<string, string[]>;
  interventionLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [workType, setWorkType] = useState<WorkType>("chauffe_eau");
  const [name, setName] = useState("Mme Dupuis");
  const [description, setDescription] = useState("Chauffe-eau électrique de 15 ans, plus d'eau chaude depuis hier. Maison, garage au sous-sol.");
  const [postalCode, setPostalCode] = useState("74000");
  const [photoName, setPhotoName] = useState("");
  const lines = linesByType[workType] ?? [];
  const steps = useMemo(() => {
    const filled = [workType, description.trim().length >= 10, /^\d{5}$/.test(postalCode)].filter(Boolean).length;
    return filled;
  }, [workType, description, postalCode]);

  return (
    <div className="grid items-start gap-10 lg:grid-cols-2">
      <div>
        <h1 className="font-display text-4xl leading-[1.05] font-extrabold text-navy md:text-[40px]">
          Votre devis, sans attendre qu’on vous rappelle.
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#5d6b82]">
          Décrivez les travaux en 2 minutes, ajoutez une photo : Marc vous envoie un devis détaillé sous 24 h ouvrées.
        </p>
        <form action={formAction} className="mt-6 rounded-[14px] border border-[#dfe4ec] bg-white p-6">
          <div className="mb-5 flex gap-2" aria-hidden>
            {[0, 1, 2].map((step) => (
              <span key={step} className={`h-[5px] flex-1 rounded-full ${step < Math.max(steps, 2) ? "bg-yellow" : "bg-[#e5e9f0]"}`} />
            ))}
          </div>
          <label className="field">
            Votre nom
            <input name="fullName" value={name} onChange={(event) => setName(event.target.value)} required autoComplete="name" />
          </label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="field">
              E-mail
              <input name="email" type="email" required autoComplete="email" placeholder="vous@exemple.fr" />
            </label>
            <label className="field">
              Téléphone
              <input name="phone" type="tel" required autoComplete="tel" placeholder="06 00 00 00 00" />
            </label>
          </div>
          <p className="mt-4 mb-2 text-[13px] font-semibold">Type de travaux</p>
          <div className="flex flex-wrap gap-2">
            {CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setWorkType(chip)}
                className={`rounded-full border px-3 py-2 text-[13px] ${workType === chip ? "border-navy bg-navy text-white" : "border-[#dfe4ec] bg-white"}`}
                aria-pressed={workType === chip}
              >
                {CHIP_LABEL[chip]}
              </button>
            ))}
          </div>
          <input type="hidden" name="workType" value={workType} />
          <label className="field mt-4">
            Décrivez la situation
            <textarea name="description" value={description} onChange={(event) => setDescription(event.target.value)} required />
          </label>
          <p className="mt-4 mb-2 text-[13px] font-semibold">Photos (facultatif)</p>
          <label className="block cursor-pointer rounded-[10px] border-[1.5px] border-dashed border-[#aab4c5] px-4 py-4 text-center text-[13px] text-[#5d6b82]">
            <input
              name="photo"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => setPhotoName(event.target.files?.[0]?.name ?? "")}
            />
            {photoName ? `${photoName} · photo jointe` : "chauffe-eau.jpg · ajouter une photo de la plaque signalétique"}
          </label>
          <input type="hidden" name="hasPhoto" value={photoName ? "true" : "false"} />
          <input type="hidden" name="photoName" value={photoName} />
          <label className="field mt-4">
            Code postal
            <input name="postalCode" inputMode="numeric" value={postalCode} onChange={(event) => setPostalCode(event.target.value)} required />
          </label>
          {state.error ? <p className="mt-3 text-sm text-[#B42318]">{state.error}</p> : null}
          <button disabled={pending} className="mt-5 w-full rounded-[10px] bg-yellow py-3.5 text-center font-bold text-navy disabled:opacity-60">
            {pending ? "Envoi…" : "Recevoir mon devis →"}
          </button>
          <p className="mt-3 text-center text-xs text-muted">Rien n’est envoyé tant que Marc n’a pas validé le devis.</p>
        </form>
      </div>
      <aside className="mailcol hidden lg:block">
        <p className="mb-2.5 text-xs tracking-[0.1em] text-[#5d6b82] uppercase">Ce que reçoit le client, après validation de Marc</p>
        <div className="overflow-hidden rounded-[14px] border border-[#dfe4ec] bg-white">
          <div className="border-b border-[#dfe4ec] px-5 py-4 text-[13px] text-[#5d6b82]">
            <b className="text-navy">Garnier Plomberie</b> &lt;devis@garnier-plomberie.fr&gt;
            <br />
            Objet : <b className="text-navy">Votre devis — {CHIP_LABEL[workType].toLowerCase()}</b>
          </div>
          <div className="px-6 py-5 text-sm leading-relaxed">
            <p>Bonjour {name || "client"},</p>
            <p className="mt-3">Merci pour votre demande. Voici le devis, établi d’après votre description et vos photos.</p>
            <div className="my-4 overflow-hidden rounded-[10px] border border-[#dfe4ec] text-[13px]">
              {lines.map((line) => (
                <div key={line} className="flex justify-between border-b border-[#dfe4ec] px-3.5 py-2.5 last:border-0">
                  <span>{line}</span>
                  <span>1</span>
                </div>
              ))}
              <div className="flex justify-between bg-[#f7f9fc] px-3.5 py-2.5 font-semibold">
                <span>Intervention possible</span>
                <span>{interventionLabel}</span>
              </div>
            </div>
            <span className="inline-block rounded-[9px] bg-navy px-4 py-3 font-semibold text-white">Signer le devis en ligne</span>
            <p className="mt-4 text-[13px] text-[#5d6b82]">Une question ? Répondez simplement à cet e-mail. — Marc Garnier</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
