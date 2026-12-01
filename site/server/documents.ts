// The Register's documents (agreements/<id>/v<n>.md) and their publication to the database, shared
// by scripts/publish-documents.ts and the admin panel's Publish action. One rule for both: a
// version already published must hash the same as its file, or publishing stops, because a
// published text never changes and a change is a new version. Each new version also gets a ledger
// entry, so its hash is anchored in Bitcoin with the next batch.
//
// Plain Node runs this file too (the script), so it has no "server-only", no path aliases and no
// TypeScript that needs more than stripping types.

import { createHash, randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { leafHash } from "../../model/src/merkle.ts";
import { parseRegisterDoc, type RegisterDoc } from "../lib/register.ts";

export interface RegisterFile extends RegisterDoc {
  /** SHA-256 of the file with LF line endings: the version's identity. */
  sha256: string;
  /** Relative to the repository root, e.g. agreements/charter/v2.md. */
  file: string;
}

/** Every version of every document in the repository's agreements/, by id, then version. */
export function readRegister(root: string): RegisterFile[] {
  const dir = path.join(/*turbopackIgnore: true*/ root, "agreements");
  const out: RegisterFile[] = [];
  for (const id of readdirSync(/*turbopackIgnore: true*/ dir).sort()) {
    if (!/^[a-z0-9-]+$/.test(id)) continue;
    const files = readdirSync(/*turbopackIgnore: true*/ path.join(dir, id));
    const versions = files
      .map((f) => Number(/^v(\d+)\.md$/.exec(f)?.[1]))
      .filter((v) => Number.isInteger(v) && v > 0)
      .sort((a, b) => a - b);
    for (const version of versions) {
      const file = `agreements/${id}/v${version}.md`;
      const text = readFileSync(
        /*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ root, file),
        "utf8",
      ).replace(/\r\n/g, "\n");
      out.push({
        ...parseRegisterDoc(id, version, text),
        sha256: createHash("sha256").update(text, "utf8").digest("hex"),
        file,
      });
    }
  }
  return out;
}

/** One connection, one query at a time: a pg Client, or a client taken from a pool. */
export interface Db {
  query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

/** What the database holds of each version, keyed `id@version`: its hash and when. */
export async function publishedVersions(
  db: Db,
): Promise<Map<string, { sha256: string; published_at: Date }>> {
  const { rows } = await db.query("select id, version, sha256, published_at from asylon.documents");
  return new Map(
    rows.map((r) => [
      `${String(r.id)}@${String(r.version)}`,
      { sha256: String(r.sha256), published_at: r.published_at as Date },
    ]),
  );
}

/** A published version whose file no longer hashes the same. Nothing is written. */
export class ChangedAfterPublishing extends Error {}

/**
 * Publishes one version with its ledger entry, in one transaction. Returns false when it was
 * already published with the same hash; throws ChangedAfterPublishing when the hash differs.
 */
export async function publishVersion(db: Db, d: RegisterFile): Promise<boolean> {
  await db.query("begin");
  try {
    // One publisher at a time: a second one waits, then finds the version already there.
    await db.query("select pg_advisory_xact_lock(hashtext('asylon.documents.publish'))");
    const { rows } = await db.query(
      "select sha256 from asylon.documents where id = $1 and version = $2",
      [d.id, d.version],
    );
    const had = rows[0];
    if (had) {
      if (had.sha256 !== d.sha256) {
        throw new ChangedAfterPublishing(
          `${d.id} v${d.version} was published with hash ${String(had.sha256)} but the file now hashes to ${d.sha256}. Publish the change as a new version.`,
        );
      }
      await db.query("rollback");
      return false;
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
    await db.query(
      "insert into asylon.documents (id, version, title, kind, binding, body, sha256) values ($1, $2, $3, $4, $5, $6, $7)",
      [d.id, d.version, d.title, d.kind, d.binding, d.text, d.sha256],
    );
    await db.query(
      "insert into asylon.ledger_entries (kind, ref_id, member_id, record, salt, leaf) values ($1, $2, null, $3, $4, $5)",
      ["document", `${d.id}@${d.version}`, JSON.stringify(record), salt, leafHash(record, salt)],
    );
    await db.query("commit");
    return true;
  } catch (e) {
    await db.query("rollback").catch(() => {});
    throw e;
  }
}
