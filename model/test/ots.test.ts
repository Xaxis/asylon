import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  applyOp,
  attestations,
  detachedFile,
  mergeTimestamp,
  parseDetachedFile,
  parseTimestamp,
  serializeTimestamp,
  type Timestamp,
} from "../src/ots.ts";

const sha = (b: Buffer) => createHash("sha256").update(b).digest();
const digest = sha(Buffer.from("asylon ledger root"));

/** A timestamp shaped like a calendar's answer: append a nonce, hash, then a pending attestation. */
function calendarShape(uri: string, nonce: string): Timestamp {
  const append = { kind: "append" as const, arg: Buffer.from(nonce, "hex") };
  const m1 = applyOp(append, digest);
  const m2 = applyOp({ kind: "sha256" }, m1);
  return {
    msg: digest,
    attestations: [],
    ops: [
      {
        op: append,
        next: {
          msg: m1,
          attestations: [],
          ops: [
            {
              op: { kind: "sha256" },
              next: { msg: m2, attestations: [{ kind: "pending", uri }], ops: [] },
            },
          ],
        },
      },
    ],
  };
}

test("ops: append, prepend, sha256, reverse", () => {
  const m = Buffer.from("ab");
  assert.equal(applyOp({ kind: "append", arg: Buffer.from("c") }, m).toString(), "abc");
  assert.equal(applyOp({ kind: "prepend", arg: Buffer.from("c") }, m).toString(), "cab");
  assert.deepEqual(applyOp({ kind: "sha256" }, m), sha(m));
  assert.equal(applyOp({ kind: "reverse" }, m).toString(), "ba");
});

test("a calendar-shaped timestamp serializes to the documented bytes and parses back", () => {
  const t = calendarShape("https://a.pool.opentimestamps.org", "0102");
  const bytes = serializeTimestamp(t);
  // f0 02 0102 (append) 08 (sha256) 00 (attestation) <pending tag> <len> <len> <uri>
  const uri = Buffer.from("https://a.pool.opentimestamps.org");
  const expected = Buffer.concat([
    Buffer.from("f0020102", "hex"),
    Buffer.from("0800", "hex"),
    Buffer.from("83dfe30d2ef90c8e", "hex"),
    Buffer.from([uri.length + 1, uri.length]),
    uri,
  ]);
  assert.equal(bytes.toString("hex"), expected.toString("hex"));
  const back = parseTimestamp(bytes, digest);
  assert.equal(serializeTimestamp(back).toString("hex"), bytes.toString("hex"));
  const [only] = attestations(back);
  assert.deepEqual(only?.attestation, {
    kind: "pending",
    uri: "https://a.pool.opentimestamps.org",
  });
  assert.deepEqual(only?.msg, sha(Buffer.concat([digest, Buffer.from("0102", "hex")])));
});

test("merging two calendars' answers gives one tree with two branches, each with 0xff framing", () => {
  const t = calendarShape("https://a.pool.opentimestamps.org", "0102");
  mergeTimestamp(t, calendarShape("https://b.pool.opentimestamps.org", "0304"));
  assert.equal(t.ops.length, 2);
  const bytes = serializeTimestamp(t);
  assert.equal(bytes[0], 0xff, "the first of two branches is introduced by 0xff");
  const back = parseTimestamp(bytes, digest);
  assert.deepEqual(
    attestations(back).map((a) => (a.attestation.kind === "pending" ? a.attestation.uri : "")),
    ["https://a.pool.opentimestamps.org", "https://b.pool.opentimestamps.org"],
  );
});

test("merging the same answer twice changes nothing", () => {
  const t = calendarShape("https://a.pool.opentimestamps.org", "0102");
  const before = serializeTimestamp(t).toString("hex");
  mergeTimestamp(t, calendarShape("https://a.pool.opentimestamps.org", "0102"));
  assert.equal(serializeTimestamp(t).toString("hex"), before);
});

test("a bitcoin attestation round-trips with its block height", () => {
  const t: Timestamp = {
    msg: digest,
    attestations: [{ kind: "bitcoin", height: 925_000 }],
    ops: [],
  };
  const back = parseTimestamp(serializeTimestamp(t), digest);
  assert.deepEqual(back.attestations, [{ kind: "bitcoin", height: 925_000 }]);
});

test("a detached file round-trips and rejects other bytes", () => {
  const t = calendarShape("https://a.pool.opentimestamps.org", "0102");
  const file = detachedFile(digest, t);
  const { digest: d, timestamp } = parseDetachedFile(file);
  assert.deepEqual(d, digest);
  assert.equal(
    serializeTimestamp(timestamp).toString("hex"),
    serializeTimestamp(t).toString("hex"),
  );
  assert.throws(() => parseDetachedFile(Buffer.from("not a proof")));
  assert.throws(() =>
    parseTimestamp(Buffer.concat([serializeTimestamp(t), Buffer.from([0])]), digest),
  );
});
