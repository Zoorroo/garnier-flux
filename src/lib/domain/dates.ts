export const DEMO_TODAY = "2025-11-21";

export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate.slice(0, 10)}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function weekStart(today: string): string {
  const date = new Date(`${today.slice(0, 10)}T12:00:00Z`);
  const day = date.getUTCDay();
  const diff = day === 0 ? 6 : day - 1;
  date.setUTCDate(date.getUTCDate() - diff);
  return date.toISOString().slice(0, 10);
}

export function calendarDaysBetween(fromIso: string, today: string): number {
  const start = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const end = Date.parse(`${today.slice(0, 10)}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
}

export function shortDate(iso: string): string {
  const [, month, day] = iso.slice(0, 10).split("-");
  return `${day}/${month}`;
}

export function longDate(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Paris",
  }).format(new Date(iso));
}

const WEEKDAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"] as const;

/** Next Tuesday/Wednesday slot. Friday 21 Nov 2025 → mardi 25 ou mercredi 26. */
export function nextInterventionWindow(today: string): { start: string; label: string } {
  let cursor = addDays(today, 1);
  for (let step = 0; step < 14; step += 1) {
    const date = new Date(`${cursor}T12:00:00Z`);
    if (date.getUTCDay() === 2) {
      const wednesday = addDays(cursor, 1);
      const tueName = WEEKDAYS[2];
      const wedName = WEEKDAYS[3];
      return {
        start: cursor,
        label: `${tueName} ${Number(cursor.slice(8))} ou ${wedName} ${Number(wednesday.slice(8))}`,
      };
    }
    cursor = addDays(cursor, 1);
  }
  return { start: addDays(today, 4), label: "sous 7 jours" };
}

export function atHour(day: string, hour = 8): string {
  return `${day}T${String(hour).padStart(2, "0")}:00:00.000Z`;
}
