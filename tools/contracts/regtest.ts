// Proves every village contract in data/contracts.json against a real Bitcoin Core node on regtest:
// for each contract with a miniscript policy, and each way to spend it, builds a fresh copy with
// new keys and the lab's short timelocks, funds it, checks the node refuses the spend while the
// path's timelock is closed, mines until it opens, and checks the node then accepts it and mines it.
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
  isOpen,
  type LabContract,
  type LabPath,
  paths,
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

type Contract = { id: string; onchain?: { miniscript?: string } };
const contracts = (
  JSON.parse(readFileSync(join(ROOT, "data/contracts.json"), "utf8")) as Contract[]
).filter((c) => c.onchain?.miniscript && (!only || only.includes(c.id)));

const { rpc, mine, version, stop } = await startNode(bitcoind);

type Result = { contract: string; path: string; early: string; late: string; ok: boolean };
const results: Result[] = [];
const label = (p: LabPath) =>
  `${p.signers.join("+")}${p.older ? ` older(${p.older})` : ""}${p.after ? ` after(${p.after})` : ""}`;

try {
  const back = await rpc<string>("getnewaddress", [], "miner");

  for (const c of contracts) {
    const template = c.onchain?.miniscript as string;
    const count = paths(build(c.id, template, 0, "regtest").miniscript).length;
    for (let i = 0; i < count; i++) {
      // A fresh copy per path, so an absolute lock is still closed when this path is tried early.
      const tip = await rpc<number>("getblockcount");
      const lab: LabContract = build(c.id, template, tip, "regtest");
      const path = paths(lab.miniscript)[i] as LabPath;
      const txid = await rpc<string>("sendtoaddress", [lab.address, 0.001], "miner");
      await mine(1);
      const fundHex = await rpc<string>("getrawtransaction", [txid]);
      const funded = await rpc<{
        vout: { n: number; value: number; scriptPubKey: { address?: string } }[];
      }>("decoderawtransaction", [fundHex]);
      const out = funded.vout.find((o) => o.scriptPubKey.address === lab.address);
      if (!out) throw new Error(`${c.id}: funding output not found`);
      const confirmedAt = await rpc<number>("getblockcount");
      const s = spend({
        contract: lab,
        path,
        txHex: fundHex,
        vout: out.n,
        value: Math.round(out.value * 1e8),
        to: back,
      });
      const accept = async () =>
        (
          await rpc<{ allowed: boolean; "reject-reason"?: string }[]>("testmempoolaccept", [
            [s.hex],
          ])
        )[0];

      let early = "no lock";
      if (path.older !== undefined || path.after !== undefined) {
        const a = await accept();
        early = a?.allowed ? "ACCEPTED (wrong)" : `refused: ${a?.["reject-reason"]}`;
      }
      // Mine until the path opens, then the node must take it.
      while (!isOpen(path, confirmedAt, await rpc<number>("getblockcount"))) await mine(1);
      const a = await accept();
      let late = a?.allowed ? "accepted" : `REFUSED: ${a?.["reject-reason"]}`;
      if (a?.allowed) {
        await rpc("sendrawtransaction", [s.hex]);
        await mine(1);
        const conf =
          (await rpc<{ confirmations?: number }>("getrawtransaction", [s.txid, true]))
            .confirmations ?? 0;
        late = conf > 0 ? "accepted and mined" : "accepted, NOT mined";
      }
      const ok =
        (early === "no lock" || early.startsWith("refused")) && late === "accepted and mined";
      results.push({ contract: c.id, path: label(path), early, late, ok });
      console.error(
        `${ok ? "ok  " : "FAIL"} ${c.id}: ${label(path)}: early ${early}; then ${late}`,
      );
    }
  }
} finally {
  await stop();
}

const ok = results.length > 0 && results.every((r) => r.ok);
const byContract = Object.fromEntries(
  contracts.map((c) => [c.id, results.filter((r) => r.contract === c.id).length]),
);
const refused = (kind: string) => results.filter((r) => r.early.includes(kind)).length;
const summary = {
  ok,
  paths: results.length,
  timelocked: results.filter((r) => r.early !== "no lock").length,
  refused_relative: refused("non-BIP68-final"),
  refused_absolute: refused("refused: non-final"),
  byContract,
  failures: results.filter((r) => !r.ok),
};
console.log(JSON.stringify({ ...summary, bitcoind }));
if (write && ok) {
  const site = JSON.parse(readFileSync(join(ROOT, "site/package.json"), "utf8")).dependencies;
  const record = {
    kind: "contract-tests",
    computed_by: "tools/contracts/regtest.ts",
    tested: new Date().toISOString().slice(0, 10),
    note: "Every non-malleable spending path of every contract with a miniscript policy, spent on a private regtest node with fresh software keys. Each distinct timelock is replaced by a short one in the same order (relative: 2, 4, 6 blocks; absolute: block heights 2, 4 past the tip), so absolute locks by date were tested as heights. P2WSH only; the Taproot variants and hardware signers were not tested here.",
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
