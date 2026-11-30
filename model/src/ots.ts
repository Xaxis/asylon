/**
 * OpenTimestamps, the parts the ledger needs: the proof format (parse, serialize, merge), the
 * detached .ots file, and the operations that walk a proof from a digest to an attestation.
 * The calendar network calls live in the site's server code; this file does no I/O.
 *
 * Format, as in python-opentimestamps (opentimestamps/core/timestamp.py, op.py, notary.py):
 * - varuint: little-endian base-128, high bit set on every byte but the last.
 * - varbytes: varuint length, then the bytes.
 * - A timestamp for message m is a set of attestations on m plus a set of (op, timestamp of op(m)).
 *   Every branch but the last is introduced by 0xff. 0x00 introduces an attestation: an 8-byte tag
 *   then varbytes payload. Any other byte is an op tag; append (0xf0) and prepend (0xf1) carry
 *   varbytes; sha256 (0x08), ripemd160 (0x03), sha1 (0x02), keccak256 (0x67), reverse (0xf2) and
 *   hexlify (0xf3) do not.
 * - A detached file: the magic header, version 1, the file hash op, the file digest, the timestamp.
 */
import { createHash } from "node:crypto";

export const HEADER_MAGIC = Buffer.from(
  "004f70656e54696d657374616d7073000050726f6f6600bf89e2e884e89294",
  "hex",
);
export const PENDING_TAG = "83dfe30d2ef90c8e";
export const BITCOIN_TAG = "0588960d73d71901";

export type Attestation =
  | { kind: "pending"; uri: string }
  | { kind: "bitcoin"; height: number }
  | { kind: "unknown"; tag: string; payload: string };

export type Op =
  | { kind: "append"; arg: Buffer }
  | { kind: "prepend"; arg: Buffer }
  | { kind: "sha256" }
  | { kind: "ripemd160" }
  | { kind: "sha1" }
  | { kind: "keccak256" }
  | { kind: "reverse" }
  | { kind: "hexlify" };

export interface Timestamp {
  msg: Buffer;
  attestations: Attestation[];
  ops: { op: Op; next: Timestamp }[];
}

const UNARY: Record<number, Op["kind"]> = {
  8: "sha256",
  3: "ripemd160",
  2: "sha1",
  103: "keccak256",
  242: "reverse",
  243: "hexlify",
};
const TAG_OF: Record<Op["kind"], number> = {
  append: 0xf0,
  prepend: 0xf1,
  sha256: 0x08,
  ripemd160: 0x03,
  sha1: 0x02,
  keccak256: 0x67,
  reverse: 0xf2,
  hexlify: 0xf3,
};

export function applyOp(op: Op, msg: Buffer): Buffer {
  switch (op.kind) {
    case "append":
      return Buffer.concat([msg, op.arg]);
    case "prepend":
      return Buffer.concat([op.arg, msg]);
    case "sha256":
      return createHash("sha256").update(msg).digest();
    case "ripemd160":
      return createHash("ripemd160").update(msg).digest();
    case "sha1":
      return createHash("sha1").update(msg).digest();
    case "keccak256":
      throw new Error(
        "keccak256 ops are not supported here (no calendar on the Bitcoin path uses them).",
      );
    case "reverse":
      return Buffer.from(msg).reverse();
    case "hexlify":
      return Buffer.from(msg.toString("hex"), "ascii");
  }
}

class Reader {
  pos = 0;
  readonly buf: Buffer;
  constructor(buf: Buffer) {
    this.buf = buf;
  }
  byte(): number {
    if (this.pos >= this.buf.length) throw new Error("Truncated timestamp.");
    return this.buf[this.pos++] as number;
  }
  bytes(n: number): Buffer {
    if (this.pos + n > this.buf.length) throw new Error("Truncated timestamp.");
    const out = this.buf.subarray(this.pos, this.pos + n);
    this.pos += n;
    return Buffer.from(out);
  }
  varuint(): number {
    let value = 0;
    let shift = 0;
    for (;;) {
      const b = this.byte();
      value += (b & 0x7f) * 2 ** shift;
      if (!(b & 0x80)) return value;
      shift += 7;
      if (shift > 49) throw new Error("varuint too long.");
    }
  }
  varbytes(max = 8192): Buffer {
    const n = this.varuint();
    if (n > max) throw new Error("varbytes too long.");
    return this.bytes(n);
  }
}

function varuint(n: number): Buffer {
  const out: number[] = [];
  let v = n;
  do {
    let b = v % 128;
    v = Math.floor(v / 128);
    if (v > 0) b |= 0x80;
    out.push(b);
  } while (v > 0);
  return Buffer.from(out);
}
const varbytes = (b: Buffer) => Buffer.concat([varuint(b.length), b]);

function readAttestation(r: Reader): Attestation {
  const tag = r.bytes(8).toString("hex");
  const payload = r.varbytes();
  if (tag === PENDING_TAG) {
    const inner = new Reader(payload);
    return { kind: "pending", uri: inner.varbytes(1000).toString("utf8") };
  }
  if (tag === BITCOIN_TAG) {
    const inner = new Reader(payload);
    return { kind: "bitcoin", height: inner.varuint() };
  }
  return { kind: "unknown", tag, payload: payload.toString("hex") };
}

function writeAttestation(a: Attestation): Buffer {
  if (a.kind === "pending")
    return Buffer.concat([
      Buffer.from(PENDING_TAG, "hex"),
      varbytes(varbytes(Buffer.from(a.uri, "utf8"))),
    ]);
  if (a.kind === "bitcoin")
    return Buffer.concat([Buffer.from(BITCOIN_TAG, "hex"), varbytes(varuint(a.height))]);
  return Buffer.concat([Buffer.from(a.tag, "hex"), varbytes(Buffer.from(a.payload, "hex"))]);
}

