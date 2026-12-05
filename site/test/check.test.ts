// Checking a spend against its contract and terms (lib/check.ts): how the terms are read and hashed,
// how a PSBT's inputs, outputs, fee and signatures are read, and that every kind of difference from
// the terms is named, on the lab's treasury in both forms and on a ranged descriptor as a wallet
// would write one.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BIP32, ECPair, networks, Output, Psbt } from "@bitcoinerlab/descriptors";
import { Transaction } from "bitcoinjs-lib";
import {
  locksAllow,
  type Path,
  type Reading,
  readPsbt,
  readSpend,
  readTerms,
  relativeLock,
  type Terms,
} from "../lib/check.ts";
import {
  build,
  buildTaproot,
  type LabContract,
  paths,
  sampleSpend,
  testAddress,
} from "../lib/lab/contract.ts";

const treasury = (
  JSON.parse(readFileSync(new URL("../../data/contracts.json", import.meta.url), "utf8")) as {
    id: string;
    onchain: { miniscript: string; taproot: string };
  }[]
).find((c) => c.id === "treasury") as { onchain: { miniscript: string; taproot: string } };

const terms = (text: string): Terms => {
  const r = readTerms(text);
  assert.ok(r.ok, r.ok ? "" : r.error);
  return r.terms;
};
const kinds = (r: Reading) => r.problems.map((p) => p.kind).sort();
const nameOf = (c: LabContract) => {
  const by = new Map(
    c.keys.flatMap((k) => [[k.pub, k.name] as const, [k.pub.slice(2), k.name] as const]),
  );
  return (key: string) => by.get(key) ?? key;
};
const council = { signers: ["C1", "C2", "C3"] };

/** A lab treasury and a sample spend of it, read against terms paying 40,000 sats to `payee`. */
async function sample(opts: {
  form?: "wsh" | "tr";
  sign?: string[];
  pays?: { address: string; sats: number }[];
  fee?: number;
  termsFee?: number;
}) {
  const c =
    opts.form === "tr"
      ? buildTaproot("treasury", treasury.onchain.taproot, 1000, "signet")
      : build("treasury", treasury.onchain.miniscript, 1000, "signet");
  const payee = testAddress("signet");
  const t = terms(`Pay 40,000 sats to ${payee}\nFee at most ${opts.termsFee ?? 1000} sats`);
  const psbt = sampleSpend({
    contract: c,
    path: council,
    value: 100_000,
    pays: opts.pays ?? [{ address: payee, sats: 40_000 }],
    fee: opts.fee ?? 500,
    sign: opts.sign,
  });
  const read = (p = psbt) =>
    readSpend({ descriptors: [c.descriptor], psbt: readPsbt(p), terms: t, label: nameOf(c) });
  return { c, payee, t, psbt, read, reading: await read() };
}

test("terms read the same however they are written, and their hash covers the canonical text", () => {
  const payee = testAddress("signet");
  const a = readTerms(`Pay 40,000 sats to ${payee}\nFee at most 1,000 sats`);
  const b = readTerms(`\n  pay 40000 sat to ${payee.toUpperCase()}.\n\nFEE AT MOST 1_000 SATS\n`);
  assert.ok(a.ok && b.ok);
  assert.equal(a.text, `Pay 40000 sats to ${payee}\nFee at most 1000 sats`);
  assert.equal(a.hash, b.hash);
  assert.match(a.hash, /^[0-9a-f]{64}$/);
  const refresh = readTerms("Fee at most 800 sats");
  assert.ok(refresh.ok && refresh.terms.pays.length === 0, "a refresh pays nobody");
  const regtest = testAddress("regtest");
  const r = readTerms(`Pay 1 sat to ${regtest.toUpperCase()}\nFee at most 1 sat`);
  assert.ok(r.ok && r.terms.pays[0]?.address === regtest, "regtest is a test network too");
});

test("terms that cannot be checked are refused, with the line", () => {
  const payee = testAddress("signet");
  const no = (text: string, why: RegExp) => {
    const r = readTerms(text);
    assert.ok(!r.ok);
    assert.match(r.error, why);
  };
  no(`Pay 40,000 sats to ${payee}`, /fee cap/);
  no(
    "Pay 5 sats to bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4\nFee at most 1 sat",
    /Line 1: .*mainnet/,
  );
  no(
    `Pay 1 sat to ${payee}\nPay 2 sats to ${payee}\nFee at most 1 sat`,
    /Line 2 pays .* a second time/,
  );
  no(`Fee at most 1 sat\nFee at most 2 sats`, /Line 2 sets the fee cap a second time/);
  no(`Send everything to ${payee}\nFee at most 1 sat`, /Line 1 is not a term/);
  no(`Pay 40,000 sats to tb1qnotanaddress\nFee at most 1 sat`, /not an address on a test network/);
});

