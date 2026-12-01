// Proves every village contract in data/contracts.json against a real Bitcoin Core node on regtest:
// for each contract with a miniscript policy, and each way to spend it, builds a fresh copy with
// new keys and the lab's short timelocks, funds it, checks the node refuses the spend while the
// path's timelock is closed, moves the chain on until it opens, and checks the node then accepts it
// and mines it. Each path is spent in the SegWit form and, where the contract has one, the Taproot
// form, which must open the same path with the same locks. A lock by date stays a date: the node's
// clock is moved forward and the date is checked against the chain's median time past (BIP-113).
// The founding pledge is also run as an assurance contract: three pledges signed
// SIGHASH_ALL|ANYONECANPAY are refused short of the goal or with the goal altered, and taken whole.
//
//   node tools/contracts/regtest.ts --bitcoind /path/to/bitcoind [--only founding-escrow,treasury] [--write]
//
// --write records the result in data/derived/contract-tests.json (all contracts only), which the
// contract lab page reads. It is a record of a run, so commit it with the change that caused it.
//
// Needs Bitcoin Core 25 or later. Starts its own node in a temporary folder, on a free RPC port,
// with no peers, and removes it at the end. Prints one line per path and a JSON summary; exits 1 if
// any path did not behave as its policy says.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  build,
  buildTaproot,
  combinePledges,
  isOpen,
  type LabContract,
  type LabPath,
  LOCKTIME_THRESHOLD,
  paths,
  pledge,
  spend,
} from "../../site/lib/lab/contract.ts";
import { startNode } from "./node.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const bitcoind = arg("--bitcoind") ?? "bitcoind";
const only = arg("--only")?.split(",");
const write = process.argv.includes("--write");
if (write && only) throw new Error("--write records a run of every contract; drop --only");

type Contract = { id: string; onchain?: { miniscript?: string; taproot?: string } };
const contracts = (
  JSON.parse(readFileSync(join(ROOT, "data/contracts.json"), "utf8")) as Contract[]
).filter((c) => c.onchain?.miniscript && (!only || only.includes(c.id)));

const { rpc, mine, version, stop } = await startNode(bitcoind);

type Form = "wsh" | "tr";
type Result = {
  contract: string;
  form: Form;
  path: string;
  early: string;
  late: string;
  ok: boolean;
};
const results: Result[] = [];
const label = (p: LabPath) =>
  `${p.signers.join("+")}${p.older ? ` older(${p.older})` : ""}${p.after ? ` after(${p.after})` : ""}`;
const tip = () => rpc<number>("getblockcount");
const mtp = async () => (await rpc<{ mediantime: number }>("getblockchaininfo")).mediantime;

// The node's clock, moved forward ten minutes a block while a dated lock waits.
let clock = Math.max(Math.floor(Date.now() / 1000), await mtp());
await rpc("setmocktime", [clock]);
const tick = async () => {
  clock += 600;
  await rpc("setmocktime", [clock]);
  await mine(1);
};

type Coin = { txHex: string; vout: number; value: number; height: number };
async function fund(address: string): Promise<Coin> {
  const txid = await rpc<string>("sendtoaddress", [address, 0.001], "miner");
  await mine(1);
  const txHex = await rpc<string>("getrawtransaction", [txid]);
  const funded = await rpc<{
    vout: { n: number; value: number; scriptPubKey: { address?: string } }[];
  }>("decoderawtransaction", [txHex]);
  const out = funded.vout.find((o) => o.scriptPubKey.address === address);
  if (!out) throw new Error(`funding output for ${address} not found`);
  return { txHex, vout: out.n, value: Math.round(out.value * 1e8), height: await tip() };
}

type Accepted = { allowed: boolean; "reject-reason"?: string };
const accept = async (hex: string) =>
  (await rpc<Accepted[]>("testmempoolaccept", [[hex]]))[0] as Accepted;

/** Whether a spend's own fields carry exactly the path's locks (BIP-65, BIP-68). */
async function carriesLocks(hex: string, p: LabPath): Promise<boolean> {
  const tx = await rpc<{ locktime: number; vin: { sequence: number }[] }>("decoderawtransaction", [
    hex,
  ]);
  const seq = tx.vin[0]?.sequence ?? 0xffffffff;
  const relative = seq & 0x80000000 ? undefined : seq & 0xffff;
  return tx.locktime === (p.after ?? 0) && relative === (p.older ?? relative);
}

