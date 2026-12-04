import "server-only";
import { isDemoMode } from "./demo";
import { DomainError } from "./domain/types";
import type { OutboundMail } from "./domain/messages";

export async function deliverMail(message: OutboundMail & { to: string }): Promise<"log" | "resend"> {
  if (isDemoMode()) return "log";
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new DomainError("RESEND_API_KEY est requis hors démonstration.");
  const from = process.env.MAIL_FROM || "Garnier Plomberie <devis@garnier-plomberie.fr>";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new DomainError(`L'envoi d'e-mail a échoué (${response.status}). ${detail.slice(0, 180)}`);
  }
  return "resend";
}
