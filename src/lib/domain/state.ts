import { DomainError, type QuoteStatus, type Stage } from "./types";

export function assertCanSend(stage: Stage, status: QuoteStatus): void {
  if (stage !== "devis_a_valider" || status !== "brouillon") {
    throw new DomainError("Seul un brouillon en attente de validation peut être envoyé.");
  }
}

export function assertCanSign(status: QuoteStatus): void {
  if (status !== "envoye") {
    throw new DomainError("Ce devis n'est pas ouvert à la signature.");
  }
}

export function assertCanLose(stage: Stage): void {
  if (stage === "signe" || stage === "perdu") {
    throw new DomainError("Cette affaire ne peut plus être marquée perdue.");
  }
}

export function assertCanPrepare(stage: Stage, hasQuote: boolean): void {
  if (stage !== "nouvelle_demande" || hasQuote) {
    throw new DomainError("Le brouillon ne peut pas être préparé dans cet état.");
  }
}