/** Funds a fresh copy, tries the path early and once open, and records what the node said. */
async function run(lab: LabContract, path: LabPath, back: string): Promise<Result> {
  const coin = await fund(lab.address);
  const s = spend({
    contract: lab,
    path,
    txHex: coin.txHex,
    vout: coin.vout,
    value: coin.value,
    to: back,
  });
  const form = lab.form ?? "wsh";
  if (!(await carriesLocks(s.hex, path))) {
    return {
      contract: lab.id,
      form,
      path: label(path),
      early: "-",
      late: "WRONG LOCKS",
      ok: false,
    };
  }
  let early = "no lock";
  if (path.older !== undefined || path.after !== undefined) {
    const a = await accept(s.hex);
    early = a.allowed ? "ACCEPTED (wrong)" : `refused: ${a["reject-reason"]}`;
  }
  // Move the chain on until the path opens: blocks for an age or a height, the clock for a date.
  const dated = path.after !== undefined && path.after >= LOCKTIME_THRESHOLD;
  while (!isOpen(path, coin.height, await tip(), await mtp())) {
    if (dated && (await mtp()) <= (path.after as number)) await tick();
    else await mine(1);
  }
  const a = await accept(s.hex);
  let late = a.allowed ? "accepted" : `REFUSED: ${a["reject-reason"]}`;
  if (a.allowed) {
    await rpc("sendrawtransaction", [s.hex]);
    await mine(1);
    const conf =
      (await rpc<{ confirmations?: number }>("getrawtransaction", [s.txid, true])).confirmations ??
      0;
    late = conf > 0 ? "accepted and mined" : "accepted, NOT mined";
  }
  const ok = (early === "no lock" || early.startsWith("refused")) && late === "accepted and mined";
  return { contract: lab.id, form, path: label(path), early, late, ok };
}

type Assurance = {
  form: Form;
  pledges: number;
  short: string;
  altered: string;
  whole: string;
  ok: boolean;
};
const assurance: Assurance[] = [];

try {
  const back = await rpc<string>("getnewaddress", [], "miner");

  for (const c of contracts) {
    const template = c.onchain?.miniscript as string;
    const taproot = c.onchain?.taproot;
    const count = paths(build(c.id, template, 0, "regtest").miniscript).length;
    for (let i = 0; i < count; i++) {
      for (const form of taproot ? (["wsh", "tr"] as const) : (["wsh"] as const)) {
        // A fresh copy per path and form, built now, so an absolute lock is still closed when the
        // path is tried early. The path is read from the SegWit form built at the same moment,
        // which a Taproot form of the same contract must match lock for lock.
        const [t, m] = [await tip(), await mtp()];
        const segwit = build(c.id, template, t, "regtest", m);
        const path = paths(segwit.miniscript)[i] as LabPath;
        const lab =
          form === "wsh" ? segwit : buildTaproot(c.id, taproot as string, t, "regtest", m);
        const same = JSON.stringify(lab.locks) === JSON.stringify(segwit.locks);
        const r = same
          ? await run(lab, path, back)
          : {
              contract: c.id,
              form,
              path: label(path),
              early: "-",
              late: "LOCKS DIFFER FROM SEGWIT",
              ok: false,
            };
        results.push(r);
        console.error(
          `${r.ok ? "ok  " : "FAIL"} ${c.id} ${r.form}: ${r.path}: early ${r.early}; then ${r.late}`,
        );
      }
    }
  }

  // The founding pledge as an assurance contract, in each form.
  const assured = contracts.find((c) => c.id === "founding-pledge-assurance");
  for (const form of assured ? (["wsh", "tr"] as const) : []) {
    const make = () => {
      const [t, m] = [0, 0];
      return form === "wsh"
        ? build(assured?.id as string, assured?.onchain?.miniscript as string, t, "regtest", m)
        : buildTaproot(assured?.id as string, assured?.onchain?.taproot as string, t, "regtest", m);
    };
    const members = [make(), make(), make()];
    const coins = [];
    for (const lab of members) coins.push(await fund(lab.address));
    const to = await rpc<string>("getnewaddress", [], "miner");
    const goal = coins.reduce((sum, c) => sum + c.value, 0) - 1000;
    const signed = members.map((lab, i) =>
      pledge({
        contract: lab,
        signer: "member",
        txHex: coins[i]?.txHex as string,
        vout: coins[i]?.vout as number,
        to,
        goal,
      }),
    );
    const reason = (a: Accepted) =>
      a.allowed ? "ACCEPTED (wrong)" : `refused: ${a["reject-reason"]}`;
    const short = reason(await accept(combinePledges(signed.slice(0, 2), to, goal, "regtest").hex));
    const altered = reason(await accept(combinePledges(signed, to, goal - 1, "regtest").hex));
    const whole = combinePledges(signed, to, goal, "regtest");
    const a = await accept(whole.hex);
    let taken = a.allowed ? "accepted" : `REFUSED: ${a["reject-reason"]}`;
    if (a.allowed) {
      await rpc("sendrawtransaction", [whole.hex]);
      await mine(1);
      const conf =
        (await rpc<{ confirmations?: number }>("getrawtransaction", [whole.txid, true]))
          .confirmations ?? 0;
      taken = conf > 0 ? "accepted and mined" : "accepted, NOT mined";
    }
    const ok =
      short.includes("bad-txns-in-belowout") &&
      altered.startsWith("refused") &&
      taken === "accepted and mined";
    assurance.push({ form, pledges: signed.length, short, altered, whole: taken, ok });
    console.error(
      `${ok ? "ok  " : "FAIL"} founding-pledge-assurance ${form}: two of three pledges ${short}; goal altered ${altered}; all three ${taken}`,
    );
  }
} finally {
  await stop();
}

