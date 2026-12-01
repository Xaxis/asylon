"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LabContract, LabPath } from "@/lib/lab/contract";

type Lib = typeof import("@/lib/lab/contract");
export type LabSpec = {
  id: string;
  name: string;
  purpose: string;
  miniscript: string;
  paths: { signers: string; timelock: string | null }[];
};

/** Public test networks with a mempool-style API that answers a browser directly. */
const CHAINS = {
  mutinynet: {
    label: "Mutinynet",
    note: "a public signet with a block every 30 seconds",
    api: "https://mutinynet.com/api",
    explorer: "https://mutinynet.com",
    faucet: "https://faucet.mutinynet.com",
    seconds: 30,
  },
  signet: {
    label: "Signet",
    note: "Bitcoin's standard test signet, a block about every 10 minutes",
    api: "https://mempool.space/signet/api",
    explorer: "https://mempool.space/signet",
    faucet: "https://signetfaucet.com",
    seconds: 600,
  },
} as const;
type Chain = keyof typeof CHAINS;
type Built = LabContract & { chain: Chain };
type Coin = { txid: string; vout: number; value: number; height: number | null };
type Entry = { at: string; path: string; ok: boolean; text: string; txid?: string };

const STORE = "asylon-lab-v1";
const load = (): { chain?: Chain; built?: Record<string, Built> } => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "{}");
  } catch {
    return {};
  }
};
const save = (v: { chain: Chain; built: Record<string, Built> }) => {
  try {
    localStorage.setItem(STORE, JSON.stringify(v));
  } catch {}
};

const FIXED: Record<string, string> = {
  member: "Member",
  member_r: "Member's refund key",
  coop: "Cooperative",
  agent: "Escrow agent",
  leaver: "Leaving member",
  leaver_e: "Leaving member's early key",
  owner: "Owner",
  X: "Executor",
  X2: "Executor's second key",
  V: "Village backup key",
  borrower: "Borrower",
  borrower_r: "Borrower's refund key",
  lender: "Lender",
  arbiter: "Arbiter",
};
const ROLE: Record<string, string> = {
  C: "Council",
  R: "Recovery holder",
  O: "Operator",
  S: "Steward",
  G: "Guardian",
  H: "Heir",
};
const SUFFIX: Record<string, string> = { d: "decay key", r: "estate key" };
export function keyLabel(name: string): string {
  if (FIXED[name]) return FIXED[name];
  const m = name.match(/^([A-Z])(\d+)([a-z]?)$/);
  if (!m?.[1] || !ROLE[m[1]]) return name;
  return `${ROLE[m[1]]} ${m[2]}${m[3] ? `, ${SUFFIX[m[3]] ?? m[3]}` : ""}`;
}

const num = (n: number) => n.toLocaleString("en-US");
const days = (blocks: number) => Math.round((blocks * 10) / 60 / 24);
function realLock(kind: "older" | "after", n: number): string {
  if (kind === "older") return `unmoved for ${num(n)} blocks (about ${num(days(n))} days)`;
  if (n >= 500_000_000) return `after ${new Date(n * 1000).toISOString().slice(0, 10)}`;
  return `after block ${num(n)}`;
}
function wait(blocks: number, seconds: number): string {
  const s = blocks * seconds;
  if (s < 90) return `about ${Math.max(1, Math.round(s / 60))} minute`;
  if (s < 5400) return `about ${Math.round(s / 60)} minutes`;
  return `about ${Math.round(s / 3600)} hours`;
}
const pathText = (p: LabPath) =>
  `${p.signers.map(keyLabel).join(" + ")}${p.older ? `, after the coin sits ${p.older} blocks` : ""}${
    p.after ? `, after block ${num(p.after)}` : ""
  }`;