function readOp(r: Reader, tag: number): Op {
  if (tag === 0xf0) return { kind: "append", arg: r.varbytes(4096) };
  if (tag === 0xf1) return { kind: "prepend", arg: r.varbytes(4096) };
  const kind = UNARY[tag];
  if (!kind) throw new Error(`Unknown op tag 0x${tag.toString(16)}.`);
  return { kind } as Op;
}

function writeOp(op: Op): Buffer {
  const tag = Buffer.from([TAG_OF[op.kind]]);
  return op.kind === "append" || op.kind === "prepend"
    ? Buffer.concat([tag, varbytes(op.arg)])
    : tag;
}

export function parseTimestamp(buf: Buffer, msg: Buffer): Timestamp {
  const r = new Reader(buf);
  const t = readTimestamp(r, msg, 0);
  if (r.pos !== buf.length) throw new Error("Trailing bytes after the timestamp.");
  return t;
}

function readTimestamp(r: Reader, msg: Buffer, depth: number): Timestamp {
  if (depth > 256) throw new Error("Timestamp nested too deeply.");
  const t: Timestamp = { msg, attestations: [], ops: [] };
  const one = (tag: number) => {
    if (tag === 0x00) t.attestations.push(readAttestation(r));
    else {
      const op = readOp(r, tag);
      t.ops.push({ op, next: readTimestamp(r, applyOp(op, msg), depth + 1) });
    }
  };
  let tag = r.byte();
  while (tag === 0xff) {
    one(r.byte());
    tag = r.byte();
  }
  one(tag);
  return t;
}

/** Serializes a timestamp; branches are ordered as python-opentimestamps orders them. */
export function serializeTimestamp(t: Timestamp): Buffer {
  const atts = [...t.attestations].sort((a, b) =>
    Buffer.compare(writeAttestation(a), writeAttestation(b)),
  );
  const ops = [...t.ops].sort((a, b) => Buffer.compare(writeOp(a.op), writeOp(b.op)));
  const parts: Buffer[] = [];
  const total = atts.length + ops.length;
  if (total === 0) throw new Error("An empty timestamp cannot be serialized.");
  let written = 0;
  for (const a of atts) {
    written++;
    parts.push(Buffer.from(written < total ? [0xff, 0x00] : [0x00]), writeAttestation(a));
  }
  for (const { op, next } of ops) {
    written++;
    if (written < total) parts.push(Buffer.from([0xff]));
    parts.push(writeOp(op), serializeTimestamp(next));
  }
  return Buffer.concat(parts);
}

/** Adds everything in `other` (a timestamp of the same message) to `t`. */
export function mergeTimestamp(t: Timestamp, other: Timestamp): void {
  if (!t.msg.equals(other.msg)) throw new Error("Cannot merge timestamps of different messages.");
  for (const a of other.attestations) {
    const enc = writeAttestation(a);
    if (!t.attestations.some((x) => writeAttestation(x).equals(enc))) t.attestations.push(a);
  }
  for (const { op, next } of other.ops) {
    const enc = writeOp(op);
    const same = t.ops.find((x) => writeOp(x.op).equals(enc));
    if (same) mergeTimestamp(same.next, next);
    else t.ops.push({ op, next });
  }
}

/** Every attestation in the tree, with the message it attests to. */
export function attestations(t: Timestamp): { msg: Buffer; attestation: Attestation }[] {
  const out: { msg: Buffer; attestation: Attestation }[] = t.attestations.map((a) => ({
    msg: t.msg,
    attestation: a,
  }));
  for (const { next } of t.ops) out.push(...attestations(next));
  return out;
}

/** The nodes still waiting on a calendar, with the commitment to ask it about. */
export function pendingNodes(t: Timestamp): { node: Timestamp; uri: string }[] {
  const out: { node: Timestamp; uri: string }[] = [];
  for (const a of t.attestations) if (a.kind === "pending") out.push({ node: t, uri: a.uri });
  for (const { next } of t.ops) out.push(...pendingNodes(next));
  return out;
}

/**
 * The Bitcoin attestations in a proof. Each message must equal the Merkle root of the block at
 * that height, in the byte order of the block header (explorers show it reversed).
 */
export function bitcoinAttestations(t: Timestamp): { height: number; merkleRoot: string }[] {
  return attestations(t)
    .filter((a) => a.attestation.kind === "bitcoin")
    .map((a) => ({
      height: (a.attestation as { height: number }).height,
      merkleRoot: Buffer.from(a.msg).reverse().toString("hex"),
    }));
}

/** A detached .ots file for a SHA-256 digest (verify with: ots verify -d <digest hex> file.ots). */
export function detachedFile(digest: Buffer, t: Timestamp): Buffer {
  return Buffer.concat([
    HEADER_MAGIC,
    varuint(1),
    Buffer.from([0x08]),
    digest,
    serializeTimestamp(t),
  ]);
}

export function parseDetachedFile(buf: Buffer): { digest: Buffer; timestamp: Timestamp } {
  const r = new Reader(buf);
  if (!r.bytes(HEADER_MAGIC.length).equals(HEADER_MAGIC))
    throw new Error("Not an OpenTimestamps proof.");
  if (r.varuint() !== 1) throw new Error("Unsupported proof version.");
  if (r.byte() !== 0x08) throw new Error("Only SHA-256 file digests are supported.");
  const digest = r.bytes(32);
  const rest = buf.subarray(r.pos);
  return { digest, timestamp: parseTimestamp(Buffer.from(rest), digest) };
}
