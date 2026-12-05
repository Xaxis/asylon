// Proves the escrow round (site/lib/escrow.ts, research/bitcoin-contracts.md 2.2) on a private
// Bitcoin Core node on regtest, with Bitcoin Core as every party's wallet, so the files and the
// closing are read by a second implementation and not only by the code that wrote them:
//
// - a watch-only wallet imports the cooperative's policy file as written and derives the same
//   first addresses the file names;
// - three members fund their escrows; the closing is built from the funding transactions and the
//   spend checker reads it clean against every escrow at once;
// - each party's own Core wallet, holding only that party's private key, signs it;
// - short of one member's signature Core cannot finish it, and a closing changed after signing is
//   refused by the node; complete, it is accepted, mined, pays the goal exactly, and its excess
//   lands back in each member's escrow, where the watch-only wallet sees it;
// - a second closing spends those returned coins with one member unreachable, the cooperative and
//   the agent signing that member's coin as the escrow agreement allows.
//
//   node tools/contracts/escrow-round.ts --bitcoind /path/to/bitcoind
//
// Needs Bitcoin Core 25 or later. Starts its own node in a temporary folder and removes it at the
// end. Prints one line per check; exits 1 if any fails.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readPsbt, readSpend, readTerms } from "../../site/lib/check.ts";
import {
  closing,
  type Escrow,
  escrows,
  findCoins,
  keyLabels,
  policyFiles,
  sampleCircle,
} from "../../site/lib/escrow.ts";
import { startNode } from "./node.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const bitcoind = arg("--bitcoind") ?? "bitcoind";
const POLICY = (
  JSON.parse(readFileSync(join(ROOT, "data/contracts.json"), "utf8")) as {
    id: string;
    onchain: { miniscript: string };
  }[]
).find((c) => c.id === "founding-escrow")?.onchain.miniscript as string;
const REFUND = 1_822_348_800; // 2027-10-01, the policy's own date
const ACCOUNT = "m/48'/1'/0'/2'";
const BTC = (sats: number) => Number((sats / 1e8).toFixed(8));
const SATS = (btc: number) => Math.round(btc * 1e8);