const summarize = (rs: Result[]) => {
  const refused = (kind: string) => rs.filter((r) => r.early.includes(kind)).length;
  return {
    paths: rs.length,
    timelocked: rs.filter((r) => r.early !== "no lock").length,
    refused_relative: refused("non-BIP68-final"),
    refused_absolute: refused("refused: non-final"),
    byContract: Object.fromEntries(
      [...new Set(rs.map((r) => r.contract))].map((id) => [
        id,
        rs.filter((r) => r.contract === id).length,
      ]),
    ),
  };
};
const segwit = results.filter((r) => r.form === "wsh");
const tr = results.filter((r) => r.form === "tr");
const failures = [...results.filter((r) => !r.ok), ...assurance.filter((a) => !a.ok)];
const ok = segwit.length > 0 && failures.length === 0;
const summary = {
  ok,
  ...summarize(segwit),
  taproot: summarize(tr),
  assurance,
  failures,
};
console.log(JSON.stringify({ ...summary, bitcoind }));
if (write && ok) {
  const site = JSON.parse(readFileSync(join(ROOT, "site/package.json"), "utf8")).dependencies;
  const record = {
    kind: "contract-tests",
    computed_by: "tools/contracts/regtest.ts",
    tested: new Date().toISOString().slice(0, 10),
    note: "Every non-malleable spending path of every contract with a miniscript policy, spent on a private regtest node with fresh software keys, in the SegWit (P2WSH) form and in the Taproot form where the contract has one; each spend must carry exactly its path's locks. Each distinct timelock is replaced by a short one in the same order: relative locks wait 2, 4, 6 blocks; locks by date stay dates, 20 and 40 minutes past the chain's median time past, opened by moving the node's clock forward (BIP-113). The founding pledge is also run as an assurance contract, three pledges signed SIGHASH_ALL|ANYONECANPAY in each form. Hardware signers were not tested here.",
    node: version,
    libraries: Object.fromEntries(
      ["@bitcoinerlab/descriptors", "@bitcoinerlab/miniscript", "bitcoinjs-lib"].map((k) => [
        k,
        site[k],
      ]),
    ),
    ...summary,
  };
  writeFileSync(
    join(ROOT, "data/derived/contract-tests.json"),
    `${JSON.stringify(record, null, 2)}\n`,
  );
}
process.exit(ok ? 0 : 1);
