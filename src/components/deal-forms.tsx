"use client";

import { useActionState } from "react";
import { formatEuro, lineAmount } from "../lib/domain/money";
import type { QuoteLine } from "../lib/domain/types";
import type { ActionState } from "../server/actions";

export function DealForms({
  dealId,
  lines,
  action,
}: {
  quoteId: string;
  dealId: string;
  lines: QuoteLine[];
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="mt-3">
      <input type="hidden" name="dealId" value={dealId} />
      <ul className="divide-y divide-line text-sm">
        {lines.map((line) => (
          <li key={line.id} className="grid grid-cols-[1fr_72px_auto] items-center gap-3 py-2">
            <span>{line.label}</span>
            <label className="text-xs text-muted">
              Qté
              <input name={`qty:${line.id}`} type="number" min={0} max={99} defaultValue={line.quantity} className="mt-1 w-full rounded-lg border border-line px-2 py-1 text-sm" />
            </label>
            <span>{formatEuro(lineAmount(line))}</span>
          </li>
        ))}
      </ul>
      {state.error ? <p className="mt-3 text-sm text-[#B42318]">{state.error}</p> : null}
      <button disabled={pending} className="mt-4 rounded-[10px] bg-yellow px-4 py-3 text-sm font-bold text-navy disabled:opacity-60">
        {pending ? "Envoi…" : "Valider et envoyer"}
      </button>
    </form>
  );
}
