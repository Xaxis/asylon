// Checking a spend before anyone signs it (research/bitcoin-contracts.md 6.4): a PSBT read against
// the descriptor of the contract it spends and the terms its resolution adopted, with every
// difference named. Everything here runs in the visitor's browser and asks no server anything, so a
// coin's value is as the PSBT states it. Written on bitcoinjs, not on the code the signers' wallets
// run, so it is an independent reading of the same bytes.
import { networks, Output, Psbt } from "@bitcoinerlab/descriptors";
import { satisfier } from "@bitcoinerlab/miniscript";
import { verify, verifySchnorr } from "@bitcoinerlab/secp256k1";
import { address as baddress, crypto as bcrypto, Transaction } from "bitcoinjs-lib";
import { leafHash, NUMS } from "./lab/contract.ts";
import {
  isMultipath,
  isRanged,
  LOCKTIME_THRESHOLD,
  type Lock,
  MAX_INDEX,
  TIME_FLAG,
  withoutChecksum,
} from "./watch.ts";

/** Addresses searched on each chain for a coin or change the PSBT gives no derivation path for. */
export const SEARCH = 100;
/** BIP-68: a sequence with this bit set carries no relative lock. */
const DISABLE = 0x80000000;
/** A sequence that turns off both locks for its input (BIP-65 reads nLockTime only without it). */
const FINAL = 0xffffffff;
/** The amounts a payment term may name: up to every bitcoin there will be. */
const MAX_SATS = 21_000_000 * 100_000_000;

const NET = networks.testnet;
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const sats = (n: number) => `${n.toLocaleString("en-US")} sats`;

// The terms

/** What a spend may do, as the resolution adopted it: these payments, and at most this fee. */
export type Terms = { pays: { address: string; sats: number; script: string }[]; feeMax: number };
export type TermsRead =
  | { ok: true; terms: Terms; text: string; hash: string }
  | { ok: false; error: string };

const amount = (s: string) => Number(s.replace(/[,_]/g, ""));

/** An address on a test network (testnet and signet, or regtest), or why not. */
function testScript(address: string): Uint8Array | string {
  for (const n of [NET, networks.regtest])
    try {
      return baddress.toOutputScript(address, n);
    } catch {}
  return /^(bc1|[13])/i.test(address)
    ? `${address} is a mainnet address. This page reads test networks only.`
    : `${address} is not an address on a test network.`;
}

/**
 * The terms, one per line: "Pay 40,000 sats to <address>" for each payment and one "Fee at most
 * 1,000 sats". Their canonical text, the same terms however they were spaced or punctuated, is what
 * the hash covers.
 */
export function readTerms(input: string): TermsRead {
  const pays: Terms["pays"] = [];
  let feeMax: number | undefined;
  for (const [i, raw] of input.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const pay = /^pay\s+(\d[\d,_]*)\s+sats?\s+to\s+(\S+?)\.?$/i.exec(line);
    const fee = /^fee\s+at\s+most\s+(\d[\d,_]*)\s+sats?\.?$/i.exec(line);
    if (pay) {
      const n = amount(pay[1] as string);
      const raw = pay[2] as string;
      const address = /^(tb1|bcrt1)/i.test(raw) ? raw.toLowerCase() : raw;
      const script = testScript(address);
      if (typeof script === "string") return { ok: false, error: `Line ${i + 1}: ${script}` };
      if (!(n >= 1 && n <= MAX_SATS && Number.isInteger(n)))
        return { ok: false, error: `Line ${i + 1} pays an amount no transaction can.` };
      if (pays.some((p) => p.address === address))
        return {
          ok: false,
          error: `Line ${i + 1} pays ${address} a second time. Write one line for each address.`,
        };
      pays.push({ address, sats: n, script: hex(script) });
    } else if (fee) {
      if (feeMax !== undefined)
        return { ok: false, error: `Line ${i + 1} sets the fee cap a second time.` };
      feeMax = amount(fee[1] as string);
    } else
      return {
        ok: false,
        error: `Line ${i + 1} is not a term this page reads. Write "Pay 40,000 sats to <address>" or "Fee at most 1,000 sats".`,
      };
  }
  if (feeMax === undefined)
    return {
      ok: false,
      error:
        'The terms need a fee cap, a line such as "Fee at most 1,000 sats": without one, a spend could pay any fee.',
    };
  const text = [
    ...pays.map((p) => `Pay ${p.sats} sats to ${p.address}`),
    `Fee at most ${feeMax} sats`,
  ].join("\n");
  return {
    ok: true,
    terms: { pays, feeMax },
    text,
    hash: hex(bcrypto.sha256(new TextEncoder().encode(text))),
  };
}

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
    let value: number | null = null;
    let script: Uint8Array | undefined;
    let stated: InputRead["stated"] = "none";
    // A coin stated two ways that disagree is worth nothing this page can trust, so it counts as
    // unknown: no fee is worked out from it.
    const distrust = (text: string) => {
      problems.push({ kind: "value-mismatch", text });
      value = null;
      script = undefined;
      stated = "none";
    };
    const prev = data.nonWitnessUtxo ? Transaction.fromBuffer(data.nonWitnessUtxo) : undefined;
    const made = prev?.outs[vout];
    if (prev && (prev.getId() !== txid || !made))
      distrust(
        `Input ${n} includes a transaction other than the one whose coin it spends, so its value cannot be trusted.`,
      );
    else if (made) {
      value = Number(made.value);
      script = made.script;
      stated = "transaction";
    }
    const w = data.witnessUtxo;
    if (w && stated === "transaction") {
      if (Number(w.value) !== value || hex(w.script) !== hex(script as Uint8Array))
        distrust(
          `Input ${n} states its coin twice and the two disagree: ${sats(Number(w.value))} in one, ${sats(value ?? 0)} in the other.`,
        );
    } else if (w && !prev) {
      value = Number(w.value);
      script = w.script;
      stated = "output";
    }
    if (!prev && !w)
      problems.push({
        kind: "value-unknown",
        text: `Input ${n} does not say what its coin is worth or whose it is, so neither the fee nor the spender can be known.`,
      });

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