let failed = 0;
let passed = 0;
const check = (ok: boolean, what: string, detail = "") => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "ok" : "FAIL"} ${what}${detail ? `: ${detail}` : ""}`);
};

const { rpc, mine, version, stop } = await startNode(bitcoind);
try {
  console.log(`node ${version}`);
  const names = ["Ada", "Bo", "Cy"];
  const { circle, roots } = sampleCircle(names, REFUND, "regtest");
  const all = escrows(POLICY, circle, "regtest");
  const files = policyFiles(all, "regtest");

  type Import = {
    desc: string;
    internal?: boolean;
    active?: boolean;
    range?: number[];
    timestamp: string | number;
  };
  type Imported = { success: boolean; error?: { message: string } };
  const load = async (wallet: string, entries: Import[]) => {
    const r = await rpc<Imported[]>("importdescriptors", [entries], wallet);
    return r.every((x) => x.success) ? "" : r.map((x) => x.error?.message ?? "").join("; ");
  };

  // The cooperative's file, imported exactly as written, into a wallet that holds no private keys.
  const coopFile = files[0]?.body;
  await rpc("createwallet", ["watch", true, true]);
  const entries = (coopFile?.wallets ?? []).flatMap((w) => w.bitcoin_core);
  const imported = await load("watch", entries);
  check(!imported, "Bitcoin Core imports the cooperative's policy file as written", imported);
  for (const w of coopFile?.wallets ?? []) {
    const [first] = await rpc<string[]>("deriveaddresses", [w.bitcoin_core[0]?.desc, [0, 0]]);
    const info = await rpc<{ ismine: boolean; solvable: boolean }>(
      "getaddressinfo",
      [first],
      "watch",
    );
    check(
      first === w.first_address && info.ismine && info.solvable,
      `${w.name}: Core derives the file's first address and can solve it`,
      first,
    );
  }

  // Each party's signing wallet: the same descriptors with that party's own private key in place.
  const tprv = (who: string) => roots[who]?.derivePath(ACCOUNT).toBase58() as string;
  const withPrivate = async (desc: string, pub: string, prv: string) => {
    const bare = desc.replace(/#.*$/, "").replace(pub, prv);
    const { checksum } = await rpc<{ checksum: string }>("getdescriptorinfo", [bare]);
    return `${bare}#${checksum}`;
  };
  const signer = async (wallet: string, who: string, key: string, which: Escrow[]) => {
    await rpc("createwallet", [wallet, false, true]);
    const pub = key.replace(/^\[[^\]]*\]/, "");
    const list: Import[] = [];
    // The cooperative's file has every escrow's entries; each signer takes those of its escrows.
    for (const e of which)
      for (const w of coopFile?.wallets.find((x) => x.descriptor === e.descriptor)?.bitcoin_core ??
        [])
        list.push({ ...w, desc: await withPrivate(w.desc, pub, tprv(who)) });
    return load(wallet, list);
  };
  const problems = [
    await signer("coop", "coop", circle.coop, all),
    ...(await Promise.all(
      names.map((n, i) => signer(n, n, circle.members[i]?.key as string, [all[i] as Escrow])),
    )),
    await signer("agent", "agent", circle.agent, [all[2] as Escrow]),
  ].filter(Boolean);
  check(
    !problems.length,
    "each party's own Core wallet imports its escrows with its private key",
    problems.join("; "),
  );

  // Fund: each member pays their escrow's first address from their own coins.
  const put = [40_000_000, 35_000_000, 30_000_000];
  const fundings: string[] = [];
  for (const [i, e] of all.entries()) {
    const txid = await rpc<string>("sendtoaddress", [e.address, BTC(put[i] as number)], "miner");
    fundings.push(await rpc<string>("getrawtransaction", [txid]));
  }
  await mine(1);
  const found = findCoins(all, fundings, "regtest");
  check(
    found.coins.length === 3 &&
      found.strays.length === 0 &&
      found.coins.every((c, i) => c.member === i && c.value === put[i]),
    "the closing builder finds each member's coin in their funding transaction",
  );

  // The closing: the goal to the seller, the rest back to each escrow in proportion.
  const seller = await rpc<string>("getnewaddress", [], "miner");
  const goal = 100_000_000;
  const c = closing({
    escrows: all,
    coins: found.coins,
    pay: { address: seller, sats: goal },
    feeRate: 2,
    network: "regtest",
  });
  const terms = readTerms(c.terms);
  if (!terms.ok) throw new Error(terms.error);
  const labels = keyLabels(all, found.coins, "regtest");
  const read = (text: string) =>
    readSpend({
      descriptors: all.map((e) => e.descriptor),
      psbt: readPsbt(text),
      terms: terms.terms,
      label: (k) => labels.get(k) ?? k,
    });
  const r0 = await read(c.psbt);
  check(
    r0.problems.length === 0,
    "the spend checker reads the closing clean against all three escrows",
    r0.problems.map((p) => p.text).join(" "),
  );
  const analyzed = await rpc<{
    inputs: { has_utxo: boolean; is_final: boolean; next: string }[];
    fee?: number;
  }>("analyzepsbt", [c.psbt]);
  check(
    analyzed.inputs.every((x) => x.has_utxo && x.next === "signer") &&
      SATS(analyzed.fee ?? 0) === c.fee,
    "Core reads the same closing: every coin known, waiting for signers, the same fee",
    `${SATS(analyzed.fee ?? 0)} sats`,
  );

  type Processed = { psbt: string; complete: boolean };
  const sign = async (psbt: string, wallet: string) =>
    (await rpc<Processed>("walletprocesspsbt", [psbt, true, "ALL", true, false], wallet)).psbt;
  let p = await sign(c.psbt, "coop");
  p = await sign(p, "Ada");
  p = await sign(p, "Bo");
  const short = await rpc<{ complete: boolean }>("finalizepsbt", [p]);
  check(
    !short.complete,
    "signed by the cooperative, Ada and Bo, Core cannot finish it: Cy's coin is short",
  );
  const r1 = await read(p);
  check(
    r1.problems.length === 0 &&
      r1.inputs[2]?.short?.count === 1 &&
      r1.inputs[0]?.ready.length === 1,
    "the checker agrees: Ada's and Bo's coins are ready, Cy's needs one more",
    (r1.inputs[2]?.short?.from ?? []).map((k) => labels.get(k)).join(", "),
  );

  p = await sign(p, "Cy");
  const done = await rpc<{ complete: boolean; hex: string }>("finalizepsbt", [p]);
  check(done.complete, "with Cy's signature, every coin is signed and Core finishes it");

  // Changed after signing: the seller's output one thousand sats smaller, every signature kept.
  const changed = done.hex.replace(le64(goal), le64(goal - 1_000));
  type Accept = { allowed: boolean; "reject-reason"?: string };
  const [refused] = await rpc<Accept[]>("testmempoolaccept", [[changed]]);
  check(
    changed !== done.hex &&
      !refused?.allowed &&
      /script-verify|signature/i.test(refused?.["reject-reason"] ?? ""),
    "a closing changed after signing is refused by the node",
    refused?.["reject-reason"],
  );

  const sent = await rpc<string>("sendrawtransaction", [done.hex]);
  check(
    sent === c.txid,
    "the node accepts the closing, with the id it had before anyone signed",
    sent,
  );
  await mine(1);
  const tx = await rpc<{
    confirmations: number;
    vout: { value: number; scriptPubKey: { address: string } }[];
  }>("getrawtransaction", [sent, true]);
  const paid = tx.vout.find((o) => o.scriptPubKey.address === seller);
  check(
    tx.confirmations === 1 && SATS(paid?.value ?? 0) === goal,
    "mined, and the seller received the goal exactly",
    `${SATS(paid?.value ?? 0)} sats`,
  );
  type Unspent = { address: string; amount: number; txid: string };
  const back = (await rpc<Unspent[]>("listunspent", [1, 9999999], "watch")).filter(
    (u) => u.txid === sent,
  );
  check(
    c.returns.length === 3 &&
      c.returns.every((x) =>
        back.some((u) => u.address === x.address && SATS(u.amount) === x.sats),
      ),
    "each member's excess is back in their own escrow, and the watch-only wallet sees it",
    c.returns.map((x) => `${names[x.member]} ${x.sats}`).join(", "),
  );

  // A second closing of the returned coins, with Cy unreachable: the agent signs Cy's coin.
  const again = findCoins(all, [done.hex], "regtest");
  check(
    again.coins.length === 3 && again.coins.every((x) => x.change === 1 && x.index === 0),
    "the returned coins are found at each escrow's first change address",
  );
  const left = again.coins.reduce((s, x) => s + x.value, 0);
  const c2 = closing({
    escrows: all,
    coins: again.coins,
    pay: { address: seller, sats: left - 5_000 },
    feeRate: 2,
    network: "regtest",
  });
  check(
    c2.returns.every((x) => x.address !== c.returns.find((y) => y.member === x.member)?.address),
    "its excess goes to each escrow's next change address, not back to the one it spends",
  );
  let q = await sign(c2.psbt, "coop");
  q = await sign(q, "Ada");
  q = await sign(q, "Bo");
  q = await sign(q, "agent");
  const done2 = await rpc<{ complete: boolean; hex: string }>("finalizepsbt", [q]);
  const [ok2] = done2.complete ? await rpc<Accept[]>("testmempoolaccept", [[done2.hex]]) : [];
  check(
    Boolean(done2.complete && ok2?.allowed),
    "with Cy unreachable, the cooperative and the agent release Cy's coin and the node accepts it",
    ok2?.["reject-reason"],
  );
  await rpc("sendrawtransaction", [done2.hex]);
  await mine(1);

  console.log(
    JSON.stringify({
      ok: failed === 0,
      checks: passed + failed,
      node: version,
      members: names.length,
      closing: { txid: c.txid, vsize: c.vsize, fee: c.fee, returns: c.returns.length },
    }),
  );
} finally {
  await stop();
}
process.exit(failed ? 1 : 0);

/** An amount as a transaction writes it: eight bytes, little-endian, in hex. */
function le64(n: number): string {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(n));
  return b.toString("hex");
}
