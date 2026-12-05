// The contract lab: a village contract from data/contracts.json, built with throwaway test keys and
// short test timelocks, so anyone can fund it on a test network and spend it through every path.
// Pure functions over the descriptors library; the page and the regtest proof both use them.
// Keys made here are for test networks only and never leave the browser that made them.
import { ECPair, networks, Output, Psbt, signers as sign } from "@bitcoinerlab/descriptors";
import { satisfier } from "@bitcoinerlab/miniscript";
import { crypto as bcrypto, Transaction } from "bitcoinjs-lib";

export type LabNetwork = "signet" | "regtest";
export type LabKey = { name: string; wif: string; pub: string };
/** A real timelock and the short one the lab uses in its place. */
export type LabLock = { kind: "older" | "after"; real: number; test: number };
/** One way to spend: these keys sign, after these timelocks. */
export type LabPath = { signers: string[]; older?: number; after?: number };
export type LabContract = {
  id: string;
  network: LabNetwork;
  /** The SegWit form (P2WSH, the default, and all a contract saved before forms existed has) or Taproot. */
  form?: "wsh" | "tr";
  /** The contract's own miniscript (or tr() expression), with key names and real timelocks. */
  template: string;
  /** The same with the lab's short timelocks, still with key names. */
  miniscript: string;
  locks: LabLock[];
  keys: LabKey[];
  descriptor: string;
  address: string;
  /** The tip height when it was built; absolute test timelocks count from here. */
  builtAt: number;
};

const NAME = /^[A-Za-z][A-Za-z0-9_]*$/;
/** Miniscript fragment names, which are never keys. */
const FRAGMENTS = new Set([
  "pk",
  "pkh",
  "pk_k",
  "pk_h",
  "multi",
  "multi_a",
  "thresh",
  "older",
  "after",
  "and_v",
  "and_b",
  "and_n",
  "andor",
  "or_b",
  "or_c",
  "or_d",
  "or_i",
  "sha256",
  "hash256",
  "ripemd160",
  "hash160",
  "a",
  "s",
  "c",
  "d",
  "v",
  "j",
  "n",
  "l",
  "u",
  "t",
]);

/** How many blocks the lab waits for the first, second and third distinct timelock. */
export const TEST_STEP = 2;
/** At or above this an absolute timelock is a Unix time, below it a block height (BIP-65). */
export const LOCKTIME_THRESHOLD = 500_000_000;
/** The spacing of test dates, in seconds: one block's worth, so the order of dates is kept. */
const TEST_SECONDS = 600;
/** BIP-341's internal key with no known private key, which the Taproot forms write as NUMS. */
export const NUMS = "50929b74c1a04954b78b4b6035e97a5e078a5a0f28ec96d547bfee9ace803ac0";

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

export function net(n: LabNetwork) {
  return n === "signet" ? networks.testnet : networks.regtest;
}

/** The key names a miniscript uses, in first-seen order. */
export function keyNames(miniscript: string): string[] {
  const seen: string[] = [];
  for (const m of miniscript.matchAll(/[A-Za-z][A-Za-z0-9_]*/g)) {
    const w = m[0];
    // A fragment name is followed by "(" or ":"; a key is not.
    const next = miniscript[(m.index ?? 0) + w.length];
    if (next === "(" || next === ":") continue;
    if (FRAGMENTS.has(w) || !NAME.test(w)) continue;
    if (!seen.includes(w)) seen.push(w);
  }
  return seen;
}

/**
 * Replaces each distinct timelock with a short one, keeping their order: the shortest real relative
 * lock waits TEST_STEP blocks, the next 2 * TEST_STEP, and so on; absolute locks become heights the
 * same distance past `tip`. Given `mtp`, the chain's median time past, an absolute lock by date stays
 * a date, that many ten-minute steps past it, so the node checks it against its own clock (BIP-113);
 * without it, a date becomes a height. A relative lock in time units becomes blocks.
 */
