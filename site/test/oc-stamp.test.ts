// OC Stamp for the ledger (site/server/oc/stamp.ts): the batch document is canonical and stable;
// only the ledger's listed address signs; the stamp verifies with stamp-core against exactly the
// stored bytes; calendars down leaves it unanchored, not lost; and it is marked confirmed only by
// verifiedAnchor, never by what a proof says. A throwaway key here, never the ledger's.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addressFromPrivateKey, verifySignature } from "@orangecheck/bip322";
import { parseStamp, verify } from "@orangecheck/stamp-core";
import type { BlockHeaderSource, OtsProof } from "@orangecheck/stamp-ots";
import {
  anchorStamp,
  type BatchFacts,
  batchDocument,
  LEDGER_SIGNERS,
  ledgerSigner,
  STAMPS_FROM,
  stampDocument,
  stampSigner,
  upgradeStamp,
  verifyLink,
} from "../server/oc/stamp.ts";

const KEY = "11".repeat(32);
const ADDRESS = addressFromPrivateKey(
  Uint8Array.from(Buffer.from(KEY, "hex")),
  "p2wpkh",
  "mainnet",
);
const SIGNERS = [{ address: ADDRESS, from: "2026-12-04", to: null }];
const batch: BatchFacts = {
  id: "2026-12-04-0800",
  created_at: new Date("2026-12-04T08:00:00.000Z"),
  first_seq: "1",
  last_seq: "7",
  leaf_count: 7,
  tree_root: "a".repeat(64),
  prev_root: null,
  root: "b".repeat(64),
};
const REF = "https://asylon.space/api/ledger/2026-12-04-0800.json";
const pending: OtsProof = {
  status: "pending",
  proof: Buffer.from("pending-proof").toString("base64"),
  calendars: ["https://alice.btc.calendar.opentimestamps.org"],
  blockHeight: null,
  blockHash: null,
  upgradedAt: null,
};
const headers = {} as BlockHeaderSource;
const verifyBip322 = async (msg: string, sig: string, addr: string) =>
  verifySignature(addr, msg, sig);

test("the batch document is canonical JSON with the batch's facts, the same every time", () => {
  const doc = batchDocument(batch);
  assert.equal(doc, batchDocument({ ...batch }));
  assert.deepEqual(JSON.parse(doc), {
    batch: "2026-12-04-0800",
    first_seq: 1,
    kind: "asylon-ledger-batch",
    last_seq: 7,
    leaves: 7,
    prev_root: null,
    root: "b".repeat(64),
    sealed_at: "2026-12-04T08:00:00.000Z",
    tree_root: "a".repeat(64),
    v: 1,
  });
  // RFC 8785: sorted keys, no spaces.
  assert.ok(doc.startsWith('{"batch":"2026-12-04-0800","first_seq":1,'), doc);
});

test("only a key that signs as the ledger's one current address may sign", () => {
  assert.equal(ledgerSigner(KEY, SIGNERS).address, ADDRESS);
  // The real list names another address: this key is refused under it.
  assert.throws(() => ledgerSigner(KEY), /does not sign as the address/);
  assert.throws(
    () => ledgerSigner(KEY, [{ address: ADDRESS, from: "2026-12-04", to: "2026-12-05" }]),
    /current/,
  );
  assert.throws(() => ledgerSigner("zz", SIGNERS), /32 bytes/);
  assert.equal(LEDGER_SIGNERS.filter((s) => s.to === null).length, 1, "one current signer");
});

