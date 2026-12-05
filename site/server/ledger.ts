import "server-only";
import { randomBytes } from "node:crypto";
import { buildTree, chainRoot, leafHash, type ProofStep } from "@asylon/model/merkle";
import {
  bitcoinAttestations,
  detachedFile,
  mergeTimestamp,
  parseTimestamp,
  pendingNodes,
  serializeTimestamp,
  type Timestamp,
} from "@asylon/model/ots";
import type { StampEnvelope } from "@orangecheck/stamp-core";
import { type BlockHeaderSource, mempoolHeaderSource } from "@orangecheck/stamp-ots";
import { pg } from "./db";
import { env } from "./env";
import {
  anchorStamp,
  type BatchFacts,
  batchDocument,
  type Signer,
  STAMPS_FROM,
  stampDocument,
  stampSigner,
  upgradeStamp,
} from "./oc/stamp";
import type { Sql } from "./sql";

/**
 * The public ledger. Every event that matters (a signed agreement, a proven key, a pledge made or
 * withdrawn, a stage change, a steward appointed or removed, a published document, a setting the
 * founder saved, a ballot cast or changed, a vote's round opened or counted) becomes an entry: its
 * record, a private salt, and the leaf hash of the two. Once a
 * day the open entries are sealed into a batch, the batch's Merkle root is sent to the
 * OpenTimestamps calendars, and a few hours later the calendars' proofs reach a Bitcoin block. A member's receipt (record, salt, Merkle path, root, proof) lets anyone
 * check, without trusting Asylon, that the record existed in that form by that block.
 *
 * ledger_batches.ots holds { proof: base64 of the merged timestamp of the root, calendars: [...] }.
 *
 * From 2026-12-04 each batch is also described in a small JSON document that Asylon's ledger key
 * signs as an OC Stamp (oc/stamp.ts): ledger_batches.stamp_doc holds the document exactly as signed,
 * ledger_batches.stamp the envelope, whose own proof is upgraded in place.
 */

export const CALENDARS = [
  "https://a.pool.opentimestamps.org",
  "https://b.pool.opentimestamps.org",
  "https://a.pool.eternitywall.com",
  "https://ots.btc.catallaxy.com",
];

/** Two explorers must agree on a block's Merkle root before a batch is marked anchored. */
const EXPLORERS = ["https://mempool.space/api", "https://blockstream.info/api"];

export type EntryKind =
  | "signature"
  | "signature_withdrawn"
  | "key"
  | "key_revoked"
  | "pledge"
  | "pledge_withdrawn"
  | "stage"
  | "steward"
  | "document"
  | "setting"
  | "ballot"
  | "vote"
  | "consent"
  | "response"
  | "spend"
  | "parcel"
  | "exchange";

/**
 * Records hold only strings, integers, booleans and nulls, so they survive jsonb unchanged and
 * hash the same after a round trip.
 */
export type RecordValue = string | number | boolean | null;

export async function appendEntry(
  tx: Sql | null,
  entry: {
    kind: EntryKind;
    refId: string;
    memberId: string | null;
    record: Record<string, RecordValue>;
  },
): Promise<{ seq: number; leaf: string }> {
  for (const [k, v] of Object.entries(entry.record)) {
    if (typeof v === "number" && !Number.isSafeInteger(v))
      throw new Error(`Ledger record field ${k} must be an integer.`);
  }
  const salt = randomBytes(32).toString("hex");
  const leaf = leafHash(entry.record, salt);
  const sql = tx ?? pg();
  const [row] = await sql<{ seq: number }[]>`
    insert into asylon.ledger_entries (kind, ref_id, member_id, record, salt, leaf)
    values (${entry.kind}, ${entry.refId}, ${entry.memberId}, ${sql.json(entry.record)}, ${salt}, ${leaf})
    returning seq`;
  if (!row) throw new Error("The ledger entry was not written.");
  return { seq: row.seq, leaf };
}

function batchId(now = new Date()): string {
  const d = now.toISOString();
  return `${d.slice(0, 10)}-${d.slice(11, 13)}${d.slice(14, 16)}`;
}

