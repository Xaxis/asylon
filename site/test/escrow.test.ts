// The escrow round (research/bitcoin-contracts.md 2.2): each member's escrow from the circle's keys,
// the files each party imports, and the closing that is valid only once every coin in it is signed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checksum, networks, Output } from "@bitcoinerlab/descriptors";
import { Transaction } from "bitcoinjs-lib";
import { readPsbt, readSpend, readTerms } from "../lib/check.ts";
import {
  closing,
  DUST,
  escrows,
  findCoins,
  finish,
  keyLabels,
  policyFiles,
  sampleCircle,
  sampleFunding,
  signAs,
  withoutCoin,
} from "../lib/escrow.ts";
import { testAddress } from "../lib/lab/contract.ts";

const contracts = JSON.parse(
  readFileSync(new URL("../../data/contracts.json", import.meta.url), "utf8"),
) as { id: string; onchain: { miniscript: string } }[];
const POLICY = contracts.find((c) => c.id === "founding-escrow")?.onchain.miniscript as string;
const REFUND = 1_822_348_800;
const NAMES = ["Ada", "Bo", "Cy"];

const round = () => {
  const s = sampleCircle(NAMES, REFUND, "signet");
  const all = escrows(POLICY, s.circle, "signet");
  return { ...s, all };
};

const termsOf = (text: string) => {
  const t = readTerms(text);
  if (!t.ok) throw new Error(t.error);
  return t.terms;
};

test("each member's escrow is the founding policy with the circle's keys and refund date", () => {
  const { circle, all } = round();
  assert.equal(all.length, 3);
  assert.equal(
    all[0]?.template,
    `wsh(or_d(multi(2,@0/**,@1/**,@2/**),and_v(v:pkh(@3/**),after(${REFUND}))))`,
  );
  for (const [i, e] of all.entries()) {
    const m = circle.members[i];
    assert.deepEqual(e.keys, [m?.key, circle.coop, circle.agent, m?.refund]);
    const [bare, sum] = e.descriptor.split("#");
    assert.equal(sum, checksum(bare as string));
    assert.ok(bare?.includes(`after(${REFUND})`));
    assert.equal(
      e.address,
      new Output({
        descriptor: e.descriptor,
        change: 0,
        index: 0,
        network: networks.testnet,
      }).getAddress(),
    );
  }
  assert.equal(new Set(all.map((e) => e.address)).size, 3, "every member's escrow is their own");
});

