// Publishes the Register's documents (agreements/<id>/v<n>.md) to the database, each version
// once, with the same rule as the admin panel's Publish action (server/documents.ts): a version
// already published must hash the same as its file, or this stops; each new version gets a ledger
// entry, so its hash is anchored in Bitcoin with the next batch.
//
// Run: pnpm --filter @asylon/site publish-documents   (reads DATABASE_URL from the repository's .env)

import { fileURLToPath } from "node:url";
import pg from "pg";
import { publishVersion, readRegister } from "../server/documents.ts";
import { SUPABASE_ROOT_CA } from "../server/supabase-ca.ts";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const docs = readRegister(fileURLToPath(new URL("../../", import.meta.url)));
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const client = new pg.Client({
  connectionString: url,
  ssl: local ? false : { ca: SUPABASE_ROOT_CA, rejectUnauthorized: true },
});

await client.connect();
let added = 0;
try {
  for (const d of docs) {
    if (!(await publishVersion(client, d))) continue;
    added++;
    console.log(`published ${d.id} v${d.version} ${d.sha256}`);
  }
  console.log(`${docs.length} document version(s) in the Register, ${added} newly published`);
} finally {
  await client.end();
}
