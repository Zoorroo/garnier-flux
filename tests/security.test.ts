import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readSession, signSession } from "../src/lib/auth/session";
import { createSeed } from "../src/lib/data/seed";
import { renderSeedSql } from "../src/lib/data/seed-sql";
import { secretsMatch } from "../src/lib/secrets";

const migration = readFileSync("supabase/migrations/20261204120000_init_schema.sql", "utf8");

const tables = [
  "companies",
  "profiles",
  "customers",
  "demands",
  "qualifications",
  "deals",
  "catalog_items",
  "quotes",
  "quote_lines",
  "signatures",
  "invoices",
  "interventions",
  "activities",
  "reminders",
  "emails",
];

describe("row level security", () => {
  it("active RLS forcée sur chaque table", () => {
    for (const table of tables) {
      expect(migration).toContain(`alter table public.${table} enable row level security`);
      expect(migration).toContain(`alter table public.${table} force row level security`);
    }
  });

  it("n'utilise pas les métadonnées éditables par l'utilisateur", () => {
    expect(migration).not.toContain("raw_user_meta_data");
    expect(migration).not.toContain("auth.jwt() -> 'user_metadata'");
    expect(migration).toContain("raw_app_meta_data");
    expect(migration).toContain("(select auth.uid())");
    expect(migration).toContain("from public, anon");
    expect(migration).toContain("with check");
  });
});

describe("seed SQL", () => {
  it("reproduit le jeu TypeScript et les comptes", () => {
    const sql = renderSeedSql(createSeed());
    expect(sql).toContain("Garnier Plomberie");
    expect(sql).toContain("marc.garnier@garnier-plomberie.fr");
    expect(sql).toContain("lea.garnier@garnier-plomberie.fr");
    expect(sql).toContain("Mme Dupuis");
    expect(sql).toContain("extensions.crypt(");
    expect(sql).toContain("garnier-demo");
    expect(sql.match(/insert into public\.deals/g)).toHaveLength(1);
  });
});

describe("session et secrets", () => {
  it("signe un cookie et rejette une signature altérée ou expirée", () => {
    const token = signSession("20000001-0000-4000-8000-000000000001", 1_700_000_000_000);
    expect(readSession(token, 1_700_000_000_000)).toBe("20000001-0000-4000-8000-000000000001");
    expect(readSession(`${token}x`, 1_700_000_000_000)).toBeNull();
    expect(readSession(token, 1_700_000_000_000 + 1000 * 60 * 60 * 24 * 30)).toBeNull();
  });

  it("compare les secrets sans accepter une chaîne vide", () => {
    expect(secretsMatch("demo-cron", "demo-cron")).toBe(true);
    expect(secretsMatch("demo-cron", "autre")).toBe(false);
    expect(secretsMatch(null, "demo-cron")).toBe(false);
  });
});
