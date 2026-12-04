const KIND = {
  company: "1",
  profile: "2",
  customer: "3",
  demand: "4",
  qualification: "5",
  deal: "6",
  catalog: "7",
  quote: "8",
  line: "9",
  signature: "a",
  invoice: "b",
  intervention: "c",
  activity: "d",
  reminder: "e",
  email: "f",
} as const;

export type EntityKind = keyof typeof KIND;

export function entityId(kind: EntityKind, n: number): string {
  const head = `${KIND[kind]}${n.toString(16).padStart(7, "0")}`;
  return `${head}-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
}

export const COMPANY_ID = entityId("company", 1);
export const MARC_ID = entityId("profile", 1);
export const LEA_ID = entityId("profile", 2);
