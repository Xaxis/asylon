// Publishes the Register's documents (agreements/<id>/v<n>.md) to the database, each version
// once. A version already published must hash the same as its file, or this stops: a published
// text never changes, a change is a new version. Each new version also gets a ledger entry, so
// its hash is anchored in Bitcoin with the next daily batch.
//
// Run: pnpm --filter @asylon/site publish-documents   (reads DATABASE_URL from the repository's .env)

import { createHash, randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { leafHash } from "../../model/src/merkle.ts";
import { parseRegisterDoc } from "../lib/register.ts";
import { SUPABASE_ROOT_CA } from "../server/supabase-ca.ts";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const root = new URL("../../agreements/", import.meta.url);
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const client = new pg.Client({
  connectionString: url,
  ssl: local ? false : { ca: SUPABASE_ROOT_CA, rejectUnauthorized: true },
});

const docs = [];
for (const id of readdirSync(root).sort()) {
  if (!/^[a-z0-9-]+$/.test(id)) continue;
  for (const file of readdirSync(new URL(`${id}/`, root))) {
    const m = /^v(\d+)\.md$/.exec(file);
    if (!m) continue;
    const text = readFileSync(new URL(`${id}/${file}`, root), "utf8").replace(/\r\n/g, "\n");
    const doc = parseRegisterDoc(id, Number(m[1]), text);
    docs.push({ ...doc, sha256: createHash("sha256").update(text, "utf8").digest("hex") });
  }
}

await client.connect();
let added = 0;
try {
  for (const d of docs) {
    const { rows } = await client.query(
      "select sha256 from asylon.documents where id = $1 and version = $2",
      [d.id, d.version],
    );
    if (rows[0]) {
      if (rows[0].sha256 !== d.sha256) {
        throw new Error(
          `${d.id} v${d.version} was published with hash ${rows[0].sha256} but the file now hashes to ${d.sha256}. Publish the change as a new version.`,
        );
      }
      continue;
    }
    const record = {
      type: "document",
      id: d.id,
      version: d.version,
      title: d.title,
      sha256: d.sha256,
      binding: d.binding,
    };
    const salt = randomBytes(32).toString("hex");
    await client.query("begin");
    await client.query(
      "insert into asylon.documents (id, version, title, kind, binding, body, sha256) values ($1, $2, $3, $4, $5, $6, $7)",
      [d.id, d.version, d.title, d.kind, d.binding, d.text, d.sha256],
    );
    await client.query(
      "insert into asylon.ledger_entries (kind, ref_id, member_id, record, salt, leaf) values ($1, $2, null, $3, $4, $5)",
      ["document", `${d.id}@${d.version}`, JSON.stringify(record), salt, leafHash(record, salt)],
    );
    await client.query("commit");
    added++;
    console.log(`published ${d.id} v${d.version} ${d.sha256}`);
  }
  console.log(`${docs.length} document version(s) in the Register, ${added} newly published`);
} catch (e) {
  await client.query("rollback").catch(() => {});
  throw e;
} finally {
  await client.end();
}
