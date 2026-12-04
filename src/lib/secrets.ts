import { timingSafeEqual } from "node:crypto";
import { isDemoMode } from "./demo";

export function requiredSecret(envName: string, demoFallback: string): string {
  const value = process.env[envName];
  if (value) return value;
  if (!isDemoMode()) throw new Error(`${envName} est requis.`);
  return demoFallback;
}

export function secretsMatch(given: string | null, expected: string): boolean {
  if (!given) return false;
  const actual = Buffer.from(given);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length) return false;
  return timingSafeEqual(actual, wanted);
}

export function clientIp(header: string | null): string {
  const first = header?.split(",")[0]?.trim();
  return first && first.length > 0 ? first.slice(0, 64) : "0.0.0.0";
}
