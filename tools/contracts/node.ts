// A private Bitcoin Core regtest node for the contract tests: its own temporary folder, a free RPC
// port, no peers. stop() shuts it down and removes the folder.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

export async function freePort(): Promise<number> {
  return new Promise((done) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => done(p));
    });
  });
}

export type Node = {
  rpc: <T>(method: string, params?: unknown[], wallet?: string) => Promise<T>;
  /** Mines n blocks to the node's own wallet. */
  mine: (n: number) => Promise<void>;
  version: string;
  stop: () => Promise<void>;
};

export async function startNode(bitcoind: string): Promise<Node> {
  const port = await freePort();
  const dir = mkdtempSync(join(tmpdir(), "asylon-regtest-"));
  const child = spawn(
    bitcoind,
    [
      `-datadir=${dir}`,
      "-regtest",
      "-listen=0",
      "-server",
      `-rpcport=${port}`,
      "-fallbackfee=0.0002",
      "-txindex=1",
      "-printtoconsole=0",
    ],
    { stdio: "ignore" },
  );
  let id = 0;
  const rpc = async <T>(method: string, params: unknown[] = [], wallet?: string): Promise<T> => {
    const cookie = readFileSync(join(dir, "regtest/.cookie"), "utf8").trim();
    const res = await fetch(`http://127.0.0.1:${port}${wallet ? `/wallet/${wallet}` : ""}`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(cookie).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "1.0", id: ++id, method, params }),
    });
    const body = (await res.json()) as { result: T; error: { message: string } | null };
    if (body.error) throw new Error(`${method}: ${body.error.message}`);
    return body.result;
  };
  const stop = async () => {
    try {
      await rpc("stop");
    } catch {}
    await new Promise((r) => child.once("exit", r).once("error", r));
    rmSync(dir, { recursive: true, force: true });
  };
  try {
    for (let i = 0; ; i++) {
      try {
        await rpc<number>("getblockcount");
        break;
      } catch (e) {
        if (i > 120) throw new Error(`bitcoind did not start: ${e}`);
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    await rpc("createwallet", ["miner"]);
    const version = (await rpc<{ subversion: string }>("getnetworkinfo")).subversion.replace(
      /^\/|\/$/g,
      "",
    );
    const mine = async (n: number) => {
      await rpc("generatetoaddress", [n, await rpc<string>("getnewaddress", [], "miner")]);
    };
    await mine(101);
    return { rpc, mine, version, stop };
  } catch (e) {
    await stop();
    throw e;
  }
}
