"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { type Built, CHAINS, type Chain, isChain, loadLab } from "@/lib/lab/chains";
import type { Coin, Lock, Mark, Refresh, Stage } from "@/lib/watch";

type Lib = typeof import("@/lib/watch");
type Watching = { descriptor: string; chain: Chain; built?: Built };

const num = (n: number) => n.toLocaleString("en-US");
const sats = (n: number) => `${num(n)} sats`;

/** A span of blocks as time on a network with blocks every `seconds`. */
function about(blocks: number, seconds: number): string {
  const s = Math.max(0, blocks) * seconds;
  if (s < 90) return "about a minute";
  if (s < 5400) return `about ${Math.round(s / 60)} minutes`;
  if (s < 129600) return `about ${Math.round(s / 3600)} hours`;
  return `about ${Math.round(s / 86400)} days`;
}

function lockText(l: Lock, seconds: number): string {
  switch (l.kind) {
    case "older":
      return `waits until a coin has sat ${num(l.blocks)} blocks (${about(l.blocks, seconds)} here)`;
    case "older-time":
      return `waits until a coin has sat ${about(l.seconds / 600, 600)} by the clock`;
    case "after":
      return `opens at block ${num(l.height)}`;
    case "after-time":
      return `opens after ${new Date(l.unix * 1000).toISOString().slice(0, 10)}`;
  }
}

const blocksAfter = (n: number) => `${num(n)} block${n === 1 ? "" : "s"} after a coin is mined`;
const listed = (xs: string[]) =>
  xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

/** Where the treasury's planned refresh and alerts fall on the watched lock, in words. */
function scheduleText(m: Mark[]): string {
  const planned = m.find((x) => x.kind === "planned");
  const alerts = m.filter((x) => x.kind === "alert").map((x) => num(x.at));
  if (!planned && !alerts.length)
    return "there is no room for them: the lock is too short, so this page shows only when it opens.";
  const first = planned ? `the planned refresh falls ${blocksAfter(planned.at)}` : "";
  const warn = alerts.length
    ? `the alert${alerts.length === 1 ? "" : "s"} at ${listed(alerts)} blocks`
    : "";
  if (first && warn) return `${first}, and ${warn}.`;
  if (first) return `${first}; the lock is too short to fit the alerts.`;
  return `${warn} after a coin is mined.`;
}

const STAGE_LABEL: Record<Stage["kind"], string> = {
  unconfirmed: "Waiting for a block",
  fine: "No refresh due",
  planned: "Refresh due",
  alert: "Refresh missed",
  open: "Lock open",
};

/**
 * Watches a contract from its descriptor alone: one the visitor built in the lab in this browser, or
 * one they paste. Test networks only; the explorer is asked directly and Asylon sees nothing.
 */
