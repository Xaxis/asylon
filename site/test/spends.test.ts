// The spend dossier at the edge: how the register reads a signed spend against its resolution's
// terms without the contract (lib/check.ts readRecord), how it names who signed, and how the
// recording form is read (lib/spends.ts).
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BIP32, networks, Output, Psbt } from "@bitcoinerlab/descriptors";
import { Transaction } from "bitcoinjs-lib";
import { readPsbt, readRecord, readSpend, readTerms, type Terms } from "../lib/check.ts";
import { build, sampleSpend, testAddress } from "../lib/lab/contract.ts";
import { explorerUrl, parseSpendForm } from "../lib/spends.ts";

const treasury = (
  JSON.parse(readFileSync(new URL("../../data/contracts.json", import.meta.url), "utf8")) as {
    id: string;
    onchain: { miniscript: string };
  }[]
).find((c) => c.id === "treasury") as { onchain: { miniscript: string } };

const terms = (text: string): Terms => {
  const r = readTerms(text);
  assert.ok(r.ok, r.ok ? "" : r.error);
  return r.terms;
};

/** A lab treasury's sample spend paying 40,000 sats from a 100,000 sat coin, under a 1,000 sat cap. */
function sample(opts: {
  sign?: string[];
  pays?: { address: string; sats: number }[];
  fee?: number;
}) {
  const c = build("treasury", treasury.onchain.miniscript, 1000, "signet");
  const payee = testAddress("signet");
  const t = terms(`Pay 40,000 sats to ${payee}\nFee at most 1,000 sats`);
  const psbt = sampleSpend({
    contract: c,
    path: { signers: ["C1", "C2", "C3"] },
    value: 100_000,
    pays: opts.pays ?? [{ address: payee, sats: 40_000 }],
    fee: opts.fee ?? 500,
    sign: opts.sign,
  });
  return { c, t, psbt };
}
const refused = (psbt: string | InstanceType<typeof Psbt>, t: Terms) => {
  const r = readRecord(typeof psbt === "string" ? readPsbt(psbt) : psbt, t);
  assert.ok(!r.ok, "the register should refuse it");
  return r.problems.join(" ");
};

test("a signed spend that does what the terms say is read for the register, with the checker's id", async () => {
  const { c, t, psbt } = sample({ sign: ["C1", "C2", "C3"] });
  const r = readRecord(readPsbt(psbt), t);
  assert.ok(r.ok, r.ok ? "" : r.problems.join(" "));
  const checked = await readSpend({ descriptors: [c.descriptor], psbt: readPsbt(psbt), terms: t });
  assert.deepEqual(checked.problems, []);
  assert.equal(r.record.txid, checked.txid, "the register keeps the id the checker showed");
  assert.equal(r.record.fee, 500);
  // The lab's keys carry no origin, so each signer is named by its key's first bytes.
  const pubs = ["C1", "C2", "C3"].map((n) => c.keys.find((k) => k.name === n)?.pub ?? "");
  assert.deepEqual(r.record.signers, pubs.map((p) => `key ${p.slice(0, 8)}`).sort());
  assert.deepEqual(
    r.record.others.map((o) => o.sats),
    [59_500],
    "the change is listed, for the signers' own reading to confirm",
  );
});