test("production signs only as the listed address; previews never; local never as the ledger", () => {
  assert.equal(stampSigner({}), null, "no key, nothing signs");
  assert.equal(stampSigner({ ASYLON_STAMP_KEY: KEY, VERCEL_ENV: "preview" }), null);
  assert.equal(stampSigner({ ASYLON_STAMP_KEY: KEY, VERCEL_ENV: "development" }), null);
  // A key the ledger does not list is refused in production, not used.
  assert.throws(
    () => stampSigner({ ASYLON_STAMP_KEY: KEY, VERCEL_ENV: "production" }),
    /does not sign as the address/,
  );
  // Locally a test key signs as itself.
  assert.equal(stampSigner({ ASYLON_STAMP_KEY: KEY })?.address, ADDRESS);
  assert.throws(() => stampSigner({ ASYLON_STAMP_KEY: "nope" }), /32 bytes/);
  assert.equal(STAMPS_FROM, "2026-12-04");
});

test("a stamp verifies with stamp-core against exactly the stored bytes, and no others", async () => {
  const doc = batchDocument(batch);
  const env = await stampDocument(doc, REF, ledgerSigner(KEY, SIGNERS), {
    submit: async () => pending,
    now: new Date("2026-12-04T09:00:00.000Z"),
  });
  assert.equal(env.signer.address, ADDRESS);
  assert.equal(env.content.ref, REF);
  assert.equal(env.content.mime, "application/json");
  assert.equal(env.ots?.status, "pending");
  const good = await verify({
    envelope: parseStamp(JSON.stringify(env)),
    content: new TextEncoder().encode(doc),
    verifyBip322,
  });
  assert.equal(good.ok, true, JSON.stringify(good));
  const changed = await verify({
    envelope: env,
    content: new TextEncoder().encode(doc.replace('"leaves":7', '"leaves":8')),
    verifyBip322,
  });
  assert.equal(changed.ok, false);
  // The share link carries the envelope itself, readable back.
  const fragment = verifyLink(env).split("#")[1] ?? "";
  assert.deepEqual(parseStamp(Buffer.from(fragment, "base64url").toString("utf8")), env);
});

test("calendars down leaves the stamp unanchored, and a later run anchors it", async () => {
  const env = await stampDocument(batchDocument(batch), REF, ledgerSigner(KEY, SIGNERS), {
    submit: async () => {
      throw new Error("no calendar answered");
    },
  });
  assert.equal(env.ots, null);
  const later = await anchorStamp(env, async () => pending);
  assert.equal(later.ots?.status, "pending");
  assert.equal(later.id, env.id, "anchoring never changes the id");
});

test("a stamp is confirmed only when verifiedAnchor checks it against a block header", async () => {
  const env = await stampDocument(batchDocument(batch), REF, ledgerSigner(KEY, SIGNERS), {
    submit: async () => pending,
  });
  // The calendars say confirmed, but the header check finds no anchor: still pending.
  const claims: OtsProof = {
    ...pending,
    status: "confirmed",
    blockHeight: 900_000,
    blockHash: "c".repeat(64),
  };
  const said = await upgradeStamp(env, headers, {
    upgrade: async () => claims,
    anchor: async () => null,
  });
  assert.equal(said.env.ots?.status, "pending");
  assert.equal(said.env.ots?.block_height, null);
  assert.equal(said.anchored, null);
  // A header that cannot be read is not an anchor either.
  const unread = await upgradeStamp(env, headers, {
    upgrade: async () => claims,
    anchor: async () => {
      throw new Error("headers unreadable");
    },
  });
  assert.equal(unread.env.ots?.status, "pending");
  // Checked against the header: confirmed at that block.
  const checked = await upgradeStamp(env, headers, {
    upgrade: async () => claims,
    anchor: async () => ({ blockHeight: 900_001, blockHash: "d".repeat(64) }),
  });
  assert.equal(checked.env.ots?.status, "confirmed");
  assert.equal(checked.env.ots?.block_height, 900_001);
  assert.equal(checked.env.id, env.id);
  assert.equal(checked.changed, true);
  // No calendar answering changes nothing.
  const quiet = await upgradeStamp(env, headers, {
    upgrade: async () => {
      throw new Error("CalendarsUnreadError");
    },
  });
  assert.equal(quiet.changed, false);
  assert.deepEqual(quiet.env, env);
});