export function WatchOnly({
  rule,
  names,
}: {
  /** The treasury's refresh rule, from data/contracts.json. */
  rule: Refresh;
  /** Lab contract names by id, to label the contracts built in this browser. */
  names: Record<string, string>;
}) {
  const [lib, setLib] = useState<Lib | null>(null);
  const [built, setBuilt] = useState<Record<string, Built>>({});
  const [source, setSource] = useState<"lab" | "paste">("paste");
  const [labKey, setLabKey] = useState("");
  const [text, setText] = useState("");
  const [chain, setChain] = useState<Chain>("mutinynet");
  const [watching, setWatching] = useState<Watching | null>(null);
  const [tip, setTip] = useState<number | null>(null);
  const [coins, setCoins] = useState<Coin[] | null>(null);
  const [addresses, setAddresses] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    import("@/lib/watch").then(setLib);
    const s = loadLab();
    const b = Object.fromEntries(
      Object.entries(s.built ?? {}).filter(([, v]) => v && isChain(v.chain) && v.descriptor),
    );
    setBuilt(b);
    const first = Object.keys(b)[0];
    if (first) {
      setLabKey(first);
      setSource("lab");
    }
  }, []);

  const net = CHAINS[watching?.chain ?? chain];
  const get = useCallback(
    async (path: string) => {
      const res = await fetch(`${net.api}${path}`);
      if (!res.ok) throw new Error(`${net.label} answered ${res.status}`);
      return res.json();
    },
    [net],
  );

  const check = useCallback(async () => {
    if (!lib || !watching) return;
    setBusy(true);
    try {
      const t = Number(await (await fetch(`${net.api}/blocks/tip/height`)).text());
      if (!Number.isFinite(t)) throw new Error(`${net.label} gave no tip`);
      const r = await lib.scan(watching.descriptor, get);
      setTip(t);
      setCoins(r.coins);
      setAddresses(r.addresses);
      setError(null);
    } catch (e) {
      setError(`${net.label} did not answer (${e instanceof Error ? e.message : e}). Try again.`);
    } finally {
      setBusy(false);
    }
  }, [lib, watching, net, get]);

  // A new block can change every coin's stage: look again once a block's time has passed.
  useEffect(() => {
    if (!watching) return;
    check();
    const every = Math.max(30, Math.min(120, net.seconds)) * 1000;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") check();
    }, every);
    return () => clearInterval(timer);
  }, [watching, check, net.seconds]);

  const start = () => {
    if (!lib) return;
    setCoins(null);
    setTip(null);
    if (source === "lab") {
      const b = built[labKey];
      if (!b) return setError("Choose a contract you built in the lab.");
      setError(null);
      return setWatching({ descriptor: b.descriptor, chain: b.chain, built: b });
    }
    const refused = lib.refusal(text);
    if (refused) return setError(refused);
    const d = lib.withoutChecksum(text);
    try {
      lib.addressAt(d, lib.isMultipath(d) ? 0 : undefined, lib.isRanged(d) ? 0 : undefined);
    } catch (e) {
      return setError(
        `This page could not read that descriptor: ${e instanceof Error ? e.message : e}`,
      );
    }
    setError(null);
    setWatching({ descriptor: d, chain });
  };

  const view = useMemo(() => {
    if (!lib || !watching) return null;
    const all = lib.locks(watching.descriptor);
    const shortest = lib.shortestOlder(all);
    const m: Mark[] = shortest === undefined ? [] : lib.marks(shortest, rule);
    const d = watching.descriptor;
    const receive = lib.addressAt(
      d,
      lib.isMultipath(d) ? 0 : undefined,
      lib.isRanged(d) ? 0 : undefined,
    );
    const stages = tip === null || !coins ? [] : coins.map((c) => lib.stage(c, tip, shortest, m));
    return { all, shortest, marks: m, receive, stages, worst: lib.worst(stages) };
  }, [lib, watching, rule, tip, coins]);

  const labList = Object.entries(built);
  const lockDays = rule.older / 144;
  const confirmed = (coins ?? []).filter((c) => c.height !== null);
  const waiting = (coins ?? []).filter((c) => c.height === null);
  const realOf = (blocks: number) =>
    watching?.built?.locks.find((l) => l.kind === "older" && l.test === blocks);

  return (
    <div className="stack" data-watch-page="">
      <div className="card lab-step">
        <p className="eyebrow">Step 1</p>
        <h3>Choose what to watch</h3>
        <fieldset className="watch-source">
          <legend className="control-label">Descriptor</legend>
          <label>
            <input
              type="radio"
              name="source"
              checked={source === "lab"}
              disabled={!labList.length}
              onChange={() => setSource("lab")}
            />{" "}
            A contract you built in the lab
          </label>
          <label>
            <input
              type="radio"
              name="source"
              checked={source === "paste"}
              onChange={() => setSource("paste")}
            />{" "}
            One you paste
          </label>
        </fieldset>
        {source === "lab" ? (
          labList.length ? (
            <label className="field">
              <span>Contract</span>
              <select value={labKey} onChange={(e) => setLabKey(e.target.value)}>
                {labList.map(([k, b]) => (
                  <option key={k} value={k}>
                    {names[b.id] ?? b.id}, on {CHAINS[b.chain].label}
                  </option>
                ))}
              </select>
            </label>
          ) : null
        ) : (
          <>
            <label className="field">
              <span>Descriptor, with public keys only</span>
              <textarea
                name="descriptor"
                rows={3}
                spellCheck={false}
                autoComplete="off"
                className="watch-descriptor"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="wsh(or_d(pk(tpub.../<0;1>/*),and_v(v:pkh(tpub.../<0;1>/*),older(144))))"
              />
            </label>
            <fieldset className="watch-source">
              <legend className="control-label">Network</legend>
              {(Object.keys(CHAINS) as Chain[]).map((k) => (
                <label key={k}>
                  <input
                    type="radio"
                    name="chain"
                    checked={chain === k}
                    onChange={() => setChain(k)}
                  />{" "}
                  {CHAINS[k].label} <span className="muted">({CHAINS[k].note})</span>
                </label>
              ))}
            </fieldset>
          </>
        )}
        {!labList.length ? (
          <p className="muted">
            No contract built in this browser yet.{" "}
            <Link href="/treasury/lab">Build one in the lab</Link> and it appears here.
          </p>
        ) : null}
        <div>
          <button type="button" className="btn" onClick={start} disabled={!lib}>
            {lib ? "Watch it" : "Loading..."}
          </button>
        </div>
        {error ? (
          <p className="lab-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      {watching && view ? (
        <div className="card lab-step" aria-live="polite" data-watch="">
          <p className="eyebrow">Step 2</p>
          <h3>What it holds</h3>
          <p className="muted" data-tip={tip ?? undefined}>
            {tip === null
              ? `Asking ${net.label}...`
              : `${num(addresses)} address${addresses === 1 ? "" : "es"} on ${net.label}, at block ${num(tip)}.`}{" "}
            <button type="button" className="btn small quiet" onClick={check} disabled={busy}>
              {busy ? "Checking..." : "Check again"}
            </button>
          </p>

          <div className="grid three">
            <div className="stat">
              <span className="num" data-balance="">
                {coins ? num(confirmed.reduce((s, c) => s + c.value, 0)) : "..."}
              </span>
              sats in blocks
            </div>
            <div className="stat">
              <span className="num">
                {coins ? num(waiting.reduce((s, c) => s + c.value, 0)) : "..."}
              </span>
              sats waiting for a block
            </div>
            <div className="stat">
              <span className="num">{coins ? num(coins.length) : "..."}</span>
              coins
            </div>
          </div>

          <RefreshStatus
            coins={coins}
            stages={view.stages}
            worst={view.worst}
            shortest={view.shortest}
            tip={tip}
            seconds={net.seconds}
            totalAlerts={view.marks.filter((x) => x.kind === "alert").length}
          />

          {coins?.length ? (
            <div className="table-scroll">
              <table className="data watch-coins">
                <caption className="sr-only">Coins the contract holds, oldest first</caption>
                <thead>
                  <tr>
                    <th scope="col">Amount</th>
                    <th scope="col">Mined</th>
                    <th scope="col">Age</th>
                    {view.all
                      .flatMap((l) => (l.kind === "older" ? [l] : []))
                      .map((l) => (
                        <th scope="col" key={l.blocks}>
                          {num(l.blocks)}-block path
                        </th>
                      ))}
                    <th scope="col">Stage</th>
                  </tr>
                </thead>
                <tbody>
                  {coins.map((c, i) => {
                    const st = view.stages[i];
                    const conf =
                      c.height !== null && tip !== null && lib
                        ? lib.confirmations(c.height, tip)
                        : 0;
                    return (
                      <tr key={`${c.txid}:${c.vout}`}>
                        <td className="num">
                          <a
                            href={`${net.explorer}/tx/${c.txid}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {sats(c.value)}
                            <span className="sr-only"> (transaction {c.txid.slice(0, 8)})</span>
                          </a>
                        </td>
                        <td>{c.height === null ? "not yet" : `block ${num(c.height)}`}</td>
                        <td>
                          {c.height === null
                            ? "none"
                            : `${num(conf)} block${conf === 1 ? "" : "s"}, ${about(conf, net.seconds)}`}
                        </td>
                        {view.all
                          .flatMap((l) => (l.kind === "older" ? [l] : []))
                          .map((l) => {
                            const at =
                              c.height === null || !lib ? null : lib.opensAt(c.height, l.blocks);
                            return (
                              <td key={l.blocks}>
                                {at === null
                                  ? "after it is mined"
                                  : tip !== null && tip + 1 >= at
                                    ? "open"
                                    : `block ${num(at)}`}
                              </td>
                            );
                          })}
                        <td data-stage={st?.kind}>
                          {st ? STAGE_LABEL[st.kind] : ""}
                          {st?.kind === "alert" ? ` (${st.n})` : ""}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="watch-receive">
            <p className="control-label">
              {lib?.isRanged(watching.descriptor) ? "Its first receive address" : "Its address"}
            </p>
            <div className="lab-address">
              <code>{view.receive}</code>
            </div>
            <p className="muted">
              Send test coins to it from the{" "}
              <a href={net.faucet} target="_blank" rel="noopener noreferrer">
                {net.label} faucet
              </a>{" "}
              to watch them arrive. A real wallet will refuse this address.
            </p>
          </div>

          <div className="prose">
            <h4>Its timelocks</h4>
            {view.all.length ? (
              <ul>
                {view.all.map((l) => {
                  const real = l.kind === "older" ? realOf(l.blocks) : undefined;
                  return (
                    <li key={JSON.stringify(l)}>
                      A path that {lockText(l, net.seconds)}
                      {real
                        ? `; in the real contract, ${num(real.real)} blocks (about ${num(Math.round(real.real / 144))} days)`
                        : ""}
                      .
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p>None: every path can spend at any time, so nothing here needs refreshing.</p>
            )}
            {view.shortest !== undefined ? (
              <p>
                The treasury plans to move its coins on day {rule.every_days} and warns on days{" "}
                {rule.alert_days.slice(0, -1).join(", ")} and {rule.alert_days.at(-1)} of its{" "}
                {num(lockDays)}-day lock. Scaled to a lock of {num(view.shortest)} blocks,{" "}
                {scheduleText(view.marks)}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function RefreshStatus({
  coins,
  stages,
  worst,
  shortest,
  tip,
  seconds,
  totalAlerts,
}: {
  coins: Coin[] | null;
  stages: Stage[];
  worst: Stage | undefined;
  shortest: number | undefined;
  tip: number | null;
  seconds: number;
  totalAlerts: number;
}) {
  if (!coins || tip === null) return null;
  let title: string;
  let body: string;
  const kind = worst?.kind ?? "none";
  if (!coins.length) {
    title = "No coins yet";
    body = "Nothing to refresh until a coin arrives.";
  } else if (shortest === undefined) {
    title = "Nothing to refresh";
    body = "No path waits on a coin's age, so no coin ever needs moving to keep one closed.";
  } else if (!worst || worst.kind === "unconfirmed") {
    title = "Waiting for a block";
    body = "A coin's age, and so every timelock on it, starts counting once it is mined.";
  } else if (worst.kind === "open") {
    const n = stages.filter((s) => s.kind === "open").length;
    title = "Lock open";
    body = `The path that waits ${num(shortest)} blocks can move ${n === 1 ? "one coin" : `${num(n)} coins`} now. In the real treasury this is what a refresh exists to prevent: moving the coins back into the contract starts every lock again.`;
  } else {
    // Coins come oldest first, and the oldest is the most urgent.
    const h = coins.find((c) => c.height !== null)?.height ?? tip;
    const opens = h + shortest;
    const nextAt = worst.next ? h + worst.next.at - 1 : undefined;
    if (worst.kind === "fine") {
      title = "No refresh due";
      body =
        nextAt !== undefined
          ? `The oldest coin reaches the planned refresh at block ${num(nextAt)}, ${about(nextAt - tip, seconds)} from now.`
          : `The oldest coin's lock opens at block ${num(opens)}.`;
    } else if (worst.kind === "planned") {
      title = "Refresh due";
      body = `The oldest coin has passed the planned refresh. Moving it back into the contract before block ${num(opens)} keeps every lock closed.`;
    } else {
      title = `Refresh missed: alert ${worst.n} of ${totalAlerts}`;
      body = `The planned refresh was missed. The path that waits ${num(shortest)} blocks opens on the oldest coin at block ${num(opens)}, ${about(opens - tip - 1, seconds)} from now.`;
    }
  }
  return (
    <div className="watch-status" data-stage={kind} role="status">
      <strong>{title}</strong>
      <p>{body}</p>
    </div>
  );
}