test("a circle that cannot make an escrow is refused with a reason", () => {
  const { circle } = round();
  const tprv = sampleCircle(["X"], REFUND, "signet").roots.coop?.toBase58() as string;
  const xpub =
    "xpub661MyMwAqRbcFtXgS5sYJABqqG9YLmC4Q1Rdap9gSE8NqtwybGhePY2gZ29ESFjqJoCu1Rupje8YtGqsefD265TMg7usUDFdp6W1EGMcet8";
  const bad = (change: Partial<typeof circle>, why: RegExp) =>
    assert.throws(() => escrows(POLICY, { ...circle, ...change }, "signet"), why);
  bad({ coop: tprv }, /The cooperative: that is a private key/);
  bad({ agent: xpub }, /The agent: that is a mainnet key/);
  bad({ agent: "tpubnope" }, /a key is an account's tpub/);
  bad({ agent: circle.coop }, /The agent uses the same key as The cooperative/);
  bad({ refundAt: 900_000 }, /refund date must be a date/);
  bad({ members: [] }, /at least one member/);
  bad(
    {
      members: [circle.members[0], { ...circle.members[1], name: "Ada" }] as typeof circle.members,
    },
    /Two members are called Ada/,
  );
  bad(
    {
      members: [{ ...circle.members[0], refund: circle.members[0]?.key }] as typeof circle.members,
    },
    /Ada's refund key uses the same key as Ada/,
  );
  assert.throws(() => escrows("multi(2,a,b,c)", circle, "signet"), /not the founding escrow/);
  // A wallet's own way of writing the origin is read the same.
  const loud = circle.coop
    .replace(/^\[([0-9a-f]{8})/, (_, f: string) => `[${f.toUpperCase()}`)
    .replaceAll("'", "h");
  assert.deepEqual(
    escrows(POLICY, { ...circle, coop: loud }, "signet").map((e) => e.descriptor),
    escrows(POLICY, circle, "signet").map((e) => e.descriptor),
  );
});

test("each party gets one file: the cooperative and the agent every escrow, a member their own", () => {
  const { all } = round();
  const files = policyFiles(all, "signet");
  assert.deepEqual(
    files.map((f) => f.file),
    [
      "asylon-escrow-cooperative.json",
      "asylon-escrow-agent.json",
      "asylon-escrow-member-1-ada.json",
      "asylon-escrow-member-2-bo.json",
      "asylon-escrow-member-3-cy.json",
    ],
  );
  const [coop, agent, ada] = files;
  assert.equal(coop?.body.wallets.length, 3);
  assert.equal(agent?.body.wallets.length, 3);
  assert.equal(ada?.body.wallets.length, 1);
  assert.deepEqual(
    [coop?.body.wallets[0]?.yours, agent?.body.wallets[0]?.yours, ada?.body.wallets[0]?.yours],
    ["@1", "@2", "@0"],
  );
  const w = ada?.body.wallets[0];
  assert.equal(w?.first_address, all[0]?.address);
  assert.deepEqual(w?.policy, { template: all[0]?.template, keys: all[0]?.keys });
  for (const [chain, entry] of (w?.bitcoin_core ?? []).entries()) {
    const [bare, sum] = entry.desc.split("#");
    assert.equal(sum, checksum(bare as string));
    assert.ok(bare?.includes(`/${chain}/*`) && !bare.includes("<0;1>"));
    assert.equal(entry.internal, chain === 1);
  }
  const receive = w?.bitcoin_core[0]?.desc as string;
  assert.equal(
    new Output({ descriptor: receive, index: 0, network: networks.testnet }).getAddress(),
    all[0]?.address,
  );
});

test("the coins are found in the funding transactions, and a stray one is named", () => {
  const { all } = round();
  const fundings = all.map((e, i) => sampleFunding(e, 100_000 * (i + 1), "signet", i + 1));
  const stray = new Transaction();
  stray.addInput(new Uint8Array(32).fill(9), 0);
  stray.addOutput(
    new Output({
      descriptor: `addr(${testAddress("signet")})`,
      network: networks.testnet,
    }).getScriptPubKey(),
    5_000n,
  );
  const { coins, strays } = findCoins(all, [...fundings, stray.toHex()], "signet");
  assert.deepEqual(
    coins.map((c) => [c.member, c.value, c.change, c.index, c.vout]),
    [
      [0, 100_000, 0, 0, 0],
      [1, 200_000, 0, 0, 0],
      [2, 300_000, 0, 0, 0],
    ],
  );
  assert.deepEqual(strays, [stray.getId()]);
  assert.throws(
    () => findCoins(all, ["zz"], "signet"),
    /Funding transaction 1 is not a transaction/,
  );
});

test("the closing pays the goal, returns the excess to each escrow in proportion, and reads clean", async () => {
  const { all } = round();
  const fundings = all.map((e, i) => sampleFunding(e, 100_000 * (i + 1), "signet", i + 1));
  const { coins } = findCoins(all, fundings, "signet");
  const seller = testAddress("signet");
  const c = closing({
    escrows: all,
    coins,
    pay: { address: seller, sats: 540_000 },
    feeRate: 2,
    network: "signet",
  });

  // 600,000 in; the goal and the fee out; the rest back in proportion 1 : 2 : 3.
  const excess = 600_000 - 540_000 - c.fee;
  assert.equal(c.kept, c.fee - Math.ceil(c.vsize * 2));
  assert.ok(c.kept >= 0 && c.kept < 3, "only rounding is kept");
  assert.deepEqual(
    c.returns.map((r) => r.member),
    [0, 1, 2],
  );
  const shares = c.returns.map((r) => r.sats);
  assert.ok(Math.abs((shares[1] as number) - 2 * (shares[0] as number)) <= 2);
  assert.ok(Math.abs((shares[2] as number) - 3 * (shares[0] as number)) <= 3);
  assert.equal(
    shares.reduce((s, x) => s + x, 0),
    excess,
  );

  const psbt = readPsbt(c.psbt);
  assert.equal(psbt.txInputs.length, 3);
  assert.equal(psbt.txOutputs.length, 4);
  assert.equal(
    c.txid,
    Transaction.fromBuffer(
      (psbt.data.globalMap.unsignedTx as unknown as { toBuffer(): Uint8Array }).toBuffer(),
    ).getId(),
  );

  const labels = keyLabels(all, coins, "signet");
  const r = await readSpend({
    descriptors: all.map((e) => e.descriptor),
    psbt,
    terms: termsOf(c.terms),
    label: (k) => labels.get(k) ?? k,
  });
  assert.deepEqual(r.problems, []);
  assert.equal(r.fee, c.fee);
  assert.deepEqual(
    r.inputs.map((x) => x.contract),
    [0, 1, 2],
  );
  assert.deepEqual(
    r.outputs.map((o) => (o.role.kind === "change" ? o.role.contract : o.role.kind)),
    ["pay", 0, 1, 2],
  );
  // Before the refund date only the two-of-three release is open; each coin needs two signatures.
  for (const [i, x] of r.inputs.entries()) {
    assert.equal(x.open.length, 3);
    assert.equal(x.short?.count, 2);
    assert.deepEqual(
      x.short?.from.map((k) => labels.get(k)).sort(),
      [NAMES[i], "the agent", "the cooperative"].sort(),
    );
  }

  assert.throws(
    () =>
      closing({
        escrows: all,
        coins,
        pay: { address: seller, sats: 600_000 },
        feeRate: 2,
        network: "signet",
      }),
    /The escrows hold 600,000 sats; closing needs .* The round has not reached its goal/,
  );
  assert.throws(
    () =>
      closing({
        escrows: all,
        coins,
        pay: { address: "tb1qnope", sats: 1_000 },
        feeRate: 2,
        network: "signet",
      }),
    /not an address on this network/,
  );
});

test("a member whose share of the excess is below dust gets none, and the fee says so", () => {
  const { all } = round();
  const fundings = [
    sampleFunding(all[0] as (typeof all)[number], 1_000_000, "signet", 1),
    sampleFunding(all[1] as (typeof all)[number], 1_000_000, "signet", 2),
    sampleFunding(all[2] as (typeof all)[number], 2_000, "signet", 3),
  ];
  const { coins } = findCoins(all, fundings, "signet");
  const c = closing({
    escrows: all,
    coins,
    pay: { address: testAddress("signet"), sats: 1_900_000 },
    feeRate: 1,
    network: "signet",
  });
  assert.deepEqual(
    c.returns.map((r) => r.member),
    [0, 1],
  );
  assert.ok(c.returns.every((r) => r.sats >= DUST));
  assert.ok(c.kept > 0, "Cy's share went to the fee");
  assert.equal(c.fee, 2_002_000 - 1_900_000 - c.returns.reduce((s, r) => s + r.sats, 0));
});

test("the closing is valid only once every coin is signed, and a coin left out voids every signature", async () => {
  const { all, roots } = round();
  const fundings = all.map((e, i) => sampleFunding(e, 300_000, "signet", i + 1));
  const { coins } = findCoins(all, fundings, "signet");
  const c = closing({
    escrows: all,
    coins,
    pay: { address: testAddress("signet"), sats: 800_000 },
    feeRate: 2,
    network: "signet",
  });
  const root = (who: string) => roots[who] as NonNullable<(typeof roots)[string]>;
  let p = signAs(c.psbt, root("coop"), "signet");
  assert.equal(finish(p, all, coins, "signet"), null);
  const labels = keyLabels(all, coins, "signet");
  const read = (text: string) =>
    readSpend({
      descriptors: all.map((e) => e.descriptor),
      psbt: readPsbt(text),
      terms: termsOf(c.terms),
      label: (k) => labels.get(k) ?? k,
    });
  let r = await read(p);
  assert.deepEqual(r.problems, []);
  for (const [i, x] of r.inputs.entries())
    assert.deepEqual(
      x.short?.from.map((k) => labels.get(k)).sort(),
      [NAMES[i], "the agent"].sort(),
    );

  p = signAs(p, root("Ada"), "signet");
  p = signAs(p, root("Bo"), "signet");
  assert.equal(finish(p, all, coins, "signet"), null, "Cy's coin is still short");
  const partly = p;
  p = signAs(p, root("Cy"), "signet");
  r = await read(p);
  assert.ok(r.inputs.every((x) => x.ready.length > 0));
  const done = finish(p, all, coins, "signet");
  assert.ok(done);
  assert.equal(done.txid, c.txid, "a SegWit closing keeps the id it had before anyone signed");

  // Cy withdraws before signing: the closing is rebuilt without Cy's coin, signatures carried over.
  const without = withoutCoin(partly, 2, "signet");
  r = await read(without);
  const bad = r.problems.filter((x) => x.kind === "bad-signature");
  assert.equal(bad.length, 4, "the cooperative's and Ada's and Bo's signatures on two coins");
  assert.equal(finish(without, all, coins.slice(0, 2), "signet"), null);
});
