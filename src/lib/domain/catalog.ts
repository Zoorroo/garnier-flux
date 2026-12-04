import type { CatalogItem, WorkType } from "./types";

export type Product = {
  code: string;
  label: string;
  shortLabel: string;
  unitPriceCents: number;
};

export const PRODUCTS: readonly Product[] = [
  { code: "DEP-EVAC", label: "Dépose et évacuation de l'ancien appareil", shortLabel: "dépose", unitPriceCents: 22_000 },
  { code: "CE-200", label: "Chauffe-eau électrique 200 L", shortLabel: "fourniture 200 L", unitPriceCents: 89_000 },
  { code: "CE-POSE", label: "Pose, raccordements, groupe de sécurité", shortLabel: "pose", unitPriceCents: 48_000 },
  { code: "MES", label: "Mise en service et contrôle", shortLabel: "mise en service", unitPriceCents: 12_000 },
  { code: "DEP-DEPL", label: "Déplacement", shortLabel: "déplacement", unitPriceCents: 6_500 },
  { code: "FUITE-REP", label: "Recherche et réparation de fuite", shortLabel: "réparation", unitPriceCents: 14_500 },
  { code: "FUITE-FOUR", label: "Fournitures (joints, siphon)", shortLabel: "fournitures", unitPriceCents: 2_800 },
  { code: "SDB-DEPOSE", label: "Dépose de la salle de bain existante", shortLabel: "dépose", unitPriceCents: 65_000 },
  { code: "SDB-ETANCH", label: "Étanchéité et receveur", shortLabel: "étanchéité", unitPriceCents: 89_000 },
  { code: "SDB-PLOMB", label: "Plomberie, évacuations, robinetterie", shortLabel: "plomberie", unitPriceCents: 120_000 },
  { code: "SDB-POSE", label: "Pose et finitions plomberie", shortLabel: "pose", unitPriceCents: 95_000 },
  { code: "WC-DEPOSE", label: "Dépose de l'ancien WC", shortLabel: "dépose", unitPriceCents: 9_000 },
  { code: "WC-SUSP", label: "WC suspendu et bâti-support", shortLabel: "fourniture WC", unitPriceCents: 42_000 },
  { code: "WC-POSE", label: "Pose, raccordements, habillage", shortLabel: "pose", unitPriceCents: 38_000 },
  { code: "CH-DEPOSE", label: "Dépose de la chaudière", shortLabel: "dépose", unitPriceCents: 28_000 },
  { code: "CH-GAZ", label: "Chaudière gaz à condensation", shortLabel: "fourniture chaudière", unitPriceCents: 320_000 },
  { code: "CH-POSE", label: "Pose, raccordements, mise en service", shortLabel: "pose", unitPriceCents: 110_000 },
  { code: "BALLON", label: "Ballon électrique 200 L", shortLabel: "ballon", unitPriceCents: 78_000 },
  { code: "BALLON-POSE", label: "Pose du ballon", shortLabel: "pose ballon", unitPriceCents: 36_000 },
  { code: "ADOUC", label: "Adoucisseur d'eau", shortLabel: "adoucisseur", unitPriceCents: 145_000 },
  { code: "ADOUC-POSE", label: "Pose de l'adoucisseur et by-pass", shortLabel: "pose adoucisseur", unitPriceCents: 38_000 },
];

export const TEMPLATES: Record<WorkType, readonly string[] | null> = {
  chauffe_eau: ["DEP-EVAC", "CE-200", "CE-POSE", "MES"],
  fuite: ["DEP-DEPL", "FUITE-REP", "FUITE-FOUR"],
  salle_de_bain: ["SDB-DEPOSE", "SDB-ETANCH", "SDB-PLOMB", "SDB-POSE"],
  wc: ["WC-DEPOSE", "WC-SUSP", "WC-POSE"],
  chaudiere: ["CH-DEPOSE", "CH-GAZ", "CH-POSE"],
  adoucisseur: ["BALLON", "BALLON-POSE", "ADOUC", "ADOUC-POSE"],
  colonne: null,
  autre: null,
};

export function catalogFromProducts(companyId: string, idFor: (code: string) => string): CatalogItem[] {
  return PRODUCTS.map((product) => ({
    id: idFor(product.code),
    companyId,
    code: product.code,
    label: product.label,
    shortLabel: product.shortLabel,
    unitPriceCents: product.unitPriceCents,
  }));
}

export function productByCode(catalog: readonly CatalogItem[], code: string): CatalogItem {
  const found = catalog.find((item) => item.code === code);
  if (!found) throw new Error(`Article inconnu : ${code}`);
  return found;
}

export function suggestedLineLabels(workType: WorkType, catalog: readonly CatalogItem[]): string[] {
  const codes = TEMPLATES[workType];
  if (!codes) return [];
  return codes.map((code) => productByCode(catalog, code).shortLabel);
}

export function workLabel(workType: WorkType): string {
  const labels: Record<WorkType, string> = {
    fuite: "fuite",
    chauffe_eau: "remplacement chauffe-eau",
    salle_de_bain: "salle de bain",
    chaudiere: "chaudière gaz",
    wc: "remplacement WC",
    colonne: "colonne d'eau",
    adoucisseur: "ballon et adoucisseur",
    autre: "autre",
  };
  return labels[workType];
}

export function chipLabel(workType: WorkType): string {
  const labels: Record<WorkType, string> = {
    fuite: "Fuite",
    chauffe_eau: "Chauffe-eau",
    salle_de_bain: "Salle de bain",
    chaudiere: "Chaudière",
    wc: "WC",
    colonne: "Colonne",
    adoucisseur: "Adoucisseur",
    autre: "Autre",
  };
  return labels[workType];
}
