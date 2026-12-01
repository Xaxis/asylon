import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CRITERION_IDS } from "../lib/stages.ts";

test("the database accepts exactly the criteria a steward can choose", () => {
  const sql = readFileSync(
    new URL("../db/migrations/0004_stage_criterion.sql", import.meta.url),
    "utf8",
  );
  const allowed = [...(sql.match(/criterion in \(([^)]*)\)/)?.[1] ?? "").matchAll(/'([a-z_]+)'/g)]
    .map((m) => m[1])
    .sort();
  assert.ok(allowed.length > 0, "the migration lists the criteria");
  assert.deepEqual(allowed, [...CRITERION_IDS].sort());
});