test("the register refuses what it can see is wrong without the contract", () => {
  const { t, psbt: unsigned } = sample({});
  assert.match(refused(unsigned, t), /Input 1 is not signed yet\./);

  const swapped = sample({
    sign: ["C1", "C2", "C3"],
    pays: [{ address: testAddress("signet"), sats: 40_000 }],
  });
  assert.match(
    refused(swapped.psbt, swapped.t),
    /The terms pay 40,000 sats to tb1\w+, and no output does\./,
  );

  const short = sample({ sign: ["C1", "C2", "C3"], pays: [] });
  assert.match(refused(short.psbt, short.t), /and no output does/);

  const padded = sample({ sign: ["C1", "C2", "C3"], fee: 5_000 });
  assert.match(
    refused(padded.psbt, padded.t),
    /The fee is 5,000 sats; the terms allow at most 1,000 sats\./,
  );

  const signed = sample({ sign: ["C1", "C2", "C3"] });
  const tampered = Psbt.fromBase64(signed.psbt);
  const sig = tampered.data.inputs[0]?.partialSig?.[0];
  assert.ok(sig);
  sig.signature[10] = (sig.signature[10] ?? 0) ^ 1;
  assert.match(
    refused(tampered, signed.t),
    /The signature by key \w{8} on input 1 does not hold\./,
  );

  const finalized = Psbt.fromBase64(signed.psbt);
  (finalized.data.inputs[0] as { finalScriptWitness?: Uint8Array }).finalScriptWitness =
    Uint8Array.of(0);
  assert.match(refused(finalized, signed.t), /Input 1 is finalized, which drops who signed it/);

  const valueless = Psbt.fromBase64(signed.psbt);
  const input = valueless.data.inputs[0] as { witnessUtxo?: unknown; nonWitnessUtxo?: unknown };
  delete input.witnessUtxo;
  delete input.nonWitnessUtxo;
  assert.match(refused(valueless, signed.t), /Input 1 does not say what its coin is worth/);
});

test("signers are named by the master fingerprint the PSBT gives their keys", () => {
  const roots = [1, 2, 3].map(() => BIP32.fromSeed(randomBytes(32), networks.testnet));
  const fps = roots.map((r) => Buffer.from(r.fingerprint).toString("hex"));
  const exprs = roots.map(
    (r, i) =>
      `[${fps[i]}/48'/1'/0'/2']${r.derivePath("m/48'/1'/0'/2'").neutered().toBase58()}/<0;1>/*`,
  );
  const descriptor = `wsh(multi(2,${exprs.join(",")}))`;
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
  for (const i of [0, 2]) p.signInputHD(0, roots[i] as Parameters<typeof p.signInputHD>[1]);
  const r = readRecord(p, t);
  assert.ok(r.ok, r.ok ? "" : r.problems.join(" "));
  assert.deepEqual(r.record.signers, [`fingerprint ${fps[0]}`, `fingerprint ${fps[2]}`].sort());
  assert.equal(r.record.fee, 300);
});

test("the recording form needs a network, the attestation and a PSBT", async () => {
  const form = (fields: Record<string, string | Blob>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };
  const good = { round: "4", network: "signet", attest: "on", psbt: " cHNidP8B " };
  assert.deepEqual(await parseSpendForm(form(good)), {
    ok: true,
    round: 4,
    network: "signet",
    psbt: "cHNidP8B",
  });
  const no = async (fields: Record<string, string>, why: RegExp) => {
    const r = await parseSpendForm(form({ ...good, ...fields }));
    assert.ok(!r.ok);
    assert.match(r.message, why);
  };
  await no({ network: "mainnet" }, /test network/);
  await no({ attest: "" }, /Tick the box/);
  await no({ psbt: "" }, /Paste the signed PSBT/);
  await no({ round: "x" }, /does not exist/);
  const bytes = Uint8Array.of(0x70, 0x73, 0x62, 0x74, 0xff);
  const file = await parseSpendForm(form({ ...good, psbt: "", file: new Blob([bytes]) }));
  assert.ok(file.ok && file.psbt instanceof Uint8Array && file.psbt.length === 5);
  assert.equal(
    explorerUrl("signet", "ab".repeat(32)),
    `https://mempool.space/signet/tx/${"ab".repeat(32)}`,
  );
  assert.equal(
    explorerUrl("testnet", "ab".repeat(32)),
    `https://mempool.space/testnet/tx/${"ab".repeat(32)}`,
  );
  assert.equal(explorerUrl("regtest", "ab".repeat(32)), null);
});