export function testLocks(
  miniscript: string,
  tip: number,
  mtp?: number,
): { miniscript: string; locks: LabLock[] } {
  const locks: LabLock[] = [];
  for (const kind of ["older", "after"] as const) {
    const reals = [
      ...new Set(
        [...miniscript.matchAll(new RegExp(`${kind}\\((\\d+)\\)`, "g"))].map((m) => Number(m[1])),
      ),
    ].sort((a, b) => a - b);
    reals.forEach((real, i) => {
      const wait = TEST_STEP * (i + 1);
      const test =
        kind === "older"
          ? wait
          : mtp !== undefined && real >= LOCKTIME_THRESHOLD
            ? mtp + wait * TEST_SECONDS
            : tip + wait;
      locks.push({ kind, real, test });
    });
  }
  // One pass, so a test value is never replaced again as if it were a real one.
  const out = miniscript.replace(/\b(older|after)\((\d+)\)/g, (_, kind: string, n: string) => {
    const l = locks.find((x) => x.kind === kind && x.real === Number(n)) as LabLock;
    return `${kind}(${l.test})`;
  });
  return { miniscript: out, locks };
}

/** Every non-malleable way to spend, from the miniscript's own satisfactions. */
export function paths(miniscript: string): LabPath[] {
  const { nonMalleableSats } = satisfier(miniscript);
  const out: LabPath[] = [];
  for (const s of nonMalleableSats ?? []) {
    const signers = [...s.asm.matchAll(/<sig\(([^)]+)\)>/g)].map((m) => m[1] as string).sort();
    const p: LabPath = { signers };
    if (s.nSequence !== undefined) p.older = s.nSequence;
    if (s.nLockTime !== undefined) p.after = s.nLockTime;
    if (!out.some((q) => same(q, p))) out.push(p);
  }
  return out;
}

const same = (a: LabPath, b: LabPath) =>
  a.older === b.older && a.after === b.after && a.signers.join() === b.signers.join();

/** Replaces each key name in an expression with its key. */
function fill(expr: string, pub: Map<string, string>): string {
  return expr.replace(/[A-Za-z][A-Za-z0-9_]*/g, (w, at: number) => {
    const next = expr[at + w.length];
    return next !== "(" && next !== ":" && pub.has(w) ? (pub.get(w) as string) : w;
  });
}

/** Fills the key names with public keys. */
export function descriptorOf(miniscript: string, keys: LabKey[]): string {
  return `wsh(${fill(miniscript, new Map(keys.map((k) => [k.name, k.pub])))})`;
}

/** A Taproot form's descriptor: x-only keys, and NUMS as BIP-341's unspendable internal key. */
export function taprootDescriptorOf(tr: string, keys: LabKey[]): string {
  return fill(
    tr,
    new Map([["NUMS", NUMS], ...keys.map((k): [string, string] => [k.name, k.pub.slice(2)])]),
  );
}

export function makeKeys(names: string[], network: LabNetwork): LabKey[] {
  const n = net(network);
  return names.map((name) => {
    const pair = ECPair.makeRandom({ network: n });
    return { name, wif: pair.toWIF(), pub: hex(pair.publicKey) };
  });
}

/** Builds a contract from its miniscript with fresh keys, ready to fund. */
export function build(
  id: string,
  template: string,
  tip: number,
  network: LabNetwork,
  mtp?: number,
): LabContract {
  const { miniscript, locks } = testLocks(template, tip, mtp);
  const keys = makeKeys(keyNames(template), network);
  const descriptor = descriptorOf(miniscript, keys);
  const address = new Output({ descriptor, network: net(network) }).getAddress();
  return {
    id,
    network,
    form: "wsh",
    template,
    miniscript,
    locks,
    keys,
    descriptor,
    address,
    builtAt: tip,
  };
}

/** Builds a contract's Taproot form, `tr(KEY,TREE)` with key names, the same way. */
export function buildTaproot(
  id: string,
  template: string,
  tip: number,
  network: LabNetwork,
  mtp?: number,
): LabContract {
  const { miniscript, locks } = testLocks(template, tip, mtp);
  const keys = makeKeys(
    keyNames(template).filter((n) => n !== "NUMS"),
    network,
  );
  const descriptor = taprootDescriptorOf(miniscript, keys);
  const address = new Output({ descriptor, network: net(network) }).getAddress();
  return {
    id,
    network,
    form: "tr",
    template,
    miniscript,
    locks,
    keys,
    descriptor,
    address,
    builtAt: tip,
  };
}

