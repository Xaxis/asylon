// Checking a spend before anyone signs it (research/bitcoin-contracts.md 6.4): a PSBT read against
// the descriptor of the contract it spends and the terms its resolution adopted, with every
// difference named. Everything here runs in the visitor's browser and asks no server anything, so a
// coin's value is as the PSBT states it. Written on bitcoinjs, not on the code the signers' wallets
// run, so it is an independent reading of the same bytes.
import { networks, Output, Psbt } from "@bitcoinerlab/descriptors";
import { satisfier } from "@bitcoinerlab/miniscript";
import { verify, verifySchnorr } from "@bitcoinerlab/secp256k1";
import { address as baddress, Transaction } from "bitcoinjs-lib";
import { leafHash, NUMS } from "./lab/contract.ts";
import type { Terms } from "./terms.ts";
import {
  isMultipath,
  isRanged,
  LOCKTIME_THRESHOLD,
  type Lock,
  MAX_INDEX,
  TIME_FLAG,
  withoutChecksum,
} from "./watch.ts";

export { readTerms, type Terms, type TermsRead } from "./terms.ts";

/** Addresses searched on each chain for a coin or change the PSBT gives no derivation path for. */
export const SEARCH = 100;
/** BIP-68: a sequence with this bit set carries no relative lock. */
const DISABLE = 0x80000000;
/** A sequence that turns off both locks for its input (BIP-65 reads nLockTime only without it). */
const FINAL = 0xffffffff;

const NET = networks.testnet;
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const sats = (n: number) => `${n.toLocaleString("en-US")} sats`;

// The PSBT

const MAGIC = [0x70, 0x73, 0x62, 0x74, 0xff];

/** A PSBT from pasted base64 or hex, or a file's bytes. Throws with the reason it cannot be read. */
export function readPsbt(input: string | Uint8Array): InstanceType<typeof Psbt> {
  if (input instanceof Uint8Array) {
    if (MAGIC.every((b, i) => input[i] === b)) return Psbt.fromBuffer(input, { network: NET });
    return readPsbt(new TextDecoder().decode(input));
  }
  const t = input.replace(/\s+/g, "");
  if (!t) throw new Error("Paste a PSBT first.");
  try {
    return /^70736274ff[0-9a-f]*$/i.test(t)
      ? Psbt.fromHex(t, { network: NET })
      : Psbt.fromBase64(t, { network: NET });
  } catch (e) {
    throw new Error(
      `That is not a PSBT this page can read (${e instanceof Error ? e.message : e}).`,
    );
  }
}

// Where a script sits in the contract

/** A position in a descriptor: its chain (0 receive, 1 change) and index, where it has them. */
export type Place = { change?: number; index?: number };
const placeOf = (change?: number, index?: number): Place => ({
  ...(change !== undefined ? { change } : {}),
  ...(index !== undefined ? { index } : {}),
});

const outputAt = (descriptor: string, p: Place) =>
  new Output({
    descriptor,
    network: NET,
    checksumRequired: false,
    ...(p.change !== undefined ? { change: p.change } : {}),
    ...(p.index !== undefined ? { index: p.index } : {}),
  });

type Derivation = { path: string };

