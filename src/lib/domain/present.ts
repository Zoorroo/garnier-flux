import { calendarDaysBetween, shortDate } from "./dates";
import type { BadgeKey, Stage } from "./types";

export type Badge = { text: string; tone: "auto" | "neutral" };

export function presentBadge(input: {
  stage: Stage;
  badgeKey: BadgeKey | null;
  sentOn: string | null;
  today: string;
  openedCount: number;
  j3Sent: boolean;
  j7Sent: boolean;
  scheduledOn: string | null;
  hasInvoice: boolean;
  preferPlan: boolean;
}): Badge {
  if (input.stage === "perdu") return { text: "archivé", tone: "neutral" };
  if (input.stage === "signe") {
    if (input.preferPlan && input.scheduledOn) return { text: `planifié le ${shortDate(input.scheduledOn)}`, tone: "neutral" };
    if (input.hasInvoice) return { text: "acompte facturé", tone: "neutral" };
    return { text: "signé", tone: "neutral" };
  }
  if (input.stage === "devis_a_valider") return { text: "brouillon prêt", tone: "auto" };
  if (input.stage === "devis_envoye" && input.sentOn) {
    const days = calendarDaysBetween(input.sentOn, input.today);
    if (input.openedCount >= 2 && days < 3 && !input.j3Sent) {
      return { text: `ouvert ${input.openedCount} fois`, tone: "neutral" };
    }
    if (days >= 7 && !input.j7Sent) return { text: "relance J+7 programmée", tone: "neutral" };
    if (days >= 3 && !input.j3Sent) return { text: "relance J+3 programmée", tone: "neutral" };
    if (input.j3Sent && !input.j7Sent) return { text: "relance J+7 programmée", tone: "neutral" };
    if (days <= 0) return { text: "envoyé aujourd'hui", tone: "neutral" };
    return { text: `envoyé il y a ${days} j`, tone: "neutral" };
  }
  if (input.badgeKey === "photo_manquante") return { text: "photo manquante demandée", tone: "auto" };
  if (input.badgeKey === "a_rappeler") return { text: "à rappeler", tone: "neutral" };
  if (input.badgeKey === "telephone") return { text: "prise par téléphone", tone: "neutral" };
  return { text: "qualifiée automatiquement", tone: "auto" };
}

export const STAGE_META: { stage: Stage; label: string; color: string }[] = [
  { stage: "nouvelle_demande", label: "Nouvelle demande", color: "#3b5bdb" },
  { stage: "devis_a_valider", label: "Devis à valider", color: "#e8590c" },
  { stage: "devis_envoye", label: "Devis envoyé", color: "#1098ad" },
  { stage: "signe", label: "Signé", color: "#2f9e44" },
  { stage: "perdu", label: "Perdu", color: "#868e96" },
];
