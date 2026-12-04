import type { QuoteLine } from "./types";

export const DEPOSIT_RATE = 0.3;

export function vatRateFor(kind: "particulier" | "pro" | "syndic"): number {
  return kind === "pro" ? 0.2 : 0.1;
}

export function lineAmount(line: QuoteLine): number {
  return Math.round(line.quantity * line.unitPriceCents);
}

export type QuoteTotals = {
  ht: number;
  vat: number;
  ttc: number;
  deposit: number;
};

export function priceQuote(lines: QuoteLine[], vatRate: number, depositRate = DEPOSIT_RATE): QuoteTotals {
  const ht = lines.reduce((sum, line) => sum + lineAmount(line), 0);
  const vat = Math.round(ht * vatRate);
  const ttc = ht + vat;
  return { ht, vat, ttc, deposit: Math.round(ttc * depositRate) };
}

export function formatEuro(cents: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
}

export function quoteNumber(year: number, sequence: number): string {
  return `DEV-${year}-${String(sequence).padStart(3, "0")}`;
}

export function invoiceNumber(year: number, sequence: number): string {
  return `FAC-${year}-${String(sequence).padStart(3, "0")}`;
}
