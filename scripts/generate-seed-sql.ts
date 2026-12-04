import { writeFileSync } from "node:fs";
import { createSeed } from "../src/lib/data/seed";
import { renderSeedSql } from "../src/lib/data/seed-sql";

const sql = renderSeedSql(createSeed());
writeFileSync(new URL("../supabase/seed.sql", import.meta.url), sql);
console.log(`Wrote supabase/seed.sql (${sql.length} bytes)`);
