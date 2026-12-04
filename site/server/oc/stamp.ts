// OC Stamp for the public ledger (github.com/orangecheck/oc-stamp-protocol). Each sealed batch is
// described in a small JSON document, serialized once (RFC 8785) and kept byte for byte; Asylon's
// ledger key signs a stamp envelope over it (BIP-322), and the envelope's id goes to OpenTimestamps
// calendars. Anyone can then check, at stamp.ochk.io or with stamp-core, that the ledger address
// signed exactly these bytes, and when they existed by.
//
// The ledger key signs nothing else: it is not Asylon's orangecheck account key, holds no money and
// is linked to no account (agreed with ochk, 2026-12-04). The ledger page names its address, and
// that page is the trust anchor: a stamp proves the key signed, the page says whose key it is.
//
// The direct OpenTimestamps proof of each batch's root (ledger.ts) keeps running beside this.
//
// Everything that reaches the network is passed in, so the rules can be tested. Plain Node runs
// this file too (its test), so it has no "server-only" and no path aliases.

import { addressFromPrivateKey, signMessage } from "@orangecheck/bip322";
import { canonicalize, type StampEnvelope, stamp } from "@orangecheck/stamp-core";
import {
  type BlockHeaderSource,
  fromStampOts,
  type OtsProof,
  submitToCalendars,
  toStampOts,
  upgradeProof,
  verifiedAnchor,
} from "@orangecheck/stamp-ots";

/** Every address that has signed the ledger's stamps, with the dates it signed from and to (UTC). */
export interface LedgerSigner {
  address: string;
  from: string;
  to: string | null;
}

/** Listed on the ledger page. A rotation adds the new address and ends the old one; both stay. */
export const LEDGER_SIGNERS: readonly LedgerSigner[] = [
  { address: "bc1qfugnw2083u6x956xnad4jfuanpj3m4mrhcxpxg", from: "2026-12-04", to: null },
];

/** The facts of a sealed batch that its stamp describes. */
export interface BatchFacts {
  id: string;
  created_at: Date;
  first_seq: number | string;
  last_seq: number | string;
  leaf_count: number;
  tree_root: string;
  prev_root: string | null;
  root: string;
}

/**
 * The document a batch's stamp signs: canonical JSON, serialized once. Store the string this
 * returns and serve exactly it; serializing again later could change a byte and so the hash.
 */
export function batchDocument(b: BatchFacts): string {
  return canonicalize({
    kind: "asylon-ledger-batch",
    v: 1,
    batch: b.id,
    sealed_at: b.created_at.toISOString(),
    first_seq: Number(b.first_seq),
    last_seq: Number(b.last_seq),
    leaves: b.leaf_count,
    tree_root: b.tree_root,
    prev_root: b.prev_root,
    root: b.root,
  });
}

export interface Signer {
  address: string;
  signMessage: (message: string) => Promise<string>;
}

/**
 * The ledger's signer from its hex key, refused unless the key signs as the address the ledger
 * lists as current: a wrong key must never sign under the ledger's name, nor the right one under
 * an address the page does not name.
 */
export function ledgerSigner(
  hex: string,
  signers: readonly LedgerSigner[] = LEDGER_SIGNERS,
): Signer {
  if (!/^[0-9a-f]{64}$/.test(hex)) throw new Error("The ledger stamp key is not 32 bytes of hex.");
  const key = Uint8Array.from(Buffer.from(hex, "hex"));
  const address = addressFromPrivateKey(key, "p2wpkh", "mainnet");
  const current = signers.filter((s) => s.to === null);
  if (current.length !== 1 || current[0]?.address !== address) {
    throw new Error(
      "The ledger stamp key does not sign as the address the ledger lists as current.",
    );
  }
  return { address, signMessage: async (message) => signMessage(address, message, key) };
}

/**
 * Who signs in this environment, from ASYLON_STAMP_KEY. Production signs only as the listed address.
 * Vercel's previews and development never sign: the key is set for Production alone, and this
 * refuses it anywhere else too. A local run (tests, the end-to-end drive) signs only with a key that
 * is not the ledger's, as its own address, so test batches never carry the ledger's signature.
 * No key: nothing signs (null).
 */
