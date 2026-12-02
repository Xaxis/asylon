// Gives every member who still has no orangecheck identity one through OC Connect, and sends any
// deletions still owed: the same work as the daily job (server/oc/provision.ts, sweepOc), run once,
// for the members who joined before provisioning was switched on. It is idempotent: a member who
// has a did:oc, signed in with their own orangecheck, or was deleted on Connect is never sent, so
// running it twice provisions no one twice.
//
// Run: pnpm --filter @asylon/site oc-backfill            (says what it would do, sends nothing)
//      pnpm --filter @asylon/site oc-backfill -- --send  (provisions)
// Reads DATABASE_URL, OC_CONNECT_KEY and OC_ORIGIN from the repository's .env. Unlike a dev
// server, it may use the production Connect app: running it is the explicit step. It prints
// counts and member ids only, never a key or an address. It runs with type transforms, not just
// type stripping, because server/sql.ts declares parameter properties.

import pg from "pg";
import { ocConfig } from "../server/oc/config.ts";
import { pgStore, sweepOc } from "../server/oc/provision.ts";
import { createSql } from "../server/sql.ts";
import { SUPABASE_ROOT_CA } from "../server/supabase-ca.ts";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const send = process.argv.includes("--send");
const { connect } = ocConfig(process.env, { liveConnect: true });
if (!connect) throw new Error("OC_CONNECT_KEY is not set");

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const pool = new pg.Pool({
  connectionString: url,
  ssl: local ? false : { ca: SUPABASE_ROOT_CA, rejectUnauthorized: true },
  max: 1,
});
const store = pgStore(createSql(pool));
try {
  const pending = await store.pending(1000);
  const queued = await store.queued(1000);
  console.log(
    `${connect.origin}: ${pending.length} member(s) without an identity, ${queued.length} deletion(s) owed`,
  );
  if (!send) {
    console.log("nothing sent; run again with --send to provision");
  } else {
    const out = await sweepOc(
      { connect, store, log: (line) => console.log(`  ${line}`) },
      { limit: 1000 },
    );
    console.log(JSON.stringify(out));
    const left = await store.pending(1000);
    console.log(`${left.length} member(s) still without an identity`);
    if (out !== "off" && out.failed + out.delete_failed > 0) process.exitCode = 1;
  }
} finally {
  await pool.end();
}
