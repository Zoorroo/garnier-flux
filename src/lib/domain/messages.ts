import { formatEuro, type QuoteTotals } from "./money";
import type { QuoteLine } from "./types";

export type OutboundMail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

function row(label: string, value: string): string {
  return `<tr><td style="padding:10px 14px;border-bottom:1px solid #dfe4ec">${label}</td><td style="padding:10px 14px;border-bottom:1px solid #dfe4ec;text-align:right">${value}</td></tr>`;
}

export function quoteMail(input: {
  customerName: string;
  subjectLabel: string;
  lines: QuoteLine[];
  totals: QuoteTotals;
  signUrl: string;
  interventionLabel: string;
}): OutboundMail {
  const linesText = input.lines
    .map((line) => `- ${line.label} × ${line.quantity} — ${formatEuro(Math.round(line.quantity * line.unitPriceCents))}`)
    .join("\n");
  const text = [
    `Bonjour ${input.customerName},`,
    "",
    "Merci pour votre demande. Voici le devis, établi d'après votre description. Marc Garnier l'a validé avant cet envoi.",
    "",
    linesText,
    "",
    `Total HT ${formatEuro(input.totals.ht)}`,
    `TVA ${formatEuro(input.totals.vat)}`,
    `Total TTC ${formatEuro(input.totals.ttc)}`,
    `Acompte à la signature (30 %) ${formatEuro(input.totals.deposit)}`,
    `Intervention possible : ${input.interventionLabel}`,
    "",
    `Signer le devis en ligne : ${input.signUrl}`,
    "",
    "Une question ? Répondez simplement à cet e-mail. — Marc Garnier",
  ].join("\n");
  const html = `<div style="font-family:Inter,Arial,sans-serif;color:#14284B;font-size:14px;line-height:1.55">
    <p>Bonjour ${escapeHtml(input.customerName)},</p>
    <p>Merci pour votre demande. Voici le devis, établi d'après votre description. Marc Garnier l'a validé avant cet envoi.</p>
    <table style="width:100%;border-collapse:collapse;border:1px solid #dfe4ec;border-radius:10px">${input.lines
      .map((line) => row(escapeHtml(line.label), `${line.quantity} · ${formatEuro(Math.round(line.quantity * line.unitPriceCents))}`))
      .join("")}
      ${row("Intervention possible", escapeHtml(input.interventionLabel))}
      ${row("Total TTC", formatEuro(input.totals.ttc))}
      ${row("Acompte 30 %", formatEuro(input.totals.deposit))}
    </table>
    <p><a href="${input.signUrl}" style="display:inline-block;background:#14284B;color:#fff;padding:12px 18px;border-radius:9px;text-decoration:none">Signer le devis en ligne</a></p>
    <p style="color:#5d6b82">Une question ? Répondez simplement à cet e-mail. — Marc Garnier</p>
  </div>`;
  return {
    to: "",
    subject: `Votre devis — ${input.subjectLabel}`,
    text,
    html,
  };
}

export function reminderMail(input: { customerName: string; kind: "j3" | "j7"; signUrl: string; number: string }): OutboundMail {
  const when = input.kind === "j3" ? "il y a quelques jours" : "la semaine dernière";
  const text = `Bonjour ${input.customerName},\n\nJe me permets de revenir vers vous au sujet du devis ${input.number}, envoyé ${when}. Le lien de signature est toujours valable :\n${input.signUrl}\n\n— Marc Garnier`;
  return {
    to: "",
    subject: input.kind === "j3" ? `Votre devis ${input.number} est toujours valable` : `Dernière relance — devis ${input.number}`,
    text,
    html: `<p>Bonjour ${escapeHtml(input.customerName)},</p><p>Je me permets de revenir vers vous au sujet du devis ${escapeHtml(input.number)}, envoyé ${when}. <a href="${input.signUrl}">Signer le devis en ligne</a>.</p><p>— Marc Garnier</p>`,
  };
}

export function signatureMail(input: {
  customerName: string;
  number: string;
  invoiceNumber: string;
  deposit: string;
  when: string;
  invoiceUrl: string;
}): OutboundMail {
  const text = `Bonjour ${input.customerName},\n\nVotre signature du devis ${input.number} est enregistrée. La facture d'acompte ${input.invoiceNumber} de ${input.deposit} est prête : ${input.invoiceUrl}\nIntervention prévue : ${input.when}.\n\n— Marc Garnier`;
  return {
    to: "",
    subject: `Devis signé — acompte ${input.invoiceNumber}`,
    text,
    html: `<p>Bonjour ${escapeHtml(input.customerName)},</p><p>Votre signature du devis ${escapeHtml(input.number)} est enregistrée. La facture d'acompte ${escapeHtml(input.invoiceNumber)} (${escapeHtml(input.deposit)}) est prête.</p><p><a href="${input.invoiceUrl}">Télécharger la facture d'acompte</a></p><p>Intervention prévue : ${escapeHtml(input.when)}.</p><p>— Marc Garnier</p>`,
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
