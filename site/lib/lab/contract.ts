// The contract lab: a village contract from data/contracts.json, built with throwaway test keys and
// short test timelocks, so anyone can fund it on a test network and spend it through every path.
// Pure functions over the descriptors library; the page and the regtest proof both use them.
// Keys made here are for test networks only and never leave the browser that made them.
import { ECPair, networks, Output, Psbt, signers as sign } from "@bitcoinerlab/descriptors";
import { satisfier } from "@bitcoinerlab/miniscript";

export type LabNetwork = "signet" | "regtest";
export type LabKey = { name: string; wif: string; pub: string };
/** A real timelock and the short one the lab uses in its place. */
export type LabLock = { kind: "older" | "after"; real: number; test: number };
/** One way to spend: these keys sign, after these timelocks. */
export type LabPath = { signers: string[]; older?: number; after?: number };
export type LabContract = {
  id: string;
  network: LabNetwork;
  /** The contract's own miniscript, with key names and real timelocks. */
  template: string;
  /** The same miniscript with the lab's short timelocks, still with key names. */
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
 * same distance past `tip`. A relative lock in time units, or an absolute one by date, becomes blocks.
 */
export function testLocks(
  miniscript: string,
  tip: number,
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
      locks.push({ kind, real, test: kind === "older" ? wait : tip + wait });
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

/** Fills the key names with public keys. */
export function descriptorOf(miniscript: string, keys: LabKey[]): string {
  const pub = new Map(keys.map((k) => [k.name, k.pub]));
  const filled = miniscript.replace(/[A-Za-z][A-Za-z0-9_]*/g, (w, at: number) => {
    const next = miniscript[at + w.length];
    return next !== "(" && next !== ":" && pub.has(w) ? (pub.get(w) as string) : w;
  });
  return `wsh(${filled})`;
}

export function makeKeys(names: string[], network: LabNetwork): LabKey[] {
  const n = net(network);
  return names.map((name) => {
    const pair = ECPair.makeRandom({ network: n });
    return { name, wif: pair.toWIF(), pub: hex(pair.publicKey) };
  });
}

/** Builds a contract from its miniscript with fresh keys, ready to fund. */
export function build(id: string, template: string, tip: number, network: LabNetwork): LabContract {
  const { miniscript, locks } = testLocks(template, tip);
  const keys = makeKeys(keyNames(template), network);
  const descriptor = descriptorOf(miniscript, keys);
  const address = new Output({ descriptor, network: net(network) }).getAddress();
  return { id, network, template, miniscript, locks, keys, descriptor, address, builtAt: tip };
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

/** Whether a spend could enter the next block, with the chain tip at `tip`. */
export function isOpen(p: LabPath, confirmedAt: number | null, tip: number): boolean {
  const at = opensAt(p, confirmedAt);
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
  const n = net(contract.network);
  const byName = new Map(contract.keys.map((k) => [k.name, k]));
  const signing = path.signers.map((s) => byName.get(s) as LabKey);
  const output = new Output({
    descriptor: contract.descriptor,
    network: n,
    signersPubKeys: signing.map((k) =>
      Uint8Array.from(k.pub.match(/../g) ?? [], (h) => parseInt(h, 16)),
    ),
  });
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
  for (const k of signing) sign.signECPair({ psbt, ecpair: ECPair.fromWIF(k.wif, n) });
  finalize({ psbt });
  const tx = psbt.extractTransaction();
  return { hex: tx.toHex(), txid: tx.getId(), fee, path };
}