test("a PSBT is read from base64, hex or a file's bytes, and anything else is refused", async () => {
  const { psbt } = await sample({});
  const p = Psbt.fromBase64(psbt);
  assert.equal(readPsbt(` ${psbt}\n`).toBase64(), psbt);
  assert.equal(readPsbt(p.toHex()).toBase64(), psbt);
  assert.equal(readPsbt(p.toBuffer()).toBase64(), psbt);
  assert.equal(readPsbt(new TextEncoder().encode(psbt)).toBase64(), psbt);
  assert.throws(() => readPsbt("   "), /Paste a PSBT/);
  assert.throws(() => readPsbt("not a psbt"), /not a PSBT this page can read/);
});

test("a spend that does what the terms say has no problems, and its parts are read", async () => {
  const { reading: r, payee } = await sample({});
  assert.deepEqual(r.problems, []);
  assert.equal(r.fee, 500);
  assert.equal(r.inputs.length, 1);
  const input = r.inputs[0];
  assert.ok(input);
  assert.equal(input.value, 100_000);
  assert.equal(input.stated, "transaction");
  assert.deepEqual(input.place, {});
  assert.equal(input.relative, null, "the council path waits for nothing");
  assert.equal(input.open.length, 10, "any 3 of 5 council keys, and no locked path");
  assert.deepEqual(input.ready, []);
  assert.equal(input.short?.count, 3);
  assert.deepEqual(input.short?.from.length, 5);
  assert.deepEqual(
    r.outputs.map((o) => [o.address, o.value, o.role.kind]),
    [
      [payee, 40_000, "pay"],
      [r.outputs[1]?.address, 59_500, "change"],
    ],
  );
  assert.equal(r.absolute, null);
  assert.match(r.txid, /^[0-9a-f]{64}$/);
});

test("signatures are checked, and the reading says how many more each coin needs", async () => {
  const two = await sample({ sign: ["C1", "C2"] });
  const input = two.reading.inputs[0];
  assert.deepEqual(two.reading.problems, []);
  assert.deepEqual(
    input?.sigs
      .map((s) => [two.c.keys.find((k) => k.pub === s.key)?.name, s.valid, s.sighash])
      .sort(),
    [
      ["C1", true, 1],
      ["C2", true, 1],
    ],
  );
  assert.equal(input?.short?.count, 1);
  const name = nameOf(two.c);
  assert.deepEqual(input?.short?.from.map(name).sort(), ["C3", "C4", "C5"]);

  const three = await sample({ sign: ["C1", "C2", "C3"] });
  assert.equal(three.reading.inputs[0]?.ready.length, 1);
  assert.equal(three.reading.inputs[0]?.short, undefined);

  // A signature changed after signing no longer holds.
  const p = Psbt.fromBase64(two.psbt);
  const c1 = two.c.keys.find((k) => k.name === "C1")?.pub;
  const sig = p.data.inputs[0]?.partialSig?.find(
    (x) => Buffer.from(x.pubkey).toString("hex") === c1,
  );
  assert.ok(sig);
  sig.signature[10] = (sig.signature[10] ?? 0) ^ 1;
  const bad = await two.read(p.toBase64());
  assert.deepEqual(kinds(bad), ["bad-signature"]);
  assert.match(bad.problems[0]?.text ?? "", /signature by C1 on input 1 does not hold/);
  assert.equal(bad.inputs[0]?.short?.count, 2, "a signature that fails counts for nothing");
});

test("a substituted payee, a wrong amount and a padded fee are each named", async () => {
  const swapped = await sample({
    pays: [{ address: testAddress("signet"), sats: 40_000 }],
  });
  assert.deepEqual(kinds(swapped.reading), ["missing-payment", "unexpected-output"]);
  assert.match(
    swapped.reading.problems.find((p) => p.kind === "unexpected-output")?.text ?? "",
    /Output 1 pays 40,000 sats to tb1q\w+, which the terms do not name and the contract does not own/,
  );

  const fee = await sample({ fee: 5_000 });
  assert.deepEqual(kinds(fee.reading), ["fee"]);
  assert.match(
    fee.reading.problems[0]?.text ?? "",
    /fee is 5,000 sats; the terms allow at most 1,000/,
  );
});