/** Seals every open entry into a new batch. Returns the batch, or null when nothing was open. */
export async function sealBatch(): Promise<{ id: string; root: string; leafCount: number } | null> {
  return pg().begin(async (tx) => {
    // One sealer at a time: a second run waits, then finds nothing open.
    await tx`select pg_advisory_xact_lock(hashtext('asylon.ledger.seal'))`;
    const rows = await tx<{ seq: number; leaf: string }[]>`
      select seq, leaf from asylon.ledger_entries where batch_id is null order by seq`;
    const first = rows[0]?.seq;
    const last = rows.at(-1)?.seq;
    if (first === undefined || last === undefined) return null;
    const treeRoot = buildTree(rows.map((r) => r.leaf)).root;
    const [prev] = await tx<
      { root: string }[]
    >`select root from asylon.ledger_batches order by last_seq desc limit 1`;
    const prevRoot = prev?.root ?? null;
    const root = chainRoot(prevRoot, treeRoot);
    const id = batchId();
    await tx`insert into asylon.ledger_batches (id, first_seq, last_seq, leaf_count, tree_root, prev_root, root)
             values (${id}, ${first}, ${last}, ${rows.length}, ${treeRoot}, ${prevRoot}, ${root})`;
    await tx`update asylon.ledger_entries set batch_id = ${id}
              where batch_id is null and seq between ${first} and ${last}`;
    return { id, root, leafCount: rows.length };
  });
}

async function fetchBytes(
  url: string,
  init?: RequestInit,
): Promise<{ status: number; body: Buffer }> {
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(15_000),
    headers: {
      accept: "application/vnd.opentimestamps.v1",
      "user-agent": "asylon-ledger/1.0 (+https://asylon.space/ledger)",
      ...init?.headers,
    },
  });
  return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
}

interface OtsColumn {
  proof?: string;
  calendars?: string[];
}

/** Sends a batch's root to every calendar; keeps whatever answers. */
export async function stampBatch(
  id: string,
  root: string,
): Promise<{ calendars: string[]; failed: string[] }> {
  const digest = Buffer.from(root, "hex");
  let merged: Timestamp | undefined;
  const ok: string[] = [];
  const failed: string[] = [];
  await Promise.all(
    CALENDARS.map(async (cal) => {
      try {
        const { status, body } = await fetchBytes(`${cal}/digest`, {
          method: "POST",
          body: new Uint8Array(digest),
        });
        if (status !== 200) throw new Error(String(status));
        const part = parseTimestamp(body, digest);
        if (merged) mergeTimestamp(merged, part);
        else merged = part;
        ok.push(cal);
      } catch {
        failed.push(cal);
      }
    }),
  );
  if (merged) {
    const column: OtsColumn = {
      proof: serializeTimestamp(merged).toString("base64"),
      calendars: ok.sort(),
    };
    await pg()`update asylon.ledger_batches set ots = ${pg().json(column)} where id = ${id}`;
  }
  return { calendars: ok, failed };
}

async function blockMerkleRoot(
  height: number,
): Promise<{ merkleRoot: string; time: number } | null> {
  const seen: { merkleRoot: string; time: number }[] = [];
  for (const base of EXPLORERS) {
    try {
      const hash = (
        await (
          await fetch(`${base}/block-height/${height}`, { signal: AbortSignal.timeout(15_000) })
        ).text()
      ).trim();
      if (!/^[0-9a-f]{64}$/.test(hash)) continue;
      const block = (await (
        await fetch(`${base}/block/${hash}`, { signal: AbortSignal.timeout(15_000) })
      ).json()) as {
        merkle_root?: string;
        timestamp?: number;
      };
      if (block.merkle_root && block.timestamp)
        seen.push({ merkleRoot: block.merkle_root, time: block.timestamp });
    } catch {
      // An explorer being down only delays anchoring.
    }
  }
  const [a, b] = seen;
  return a && b && a.merkleRoot === b.merkleRoot ? a : null;
}

/**
 * Asks the calendars for the finished proofs of batches not yet anchored. When a proof reaches a
 * Bitcoin block whose Merkle root two explorers confirm, the batch is marked anchored.
 */
export async function upgradeBatches(): Promise<
  { id: string; upgraded: boolean; anchored: number | null }[]