/** When a path opens for a coin confirmed at `confirmedAt` (or not yet confirmed): a block height. */
export function opensAt(p: LabPath, confirmedAt: number | null): number | null {
  let at = 0;
  if (p.after !== undefined) at = Math.max(at, p.after);
  if (p.older !== undefined) {
    if (confirmedAt === null) return null;
    // A relative lock of n blocks: the spend can be in block confirmedAt + n.
    at = Math.max(at, confirmedAt + p.older - 1);
  }
  return at;
}

/**
 * Whether a spend could enter the next block, with the chain tip at `tip`. A lock by date opens once
 * the tip's median time past `mtp` is past it (BIP-113); without `mtp` it never counts as open.
 */
export function isOpen(p: LabPath, confirmedAt: number | null, tip: number, mtp?: number): boolean {
  const dated = p.after !== undefined && p.after >= LOCKTIME_THRESHOLD;
  if (dated && !(mtp !== undefined && mtp > (p.after as number))) return false;
  const at = opensAt(dated ? { ...p, after: undefined } : p, confirmedAt);
  return at !== null && tip >= at;
}

/** The paths the chosen signers can use, soonest first. */
export function pathsFor(all: LabPath[], chosen: string[]): LabPath[] {
  const have = new Set(chosen);
  return all
    .filter((p) => p.signers.every((s) => have.has(s)))
    .sort((a, b) => (a.after ?? 0) + (a.older ?? 0) - ((b.after ?? 0) + (b.older ?? 0)));
}

export type Spend = { hex: string; txid: string; fee: number; path: LabPath };

/**
 * The contract as one path spends it: the descriptor with that path's keys as its signers, so the
 * library picks the branch and sets the locktime and sequence it needs, and their key pairs.
 */
function spender(contract: LabContract, path: LabPath) {
  const n = net(contract.network);
  const byName = new Map(contract.keys.map((k) => [k.name, k]));
  const signing = path.signers.map((s) => byName.get(s) as LabKey);
  const tr = contract.form === "tr";
  // The owner alone, with no lock, spends a Taproot form by its key path when the owner is its key.
  const keyPath =
    tr &&
    path.signers.length === 1 &&
    path.older === undefined &&
    path.after === undefined &&
    /^tr\(([^,)]+)/.exec(contract.template)?.[1] === path.signers[0];
  const output = new Output({
    descriptor: contract.descriptor,
    network: n,
    signersPubKeys: signing.map((k) => bytes(tr ? k.pub.slice(2) : k.pub)),
    ...(tr ? { taprootSpendPath: keyPath ? ("key" as const) : ("script" as const) } : {}),
  });
  const pair = (name: string) => ECPair.fromWIF((byName.get(name) as LabKey).wif, n);
  return { n, tr, keyPath, output, pair };
}

/**
 * Spends one coin of the contract to `to`, signed by exactly the path's keys. The library picks the
 * branch from the signers, and sets the locktime and sequence that branch needs.
 */
export function spend(args: {
  contract: LabContract;
  path: LabPath;
  txHex: string;
  vout: number;
  value: number;
  to: string;
  feeRate?: number;
}): Spend {
  const { contract, path, txHex, vout, value, to } = args;
  const { n, tr, keyPath, output, pair } = spender(contract, path);
  const vbytes = Math.ceil(
    (output.inputWeight(true, "DANGEROUSLY_USE_FAKE_SIGNATURES") + 4 * 43 + 4 * 11) / 4,
  );
  const fee = Math.max(200, Math.ceil(vbytes * (args.feeRate ?? 2)));
  if (value - fee < 330)
    throw new Error(`the coin (${value} sats) is too small to pay the fee (${fee})`);
  const psbt = new Psbt({ network: n });
  const finalize = output.updatePsbtAsInput({ psbt, txHex, vout });
  new Output({ descriptor: `addr(${to})`, network: n }).updatePsbtAsOutput({
    psbt,
    value: BigInt(value - fee),
  });
  const pairs = path.signers.map(pair);
  if (tr) signTaproot(psbt, output, pairs, keyPath);
  else for (const ecpair of pairs) sign.signECPair({ psbt, ecpair });
  finalize({ psbt });
  const tx = psbt.extractTransaction();
  return { hex: tx.toHex(), txid: tx.getId(), fee, path };
}