/** The positions a PSBT's own derivation paths point to: the last steps of each path. */
function hints(
  d: { bip32Derivation?: Derivation[]; tapBip32Derivation?: Derivation[] },
  multipath: boolean,
): Place[] {
  return [...(d.bip32Derivation ?? []), ...(d.tapBip32Derivation ?? [])].flatMap((x) => {
    const steps = x.path.split("/").slice(1);
    const last = steps.at(-1);
    const before = steps.at(-2);
    if (!last || /['h]$/.test(last)) return [];
    const index = Number(last);
    const change = before && !/['h]$/.test(before) ? Number(before) : undefined;
    return [placeOf(multipath ? change : undefined, index)];
  });
}

/**
 * Where scripts sit in one descriptor: first where the PSBT says (`seed`), then by deriving the first
 * SEARCH addresses on each chain (`step`). Every address derived is remembered, so a second question
 * about the same descriptor costs nothing.
 */
function finder(descriptor: string) {
  const multipath = isMultipath(descriptor);
  const chains: (number | undefined)[] = multipath ? [0, 1] : [undefined];
  const ranged = isRanged(descriptor);
  const known = new Map<string, Place>();
  const tried = new Set<string>();
  const add = (p: Place) => {
    const k = `${p.change}/${p.index}`;
    if (tried.has(k)) return;
    tried.add(k);
    known.set(hex(outputAt(descriptor, p).getScriptPubKey()), p);
  };
  if (!ranged) for (const change of chains) add(placeOf(change));
  let next = 0;
  return {
    multipath,
    seed(given: Place[]) {
      for (const h of given)
        if (
          ranged &&
          h.index !== undefined &&
          h.index < MAX_INDEX * 1000 &&
          (h.change === undefined || chains.includes(h.change))
        )
          add(h);
    },
    lookup: (script: string) => known.get(script),
    /** Derives the next index on each chain; false once the search is over. */
    step(): boolean {
      if (!ranged || next >= SEARCH) return false;
      for (const change of chains) add(placeOf(change, next));
      next++;
      return true;
    },
  };
}

/** Which of several contracts holds a script, and where in it. */
export type Holder = { contract: number; place: Place };

/**
 * Finds which descriptor holds a script: every descriptor at the places the PSBT gives first, so a
 * coin with its derivation path costs no search, then all their first addresses, index by index.
 */
function locator(descriptors: string[], pause: () => Promise<void>) {
  const finders = descriptors.map((d) => finder(d));
  return async (
    script: string,
    d: { bip32Derivation?: Derivation[]; tapBip32Derivation?: Derivation[] },
  ): Promise<Holder | null> => {
    for (const f of finders) f.seed(hints(d, f.multipath));
    for (const [contract, f] of finders.entries()) {
      const place = f.lookup(script);
      if (place) return { contract, place };
    }
    // Step every descriptor together, so a coin at an early address of the last one is found early.
    for (let steps = 0; ; steps++) {
      for (const [contract, f] of finders.entries()) {
        const place = f.lookup(script);
        if (place) return { contract, place };
      }
      if (!finders.map((f) => f.step()).some(Boolean)) return null;
      if (steps % 5 === 4) await pause();
    }
  };
}

// Ways to spend

/** One way to spend a coin: these keys sign (as they appear in its script), after these locks. */
export type Path = {
  signers: string[];
  older?: number;
  after?: number;
  /** The Taproot leaf it is in, or "key" for the key path; none for a SegWit script. */
  leaf?: string;
  /** It also needs a hash preimage, which this page cannot see. */
  secret?: boolean;
};

type Expansion = ReturnType<InstanceType<typeof Output>["expand"]>;
type KeyInfo = { pubkey?: Uint8Array; masterFingerprint?: Uint8Array };
type Leaf = {
  expandedMiniscript: string;
  expansionMap: Record<string, KeyInfo>;
  tapScript: Uint8Array;
  version: number;
};

function fromSatisfier(
  miniscript: string,
  map: Record<string, KeyInfo>,
  tapscript: boolean,
  leaf?: string,
): Path[] {
  const { nonMalleableSats } = satisfier(miniscript, { tapscript });
  return (nonMalleableSats ?? []).map((s) => {
    const signers = [...s.asm.matchAll(/<sig\(([^)]+)\)>/g)].map((m) =>
      hex(map[m[1] as string]?.pubkey ?? new Uint8Array()),
    );
    const p: Path = { signers };
    if (s.nSequence !== undefined) p.older = s.nSequence;
    if (s.nLockTime !== undefined) p.after = s.nLockTime;
    if (leaf) p.leaf = leaf;
    if (/preimage/.test(s.asm)) p.secret = true;
    return p;
  });
}

function leaves(node: unknown): Leaf[] {
  if (!node || typeof node !== "object") return [];
  if ("tapScript" in node) return [node as Leaf];
  const n = node as { left?: unknown; right?: unknown };
  return [...leaves(n.left), ...leaves(n.right)];
}

/** Every way to spend the coin at `place`, read from the descriptor's own script. */
export function spendPaths(descriptor: string, place: Place): Path[] {
  const e: Expansion = outputAt(descriptor, place).expand();
  const map = (e.expansionMap ?? {}) as Record<string, KeyInfo>;
  if (e.expandedExpression?.startsWith("tr(")) {
    const out: Path[] = [];
    const internal = hex(map["@0"]?.pubkey ?? new Uint8Array()).slice(-64);
    if (internal && internal !== NUMS) out.push({ signers: [internal], leaf: "key" });
    for (const l of leaves(e.tapTreeInfo))
      out.push(
        ...fromSatisfier(
          l.expandedMiniscript,
          l.expansionMap,
          true,
          hex(leafHash(l.version, l.tapScript)),
        ),
      );
    return out;
  }
  if (e.expandedMiniscript) return fromSatisfier(e.expandedMiniscript, map, false);
  if (/^(sh\()?w?pkh\(@0\)\)?$/.test(e.expandedExpression ?? ""))
    return [{ signers: [hex(map["@0"]?.pubkey ?? new Uint8Array())] }];
  return [];
}

/** Key fingerprints, by public key, for the keys at `place` whose descriptor gives their origin. */
function fingerprints(descriptor: string, place: Place): Record<string, string> {
  const e: Expansion = outputAt(descriptor, place).expand();
  const maps = [e.expansionMap ?? {}, ...leaves(e.tapTreeInfo).map((l) => l.expansionMap)];
  const out: Record<string, string> = {};
  for (const m of maps)
    for (const k of Object.values(m as Record<string, KeyInfo>))
      if (k.pubkey && k.masterFingerprint) out[hex(k.pubkey)] = hex(k.masterFingerprint);
  return out;
}

/** The relative lock a sequence sets under BIP-68, if any. */
export function relativeLock(sequence: number, version: number): Lock | null {
  if (version < 2 || sequence >= DISABLE) return null;
  const n = sequence & 0xffff;
  if (!n) return null;
  return sequence & TIME_FLAG
    ? { kind: "older-time", seconds: n * 512 }
    : { kind: "older", blocks: n };
}

/** Whether a transaction's locks let `p` spend this input. */
export function locksAllow(p: Path, sequence: number, version: number, locktime: number): boolean {
  if (p.older !== undefined) {
    if (version < 2 || sequence >= DISABLE) return false;
    if ((p.older & TIME_FLAG) !== (sequence & TIME_FLAG)) return false;
    if ((sequence & 0xffff) < (p.older & 0xffff)) return false;
  }
  if (p.after !== undefined) {
    if (sequence === FINAL) return false;
    if (p.after >= LOCKTIME_THRESHOLD !== locktime >= LOCKTIME_THRESHOLD) return false;
    if (locktime < p.after) return false;
  }
  return true;
}

// Reading a spend

/** A signature in the PSBT: who made it, for which leaf, with which sighash, and whether it holds. */
export type Sig = { key: string; leaf?: string; sighash: number; valid: boolean };

export type InputRead = {
  txid: string;
  vout: number;
  value: number | null;
  /** Where the value came from: the whole transaction that made the coin, its one output, or nowhere. */
  stated: "transaction" | "output" | "none";
  place: Place | null;
  /** Which of the contracts read holds it, by position; null for a coin none of them holds. */
  contract: number | null;
  sequence: number;
  relative: Lock | null;
  finalized: boolean;
  sigs: Sig[];
  /** The ways the locks this transaction sets let it spend this coin. */
  open: Path[];
  /** Those with every signature in place. */
  ready: Path[];
  /** Of the open paths, the fewest signatures still missing, and whose would do. */
  short?: { count: number; from: string[] };
};

export type OutputRead = {
  address: string | null;
  value: number;
  role:
    | { kind: "pay"; line: number }
    | { kind: "change"; contract: number; place: Place }
    | { kind: "other" };
};

export type ProblemKind =
  | "missing-payment"
  | "amount"
  | "unexpected-output"
  | "fee"
  | "value-unknown"
  | "value-mismatch"
  | "foreign-input"
  | "sighash"
  | "bad-signature";
export type Problem = { kind: ProblemKind; text: string };

export type Reading = {
  /** The transaction's id, the same once signed: what the spend dossier records. */
  txid: string;
  version: number;
  locktime: number;
  /** The absolute lock the transaction sets, if any input lets it count. */
  absolute: Lock | null;
  inputs: InputRead[];
  outputs: OutputRead[];
  fee: number | null;
  problems: Problem[];
  /** Fingerprints by public key, for keys whose origin the descriptor gives. */
  fingerprints: Record<string, string>;
};

const SIGHASH_NAME: Record<number, string> = {
  2: "SIGHASH_NONE",
  3: "SIGHASH_SINGLE",
  129: "SIGHASH_ALL|ANYONECANPAY",
  130: "SIGHASH_NONE|ANYONECANPAY",
  131: "SIGHASH_SINGLE|ANYONECANPAY",
};
/** What each sighash other than ALL lets someone change after the signature is made. */
const SIGHASH_RISK: Record<number, string> = {
  2: "anyone could then change where every coin goes",
  3: "anyone could then change the other outputs",
  129: "anyone could then add inputs",
  130: "anyone could then change where every coin goes and add inputs",
  131: "anyone could then change the other outputs and add inputs",
};
const sighashText = (n: number) =>
  `${SIGHASH_NAME[n] ?? `sighash ${n}`}, so ${SIGHASH_RISK[n] ?? "the signature may not cover the whole transaction"}`;
const isAll = (n: number) => n === 0x00 || n === 0x01;

const validator = (pubkey: Uint8Array, msg: Uint8Array, sig: Uint8Array) =>
  pubkey.length === 32 ? verifySchnorr(msg, pubkey, sig) : verify(msg, pubkey, sig);

type PsbtInput = InstanceType<typeof Psbt>["data"]["inputs"][number];

/** The signatures in one input, each checked against the transaction. */
function signaturesOf(
  psbt: InstanceType<typeof Psbt>,
  i: number,
  input: PsbtInput,
  outputKey?: Uint8Array,
): Sig[] {
  const ok = (pubkey?: Uint8Array) => {
    try {
      return psbt.validateSignaturesOfInput(i, validator, pubkey);
    } catch {
      return false;
    }
  };
  const out: Sig[] = [];
  for (const s of input.partialSig ?? [])
    out.push({ key: hex(s.pubkey), sighash: s.signature.at(-1) ?? 0, valid: ok(s.pubkey) });
  for (const s of input.tapScriptSig ?? [])
    out.push({
      key: hex(s.pubkey),
      leaf: hex(s.leafHash),
      sighash: s.signature.length === 65 ? (s.signature[64] ?? 0) : 0,
      valid: ok(s.pubkey),
    });
  if (input.tapKeySig) {
    const internal = input.tapInternalKey;
    out.push({
      key: internal ? hex(internal) : "",
      leaf: "key",
      sighash: input.tapKeySig.length === 65 ? (input.tapKeySig[64] ?? 0) : 0,
      valid: ok(outputKey),
    });
  }
  return out;
}

/**
 * What a PSBT says the coin an input spends is worth and whose it is: from the whole transaction that
 * made it, else from its one output. A coin stated two ways that disagree is worth nothing a reader
 * can trust, so it counts as unknown and no fee is worked out from it.
 */
function statedCoin(
  data: PsbtInput,
  txid: string,
  vout: number,
  n: number,
): {
  value: number | null;
  script: Uint8Array | undefined;
  stated: InputRead["stated"];
  problem?: Problem;
} {
  const unknown = (text: string) => ({
    value: null,
    script: undefined,
    stated: "none" as const,
    problem: { kind: "value-mismatch" as const, text },
  });
  const prev = data.nonWitnessUtxo ? Transaction.fromBuffer(data.nonWitnessUtxo) : undefined;
  const made = prev?.outs[vout];
  const w = data.witnessUtxo;
  if (prev && (prev.getId() !== txid || !made))
    return unknown(
      `Input ${n} includes a transaction other than the one whose coin it spends, so its value cannot be trusted.`,
    );
  if (made) {
    if (w && (Number(w.value) !== Number(made.value) || hex(w.script) !== hex(made.script)))
      return unknown(
        `Input ${n} states its coin twice and the two disagree: ${sats(Number(w.value))} in one, ${sats(Number(made.value))} in the other.`,
      );
    return { value: Number(made.value), script: made.script, stated: "transaction" };
  }
  if (w) return { value: Number(w.value), script: w.script, stated: "output" };
  return {
    value: null,
    script: undefined,
    stated: "none",
    problem: {
      kind: "value-unknown",
      text: `Input ${n} does not say what its coin is worth or whose it is, so neither the fee nor the spender can be known.`,
    },
  };
}

/**
 * Reads a spend against the contracts it spends and its terms. A spend usually spends one contract;
 * an escrow round's closing spends every member's escrow, so `descriptors` takes each. `label` names
 * a key (by its public key) in what the reading says; the lab passes its key names, and a pasted
 * descriptor gets fingerprints.
 */
export async function readSpend(args: {
  descriptors: string[];
  psbt: InstanceType<typeof Psbt>;
  terms: Terms;
  label?: (key: string) => string;
  pause?: () => Promise<void>;
}): Promise<Reading> {
  const { psbt, terms } = args;
  const descriptors = args.descriptors.map(withoutChecksum);
  if (!descriptors.length) throw new Error("No descriptor to read the spend against.");
  const pause = args.pause ?? (() => new Promise<void>((r) => setTimeout(r, 0)));
  const find = locator(descriptors, pause);
  const several = descriptors.length > 1;
  const problems: Problem[] = [];
  const prints: Record<string, string> = {};
  const label = (k: string) =>
    args.label?.(k) ?? (prints[k] ? `key ${prints[k]}` : `key ${k.slice(0, 8)}`);
  const version = psbt.version;
  const locktime = psbt.locktime;
  const pathsAt = new Map<string, Path[]>();

  const inputs: InputRead[] = [];
  for (const [i, txin] of psbt.txInputs.entries()) {
    const n = i + 1;
    const data = psbt.data.inputs[i] as PsbtInput;
    const txid = hex(Uint8Array.from(txin.hash).reverse());
    const vout = txin.index;
    const sequence = txin.sequence ?? FINAL;
    const coin = statedCoin(data, txid, vout, n);
    const { value, script, stated } = coin;
    if (coin.problem) problems.push(coin.problem);

    const holder = script ? await find(hex(script), data) : null;
    if (script && !holder)
      problems.push({
        kind: "foreign-input",
        text: `Input ${n} spends a coin ${several ? "none of the contracts holds" : "the contract does not hold"} (${txid.slice(0, 12)}...:${vout}), or one past the first ${SEARCH} addresses on each chain with no derivation path given.`,
      });

    if (data.sighashType !== undefined && !isAll(data.sighashType))
      problems.push({
        kind: "sighash",
        text: `Input ${n} asks its signers for ${sighashText(data.sighashType)}.`,
      });
    const outputKey =
      script && script[0] === 0x51 && script.length === 34 ? script.slice(2) : undefined;
    const sigs = signaturesOf(psbt, i, data, outputKey);
    for (const s of sigs) {
      if (!s.valid)
        problems.push({
          kind: "bad-signature",
          text: `The signature by ${label(s.key)} on input ${n} does not hold for this transaction.`,
        });
      else if (!isAll(s.sighash))
        problems.push({
          kind: "sighash",
          text: `${label(s.key)} signed input ${n} with ${sighashText(s.sighash)}.`,
        });
    }

    let all: Path[] = [];
    if (holder) {
      const { contract, place } = holder;
      const k = `${contract}:${place.change}/${place.index}`;
      const descriptor = descriptors[contract] as string;
      if (!pathsAt.has(k)) {
        pathsAt.set(k, spendPaths(descriptor, place));
        Object.assign(prints, fingerprints(descriptor, place));
      }
      all = pathsAt.get(k) as Path[];
    }
    const good = new Set(sigs.filter((s) => s.valid).map((s) => `${s.leaf ?? ""}:${s.key}`));
    const has = (p: Path, key: string) => good.has(`${p.leaf ?? ""}:${key}`);
    const open = all.filter((p) => !p.secret && locksAllow(p, sequence, version, locktime));
    const ready = open.filter((p) => p.signers.every((s) => has(p, s)));
    let short: InputRead["short"];
    if (open.length && !ready.length) {
      const missing = open.map((p) => p.signers.filter((s) => !has(p, s)));
      const count = Math.min(...missing.map((m) => m.length));
      short = { count, from: [...new Set(missing.filter((m) => m.length === count).flat())] };
    }
    inputs.push({
      txid,
      vout,
      value,
      stated,
      place: holder?.place ?? null,
      contract: holder?.contract ?? null,
      sequence,
      relative: relativeLock(sequence, version),
      finalized: Boolean(data.finalScriptWitness || data.finalScriptSig),
      sigs,
      open,
      ready,
      short,
    });
  }

  const outputs: OutputRead[] = [];
  const used = new Set<number>();
  for (const [j, txout] of psbt.txOutputs.entries()) {
    const n = j + 1;
    const script = hex(txout.script);
    const value = Number(txout.value);
    let address: string | null = null;
    try {
      address = baddress.fromOutputScript(txout.script, NET);
    } catch {}
    const line = terms.pays.findIndex((p, k) => !used.has(k) && p.script === script);
    if (line >= 0) {
      used.add(line);
      const want = terms.pays[line] as Terms["pays"][number];
      if (want.sats !== value)
        problems.push({
          kind: "amount",
          text: `Output ${n} pays ${want.address} ${sats(value)}; the terms say ${sats(want.sats)}.`,
        });
      outputs.push({ address, value, role: { kind: "pay", line: line + 1 } });
      continue;
    }
    const holder = await find(script, psbt.data.outputs[j] ?? {});
    if (holder) {
      outputs.push({ address, value, role: { kind: "change", ...holder } });
      continue;
    }
    outputs.push({ address, value, role: { kind: "other" } });
    problems.push({
      kind: "unexpected-output",
      text:
        txout.script[0] === 0x6a
          ? `Output ${n} carries data (OP_RETURN), which the terms do not ask for.`
          : `Output ${n} pays ${sats(value)} to ${address ?? "a script with no address"}, which the terms do not name and ${several ? "none of the contracts owns" : "the contract does not own"}.`,
    });
  }
  terms.pays.forEach((p, k) => {
    if (!used.has(k))
      problems.push({
        kind: "missing-payment",
        text: `The terms pay ${sats(p.sats)} to ${p.address}, and no output does.`,
      });
  });

  const known = inputs.every((x) => x.value !== null);
  const fee = known
    ? inputs.reduce((s, x) => s + (x.value as number), 0) - outputs.reduce((s, o) => s + o.value, 0)
    : null;
  if (fee !== null && fee > terms.feeMax)
    problems.push({
      kind: "fee",
      text: `The fee is ${sats(fee)}; the terms allow at most ${sats(terms.feeMax)}.`,
    });
  if (fee !== null && fee < 0)
    problems.push({
      kind: "fee",
      text: `The outputs pay ${sats(-fee)} more than the inputs hold, so no node would accept it.`,
    });

  const enforced = locktime > 0 && psbt.txInputs.some((x) => (x.sequence ?? FINAL) !== FINAL);
  const absolute: Lock | null = !enforced
    ? null
    : locktime >= LOCKTIME_THRESHOLD
      ? { kind: "after-time", unix: locktime }
      : { kind: "after", height: locktime };

  const unsigned = Transaction.fromBuffer(
    (psbt.data.globalMap.unsignedTx as unknown as { toBuffer(): Uint8Array }).toBuffer(),
  );
  return {
    txid: unsigned.getId(),
    version,
    locktime,
    absolute,
    inputs,
    outputs,
    fee,
    problems,
    fingerprints: prints,
  };
}

// The spend dossier

/** A spend as the register records it under the resolution it carries out. */
export type SpendRecord = {
  /** The transaction's id, fixed before anyone signs for SegWit inputs, so the id of the spend. */
  txid: string;
  fee: number;
  /** Who signed, by the master fingerprint the PSBT gives each key, else by the key's first bytes. */
  signers: string[];
  /** Outputs the terms do not name: the change, which only a reading with the contract can confirm. */
  others: { output: number; address: string | null; sats: number }[];
};

/** Whether a script is a SegWit output (version 0 or 1), whose spend's id signatures cannot change. */
const segwit = (s: Uint8Array) =>
  (s[0] === 0x00 && (s.length === 22 || s.length === 34)) || (s[0] === 0x51 && s.length === 34);

/**
 * Reads a signed spend for the register, without the contract it spends: the treasury's descriptor
 * stays off any public host (research/bitcoin-contracts.md 6.3), so this checks only what a PSBT
 * shows on its own. Every payment the terms make, at its amount; the fee within the cap, from coins
 * whose value the PSBT states; every input SegWit, signed, not yet finalized (finalizing drops who
 * signed), and every signature holding for this transaction with SIGHASH_ALL. Any difference is
 * named and nothing is recorded. Outputs the terms do not name are listed: whether they are change
 * to the contract is what the signers' own reading in the spend checker confirmed.
 */
export function readRecord(
  psbt: InstanceType<typeof Psbt>,
  terms: Terms,
): { ok: true; record: SpendRecord } | { ok: false; problems: string[] } {
  const problems: string[] = [];
  const signers = new Set<string>();
  let held = 0;
  for (const [i, txin] of psbt.txInputs.entries()) {
    const n = i + 1;
    const data = psbt.data.inputs[i] as PsbtInput;
    const coin = statedCoin(data, hex(Uint8Array.from(txin.hash).reverse()), txin.index, n);
    if (coin.problem) problems.push(coin.problem.text);
    if (coin.value !== null) held += coin.value;
    if (coin.script && !segwit(coin.script))
      problems.push(
        `Input ${n} spends a coin that is not SegWit, so its id would change once it is signed.`,
      );
    if (data.finalScriptWitness || data.finalScriptSig) {
      problems.push(
        `Input ${n} is finalized, which drops who signed it: record the spend from its PSBT before it is finalized.`,
      );
      continue;
    }
    if (data.sighashType !== undefined && !isAll(data.sighashType))
      problems.push(`Input ${n} asks its signers for ${sighashText(data.sighashType)}.`);
    const outputKey =
      coin.script && coin.script[0] === 0x51 && coin.script.length === 34
        ? coin.script.slice(2)
        : undefined;
    const sigs = signaturesOf(psbt, i, data, outputKey);
    if (!sigs.length) problems.push(`Input ${n} is not signed yet.`);
    const origins = [...(data.bip32Derivation ?? []), ...(data.tapBip32Derivation ?? [])];
    for (const s of sigs) {
      const origin = origins.find((d) => hex(d.pubkey) === s.key);
      const who = origin
        ? `fingerprint ${hex(origin.masterFingerprint)}`
        : `key ${s.key.slice(0, 8)}`;
      if (!s.valid) problems.push(`The signature by ${who} on input ${n} does not hold.`);
      else if (!isAll(s.sighash))
        problems.push(`${who} signed input ${n} with ${sighashText(s.sighash)}.`);
      else signers.add(who);
    }
  }

  const others: SpendRecord["others"] = [];
  const used = new Set<number>();
  let paid = 0;
  for (const [j, txout] of psbt.txOutputs.entries()) {
    const script = hex(txout.script);
    const value = Number(txout.value);
    paid += value;
    const line = terms.pays.findIndex((p, k) => !used.has(k) && p.script === script);
    if (line >= 0) {
      used.add(line);
      const want = terms.pays[line] as Terms["pays"][number];
      if (want.sats !== value)
        problems.push(
          `Output ${j + 1} pays ${want.address} ${sats(value)}; the terms say ${sats(want.sats)}.`,
        );
      continue;
    }
    let address: string | null = null;
    try {
      address = baddress.fromOutputScript(txout.script, NET);
    } catch {}
    others.push({ output: j + 1, address, sats: value });
  }
  terms.pays.forEach((p, k) => {
    if (!used.has(k))
      problems.push(`The terms pay ${sats(p.sats)} to ${p.address}, and no output does.`);
  });
  const known = psbt.data.inputs.every((d, i) => {
    const txin = psbt.txInputs[i];
    return (
      txin !== undefined &&
      statedCoin(d, hex(Uint8Array.from(txin.hash).reverse()), txin.index, i + 1).value !== null
    );
  });
  const fee = held - paid;
  if (known && fee > terms.feeMax)
    problems.push(`The fee is ${sats(fee)}; the terms allow at most ${sats(terms.feeMax)}.`);
  if (known && fee < 0) problems.push(`The outputs pay ${sats(-fee)} more than the inputs hold.`);
  if (!psbt.txInputs.length) problems.push("The spend has no inputs.");
  if (problems.length) return { ok: false, problems };
  const unsigned = Transaction.fromBuffer(
    (psbt.data.globalMap.unsignedTx as unknown as { toBuffer(): Uint8Array }).toBuffer(),
  );
  return {
    ok: true,
    record: { txid: unsigned.getId(), fee, signers: [...signers].sort(), others },
  };
}
