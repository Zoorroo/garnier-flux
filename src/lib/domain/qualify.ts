import { catalogFromProducts, suggestedLineLabels, workLabel } from "./catalog";
import type { CatalogItem, QualificationPayload, Urgency, WorkType } from "./types";

export type QualifyInput = {
  workTypeHint: WorkType | null;
  description: string;
  postalCode: string;
  hasPhoto: boolean;
};

export type QualificationCore = {
  workType: WorkType;
  urgency: Urgency;
  zoneCovered: boolean;
  zoneLabel: string;
  missing: string[];
  suggestedLines: string[];
  summary: string;
  provider: "rules" | "llm";
  confidence: number;
};

const COMPANY_ID = "catalog";

let cachedCatalog: CatalogItem[] | null = null;

function defaultCatalog(): CatalogItem[] {
  cachedCatalog ??= catalogFromProducts(COMPANY_ID, (code) => code);
  return cachedCatalog;
}

export function zoneFor(postalCode: string): { covered: boolean; label: string } {
  if (postalCode === "74000") return { covered: true, label: "Annecy (74000) · couverte" };
  if (postalCode.startsWith("74")) return { covered: true, label: `Haute-Savoie (${postalCode}) · couverte` };
  return { covered: false, label: `${postalCode} · hors zone habituelle` };
}

export function urgencyLabel(urgency: Urgency): string {
  if (urgency === "sous_7_jours") return "sous 7 jours";
  if (urgency === "planifie") return "planifié";
  return "urgent";
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

export function detectWorkType(hint: WorkType | null, description: string): WorkType {
  const text = normalize(description);
  if (hint === "colonne" || /syndic|copropri|colonne/.test(text)) return "colonne";
  if (hint && hint !== "autre") return hint;
  if (/wc|toilette|cuvette/.test(text)) return "wc";
  if (/salle de bain|douche|italienne/.test(text)) return "salle_de_bain";
  if (/chaudiere/.test(text)) return "chaudiere";
  if (/adoucisseur/.test(text)) return "adoucisseur";
  if (/chauffe[- ]eau|ballon|eau chaude/.test(text)) return "chauffe_eau";
  if (/fuite|siphon|evier|inond/.test(text)) return "fuite";
  return hint ?? "autre";
}

export function detectUrgency(description: string, workType: WorkType): Urgency {
  const text = normalize(description);
  if (workType === "fuite" || /urgent|aujourd|inond|degat/.test(text)) return "urgent";
  if (workType === "chauffe_eau" || /sous 7|cette semaine|plus d.eau chaude|depuis hier/.test(text)) return "sous_7_jours";
  return "planifie";
}

export function detectMissing(workType: WorkType, hasPhoto: boolean): string[] {
  const missing: string[] = [];
  if ((workType === "chauffe_eau" || workType === "chaudiere") && !hasPhoto) missing.push("photo plaque signalétique");
  if (workType === "fuite" && !hasPhoto) missing.push("photo de la fuite");
  if (workType === "colonne") missing.push("rappel syndic");
  return missing;
}

export function canDraft(workType: WorkType, missing: readonly string[]): boolean {
  return missing.length === 0 && workType !== "colonne" && workType !== "autre";
}

export function qualifyWithRules(input: QualifyInput, catalog: readonly CatalogItem[] = defaultCatalog()): QualificationCore {
  const workType = detectWorkType(input.workTypeHint, input.description);
  const urgency = detectUrgency(input.description, workType);
  const zone = zoneFor(input.postalCode);
  const missing = detectMissing(workType, input.hasPhoto);
  const suggestedLines = suggestedLineLabels(workType, catalog);
  const hinted = input.workTypeHint && input.workTypeHint === workType;
  const confidence = workType === "autre" ? 0.4 : hinted ? 0.9 : 0.72;
  return {
    workType,
    urgency,
    zoneCovered: zone.covered,
    zoneLabel: zone.label,
    missing,
    suggestedLines,
    summary: `${workLabel(workType)} · ${urgencyLabel(urgency)} · ${zone.label}`,
    provider: "rules",
    confidence,
  };
}

export function qualificationPayload(result: Pick<QualificationCore, "workType" | "urgency" | "zoneLabel" | "missing" | "suggestedLines">): QualificationPayload {
  return {
    type: workLabel(result.workType),
    urgence: urgencyLabel(result.urgency),
    zone: result.zoneLabel,
    pieces_manquantes: result.missing,
    lignes_devis: result.suggestedLines,
  };
}

export const SAMPLE_DEMAND: QualifyInput = {
  workTypeHint: "chauffe_eau",
  description: "Chauffe-eau électrique de 15 ans, plus d'eau chaude depuis hier. Maison, garage au sous-sol.",
  postalCode: "74000",
  hasPhoto: false,
};

export function llmAllowed(): boolean {
  return process.env.DEMO_MODE === "false" && process.env.QUALIFIER_PROVIDER === "openai" && Boolean(process.env.OPENAI_API_KEY);
}

export async function qualifyDemand(input: QualifyInput, catalog?: readonly CatalogItem[]): Promise<QualificationCore> {
  const rules = qualifyWithRules(input, catalog);
  if (!llmAllowed()) return rules;
  try {
    const { qualifyWithOpenAi } = await import("./qualify-llm");
    const llm = await qualifyWithOpenAi(input);
    const workType = llm.workType;
    return {
      ...rules,
      workType,
      urgency: llm.urgency,
      missing: llm.missing,
      suggestedLines: suggestedLineLabels(workType, catalog ?? defaultCatalog()),
      summary: llm.summary,
      provider: "llm",
      confidence: llm.confidence,
    };
  } catch {
    return rules;
  }
}
