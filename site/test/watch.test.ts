// Watching a contract without its keys (lib/watch.ts): which descriptors are refused, how the
// timelocks are read, how the treasury's refresh rule scales to any lock, how urgent each coin is,
// and how a ranged descriptor is scanned.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { BIP32, networks } from "@bitcoinerlab/descriptors";
import { payments } from "bitcoinjs-lib";
import {
  addressAt,
  confirmations,
  GAP,
  locks,
  marks,
  type Refresh,
  refusal,
  scan,
  shortestOlder,
  stage,
  worst,
} from "../lib/watch.ts";

const RULE: Refresh = { every_days: 90, alert_days: [120, 150, 165], older: 25920 };
const testKey = () => BIP32.fromSeed(randomBytes(32), networks.testnet);

test("a private key or a mainnet key is refused, a test key is not", () => {
  const tpub = testKey().neutered().toBase58();
  const tprv = testKey().toBase58();
  const xpub = BIP32.fromSeed(randomBytes(32), networks.bitcoin).neutered().toBase58();
  assert.equal(refusal(`wpkh(${tpub}/0/*)`), null);
  assert.equal(refusal(`wsh(pk(02${"ab".repeat(32)}))`), null);
  assert.match(refusal(`wpkh(${tprv}/0/*)`) ?? "", /private key/);
  assert.match(
    refusal("wpkh(cVt4o7BGAig1UXywgGSmARhxMdzP5qvQsxKkSsc1XEkw3tDTQFpy)") ?? "",
    /private key/,
  );
  assert.match(refusal(`wpkh(${xpub}/0/*)`) ?? "", /mainnet/);
  assert.match(refusal("addr(bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4)") ?? "", /mainnet/);
  assert.equal(refusal("addr(tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx)"), null);
  assert.match(refusal("   ") ?? "", /Paste/);
});

test("timelocks are read as Bitcoin reads them", () => {
  const t = locks(
    "or(older(52560),and(older(25920),older(25920)),after(800000),after(1700000000),older(4194305))",
  );
  assert.deepEqual(t, [
    { kind: "older", blocks: 25920 },
    { kind: "older", blocks: 52560 },
    { kind: "older-time", seconds: 512 },
    { kind: "after", height: 800000 },
    { kind: "after-time", unix: 1700000000 },
  ]);
  assert.equal(shortestOlder(t), 25920);
  assert.equal(shortestOlder(locks("after(10)")), undefined);
});

test("the refresh rule scales to the lock it keeps closed", () => {
  // At the treasury's own lock the marks fall on its own days.
  assert.deepEqual(
    marks(25920, RULE).map((m) => [m.kind, m.at / 144]),
    [
      ["planned", 90],
      ["alert", 120],
      ["alert", 150],
      ["alert", 165],
    ],
  );
  // A day's lock gets the same fractions of a day.
  assert.deepEqual(
    marks(144, RULE).map((m) => m.at),
    [72, 96, 120, 132],
  );
  // A lab lock of two blocks has room for the planned refresh only.
  assert.deepEqual(marks(2, RULE), [{ at: 1, kind: "planned", days: 90 }]);
  assert.deepEqual(marks(1, RULE), []);
});

test("each coin's stage follows its confirmations", () => {
  const m = marks(144, RULE);
  const at = (tip: number) => stage({ height: 1000 }, tip, 144, m);
  assert.equal(confirmations(1000, 1000), 1);
  assert.deepEqual(at(1000), { kind: "fine", next: m[0] });
  assert.deepEqual(at(1071), { kind: "planned", next: m[1] });
  assert.deepEqual(at(1095), { kind: "alert", n: 1, next: m[2] });
  assert.deepEqual(at(1131), { kind: "alert", n: 3, next: undefined });
  assert.deepEqual(at(1142), { kind: "alert", n: 3, next: undefined });
  // With 144 confirmations a spend on the 144-block path can enter the next block.
  assert.deepEqual(at(1143), { kind: "open" });
  assert.deepEqual(stage({ height: null }, 2000, 144, m), { kind: "unconfirmed" });
  assert.deepEqual(stage({ height: 1000 }, 5000, undefined, []), { kind: "fine" });
  assert.deepEqual(worst([at(1000), at(1131), at(1095), { kind: "unconfirmed" }]), {
    kind: "alert",
    n: 3,
    next: undefined,
  });
  assert.deepEqual(worst([at(1131), at(1143)]), { kind: "open" });
  assert.equal(worst([]), undefined);
});

test("a ranged descriptor derives the same addresses as its keys do", () => {
  const root = testKey();
  const account = root.derivePath("m/84'/1'/0'");
  const tpub = account.neutered().toBase58();
  const fp = Buffer.from(root.fingerprint).toString("hex");
  const desc = `wpkh([${fp}/84'/1'/0']${tpub}/<0;1>/*)`;
  for (const [change, index] of [
    [0, 0],
    [0, 7],
    [1, 3],
  ] as const) {
    const pub = account.derive(change).derive(index).publicKey;
    const want = payments.p2wpkh({ pubkey: Buffer.from(pub), network: networks.testnet }).address;
    assert.equal(addressAt(desc, change, index), want);
  }
});

test("a scan stops after GAP unused addresses on each chain and asks only used ones for coins", async () => {
  const account = testKey().derivePath("m/84'/1'/0'");
  const desc = `wpkh(${account.neutered().toBase58()}/<0;1>/*)`;
  const used = new Map([
    [
      addressAt(desc, 0, 0),
      [{ txid: "aa", vout: 0, value: 5000, status: { confirmed: true, block_height: 120 } }],
    ],
    [addressAt(desc, 0, 3), [{ txid: "bb", vout: 1, value: 7000, status: { confirmed: false } }]],
    [
      addressAt(desc, 1, 1),
      [{ txid: "cc", vout: 0, value: 900, status: { confirmed: true, block_height: 100 } }],
    ],
  ]);
  const asked: string[] = [];
  const get = async (path: string) => {
    asked.push(path);
    const [, , address, what] = path.split("/");
    const u = used.get(address as string);
    if (what === "utxo") return u ?? [];
    return { chain_stats: { tx_count: u ? 1 : 0 }, mempool_stats: { tx_count: 0 } };
  };
  const { coins, addresses } = await scan(`${desc}#abcdefgh`, get);
  // Receive: 0 and 3 used, then GAP unused (4 to 13); change: 1 used, then GAP unused (2 to 11).
  assert.equal(addresses, 4 + GAP + 2 + GAP);
  assert.equal(asked.filter((p) => p.endsWith("/utxo")).length, 3);
  assert.deepEqual(
    coins.map((c) => [c.txid, c.height]),
    [
      ["cc", 100],
      ["aa", 120],
      ["bb", null],
    ],
  );
});

test("a fixed descriptor is one address", async () => {
  const pub = Buffer.from(testKey().publicKey).toString("hex");
  const desc = `wsh(and_v(v:pk(${pub}),older(144)))`;
  const asked: string[] = [];
  const { addresses } = await scan(desc, async (p) => {
    asked.push(p);
    return { chain_stats: { tx_count: 0 }, mempool_stats: { tx_count: 0 } };
  });
  assert.equal(addresses, 1);
  assert.deepEqual(asked, [`/address/${addressAt(desc)}`]);
});