/** A fresh address on the contract's network that nobody in the lab holds a key to: a stand-in payee. */
export function testAddress(network: LabNetwork): string {
  const n = net(network);
  return new Output({
    descriptor: `wpkh(${hex(ECPair.makeRandom({ network: n }).publicKey)})`,
    network: n,
  }).getAddress();
}

/**
 * A proposed spend for the spend checker to read, as a PSBT in base64: a made-up coin of `value`
 * sats held by the contract, paying `pays` with `fee` and the rest back to the contract, set up for
 * `path` and signed by those of its keys named in `sign` (none leaves it unsigned). The coin's
 * transaction is invented, so the PSBT can be read but never broadcast.
 */
export function sampleSpend(args: {
  contract: LabContract;
  path: LabPath;
  value: number;
  pays: { address: string; sats: number }[];
  fee: number;
  sign?: string[];
}): string {
  const { contract, path, value, pays, fee } = args;
  const { n, tr, keyPath, output, pair } = spender(contract, path);
  const coin = new Transaction();
  coin.version = 2;
  coin.addInput(new Uint8Array(32).fill(1), 0);
  coin.addOutput(output.getScriptPubKey(), BigInt(value));
  const psbt = new Psbt({ network: n });
  output.updatePsbtAsInput({ psbt, txHex: coin.toHex(), vout: 0 });
  for (const p of pays)
    new Output({ descriptor: `addr(${p.address})`, network: n }).updatePsbtAsOutput({
      psbt,
      value: BigInt(p.sats),
    });
  const change = value - fee - pays.reduce((s, p) => s + p.sats, 0);
  if (change >= 330)
    new Output({ descriptor: contract.descriptor, network: n }).updatePsbtAsOutput({
      psbt,
      value: BigInt(change),
    });
  const pairs = (args.sign ?? []).map(pair);
  if (pairs.length) {
    if (tr) signTaproot(psbt, output, pairs, keyPath);
    else for (const ecpair of pairs) sign.signECPair({ psbt, ecpair });
  }
  return psbt.toBase64();
}

const bytes = (h: string) => Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16));
const concat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const equal = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((x, i) => x === b[i]);
/** Bitcoin's variable-length count. */
const compactSize = (n: number) =>
  n < 253 ? Uint8Array.of(n) : Uint8Array.of(253, n & 255, (n >> 8) & 255);
/** A leaf's hash under BIP-341: tagged TapLeaf over its version and its length-prefixed script. */
export const leafHash = (version: number, script: Uint8Array) =>
  bcrypto.taggedHash(
    "TapLeaf",
    concat([Uint8Array.of(version), compactSize(script.length), script]),
  );

type Pair = ReturnType<typeof ECPair.fromWIF>;

/** Signs a Taproot input: by the key path, tweaked by the tree's root, or by the one leaf chosen. */
function signTaproot(
  psbt: InstanceType<typeof Psbt>,
  output: InstanceType<typeof Output>,
  pairs: Pair[],
  keyPath: boolean,
  sighashTypes?: number[],
) {
  if (keyPath) {
    // The library leaves the tree's root out of a key path input, and the tweak needs it (BIP-341).
    const root = (output.getPayment() as { hash?: Uint8Array }).hash;
    if (root) psbt.updateInput(0, { tapMerkleRoot: root });
    for (const p of pairs) {
      const t = bcrypto.taggedHash(
        "TapTweak",
        concat([p.publicKey.slice(1, 33), root ?? new Uint8Array()]),
      );
      psbt.signInput(0, p.tweak(t), sighashTypes);
    }
    return;
  }
  const leaf = output.getTapLeafHash() as Uint8Array;
  // Signed with every leaf present, a key that appears in more than one leaf ended with an invalid
  // signature (bitcoinjs-lib 7.0.5, seen on regtest 2026-12-01), so the input keeps only this leaf.
  const input = psbt.data.inputs[0] as {
    tapLeafScript?: { leafVersion: number; script: Uint8Array }[];
  };
  input.tapLeafScript = input.tapLeafScript?.filter((l) =>
    equal(leafHash(l.leafVersion, l.script), leaf),
  );
  for (const p of pairs) psbt.signTaprootInput(0, p, leaf, sighashTypes);
}