> {
  const rows = await pg()<{ id: string; root: string; ots: OtsColumn }[]>`
    select id, root, ots from asylon.ledger_batches
     where anchored_height is null and ots ? 'proof' and created_at > now() - interval '30 days'
     order by created_at`;
  const out: { id: string; upgraded: boolean; anchored: number | null }[] = [];
  for (const batch of rows) {
    const digest = Buffer.from(batch.root, "hex");
    const t = parseTimestamp(Buffer.from(batch.ots.proof ?? "", "base64"), digest);
    let upgraded = false;
    for (const { node, uri } of pendingNodes(t)) {
      try {
        const { status, body } = await fetchBytes(`${uri}/timestamp/${node.msg.toString("hex")}`);
        if (status !== 200) continue;
        mergeTimestamp(node, parseTimestamp(body, node.msg));
        upgraded = true;
      } catch {
        // Not ready yet, or the calendar is down: try again next run.
      }
    }
    let anchored: number | null = null;
    let anchoredAt: number | null = null;
    for (const att of bitcoinAttestations(t).sort((a, b) => a.height - b.height)) {
      const block = await blockMerkleRoot(att.height);
      if (block && block.merkleRoot === att.merkleRoot) {
        anchored = att.height;
        anchoredAt = block.time;
        break;
      }
    }
    if (upgraded || anchored !== null) {
      const column: OtsColumn = { ...batch.ots, proof: serializeTimestamp(t).toString("base64") };
      const at = anchoredAt === null ? null : new Date(anchoredAt * 1000);
      await pg()`update asylon.ledger_batches
                    set ots = ${pg().json(column)}, anchored_height = ${anchored}, anchored_at = ${at}
                  where id = ${batch.id}`;
    }
    out.push({ id: batch.id, upgraded, anchored });
  }
  return out;
}

export interface StampRun {
  upgraded: { id: string; confirmed: number | null }[];
  anchored: string[];
  signed: { id: string; anchored: boolean }[];
  /** Why nothing was signed, when nothing could be. */
  off?: string;
}

// The envelope is plain JSON; postgres' json() wants it typed as such.
const asJson = (e: StampEnvelope) =>
  pg().json(e as unknown as Parameters<ReturnType<typeof pg>["json"]>[0]);

/**
 * OC Stamp for the ledger, once a day after sealing. Asks the calendars about pending stamps (marked
 * confirmed only once checked against a block header), sends any stamp no calendar took to them
 * again, then signs a few of the batches sealed since stamps began that have none. A stamp is stored
 * once: a run that finds the batch already stamped by another leaves that one.
 */
export async function stampLedger({
  signer = stampSigner(),
  origin = env().PUBLIC_ORIGIN,
  headerSource = mempoolHeaderSource(),
  limit = 3,
}: {
  signer?: Signer | null;
  origin?: string;
  headerSource?: BlockHeaderSource;
  limit?: number;
} = {}): Promise<StampRun> {
  if (!signer && process.env.VERCEL_ENV === "production") {
    throw new Error("ASYLON_STAMP_KEY is not set, so no batch can be signed.");
  }
  const out: StampRun = { upgraded: [], anchored: [], signed: [] };
  const pending = await pg()<{ id: string; stamp: StampEnvelope }[]>`
    select id, stamp from asylon.ledger_batches
     where stamp->'ots'->>'status' = 'pending' and created_at > now() - interval '30 days'
     order by created_at limit 10`;
  for (const row of pending) {
    const r = await upgradeStamp(row.stamp, headerSource);
    if (r.changed) {
      await pg()`update asylon.ledger_batches set stamp = ${asJson(r.env)}
                  where id = ${row.id} and stamp->>'id' = ${r.env.id}`;
    }
    out.upgraded.push({ id: row.id, confirmed: r.anchored?.blockHeight ?? null });
  }
  const bare = await pg()<{ id: string; stamp: StampEnvelope }[]>`
    select id, stamp from asylon.ledger_batches
     where stamp is not null and jsonb_typeof(stamp->'ots') = 'null'
       and created_at > now() - interval '30 days'
     order by created_at limit 10`;
  for (const row of bare) {
    const next = await anchorStamp(row.stamp);
    if (!next.ots) continue;
    await pg()`update asylon.ledger_batches set stamp = ${asJson(next)}
                where id = ${row.id} and jsonb_typeof(stamp->'ots') = 'null'`;
    out.anchored.push(row.id);
  }
  if (!signer) return { ...out, off: "no stamp key here" };
  const fresh = await pg()<BatchFacts[]>`
    select id, created_at, first_seq, last_seq, leaf_count, tree_root, prev_root, root
      from asylon.ledger_batches
     where stamp is null and created_at >= ${`${STAMPS_FROM}T00:00:00Z`}::timestamptz
     order by created_at limit ${limit}`;
  for (const b of fresh) {
    const doc = batchDocument(b);
    const stamped = await stampDocument(doc, `${origin}/api/ledger/${b.id}.json`, signer);
    const stored = await pg()`update asylon.ledger_batches
                                 set stamp_doc = ${doc}, stamp = ${asJson(stamped)}
                               where id = ${b.id} and stamp is null`;
    if (stored.count === 1) out.signed.push({ id: b.id, anchored: stamped.ots !== null });
  }
  return out;
}

