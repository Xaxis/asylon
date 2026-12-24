import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pool } from "pg";
import { createSql } from "../server/sql.ts";

/** A pool that answers every query with no rows and records which connection each went through. */
function fakePool() {
  const sent: string[] = [];
  // begin, commit and rollback go as plain strings; queries as { text, values }.
  const answer = (via: string) => async (q: string | { text: string }) => {
    sent.push(`${via}: ${typeof q === "string" ? q : q.text}`);
    return { rows: [], rowCount: 0 };
  };
  const client = { query: answer("tx"), release() {} };
  const pool = { query: answer("pool"), connect: async () => client };
  return { sql: createSql(pool as unknown as Pool), sent };
}

test("a query through the pool inside a transaction throws, naming the fix", async () => {
  const { sql, sent } = fakePool();
  await assert.rejects(
    sql.begin(async (tx) => {
      await tx`select 1`;
      await sql`select 2`;
    }),
    /inside a transaction .*through the transaction \(tx\).*select 2/,
  );
  assert.deepEqual(sent, ["tx: begin", "tx: select 1", "tx: rollback"]);
});

test("a function handed tx reads through it, and the pool works again after commit", async () => {
  const { sql, sent } = fakePool();
  const read = (q = sql) => q`select 3`;
  let later: Promise<unknown> = Promise.resolve();
  await sql.begin(async (tx) => {
    await read(tx);
    // Work the transaction starts that runs on after it ends may use the pool.
    later = new Promise((r) => setTimeout(r, 5)).then(() => sql`select 4`);
  });
  await later;
  await sql`select 5`;
  assert.deepEqual(sent, [
    "tx: begin",
    "tx: select 3",
    "tx: commit",
    "pool: select 4",
    "pool: select 5",
  ]);
});

test("a transaction begun inside another throws", async () => {
  const { sql } = fakePool();
  await assert.rejects(
    sql.begin(() => sql.begin(async () => 1)),
    /begun inside another/,
  );
});

test("an interpolated pool fragment inside a transaction is only text, so it passes", async () => {
  const { sql, sent } = fakePool();
  await sql.begin(async (tx) => {
    await tx`select * from t where ${sql`a = ${1}`}`;
  });
  assert.deepEqual(sent, ["tx: begin", "tx: select * from t where a = $1", "tx: commit"]);
});
