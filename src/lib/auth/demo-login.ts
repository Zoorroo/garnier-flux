import { timingSafeEqual } from "node:crypto";
import { entityId } from "../data/ids";

export const DEMO_PASSWORD = "garnier-demo";

export const DEMO_ACCOUNTS = [
  { id: entityId("profile", 1), email: "marc.garnier@garnier-plomberie.fr", name: "Marc Garnier", blurb: "Artisan · valide les devis" },
  { id: entityId("profile", 2), email: "lea.garnier@garnier-plomberie.fr", name: "Léa Garnier", blurb: "Artisan · même pipeline" },
] as const;

export function verifyDemoLogin(email: string, password: string): string | null {
  const account = DEMO_ACCOUNTS.find((item) => item.email === email.trim().toLowerCase());
  if (!account) return null;
  const given = Buffer.from(password);
  const expected = Buffer.from(DEMO_PASSWORD);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return account.id;
}