export function stampSigner(e: Record<string, string | undefined> = process.env): Signer | null {
  const key = e.ASYLON_STAMP_KEY;
  if (!key) return null;
  if (e.VERCEL_ENV === "production") return ledgerSigner(key);
  if (e.VERCEL_ENV) return null;
  if (!/^[0-9a-f]{64}$/.test(key)) throw new Error("The ledger stamp key is not 32 bytes of hex.");
  const address = addressFromPrivateKey(
    Uint8Array.from(Buffer.from(key, "hex")),
    "p2wpkh",
    "mainnet",
  );
  if (LEDGER_SIGNERS.some((s) => s.address === address)) {
    throw new Error("The ledger's own stamp key signs only in production.");
  }
  return ledgerSigner(key, [{ address, from: "2000-01-01", to: null }]);
}

/** The first day any batch was stamped: batches sealed before it are anchored by their root alone. */
export const STAMPS_FROM: string = LEDGER_SIGNERS.map((s) => s.from).sort()[0] ?? "2026-12-04";

export type Submit = (id: string) => Promise<OtsProof>;

/**
 * Signs a stamp over `document` and sends its id to the calendars. When no calendar answers the
 * stamp is still returned, unanchored (`ots: null`), and `anchorStamp` tries again later.
 */
export async function stampDocument(
  document: string,
  ref: string,
  signer: Signer,
  {
    submit = (id) => submitToCalendars(id),
    now = new Date(),
  }: { submit?: Submit; now?: Date } = {},
): Promise<StampEnvelope> {
  const env = await stamp({
    content: new TextEncoder().encode(document),
    mime: "application/json",
    ref,
    signer,
    signedAt: now,
  });
  return anchorStamp(env, submit);
}

/** Sends an unanchored stamp's id to the calendars; unchanged when none answers. */
export async function anchorStamp(
  env: StampEnvelope,
  submit: Submit = (id) => submitToCalendars(id),
): Promise<StampEnvelope> {
  if (env.ots) return env;
  try {
    return { ...env, ots: toStampOts(await submit(env.id)) };
  } catch {
    return env;
  }
}

export interface Upgraded {
  env: StampEnvelope;
  changed: boolean;
  /** The block the proof anchors the stamp in, checked against its header; null until then. */
  anchored: { blockHeight: number; blockHash: string } | null;
}

/**
 * Asks the calendars for the rest of a pending stamp's proof. The stamp is marked confirmed only
 * when `verifiedAnchor` checks the proof against the block header at its height (stamp SPEC
 * section 6.2), never from what the proof or a calendar says about itself.
 */
export async function upgradeStamp(
  env: StampEnvelope,
  headerSource: BlockHeaderSource,
  {
    upgrade = upgradeProof,
    anchor = verifiedAnchor,
  }: { upgrade?: typeof upgradeProof; anchor?: typeof verifiedAnchor } = {},
): Promise<Upgraded> {
  if (!env.ots) return { env, changed: false, anchored: null };
  let proof = fromStampOts(env.ots);
  try {
    proof = await upgrade(proof, env.id, { headerSource });
  } catch {
    // No calendar answered, or a header could not be read: nothing learned, try again next run.
    return { env, changed: false, anchored: null };
  }
  const anchored = await anchor(proof.proof, env.id, headerSource).catch(() => null);
  const ots = {
    ...toStampOts(proof),
    status: anchored ? ("confirmed" as const) : ("pending" as const),
    block_height: anchored?.blockHeight ?? null,
    block_hash: anchored?.blockHash ?? null,
  };
  const next = { ...env, ots };
  return { env: next, changed: JSON.stringify(next.ots) !== JSON.stringify(env.ots), anchored };
}

/** The stamp.ochk.io link that checks an envelope in the reader's browser: nothing is sent. */
export function verifyLink(env: StampEnvelope): string {
  return `https://stamp.ochk.io/v#${Buffer.from(JSON.stringify(env), "utf8").toString("base64url")}`;
}