/** SIGHASH_ALL | SIGHASH_ANYONECANPAY: signs every output and only the signer's own input. */
export const ALL_ANYONECANPAY = Transaction.SIGHASH_ALL | Transaction.SIGHASH_ANYONECANPAY;

/** One signed pledge: the member's coin, as an input any number of others can join. */
export type Pledge = { hash: Uint8Array; index: number; sequence: number; witness: Uint8Array[] };

/** The items of a serialized witness. */
function witnessItems(w: Uint8Array): Uint8Array[] {
  let at = 0;
  const count = (): number => {
    const first = w[at++] as number;
    if (first < 253) return first;
    const n = (w[at] as number) | ((w[at + 1] as number) << 8);
    at += 2;
    return n;
  };
  const items: Uint8Array[] = [];
  for (let i = count(); i > 0; i--) {
    const n = count();
    items.push(w.subarray(at, at + n));
    at += n;
  }
  return items;
}

/**
 * A pledge to an assurance contract: the member's coin, signed ALL|ANYONECANPAY against the one
 * fixed output (`goal` sats to `to`). Alone it spends more than it holds and no node takes it; only
 * pledges that together cover the goal make a valid transaction, and changing the goal or its
 * address breaks every signature.
 */
export function pledge(args: {
  contract: LabContract;
  signer: string;
  txHex: string;
  vout: number;
  to: string;
  goal: number;
}): Pledge {
  const { contract, txHex, vout, to, goal } = args;
  const n = net(contract.network);
  const key = contract.keys.find((k) => k.name === args.signer) as LabKey;
  const tr = contract.form === "tr";
  const output = new Output({
    descriptor: contract.descriptor,
    network: n,
    signersPubKeys: [bytes(tr ? key.pub.slice(2) : key.pub)],
    ...(tr ? { taprootSpendPath: "key" as const } : {}),
  });
  const psbt = new Psbt({ network: n });
  const finalize = output.updatePsbtAsInput({ psbt, txHex, vout });
  psbt.updateInput(0, { sighashType: ALL_ANYONECANPAY });
  new Output({ descriptor: `addr(${to})`, network: n }).updatePsbtAsOutput({
    psbt,
    value: BigInt(goal),
  });
  const pair = ECPair.fromWIF(key.wif, n);
  if (tr) signTaproot(psbt, output, [pair], true, [ALL_ANYONECANPAY]);
  else psbt.signInput(0, pair, [ALL_ANYONECANPAY]);
  finalize({ psbt });
  // Spending more than it holds, a lone pledge is not a transaction bitcoinjs will extract.
  const signed = psbt.txInputs[0] as { hash: Uint8Array; index: number; sequence?: number };
  return {
    hash: signed.hash,
    index: signed.index,
    sequence: signed.sequence ?? 0xffffffff,
    witness: witnessItems(psbt.data.inputs[0]?.finalScriptWitness as Uint8Array),
  };
}

/** The pledges as one transaction paying `goal` sats to `to`, as each pledge signed for. */
export function combinePledges(
  pledges: Pledge[],
  to: string,
  goal: number,
  network: LabNetwork,
): { hex: string; txid: string } {
  const tx = new Transaction();
  tx.version = 2; // what every pledge's Psbt signed for
  pledges.forEach((p, i) => {
    tx.addInput(p.hash, p.index, p.sequence);
    tx.setWitness(i, p.witness);
  });
  const script = new Output({ descriptor: `addr(${to})`, network: net(network) }).getScriptPubKey();
  tx.addOutput(script, BigInt(goal));
  return { hex: tx.toHex(), txid: tx.getId() };
}
