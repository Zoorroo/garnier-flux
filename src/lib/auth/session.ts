import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "gf_session";
const FOURTEEN_DAYS_MS = 1000 * 60 * 60 * 24 * 14;

function secret(): string {
  return process.env.DEMO_SESSION_SECRET || "garnier-flux-dev-session";
}

export function signSession(userId: string, now?: number): string {
  const issuedAt = now ?? Date.now();
  const payload = Buffer.from(JSON.stringify({ userId, exp: issuedAt + FOURTEEN_DAYS_MS })).toString("base64url");
  const signature = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function readSession(token: string | undefined, now?: number): string | null {
  if (!token) return null;
  const clock = now ?? Date.now();
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { userId?: string; exp?: number };
    if (!data.userId || typeof data.exp !== "number" || data.exp < clock) return null;
    return data.userId;
  } catch {
    return null;
  }
}
