import { DEMO_TODAY } from "./domain/dates";

export function isDemoMode(): boolean {
  return process.env.DEMO_MODE !== "false";
}

export function appToday(): string {
  const override = process.env.APP_TODAY;
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override;
  if (isDemoMode()) return DEMO_TODAY;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
}

export function appNowIso(): string {
  if (!isDemoMode() && !process.env.APP_TODAY) return new Date().toISOString();
  return `${appToday()}T${new Date().toISOString().slice(11)}`;
}

export function appOrigin(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}