test("an amount that differs from the terms is named against the right output", async () => {
  const c = build("treasury", treasury.onchain.miniscript, 1000, "signet");
  const payee = testAddress("signet");
  const t = terms(`Pay 40,000 sats to ${payee}\nFee at most 1,000 sats`);
  const psbt = sampleSpend({
    contract: c,
    path: council,
    value: 100_000,
    pays: [{ address: payee, sats: 39_000 }],
    fee: 500,
  });
  const r = await readSpend({ descriptors: [c.descriptor], psbt: readPsbt(psbt), terms: t });
  assert.deepEqual(kinds(r), ["amount"]);
  assert.match(
    r.problems[0]?.text ?? "",
    /Output 1 pays tb1q\w+ 39,000 sats; the terms say 40,000/,
  );
});

test("a sighash that leaves outputs open is named, asked for or signed", async () => {
  const { c, psbt, read } = await sample({});
  const p = Psbt.fromBase64(psbt);
  p.updateInput(0, { sighashType: Transaction.SIGHASH_NONE });
  const key = c.keys.find((k) => k.name === "C1");
  assert.ok(key);
  p.signInput(0, ECPair.fromWIF(key.wif, networks.testnet), [Transaction.SIGHASH_NONE]);
  const r = await read(p.toBase64());
  assert.deepEqual(kinds(r), ["sighash", "sighash"]);
  assert.match(r.problems.map((x) => x.text).join(" "), /asks its signers for SIGHASH_NONE/);
  assert.match(
    r.problems.map((x) => x.text).join(" "),
    /C1 signed input 1 with SIGHASH_NONE, so anyone could then change where every coin goes/,
  );
});

test("a coin stated two ways that disagree, or not at all, leaves the fee unknown", async () => {
  const { psbt, read } = await sample({});
  const p = Psbt.fromBase64(psbt);
  const input = p.data.inputs[0];
  assert.ok(input?.witnessUtxo);
  input.witnessUtxo.value = 90_000n;
  const r = await read(p.toBase64());
  assert.deepEqual(kinds(r), ["value-mismatch"]);
  assert.equal(r.fee, null);

  const none = Psbt.fromBase64(psbt);
  const i0 = none.data.inputs[0] as { witnessUtxo?: unknown; nonWitnessUtxo?: unknown };
  delete i0.witnessUtxo;
  delete i0.nonWitnessUtxo;
  const r2 = await read(none.toBase64());
  assert.deepEqual(kinds(r2), ["value-unknown"]);
  assert.equal(r2.fee, null);
});

test("an input from outside the contract is named", async () => {
  const { psbt, read } = await sample({});
  const p = Psbt.fromBase64(psbt);
  const other = ECPair.makeRandom({ network: networks.testnet });
  const o = new Output({
    descriptor: `wpkh(${Buffer.from(other.publicKey).toString("hex")})`,
    network: networks.testnet,
  });
  const coin = new Transaction();
  coin.addInput(new Uint8Array(32).fill(2), 0);
  coin.addOutput(o.getScriptPubKey(), 10_000n);
  o.updatePsbtAsInput({ psbt: p, txHex: coin.toHex(), vout: 0 });
  const r = await read(p.toBase64());
  assert.deepEqual(kinds(r), ["fee", "foreign-input"]);
  assert.match(
    r.problems.find((x) => x.kind === "foreign-input")?.text ?? "",
    /Input 2 spends a coin the contract does not hold/,
  );
});

test("the Taproot form is read leaf by leaf", async () => {
  const { reading: r, c } = await sample({ form: "tr", sign: ["C1", "C2"] });
  assert.deepEqual(r.problems, []);
  const input = r.inputs[0];
  assert.equal(input?.sigs.length, 2);
  assert.ok(input?.sigs.every((s) => s.valid && s.leaf && s.leaf !== "key"));
  assert.equal(input?.short?.count, 1);
  assert.deepEqual(input?.short?.from.map(nameOf(c)).sort(), ["C3", "C4", "C5"]);
});

