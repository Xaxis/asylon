"use client";

import Link from "next/link";
import { type ChangeEvent, useEffect, useMemo, useState } from "react";
import { TableScroll } from "@/components/TableScroll";
import type { Reading } from "@/lib/check";
import type { Circle, Closing, Coin, Escrow, SampleCircle } from "@/lib/escrow";
import { spendLink } from "@/lib/terms-link";

type Libs = {
  escrow: typeof import("@/lib/escrow");
  check: typeof import("@/lib/check");
  lab: typeof import("@/lib/lab/contract");
};
/** The sample circle's members, what each puts in, the goal and the fee rate. */
const SAMPLE = {
  names: ["Ada", "Bo", "Cy"],
  put: [400_000, 350_000, 300_000],
  goal: 1_000_000,
  rate: 2,
};
const NETWORK = "signet";

const num = (n: number) => n.toLocaleString("en-US");
const sats = (n: number) => `${num(n)} ${n === 1 ? "sat" : "sats"}`;
const listed = (xs: string[], last = "and") =>
  xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} ${last} ${xs.at(-1)}`;
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const dayOf = (unix: number) => new Date(unix * 1000).toISOString().slice(0, 10);

/** Hands the visitor a file, made here; nothing is uploaded. */
function save(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** One line per member: their name, then their key and refund key, separated by commas. */
function readMembers(text: string): Circle["members"] | string {
  const members: Circle["members"] = [];
  for (const [i, raw] of text.split("\n").entries()) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split(",").map((p) => p.trim());
    const refund = parts.pop();
    const key = parts.pop();
    if (!key || !refund || !parts.length)
      return `Line ${i + 1}: write a member as their name, their key and their refund key, separated by commas.`;
    members.push({ name: parts.join(", "), key, refund });
  }
  return members.length ? members : "Add at least one member, one per line.";
}

/**
 * An escrow round on a test network: each member's escrow from the circle's public keys, the file
 * each party's wallet imports, and the closing that spends every escrow at once. A sample circle,
 * with keys made here, can also be signed here, to see the closing become valid only once every
 * coin is signed. Nothing is sent anywhere.
 */
export function EscrowRound({ policy, refundAt }: { policy: string; refundAt: number }) {
  const [libs, setLibs] = useState<Libs | null>(null);
  const [mode, setMode] = useState<"sample" | "own">("sample");
  const [own, setOwn] = useState({ coop: "", agent: "", refund: dayOf(refundAt), members: "" });
  const [sample, setSample] = useState<SampleCircle | null>(null);
  const [round, setRound] = useState<Escrow[] | null>(null);
  const [fundings, setFundings] = useState("");
  const [coins, setCoins] = useState<{ coins: Coin[]; strays: string[] } | null>(null);
  const [goal, setGoal] = useState({ sats: "", to: "", rate: String(SAMPLE.rate) });
  const [closed, setClosed] = useState<Closing | null>(null);
  const [psbt, setPsbt] = useState("");
  const [dropped, setDropped] = useState<number | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ step: number; text: string } | null>(null);

  useEffect(() => {
    Promise.all([import("@/lib/escrow"), import("@/lib/check"), import("@/lib/lab/contract")]).then(
      ([escrow, check, lab]) => setLibs({ escrow, check, lab }),
      (e) => setError({ step: 1, text: `This page could not load: ${e}` }),
    );
  }, []);

  /** Clears what `step` makes and everything after it, before that step runs again. */
  const reset = (step: 1 | 2 | 3) => {
    if (step === 1) {
      setRound(null);
      setFundings("");
    }
    if (step <= 2) setCoins(null);
    setClosed(null);
    setPsbt("");
    setDropped(null);
    setReading(null);
    setError(null);
  };

  /** Runs one step's work with the page marked busy, so a slow derivation shows as working. */
  const work = async (step: number, label: string, f: () => void | Promise<void>) => {
    setBusy(label);
    setError(null);
    await new Promise((r) => setTimeout(r, 0));
    try {
      await f();
    } catch (e) {
      setError({ step, text: message(e) });
    } finally {
      setBusy(null);
    }
  };

  const makeSample = () =>
    work(1, "Making keys...", () => {
      if (!libs) return;
      reset(1);
      const s = libs.escrow.sampleCircle(SAMPLE.names, refundAt, NETWORK);
      setSample(s);
      setRound(libs.escrow.escrows(policy, s.circle, NETWORK));
      setGoal({
        sats: num(SAMPLE.goal),
        to: libs.lab.testAddress(NETWORK),
        rate: String(SAMPLE.rate),
      });
    });

  const buildOwn = () =>
    work(1, "Building...", () => {
      if (!libs) return;
      reset(1);
      setSample(null);
      const members = readMembers(own.members);
      if (typeof members === "string") throw new Error(members);
      const at = Date.parse(`${own.refund}T00:00:00Z`) / 1000;
      if (!Number.isFinite(at)) throw new Error("Choose the refund date.");
      setRound(
        libs.escrow.escrows(
          policy,
          { coop: own.coop, agent: own.agent, refundAt: at, members },
          NETWORK,
        ),
      );
    });

  const findCoins = (texts: string[]) =>
    work(2, "Finding the coins...", () => {
      if (!libs || !round) return;
      reset(2);
      if (!texts.length)
        throw new Error("Paste each member's funding transaction, in hex, one per line.");
      const found = libs.escrow.findCoins(round, texts, NETWORK);
      if (!found.coins.length)
        throw new Error("None of these transactions pays an escrow of this circle.");
      setCoins(found);
    });

  const fundSample = () => {
    if (!libs || !round) return;
    const texts = round.map((e, i) =>
      libs.escrow.sampleFunding(e, SAMPLE.put[i] ?? 100_000, NETWORK, i + 1),
    );
    setFundings(texts.join("\n"));
    findCoins(texts);
  };

  const openFundings = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    const texts = await Promise.all(files.map((f) => f.text()));
    setFundings([fundings.trim(), ...texts.map((t) => t.trim())].filter(Boolean).join("\n"));
  };

  const read = async (text: string, using: Coin[]) => {
    if (!libs || !round || !closed) return;
    const terms = libs.check.readTerms(closed.terms);
    if (!terms.ok) throw new Error(terms.error);
    const labels = libs.escrow.keyLabels(round, using, NETWORK);
    setReading(
      await libs.check.readSpend({
        descriptors: round.map((e) => e.descriptor),
        psbt: libs.check.readPsbt(text),
        terms: terms.terms,
        label: (k) => labels.get(k) ?? `key ${k.slice(0, 8)}`,
      }),
    );
  };

  const buildClosing = () =>
    work(3, "Building the closing...", async () => {
      if (!libs || !round || !coins) return;
      reset(3);
      const c = libs.escrow.closing({
        escrows: round,
        coins: coins.coins,
        pay: { address: goal.to, sats: Number(goal.sats.replace(/[,_\s]/g, "")) },
        feeRate: Number(goal.rate),
        network: NETWORK,
      });
      setClosed(c);
      setPsbt(c.psbt);
    });

  // Every change to the sample closing is read again, as each party's checker would read it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again only when the PSBT changes
  useEffect(() => {
    if (!psbt || !closed || !coins) return;
    const using = coins.coins.filter((_, i) => i !== dropped);
    work(4, "Reading it...", () => read(psbt, using));
  }, [psbt]);

  const signAs = (who: string) =>
    work(4, "Signing...", () => {
      const root = sample?.roots[who];
      if (!libs || !root) return;
      setPsbt(libs.escrow.signAs(psbt, root, NETWORK));
    });

  const leaveOut = () =>
    work(4, "Rebuilding...", () => {
      if (!libs || !coins) return;
      const last = coins.coins.length - 1;
      setDropped(last);
      setPsbt(libs.escrow.withoutCoin(psbt, last, NETWORK));
    });

  const startAgain = () => {
    if (!closed) return;
    setDropped(null);
    setPsbt(closed.psbt);
  };

  const labels = useMemo(
    () => (libs && round && coins ? libs.escrow.keyLabels(round, coins.coins, NETWORK) : null),
    [libs, round, coins],
  );
  const label = (k: string) => labels?.get(k) ?? `key ${k.slice(0, 8)}`;
  const using = coins ? coins.coins.filter((_, i) => i !== dropped) : [];
  // biome-ignore lint/correctness/useExhaustiveDependencies: `using` follows coins and dropped
  const finished = useMemo(
    () =>
      libs && round && psbt && reading && !reading.problems.length && dropped === null
        ? libs.escrow.finish(psbt, round, using, NETWORK)
        : null,
    [libs, round, psbt, reading, dropped],
  );
  const errorAt = (step: number) =>
    error?.step === step ? (
      <p className="lab-error" role="alert">
        {error.text}
      </p>
    ) : null;
  const memberOf = (c: Coin) => round?.[c.member]?.member ?? `Member ${c.member + 1}`;
  const files = useMemo(
    () => (libs && round ? libs.escrow.policyFiles(round, NETWORK) : []),
    [libs, round],
  );
  const total = coins ? coins.coins.reduce((s, c) => s + c.value, 0) : 0;

  return (
    <div className="stack" data-escrow-page="" data-busy={busy ? "yes" : undefined}>
      <div className="card lab-step">
        <p className="eyebrow">Step 1</p>
        <h3>The circle</h3>
        <fieldset className="watch-source">
          <legend className="control-label">Whose keys</legend>
          <label>
            <input
              type="radio"
              name="mode"
              checked={mode === "sample"}
              onChange={() => {
                setMode("sample");
                reset(1);
              }}
            />{" "}
            A sample circle, with test keys made in this browser
          </label>
          <label>
            <input
              type="radio"
              name="mode"
              checked={mode === "own"}
              onChange={() => {
                setMode("own");
                setSample(null);
                reset(1);
              }}
            />{" "}
            Your circle&apos;s public keys
          </label>
        </fieldset>
        {mode === "sample" ? (
          <>
            <p className="muted">
              Three members, {listed(SAMPLE.names)}, a cooperative and an escrow agent, each with a
              fresh test key made here and kept only in this page. The refund date is the
              policy&apos;s own, {dayOf(refundAt)}.
            </p>
            <div className="lab-controls">
              <button type="button" className="btn" onClick={makeSample} disabled={!libs || !!busy}>
                {!libs
                  ? "Loading..."
                  : sample
                    ? "Make a new sample circle"
                    : "Make a sample circle"}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="fields">
              <label className="field">
                <span>The cooperative&apos;s key</span>
                <input
                  name="coop"
                  className="watch-descriptor"
                  spellCheck={false}
                  autoComplete="off"
                  value={own.coop}
                  onChange={(e) => setOwn({ ...own, coop: e.target.value })}
                  placeholder="[d34db33f/48'/1'/0'/2']tpub..."
                />
              </label>
              <label className="field">
                <span>The agent&apos;s key</span>
                <input
                  name="agent"
                  className="watch-descriptor"
                  spellCheck={false}
                  autoComplete="off"
                  value={own.agent}
                  onChange={(e) => setOwn({ ...own, agent: e.target.value })}
                  placeholder="[0ff1ce00/48'/1'/0'/2']tpub..."
                />
              </label>
              <label className="field">
                <span>Refund date</span>
                <input
                  type="date"
                  name="refund"
                  value={own.refund}
                  onChange={(e) => setOwn({ ...own, refund: e.target.value })}
                />
              </label>
            </div>
            <label className="field">
              <span>Members, one per line: name, key, refund key</span>
              <textarea
                name="members"
                rows={4}
                spellCheck={false}
                autoComplete="off"
                className="watch-descriptor"
                value={own.members}
                onChange={(e) => setOwn({ ...own, members: e.target.value })}
                placeholder={"Ada, [a1b2c3d4/48'/1'/0'/2']tpub..., [e5f6a7b8/48'/1'/0'/2']tpub..."}
              />
            </label>
            <p className="muted">
              Test networks only, and public keys only: an account&apos;s tpub, with its origin in
              brackets if the wallet gives one. A member&apos;s refund key is a separate backup, so
              a member who loses their main key can still take their share back after the refund
              date.
            </p>
            <div className="lab-controls">
              <button type="button" className="btn" onClick={buildOwn} disabled={!libs || !!busy}>
                Build the escrows
              </button>
            </div>
          </>
        )}
        {errorAt(1)}
        {round ? (
          <div className="stack" data-escrows={round.length}>
            <h4>Each member&apos;s escrow</h4>
            <TableScroll label="Each member's escrow">
              <table className="data check-table">
                <caption className="sr-only">
                  Each member&apos;s escrow and where to fund it
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Member</th>
                    <th scope="col">Funds it at</th>
                  </tr>
                </thead>
                <tbody>
                  {round.map((e) => (
                    <tr key={e.descriptor}>
                      <td>{e.member}</td>
                      <td>
                        <code>{e.address}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            <p>
              Any two of the member, the cooperative and the agent can move a member&apos;s escrow;
              after the refund date the member&apos;s refund key alone can take it back. Before
              anyone funds an escrow, every party registers it on their signing device from their
              file, and checks that the device shows the same first address.
            </p>
            <h4>Each party&apos;s wallet file</h4>
            <div className="lab-controls">
              {files.map((f) => (
                <button
                  key={f.file}
                  type="button"
                  className="btn quiet small"
                  data-file={f.file}
                  onClick={() => save(f.file, JSON.stringify(f.body, null, 2), "application/json")}
                >
                  {f.party}&apos;s file
                </button>
              ))}
            </div>
            <p className="muted">
              The cooperative&apos;s and the agent&apos;s files hold every escrow, a member&apos;s
              their own. Each holds the escrow as a BIP-388 wallet policy, as one descriptor, and as
              entries for a Bitcoin Core wallet; public keys only.
            </p>
            <details className="lab-code">
              <summary>The escrows&apos; descriptors, one per line</summary>
              <pre data-descriptors="">{round.map((e) => e.descriptor).join("\n")}</pre>
            </details>
          </div>
        ) : null}
      </div>

      {round ? (
        <div className="card lab-step">
          <p className="eyebrow">Step 2</p>
          <h3>The coins</h3>
          {sample ? (
            <>
              <p className="muted">
                Each sample member funds their escrow from a made-up coin:{" "}
                {listed(SAMPLE.names.map((n, i) => `${n} ${sats(SAMPLE.put[i] ?? 0)}`))}. Made-up
                coins can be read and signed, never broadcast.
              </p>
              <div className="lab-controls">
                <button
                  type="button"
                  className="btn"
                  onClick={fundSample}
                  disabled={!libs || !!busy}
                >
                  Fund the sample escrows
                </button>
              </div>
            </>
          ) : (
            <>
              <label className="field">
                <span>Funding transactions, in hex, one per line</span>
                <textarea
                  name="fundings"
                  rows={4}
                  spellCheck={false}
                  autoComplete="off"
                  className="watch-descriptor"
                  value={fundings}
                  onChange={(e) => setFundings(e.target.value)}
                  placeholder="02000000000101..."
                />
              </label>
              <label className="field">
                <span>Or open funding transaction files</span>
                <input type="file" multiple accept=".txt,.hex,text/plain" onChange={openFundings} />
              </label>
              <p className="muted">
                Each member&apos;s wallet shows the raw transaction that funded their escrow. This
                page asks no server for it, and finds each escrow&apos;s coins on its first{" "}
                {libs ? libs.escrow.GAP : 20} addresses.
              </p>
              <div className="lab-controls">
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    findCoins(
                      fundings
                        .split("\n")
                        .map((l) => l.trim())
                        .filter(Boolean),
                    )
                  }
                  disabled={!libs || !!busy}
                >
                  {busy === "Finding the coins..." ? busy : "Find the coins"}
                </button>
              </div>
            </>
          )}
          {busy === "Finding the coins..." && sample ? <p className="muted">{busy}</p> : null}
          {errorAt(2)}
          {coins ? (
            <div className="stack" data-coins={coins.coins.length}>
              <TableScroll label="The escrow coins">
                <table className="data check-table fits">
                  <caption className="sr-only">The coins in the members&apos; escrows</caption>
                  <thead>
                    <tr>
                      <th scope="col">Member</th>
                      <th scope="col">Coin</th>
                      <th scope="col">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coins.coins.map((c) => (
                      <tr key={`${c.txid}:${c.vout}`}>
                        <td>{memberOf(c)}</td>
                        <td className="check-coin">
                          <code>
                            {c.txid.slice(0, 12)}...:{c.vout}
                          </code>
                        </td>
                        <td className="num">{sats(c.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
              <p data-total={total}>
                The escrows hold {sats(total)}.
                {coins.strays.length
                  ? ` ${coins.strays.length === 1 ? "One transaction pays" : `${num(coins.strays.length)} transactions pay`} no escrow of this circle and ${coins.strays.length === 1 ? "is" : "are"} left out.`
                  : ""}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {coins ? (
        <div className="card lab-step">
          <p className="eyebrow">Step 3</p>
          <h3>The closing</h3>
          <p className="muted">
            When the round reaches its goal, one transaction spends every escrow coin and pays the
            goal: to the seller&apos;s escrow, or to the cooperative&apos;s account for buying the
            land. What is left after the fee goes back to each member&apos;s own escrow, in
            proportion to what each put in.
          </p>
          <div className="fields">
            <label className="field">
              <span>The goal, in sats</span>
              <input
                name="goal"
                inputMode="numeric"
                value={goal.sats}
                onChange={(e) => setGoal({ ...goal, sats: e.target.value })}
                placeholder="1,000,000"
              />
            </label>
            <label className="field">
              <span>Paid to</span>
              <input
                name="payee"
                className="watch-descriptor"
                spellCheck={false}
                autoComplete="off"
                value={goal.to}
                onChange={(e) => setGoal({ ...goal, to: e.target.value })}
                placeholder="tb1q..."
              />
            </label>
            <label className="field">
              <span>Fee rate, in sat/vB</span>
              <input
                name="rate"
                inputMode="decimal"
                value={goal.rate}
                onChange={(e) => setGoal({ ...goal, rate: e.target.value })}
              />
            </label>
          </div>
          <div className="lab-controls">
            <button type="button" className="btn" onClick={buildClosing} disabled={!libs || !!busy}>
              {busy === "Building the closing..." ? busy : "Build the closing"}
            </button>
          </div>
          {errorAt(3)}
          {closed ? (
            <div className="stack" data-closing={closed.txid}>
              <TableScroll label="Where the coins go">
                <table className="data check-table">
                  <caption className="sr-only">The closing&apos;s outputs</caption>
                  <thead>
                    <tr>
                      <th scope="col">Output</th>
                      <th scope="col">To</th>
                      <th scope="col">Amount</th>
                      <th scope="col">What it is</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr data-role="pay">
                      <td>1</td>
                      <td>
                        <code>{closed.pay.address}</code>
                      </td>
                      <td className="num">{sats(closed.pay.sats)}</td>
                      <td>The goal</td>
                    </tr>
                    {closed.returns.map((r, i) => (
                      <tr key={r.address} data-role="return">
                        <td>{i + 2}</td>
                        <td>
                          <code>{r.address}</code>
                        </td>
                        <td className="num">{sats(r.sats)}</td>
                        <td>Back to {round?.[r.member]?.member}&apos;s escrow</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
              <p data-fee={closed.fee}>
                Fee: {sats(closed.fee)}, for {num(closed.vsize)} vbytes.
                {closed.kept
                  ? ` Of it, ${sats(closed.kept)} is excess too small to return${closed.kept < 10 ? ", from rounding" : ", since a share below the dust limit cannot be an output"}.`
                  : ""}
              </p>
              <p>
                Every member and the cooperative sign the whole transaction with the default
                SIGHASH_ALL. A signature covers every coin and every output, so the closing is valid
                only once every coin in it is signed, and one with any coin left out or changed is a
                different transaction that everyone signs again.
              </p>
              <dl className="check-dossier">
                <div>
                  <dt>Transaction id</dt>
                  <dd>
                    <code>{closed.txid}</code>
                  </dd>
                </div>
              </dl>
              <label className="field">
                <span>The closing, as a PSBT in base64</span>
                <textarea
                  name="closing"
                  rows={4}
                  readOnly
                  className="watch-descriptor"
                  value={closed.psbt}
                />
              </label>
              <div className="lab-controls">
                <button
                  type="button"
                  className="btn quiet"
                  data-file="asylon-escrow-closing.psbt"
                  onClick={() =>
                    save(
                      "asylon-escrow-closing.psbt",
                      Uint8Array.from(atob(closed.psbt), (c) => c.charCodeAt(0)),
                      "application/octet-stream",
                    )
                  }
                >
                  Download the PSBT
                </button>
                <a
                  className="btn quiet"
                  href={spendLink({
                    descriptors: (round ?? []).map((e) => e.descriptor).join("\n"),
                    terms: closed.terms,
                    psbt: closed.psbt,
                  })}
                  target="_blank"
                  rel="noopener"
                  data-check-closing=""
                >
                  Check it in a new tab
                </a>
              </div>
              <details className="lab-code">
                <summary>The terms to check it against</summary>
                <pre data-terms="">{closed.terms}</pre>
              </details>
              <p className="muted">
                The link opens the spend checker with the escrows&apos; descriptors, these terms and
                the PSBT filled in, all inside the link&apos;s fragment, which no server sees. A
                party checking a PSBT they were sent pastes the same three.
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {closed ? (
        <div className="card lab-step">
          <p className="eyebrow">Step 4</p>
          <h3>Signing</h3>
          {sample ? (
            <>
              <p className="muted">
                Sign as each party, in any order, and watch the closing become valid only once every
                coin is signed. Or leave {SAMPLE.names.at(-1)}&apos;s coin out after others have
                signed, as if {SAMPLE.names.at(-1)} withdrew.
              </p>
              <div className="lab-controls">
                {[
                  ["coop", "the cooperative"],
                  ...SAMPLE.names.map((n) => [n, n]),
                  ["agent", "the agent"],
                ].map(([who, name]) => (
                  <button
                    key={who}
                    type="button"
                    className="btn quiet small"
                    data-sign={who}
                    onClick={() => signAs(who as string)}
                    disabled={!!busy || dropped !== null}
                  >
                    Sign as {name}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn quiet small"
                  onClick={leaveOut}
                  disabled={!!busy || dropped !== null}
                >
                  Leave {SAMPLE.names.at(-1)}&apos;s coin out
                </button>
                <button
                  type="button"
                  className="btn quiet small"
                  onClick={startAgain}
                  disabled={!!busy || psbt === closed.psbt}
                >
                  Start again
                </button>
              </div>
            </>
          ) : (
            <p>
              Pass the PSBT among the parties as a file. Each checks it on the{" "}
              <Link href="/treasury/check">spend checker</Link> with the escrows&apos; descriptors
              and the terms above, checks the same addresses and amounts on their own device&apos;s
              screen, and signs there. Once every coin has two signatures, any party&apos;s wallet
              can finalize the closing and broadcast it.
            </p>
          )}
          {errorAt(4)}
          {sample && reading ? (
            <div className="stack" data-signing="">
              <TableScroll label="Each coin's signatures">
                <table className="data check-table fits">
                  <caption className="sr-only">Each coin and who has signed it</caption>
                  <thead>
                    <tr>
                      <th scope="col">Coin</th>
                      <th scope="col">Signed by</th>
                      <th scope="col">Where it stands</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reading.inputs.map((x, i) => {
                      const signed = [
                        ...new Set(x.sigs.filter((s) => s.valid).map((s) => label(s.key))),
                      ].sort();
                      const broken = x.sigs.filter((s) => !s.valid).map((s) => label(s.key));
                      return (
                        <tr key={`${x.txid}:${x.vout}`} data-ready={x.ready.length ? "yes" : "no"}>
                          <td>{using[i] ? `${memberOf(using[i] as Coin)}'s` : `Coin ${i + 1}`}</td>
                          <td>
                            {signed.length ? listed(signed) : "Nobody yet"}
                            {broken.length
                              ? `${signed.length ? "; " : ""}${listed([...new Set(broken)].sort())}'s no longer ${broken.length === 1 ? "holds" : "hold"}`
                              : ""}
                          </td>
                          <td>
                            {x.ready.length
                              ? "Ready"
                              : x.short
                                ? `Needs ${x.short.count === 1 ? "one more" : `${num(x.short.count)} more`}, from ${listed(x.short.from.map(label).sort(), "or")}`
                                : "Cannot be spent this way"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableScroll>
              <div
                className="check-verdict"
                role="status"
                data-verdict={finished ? "valid" : reading.problems.length ? "void" : "short"}
              >
                {finished ? (
                  <>
                    <strong>Every coin is signed: the closing is a valid transaction</strong>
                    <p>
                      Its id is the one it had before anyone signed:{" "}
                      <code className="escrow-txid">{finished.txid}</code>
                    </p>
                    <p>
                      Its coins are made up, so it can never be broadcast; a real round&apos;s would
                      be, by any party.
                    </p>
                    <details className="lab-code">
                      <summary>The signed transaction</summary>
                      <pre>{finished.hex}</pre>
                    </details>
                  </>
                ) : reading.problems.length ? (
                  <>
                    <strong>This closing can never be valid</strong>
                    <ul className="lab-log">
                      {reading.problems.map((p) => (
                        <li key={p.text} className="refused" data-problem={p.kind}>
                          {p.text}
                        </li>
                      ))}
                    </ul>
                    <p>
                      Every signature made before covered the coin now left out, so none of them
                      holds. The round builds a new closing without it, and everyone signs that one
                      again.
                    </p>
                  </>
                ) : (
                  <>
                    <strong>Not valid yet</strong>
                    <p>
                      {(() => {
                        const short = reading.inputs.filter((x) => !x.ready.length).length;
                        return `${short === 1 ? "One coin is" : `${num(short)} coins are`} still short of signatures, so the closing moves nothing.`;
                      })()}
                    </p>
                  </>
                )}
              </div>
            </div>
          ) : null}
          {busy && busy !== "Finding the coins..." && busy !== "Building the closing..." ? (
            <p className="muted">{busy}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