/** A batch's stamp and the document it signs, exactly as stored; null when it has none. */
export async function stampOf(id: string): Promise<{ doc: string; stamp: StampEnvelope } | null> {
  const [row] = await pg()<{ stamp_doc: string | null; stamp: StampEnvelope | null }[]>`
    select stamp_doc, stamp from asylon.ledger_batches where id = ${id}`;
  return row?.stamp_doc && row.stamp ? { doc: row.stamp_doc, stamp: row.stamp } : null;
}

export interface BatchRow {
  id: string;
  created_at: Date;
  leaf_count: number;
  tree_root: string;
  prev_root: string | null;
  root: string;
  calendars: string[];
  anchored_height: number | null;
  anchored_at: Date | null;
  stamp: StampEnvelope | null;
}

export async function listBatches(limit = 60): Promise<BatchRow[]> {
  return pg()<BatchRow[]>`
    select id, created_at, leaf_count, tree_root, prev_root, root,
           array(select jsonb_array_elements_text(coalesce(ots->'calendars', '[]'::jsonb))) as calendars,
           anchored_height, anchored_at, stamp
      from asylon.ledger_batches order by created_at desc limit ${limit}`;
}

export async function otsFile(id: string): Promise<Buffer | null> {
  const [row] = await pg()<
    { root: string; ots: OtsColumn }[]
  >`select root, ots from asylon.ledger_batches where id = ${id}`;
  if (!row?.ots.proof) return null;
  const digest = Buffer.from(row.root, "hex");
  return detachedFile(digest, parseTimestamp(Buffer.from(row.ots.proof, "base64"), digest));
}

export interface Receipt {
  format: "asylon-receipt/1";
  seq: number;
  kind: EntryKind;
  record: Record<string, RecordValue>;
  salt: string;
  leaf: string;
  batch: string | null;
  proof: ProofStep[];
  tree_root: string | null;
  prev_root: string | null;
  root: string | null;
  anchored_height: number | null;
  ots: string | null;
  how_to_verify: string;
}

/** A member's receipt for one of their own entries. */
export async function receiptFor(memberId: string, seq: number): Promise<Receipt | null> {
  const [e] = await pg()<
    {
      seq: number;
      kind: EntryKind;
      record: Record<string, RecordValue>;
      salt: string;
      leaf: string;
      batch_id: string | null;
    }[]
  >`select seq, kind, record, salt, leaf, batch_id from asylon.ledger_entries where seq = ${seq} and member_id = ${memberId}`;
  if (!e) return null;
  let root: string | null = null;
  let treeRoot: string | null = null;
  let prevRoot: string | null = null;
  let proof: ProofStep[] = [];
  let anchored: number | null = null;
  let ots: string | null = null;
  if (e.batch_id) {
    const leaves = await pg()<{ seq: number; leaf: string }[]>`
      select seq, leaf from asylon.ledger_entries where batch_id = ${e.batch_id} order by seq`;
    const index = leaves.findIndex((r) => r.seq === e.seq);
    const tree = buildTree(leaves.map((r) => r.leaf));
    proof = tree.proofs[index] ?? [];
    const [b] = await pg()<
      {
        anchored_height: number | null;
        root: string;
        tree_root: string;
        prev_root: string | null;
      }[]
    >`
      select anchored_height, root, tree_root, prev_root from asylon.ledger_batches where id = ${e.batch_id}`;
    if (b?.tree_root !== tree.root)
      throw new Error(`Batch ${e.batch_id} no longer matches its stored tree root.`);
    root = b.root;
    treeRoot = b.tree_root;
    prevRoot = b.prev_root;
    anchored = b.anchored_height;
    const file = await otsFile(e.batch_id);
    ots = file ? file.toString("base64") : null;
  }
  return {
    format: "asylon-receipt/1",
    seq: e.seq,
    kind: e.kind,
    record: e.record,
    salt: e.salt,
    leaf: e.leaf,
    batch: e.batch_id,
    proof,
    tree_root: treeRoot,
    prev_root: prevRoot,
    root,
    anchored_height: anchored,
    ots,
    how_to_verify:
      "Check it at https://asylon.space/ledger/verify, or run `node scripts/verify-receipt.ts receipt.json` from the public repository. Then save `ots` (base64) as a file and run `ots verify -d <root> file.ots` with the OpenTimestamps client.",
  };
}