test("a ranged descriptor finds its coin and change by the PSBT's paths, or by searching", async () => {
  const roots = [1, 2, 3].map(() => BIP32.fromSeed(randomBytes(32), networks.testnet));
  const keys = roots.map((r) => {
    const fp = Buffer.from(r.fingerprint).toString("hex");
    return {
      fp,
      expr: `[${fp}/48'/1'/0'/2']${r.derivePath("m/48'/1'/0'/2'").neutered().toBase58()}/<0;1>/*`,
    };
  });
  const descriptor = `wsh(multi(2,${keys.map((k) => k.expr).join(",")}))`;
  const at = (change: number, index: number) =>
    new Output({ descriptor, change, index, network: networks.testnet });
  const coin = new Transaction();
  coin.addInput(new Uint8Array(32).fill(3), 0);
  coin.addOutput(at(0, 7).getScriptPubKey(), 50_000n);
  const p = new Psbt({ network: networks.testnet });
  at(0, 7).updatePsbtAsInput({ psbt: p, txHex: coin.toHex(), vout: 0 });
  const payee = testAddress("signet");
  new Output({ descriptor: `addr(${payee})`, network: networks.testnet }).updatePsbtAsOutput({
    psbt: p,
    value: 20_000n,
  });
  at(1, 3).updatePsbtAsOutput({ psbt: p, value: 29_700n });
  const t = terms(`Pay 20,000 sats to ${payee}\nFee at most 300 sats`);

  const r = await readSpend({ descriptors: [descriptor], psbt: p, terms: t });
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.inputs[0]?.place, { change: 0, index: 7 });
  assert.deepEqual(r.outputs[1]?.role, {
    kind: "change",
    contract: 0,
    place: { change: 1, index: 3 },
  });
  assert.deepEqual(Object.values(r.fingerprints).sort(), keys.map((k) => k.fp).sort());
  assert.equal(r.inputs[0]?.short?.count, 2);

  // Without the derivation paths, the same places are found by deriving addresses in turn.
  const bare = Psbt.fromBase64(p.toBase64());
  for (const x of [...bare.data.inputs, ...bare.data.outputs])
    delete (x as { bip32Derivation?: unknown }).bip32Derivation;
  let pauses = 0;
  const r2 = await readSpend({
    descriptors: [descriptor],
    psbt: bare,
    terms: t,
    pause: async () => {
      pauses++;
    },
  });
  assert.deepEqual(r2.problems, []);
  assert.deepEqual(r2.inputs[0]?.place, { change: 0, index: 7 });
  assert.deepEqual(r2.outputs[1]?.role, {
    kind: "change",
    contract: 0,
    place: { change: 1, index: 3 },
  });
  assert.ok(pauses >= 1, "a search pauses so the page stays responsive");
});

test("locks: what a sequence and a locktime let each path do", () => {
  assert.deepEqual(relativeLock(2, 2), { kind: "older", blocks: 2 });
  assert.equal(relativeLock(2, 1), null, "version 1 has no relative locks");
  assert.equal(relativeLock(0xfffffffd, 2), null);
  assert.deepEqual(relativeLock((1 << 22) | 3, 2), { kind: "older-time", seconds: 1536 });
  const decayed: Path = { signers: [], older: 2 };
  assert.equal(locksAllow(decayed, 2, 2, 0), true);
  assert.equal(locksAllow(decayed, 1, 2, 0), false);
  assert.equal(locksAllow(decayed, 0xfffffffd, 2, 0), false);
  assert.equal(locksAllow(decayed, (1 << 22) | 5, 2, 0), false, "time units do not meet blocks");
  const dated: Path = { signers: [], after: 1_200 };
  assert.equal(locksAllow(dated, 0xfffffffe, 2, 1_200), true);
  assert.equal(
    locksAllow(dated, 0xffffffff, 2, 1_200),
    false,
    "a final sequence turns nLockTime off",
  );
  assert.equal(
    locksAllow(dated, 0xfffffffe, 2, 1_700_000_000),
    false,
    "a date does not meet a height",
  );
});

test("a spend set up for the decayed path opens those paths, not the council's alone", async () => {
  const c = build("treasury", treasury.onchain.miniscript, 1000, "signet");
  const decayed = paths(c.miniscript).find(
    (p) => p.older !== undefined && p.signers[0]?.startsWith("C"),
  );
  assert.ok(decayed);
  const payee = testAddress("signet");
  const psbt = sampleSpend({
    contract: c,
    path: decayed,
    value: 100_000,
    pays: [{ address: payee, sats: 40_000 }],
    fee: 500,
  });
  const r = await readSpend({
    descriptors: [c.descriptor],
    psbt: readPsbt(psbt),
    terms: terms(`Pay 40,000 sats to ${payee}\nFee at most 1,000 sats`),
  });
  assert.deepEqual(r.inputs[0]?.relative, { kind: "older", blocks: decayed.older });
  assert.ok(r.inputs[0]?.open.some((p) => p.older === decayed.older));
  assert.equal(r.inputs[0]?.short?.count, 2, "two decayed keys after the wait");
});
