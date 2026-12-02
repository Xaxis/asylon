import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

// DATABASE_URL is Supabase's transaction pooler: a server connection serves each client in turn,
// and a session-level SET stays on it for whoever borrows it next. On 2026-12-02 one probe's
// `set default_transaction_read_only = on` made the live site's sign-in fail. Code sets things
// only for its own transaction: `set local`, or set_config(..., true).
const repo = new URL("../../", import.meta.url).pathname;
const roots = [
  "site/server",
  "site/scripts",
  "site/app",
  "site/lib",
  "tools",
  "scripts",
  "model/src",
];

function sources(dir: string): string[] {
  return readdirSync(join(repo, dir), { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && /\.(ts|tsx|mjs|js)$/.test(d.name))
    .map((d) => join(d.parentPath, d.name))
    .filter((f) => !f.includes("node_modules"));
}

/** Statements that set something for the whole session, in a query's opening string. */
export function sessionSets(source: string): string[] {
  const out: string[] = [];
  const opening = /(?:query|unsafe)\(\s*["'`]\s*(set\b[^"'`]*)|sql`\s*(set\b[^`]*)/gi;
  for (const m of source.matchAll(opening)) {
    const stmt = (m[1] ?? m[2] ?? "").trim();
    if (/^set\s+local\b/i.test(stmt)) continue;
    out.push(stmt.slice(0, 80));
  }
  for (const m of source.matchAll(/set_config\([^)]*,\s*false\s*\)/gi)) out.push(m[0]);
  for (const m of source.matchAll(/default_transaction_read_only\s*=\s*on/gi)) out.push(m[0]);
  return out;
}

test("no code sets anything for a whole database session", () => {
  const found: Record<string, string[]> = {};
  for (const root of roots)
    for (const f of sources(root)) {
      if (f.endsWith("pooler.test.ts")) continue;
      const hits = sessionSets(readFileSync(f, "utf8"));
      if (hits.length) found[f.slice(repo.length)] = hits;
    }
  assert.deepEqual(found, {});
});

test("the check finds a session SET and lets a local one through", () => {
  assert.deepEqual(
    sessionSets('await db.query("set default_transaction_read_only = on")').length,
    2,
  );
  assert.deepEqual(sessionSets('await client.query("set client_min_messages = warning")'), [
    "set client_min_messages = warning",
  ]);
  assert.deepEqual(
    sessionSets('await client.query("set local client_min_messages = warning")'),
    [],
  );
  assert.deepEqual(sessionSets("sql`set search_path = asylon`"), ["set search_path = asylon"]);
  assert.deepEqual(sessionSets("select set_config('x', 'off', false)"), [
    "set_config('x', 'off', false)",
  ]);
  assert.deepEqual(sessionSets("select set_config('x', 'off', true)"), []);
});