export function ContractLab({ contracts }: { contracts: LabSpec[] }) {
  const [lib, setLib] = useState<Lib | null>(null);
  const [chain, setChain] = useState<Chain>("mutinynet");
  const [id, setId] = useState(contracts[0]?.id);
  const [built, setBuilt] = useState<Record<string, Built>>({});
  const [tip, setTip] = useState<number | null>(null);
  const [coins, setCoins] = useState<Coin[]>([]);
  const [coinKey, setCoinKey] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [log, setLog] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Coins this page has spent: an explorer that has not caught up yet must not offer them again.
  const spent = useRef(new Set<string>());
  const restored = useRef(false);

  const spec = contracts.find((c) => c.id === id) as LabSpec;
  const net = CHAINS[chain];
  const lab = built[`${chain}:${id}`];

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once, on arrival
  useEffect(() => {
    import("@/lib/lab/contract").then(setLib, (e) => setError(`The lab could not load: ${e}`));
    // A link from a contract's page names it: /treasury/lab?c=treasury
    const asked = new URLSearchParams(window.location.search).get("c");
    if (asked && contracts.some((c) => c.id === asked)) setId(asked);
    const s = load();
    if (s.chain && s.chain in CHAINS) setChain(s.chain);
    if (s.built) setBuilt(s.built);
    restored.current = true;
  }, []);
  useEffect(() => {
    if (restored.current) save({ chain, built });
  }, [chain, built]);

  const allPaths = useMemo(() => (lib && lab ? lib.paths(lab.miniscript) : []), [lib, lab]);
  // Start with the first path's signers chosen, so the page shows a working spend straight away.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset only when the contract changes
  useEffect(() => {
    setChosen(allPaths[0]?.signers ?? []);
    setLog([]);
    setCoinKey(null);
  }, [lab?.address, allPaths.length]);

  const refresh = useCallback(async () => {
    try {
      const t = Number(await (await fetch(`${net.api}/blocks/tip/height`)).text());
      if (Number.isFinite(t)) setTip(t);
      if (!lab) return;
      const res = await fetch(`${net.api}/address/${lab.address}/utxo`);
      if (!res.ok) throw new Error(`${res.status}`);
      const list = (await res.json()) as {
        txid: string;
        vout: number;
        value: number;
        status: { confirmed: boolean; block_height?: number };
      }[];
      const listed = new Set(list.map((u) => `${u.txid}:${u.vout}`));
      for (const k of spent.current) if (!listed.has(k)) spent.current.delete(k);
      setCoins(
        list
          .filter((u) => !spent.current.has(`${u.txid}:${u.vout}`))
          .map((u) => ({
            txid: u.txid,
            vout: u.vout,
            value: u.value,
            height: u.status.confirmed ? (u.status.block_height ?? null) : null,
          }))
          .sort((a, b) => (a.height ?? 1e12) - (b.height ?? 1e12)),
      );
      setError(null);
    } catch (e) {
      setError(`${net.label} did not answer (${e instanceof Error ? e.message : e}). Retrying.`);
    }
  }, [net, lab]);

  useEffect(() => {
    setCoins([]);
    refresh();
    const every = Math.max(10, Math.min(30, net.seconds / 3)) * 1000;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, every);
    return () => clearInterval(timer);
  }, [refresh, net.seconds]);

  const make = async () => {
    if (!lib || tip === null) return;
    const c = lib.build(spec.id, spec.miniscript, tip, "signet");
    setBuilt((b) => ({ ...b, [`${chain}:${spec.id}`]: { ...c, chain } }));
  };
  const forget = () =>
    setBuilt((b) => {
      const next = { ...b };
      delete next[`${chain}:${id}`];
      return next;
    });

  const coin =
    coins.find((c) => `${c.txid}:${c.vout}` === coinKey) ??
    coins.find((c) => c.height !== null) ??
    coins[0];
  const usable = lib ? lib.pathsFor(allPaths, chosen) : [];
  const path =
    usable.find((p) => tip !== null && coin && lib?.isOpen(p, coin.height, tip)) ??
    usable[0] ??
    null;
  const opens = path && coin && lib ? lib.opensAt(path, coin.height) : null;
  const open = path && coin && tip !== null && lib ? lib.isOpen(path, coin.height, tip) : false;

  const send = async () => {
    if (!lib || !lab || !path || !coin) return;
    setBusy(true);
    const at = new Date().toLocaleTimeString();
    try {
      const txHex = await (await fetch(`${net.api}/tx/${coin.txid}/hex`)).text();
      const s = lib.spend({
        contract: lab,
        path,
        txHex,
        vout: coin.vout,
        value: coin.value,
        to: lab.address,
      });
      const res = await fetch(`${net.api}/tx`, { method: "POST", body: s.hex });
      const text = (await res.text()).trim();
      setLog((l) => [
        res.ok
          ? { at, path: pathText(path), ok: true, text: "The network accepted it.", txid: text }
          : {
              at,
              path: pathText(path),
              ok: false,
              text: `The network refused it: ${text.replace(/^sendrawtransaction RPC error: /, "")}`,
            },
        ...l,
      ]);
      if (res.ok) {
        const k = `${coin.txid}:${coin.vout}`;
        spent.current.add(k);
        setCoins((cs) => cs.filter((c) => `${c.txid}:${c.vout}` !== k));
        setCoinKey(null);
        setTimeout(refresh, 1500);
      }
    } catch (e) {
      setLog((l) => [
        {
          at,
          path: pathText(path),
          ok: false,
          text: `Could not build it: ${e instanceof Error ? e.message : e}`,
        },
        ...l,
      ]);
    } finally {
      setBusy(false);
    }
  };

  const toggle = (k: string) =>
    setChosen((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]));
  const copy = async () => {
    if (!lab) return;
    try {
      await navigator.clipboard.writeText(lab.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="lab">
      <div className="lab-controls">
        <label className="control">
          <span className="control-label">Contract</span>
          <select value={id} onChange={(e) => setId(e.target.value)}>
            {contracts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="control">
          <legend className="control-label">Test network</legend>
          <div className="segmented">
            {(Object.keys(CHAINS) as Chain[]).map((k) => (
              <label key={k}>
                <input
                  type="radio"
                  name="chain"
                  value={k}
                  checked={chain === k}
                  onChange={() => setChain(k)}
                />
                <span>{CHAINS[k].label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="muted lab-tip">
          {net.label}: {net.note}.{" "}
          {tip !== null ? (
            <>
              Latest block <span className="num">{num(tip)}</span>.
            </>
          ) : (
            "Reaching it..."
          )}
        </p>
      </div>

      <p className="lab-purpose">{spec.purpose}</p>

      <div className="lab-locks">
        <h3>Who can move it, and when</h3>
        <ul>
          {spec.paths.map((p) => (
            <li key={`${p.signers}-${p.timelock}`}>
              <strong>{p.signers}</strong>
              <span className="muted">{p.timelock ?? "at any time"}</span>
            </li>
          ))}
        </ul>
      </div>

      {error ? (
        <p className="lab-error" role="status">
          {error}
        </p>
      ) : null}

      {!lab ? (
        <div className="card lab-step">
          <p className="eyebrow">Step 1</p>
          <h3>Make throwaway keys</h3>
          <p>
            One test key for each party, made in this browser and kept only in its storage. Nothing
            is sent to Asylon. The contract's real timelocks, months or years long, become a few
            blocks, so you can watch each one open.
          </p>
          <button type="button" className="btn" onClick={make} disabled={!lib || tip === null}>
            {lib && tip !== null ? "Make keys and build the contract" : "Loading..."}
          </button>
        </div>
      ) : (
        <>
          <div className="card lab-step">
            <p className="eyebrow">Step 2</p>
            <h3>Fund it with test coins</h3>
            <p>
              Send a few thousand test sats to this address from the{" "}
              <a href={net.faucet} target="_blank" rel="noopener noreferrer">
                {net.label} faucet
              </a>
              . Test coins have no value, and a real wallet will refuse this address.
            </p>
            <div className="lab-address">
              <code>{lab.address}</code>
              <button type="button" className="btn small quiet" onClick={copy}>
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            {lab.locks.length ? (
              <ul className="lab-swaps">
                {lab.locks.map((l) => (
                  <li key={`${l.kind}${l.real}`}>
                    Real: {realLock(l.kind, l.real)}. Here:{" "}
                    {l.kind === "older"
                      ? `unmoved for ${l.test} blocks (${wait(l.test, net.seconds)})`
                      : `after block ${num(l.test)}`}
                    .
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="lab-coins" aria-live="polite">
              {coins.length === 0 ? (
                <p className="muted">No coins yet. This page checks every few seconds.</p>
              ) : (
                <fieldset>
                  <legend className="control-label">Coins in the contract</legend>
                  {coins.map((c) => {
                    const k = `${c.txid}:${c.vout}`;
                    return (
                      <label key={k} className="lab-coin">
                        <input
                          type="radio"
                          name="coin"
                          checked={coin === c}
                          onChange={() => setCoinKey(k)}
                        />
                        <span className="num">{num(c.value)} sats</span>
                        <span className="muted">
                          {c.height === null ? "waiting for a block" : `in block ${num(c.height)}`}
                        </span>
                        <a
                          href={`${net.explorer}/tx/${c.txid}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          view<span className="sr-only"> transaction {c.txid.slice(0, 8)}</span>
                        </a>
                      </label>
                    );
                  })}
                </fieldset>
              )}
            </div>
          </div>

          <div className="card lab-step">
            <p className="eyebrow">Step 3</p>
            <h3>Choose who signs</h3>
            <div className="chips lab-keys">
              {lab.keys.map((k) => (
                <button
                  key={k.name}
                  type="button"
                  className="chip-toggle"
                  aria-pressed={chosen.includes(k.name)}
                  onClick={() => toggle(k.name)}
                >
                  {keyLabel(k.name)}
                </button>
              ))}
            </div>
            <div className="lab-verdict" aria-live="polite">
              {!path ? (
                <p>
                  <strong>These keys cannot move it on any path.</strong> No combination short of
                  the ones above satisfies the contract, so the network would refuse any spend they
                  made.
                </p>
              ) : (
                <>
                  <p>
                    <strong>{pathText(path)}.</strong>{" "}
                    {!coin
                      ? "Fund the contract to try it."
                      : open
                        ? "Open now."
                        : opens === null
                          ? "Opens once the coin is in a block."
                          : `Opens at block ${num(opens)}, ${wait(Math.max(0, opens - (tip ?? opens)), net.seconds)} from now.`}
                  </p>
                  <button type="button" className="btn" onClick={send} disabled={!coin || busy}>
                    {busy
                      ? "Signing..."
                      : open
                        ? "Sign and send it back into the contract"
                        : "Try it now (the network should refuse)"}
                  </button>
                  <p className="muted calc-note">
                    The coin goes back to the same contract, so you can spend it again by another
                    path. Each move restarts any wait measured from when the coin last moved.
                  </p>
                </>
              )}
            </div>
            {log.length ? (
              <ol className="lab-log" aria-live="polite">
                {log.map((e) => (
                  <li key={`${e.at}-${e.text}`} className={e.ok ? "ok" : "refused"}>
                    <span className="muted">{e.at}</span> {e.path}: {e.text}{" "}
                    {e.txid ? (
                      <a
                        href={`${net.explorer}/tx/${e.txid}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        view
                      </a>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : null}
          </div>

          <details className="lab-code">
            <summary>The contract as built here</summary>
            <p className="label">Miniscript with the lab's timelocks</p>
            <pre>
              <code>{lab.miniscript}</code>
            </pre>
            <p className="label">Descriptor</p>
            <pre>
              <code>{lab.descriptor}</code>
            </pre>
            <button type="button" className="btn small quiet" onClick={forget}>
              Forget these keys and start over
            </button>
          </details>
        </>
      )}
    </div>
  );
}
