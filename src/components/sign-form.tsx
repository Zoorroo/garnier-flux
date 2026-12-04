"use client";

import { useActionState } from "react";
import type { ActionState } from "../server/actions";

export function SignForm({
  token,
  action,
}: {
  token: string;
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="mt-6 space-y-3">
      <input type="hidden" name="token" value={token} />
      <label className="field">
        Nom complet
        <input name="signerName" required autoComplete="name" placeholder="Prénom Nom" />
      </label>
      <label className="flex items-start gap-2 text-sm font-normal">
        <input name="accepted" type="checkbox" className="mt-1" required />
        <span>Je signe ce devis et j’accepte qu’il m’engage. La date, mon nom et l’adresse IP sont enregistrés.</span>
      </label>
      {state.error ? <p className="text-sm text-[#B42318]">{state.error}</p> : null}
      <button disabled={pending} className="rounded-[9px] bg-navy px-4 py-3 font-semibold text-white disabled:opacity-60">
        {pending ? "Signature…" : "Signer le devis en ligne"}
      </button>
    </form>
  );
}
