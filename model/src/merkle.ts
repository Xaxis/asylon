/**
 * The ledger's Merkle log, small enough to read and re-implement. The tree is RFC 9162's (Certificate
 * Transparency 2.0): the same shape and the same domain-separated hashes, so its inclusion proofs
 * work the same way.
 *
 * - A record is serialized as canonical JSON: object keys sorted, no whitespace.
 * - leaf = SHA-256( 0x00 || canonical(record) || "\n" || salt ), hex. The salt is 32 random bytes,
 *   hex, kept private with the record, so a published root reveals nothing about what it holds.
 * - node = SHA-256( 0x01 || left || right ) over the raw 32-byte hashes. The two prefixes keep a
 *   leaf from ever passing for an inner node, or the reverse (second-preimage attacks).
 * - An odd node at the end of a level is promoted unchanged to the next level, which gives the same
 *   tree as RFC 9162's split at the largest power of two. It is never paired with itself.
 * - A batch's anchored root chains the one before it:
 *     root = SHA-256( 0x02 || previous root (32 zero bytes for the first) || tree root )
 *   so every timestamp also commits to the whole history, and no batch can be dropped or reordered
 *   later without breaking every root after it.
 * - A proof lists, from the leaf upward, each sibling and which side it sits on.
 *
 * Uses node:crypto; the site, scripts/verify-receipt.ts and the receipt checker share these rules.
 */
import { createHash } from "node:crypto";

export function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
}

const sha256 = (data: Buffer | string) => createHash("sha256").update(data).digest();

const LEAF = Buffer.from([0x00]);
const NODE = Buffer.from([0x01]);
const CHAIN = Buffer.from([0x02]);
const GENESIS = Buffer.alloc(32);

export function leafHash(record: unknown, salt: string): string {
  return sha256(
    Buffer.concat([LEAF, Buffer.from(`${canonical(record)}\n${salt}`, "utf8")]),
  ).toString("hex");
}

function parent(left: Buffer, right: Buffer): Buffer {
  return sha256(Buffer.concat([NODE, left, right]));
}

/** The anchored root of a batch: its tree root, chained to the previous batch's anchored root. */
export function chainRoot(previous: string | null, treeRoot: string): string {
  const prev = previous ? Buffer.from(previous, "hex") : GENESIS;
  return sha256(Buffer.concat([CHAIN, prev, Buffer.from(treeRoot, "hex")])).toString("hex");
}

export interface ProofStep {
  side: "left" | "right";
  hash: string;
}

/** The root of a list of hex leaves, and a proof for every leaf. */
export function buildTree(leaves: string[]): { root: string; proofs: ProofStep[][] } {
  if (!leaves.length) throw new Error("A tree needs at least one leaf.");
  let level: Buffer[] = leaves.map((h) => Buffer.from(h, "hex"));
  // Which node each original leaf is at, per level.
  let positions = leaves.map((_, i) => i);
  const proofs: ProofStep[][] = leaves.map(() => []);
  while (level.length > 1) {
    const next: Buffer[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i] as Buffer;
      const right = level[i + 1];
      next.push(right ? parent(left, right) : left);
    }
    positions = positions.map((pos, leaf) => {
      const sibling = pos % 2 === 0 ? pos + 1 : pos - 1;
      const sib = level[sibling];
      if (sib)
        proofs[leaf]?.push({ side: pos % 2 === 0 ? "right" : "left", hash: sib.toString("hex") });
      return Math.floor(pos / 2);
    });
    level = next;
  }
  return { root: (level[0] as Buffer).toString("hex"), proofs };
}

/** Recomputes the root from a leaf and its proof. */
export function rootFromProof(leaf: string, proof: ProofStep[]): string {
  let h: Buffer = Buffer.from(leaf, "hex");
  for (const step of proof) {
    const sib = Buffer.from(step.hash, "hex");
    h = step.side === "right" ? parent(h, sib) : parent(sib, h);
  }
  return h.toString("hex");
}

export interface Receipt {
  record: unknown;
  salt: string;
  leaf: string;
  proof: ProofStep[];
  tree_root: string;
  prev_root: string | null;
  root: string;
}

/**
 * Whether a receipt holds together: the record and salt give the leaf, the proof gives the tree
 * root, and the tree root chained to the previous root gives the anchored root.
 */
export function verifyReceipt(r: Receipt): { ok: boolean; reason?: string } {
  if (leafHash(r.record, r.salt) !== r.leaf)
    return { ok: false, reason: "The record and salt do not give this leaf." };
  if (rootFromProof(r.leaf, r.proof) !== r.tree_root)
    return { ok: false, reason: "The proof does not lead to this tree root." };
  if (chainRoot(r.prev_root, r.tree_root) !== r.root)
    return { ok: false, reason: "The tree root and previous root do not give the anchored root." };
  return { ok: true };
}
