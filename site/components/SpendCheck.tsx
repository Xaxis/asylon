"use client";

import { type ChangeEvent, useEffect, useState } from "react";
import { type Choice, DescriptorChoice, firstChoice } from "@/components/DescriptorChoice";
import { TableScroll } from "@/components/TableScroll";
import type { InputRead, Place, Reading } from "@/lib/check";
import { type Built, builtContracts } from "@/lib/lab/chains";
import { fromLink } from "@/lib/terms-link";
import type { Lock } from "@/lib/watch";

type Libs = {
  check: typeof import("@/lib/check");
  lab: typeof import("@/lib/lab/contract");
  watch: typeof import("@/lib/watch");
};
type Result = {
  reading: Reading;
  /** How many contracts it was read against. */
  contracts: number;
  hash: string;
  text: string;
  cap: number;
  label: (key: string) => string;
  /** What it read. A reading of anything else is not shown: a verdict must never outlive its input. */
  of: { terms: string; psbt: string; choice: Choice };
};

/** The made-up coin a lab sample spends, what it pays, its fee and the terms' cap. */
const SAMPLE = { value: 100_000, pay: 40_000, fee: 500, cap: 1_000 };

const num = (n: number) => n.toLocaleString("en-US");
const sats = (n: number) => `${num(n)} sats`;
const listed = (xs: string[], last = "and") =>
  xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} ${last} ${xs.at(-1)}`;

function lockText(l: Lock): string {
  switch (l.kind) {
    case "older":
      return `waits until the coin has sat ${num(l.blocks)} block${l.blocks === 1 ? "" : "s"}`;
    case "older-time":
      return `waits until the coin has sat ${num(Math.round(l.seconds / 3600))} hours`;
    case "after":
      return `not before block ${num(l.height)}`;
    case "after-time":
      return `not before ${new Date(l.unix * 1000).toISOString().slice(0, 10)}`;
  }
}

function placeText(p: Place): string {
  if (p.index === undefined) return "its address";
  if (p.change === undefined) return `address ${num(p.index)}`;
  return `${p.change === 1 ? "change" : "receive"} address ${num(p.index)}`;
}

/** Whose a coin or change is: the contract's, or with several, which one by its line. */
const holderText = (contract: number, place: Place, several: boolean) =>
  several
    ? `Contract ${num(contract + 1)}, ${placeText(place)}`
    : `The contract's, ${placeText(place)}`;

/** Where an input stands: ready to spend, short of signatures, or unable to spend at all. */
function readiness(x: InputRead, label: (k: string) => string, several: boolean): string {
  if (x.finalized)
    return "Already finalized: its signatures are in the witness, which this page does not read.";
  if (x.contract === null)
    return several ? "Not a coin of these contracts." : "Not the contract's coin.";
  if (x.ready.length) return "Ready: every signature one path needs is here.";
  if (!x.open.length) return "No path can spend it with the locks this transaction sets.";
  const s = x.short;
  if (!s) return "";
  const from = listed(s.from.map(label), "or");
  return s.count === 1
    ? `Needs one more signature, from ${from}.`
    : `Needs ${num(s.count)} more signatures, from ${from}.`;
}

/**
 * Checks a spend before anyone signs it: a PSBT read against the contract it spends and the terms its
 * resolution adopted. Everything runs in this browser; nothing is sent anywhere.
 */
export function SpendCheck({ names }: { names: Record<string, string> }) {
  const [libs, setLibs] = useState<Libs | null>(null);
  const [built, setBuilt] = useState<Record<string, Built>>({});
  const [choice, setChoice] = useState<Choice>(firstChoice({}));
  const [terms, setTerms] = useState("");
  /** The proposal a link said the terms are from, until they are edited. */
  const [from, setFrom] = useState<number | null>(null);
  const [psbt, setPsbt] = useState("");
  const [payee, setPayee] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([import("@/lib/check"), import("@/lib/lab/contract"), import("@/lib/watch")]).then(
      ([check, lab, watch]) => setLibs({ check, lab, watch }),
      (e) => setError(`The checker could not load: ${e}`),
    );
    const b = builtContracts();
    setBuilt(b);
    setChoice(firstChoice(b));
    // A decision's terms arrive in the link's fragment, which no server ever sees.
    const link = fromLink(window.location.hash);
    if (link) {
      setTerms(link.terms);
      setFrom(link.proposal);
      if (link.descriptors && link.psbt) {
        setChoice({ source: "paste", labKey: "", text: link.descriptors });
        setPsbt(link.psbt);
      }
    }
  }, []);

  const contract = choice.source === "lab" ? built[choice.labKey] : undefined;
  // A new contract gets a new stand-in payee.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset only when the contract changes
  useEffect(() => setPayee(null), [contract?.address]);

  /** The descriptors chosen, and how to name their keys; or why they cannot be read. */
  const descriptors = (): { descriptors: string[]; label?: (k: string) => string } | string => {
    if (!libs) return "Loading...";
    if (contract) {
      const by = new Map(
        contract.keys.flatMap((k) => [[k.pub, k.name] as const, [k.pub.slice(2), k.name] as const]),
      );
      return {
        descriptors: [contract.descriptor],
        label: (k) => by.get(k) ?? `key ${k.slice(0, 8)}`,
      };
    }
    if (choice.source === "lab") return "Choose a contract you built in the lab.";
    const lines = choice.text
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return libs.watch.refusal("") ?? "Paste a descriptor first.";
    const out: string[] = [];
    for (const [i, line] of lines.entries()) {
      const at = lines.length > 1 ? `Line ${i + 1}: ` : "";
      const refused = libs.watch.refusal(line);
      if (refused) return `${at}${refused}`;
      const d = libs.watch.withoutChecksum(line);
      try {
        libs.watch.addressAt(
          d,
          libs.watch.isMultipath(d) ? 0 : undefined,
          libs.watch.isRanged(d) ? 0 : undefined,
        );
      } catch (e) {
        return `${at}This page could not read that descriptor: ${e instanceof Error ? e.message : e}`;
      }
      out.push(d);
    }
    return { descriptors: out };
  };

  const run = async (termsText: string, psbtText: string) => {
    if (!libs) return;
    // An earlier verdict goes first, so a refusal below never sits under a "matches".
    setResult(null);
    const d = descriptors();
    if (typeof d === "string") return setError(d);
    const t = libs.check.readTerms(termsText);
    if (!t.ok) return setError(t.error);
    let p: ReturnType<Libs["check"]["readPsbt"]>;
    try {
      p = libs.check.readPsbt(psbtText);
    } catch (e) {
      return setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(true);
    setError(null);
    try {
      const reading = await libs.check.readSpend({
        descriptors: d.descriptors,
        psbt: p,
        terms: t.terms,
        label: d.label,
      });
      const prints = reading.fingerprints;
      const label =
        d.label ?? ((k: string) => (prints[k] ? `key ${prints[k]}` : `key ${k.slice(0, 8)}`));
      setResult({
        reading,
        contracts: d.descriptors.length,
        hash: t.hash,
        text: t.text,
        cap: t.terms.feeMax,
        label,
        of: { terms: termsText, psbt: psbtText, choice },
      });
    } catch (e) {
      setResult(null);
      setError(`This page could not read that spend: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  };

  /** Fills both fields with a sample spend of the lab contract, and checks it. */
  const sample = (kind: "matching" | "signed" | "swapped") => {
    if (!libs || !contract) return;
    const { lab } = libs;
    const to = payee ?? lab.testAddress(contract.network);
    setPayee(to);
    const all = lab.paths(contract.miniscript);
    const path = all.find((p) => p.older === undefined && p.after === undefined) ?? all[0];
    if (!path) return setError("This contract has no path the lab can spend by.");
    const termsText = `Pay ${num(SAMPLE.pay)} sats to ${to}\nFee at most ${num(SAMPLE.cap)} sats`;
    const psbtText = lab.sampleSpend({
      contract,
      path,
      value: SAMPLE.value,
      pays: [
        { address: kind === "swapped" ? lab.testAddress(contract.network) : to, sats: SAMPLE.pay },
      ],
      fee: SAMPLE.fee,
      sign: kind === "signed" ? path.signers.slice(0, Math.max(1, path.signers.length - 1)) : [],
    });
    setTerms(termsText);
    setFrom(null);
    setPsbt(psbtText);
    run(termsText, psbtText);
  };

  const open = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !libs) return;
    try {
      setPsbt(libs.check.readPsbt(new Uint8Array(await file.arrayBuffer())).toBase64());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  // Only a reading of what the fields hold now: an edit to the contract, the terms or the PSBT
  // takes the verdict away until the spend is checked again.
  const fresh =
    result && result.of.terms === terms && result.of.psbt === psbt && result.of.choice === choice
      ? result
      : null;
  const stale = result !== null && fresh === null;
  const r = fresh?.reading;
  const label = fresh?.label ?? ((k: string) => k);
  const several = (fresh?.contracts ?? 1) > 1;
  const signers = r
    ? [
        ...new Set(r.inputs.flatMap((x) => x.sigs.filter((s) => s.valid).map((s) => label(s.key)))),
      ].sort()
    : [];

  return (
    <div className="stack" data-check-page="">
      <div className="card lab-step">
        <p className="eyebrow">Step 1</p>
        <h3>The contract it spends</h3>
        <DescriptorChoice built={built} names={names} choice={choice} onChange={setChoice} several>
          <p className="muted">
            Test networks only. A spend of several contracts, such as an escrow round&apos;s
            closing, takes each one&apos;s descriptor on its own line. A descriptor with many
            addresses is searched by the paths the PSBT gives, then through its first{" "}
            {libs ? libs.check.SEARCH : 100} addresses on each chain.
          </p>
        </DescriptorChoice>
      </div>

      <div className="card lab-step">
        <p className="eyebrow">Step 2</p>
        <h3>What the resolution allows</h3>
        <label className="field">
          <span>The terms, one per line</span>
          <textarea
            name="terms"
            rows={4}
            spellCheck={false}
            autoComplete="off"
            className="watch-descriptor"
            value={terms}
            onChange={(e) => {
              setTerms(e.target.value);
              setFrom(null);
            }}
            placeholder={"Pay 40,000 sats to tb1q...\nFee at most 1,000 sats"}
          />
        </label>
        {from ? (
          <p data-from-proposal={from}>
            These terms came with a link from{" "}
            <a href={`/ledger/decisions/${from}`}>proposal {from}</a>. A link can say anything: the
            proposal&apos;s public record names its terms&apos; SHA-256, and the reading below shows
            these terms&apos; hash. Only if the two match are these the terms the circle adopted.
          </p>
        ) : null}
        <p className="muted">
          A line for each payment the resolution adopted, and the most the fee may be. Anything else
          the spend does, other than returning change to the contract, is flagged.
        </p>
      </div>

      <div className="card lab-step">
        <p className="eyebrow">Step 3</p>
        <h3>The spend to check</h3>
        <label className="field">
          <span>PSBT, in base64 or hex</span>
          <textarea
            name="psbt"
            rows={5}
            spellCheck={false}
            autoComplete="off"
            className="watch-descriptor"
            value={psbt}
            onChange={(e) => setPsbt(e.target.value)}
            placeholder="cHNidP8B..."
          />
        </label>
        <label className="field">
          <span>Or open a PSBT file</span>
          <input
            type="file"
            accept=".psbt,.txt,application/octet-stream,text/plain"
            onChange={open}
          />
        </label>
        {contract ? (
          <div className="stack">
            <p className="muted">
              No PSBT to hand? Make a sample from this contract: a made-up coin of{" "}
              {sats(SAMPLE.value)} paying {sats(SAMPLE.pay)}, with terms to match. It can be read
              but never broadcast.
            </p>
            <div className="lab-controls">
              <button
                type="button"
                className="btn quiet"
                onClick={() => sample("matching")}
                disabled={!libs || busy}
              >
                As the terms say
              </button>
              <button
                type="button"
                className="btn quiet"
                onClick={() => sample("signed")}
                disabled={!libs || busy}
              >
                Partly signed
              </button>
              <button
                type="button"
                className="btn quiet"
                onClick={() => sample("swapped")}
                disabled={!libs || busy}
              >
                With the payee swapped
              </button>
            </div>
          </div>
        ) : null}
        <div>
          <button
            type="button"
            className="btn"
            onClick={() => run(terms, psbt)}
            disabled={!libs || busy}
          >
            {!libs ? "Loading..." : busy ? "Checking..." : "Check it"}
          </button>
        </div>
        {error ? (
          <p className="lab-error" role="alert">
            {error}
          </p>
        ) : null}
        {stale && !busy ? (
          <p className="muted" data-stale="">
            The contract, the terms or the spend changed since the last check: check it again for a
            verdict.
          </p>
        ) : null}
      </div>

      {r && fresh ? (
        <div className="card lab-step" data-check="" data-txid={r.txid}>
          <p className="eyebrow">Step 4</p>
          <h3>What it does</h3>
          <div
            className="check-verdict"
            data-verdict={r.problems.length ? "differs" : "matches"}
            role="status"
          >
            {r.problems.length ? (
              <>
                <strong>
                  It differs from the terms in{" "}
                  {r.problems.length === 1 ? "one way" : `${num(r.problems.length)} ways`}
                </strong>
                <ul className="lab-log">
                  {r.problems.map((p) => (
                    <li key={p.text} className="refused" data-problem={p.kind}>
                      {p.text}
                    </li>
                  ))}
                </ul>
                <p>
                  Do not sign it. Ask whoever built it why, and check the corrected spend again.
                </p>
              </>
            ) : (
              <>
                <strong>It does what the terms say</strong>
                <p>
                  Every output is a payment the terms name or change back to{" "}
                  {several ? "one of the contracts" : "the contract"}, and the fee is within the
                  cap. Check the same addresses and amounts on each signing device&apos;s own screen
                  before signing.
                </p>
              </>
            )}
          </div>

          <h4>Where the coins go</h4>
          <TableScroll label="Where the coins go">
            <table className="data check-table">
              <caption className="sr-only">The spend&apos;s outputs</caption>
              <thead>
                <tr>
                  <th scope="col">Output</th>
                  <th scope="col">To</th>
                  <th scope="col">Amount</th>
                  <th scope="col">What it is</th>
                </tr>
              </thead>
              <tbody>
                {r.outputs.map((o, j) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: outputs are numbered by position and never reorder
                  <tr key={`${j}:${o.address}`} data-role={o.role.kind}>
                    <td>{j + 1}</td>
                    <td>
                      <code>{o.address ?? "a script with no address"}</code>
                    </td>
                    <td className="num">{sats(o.value)}</td>
                    <td>
                      {o.role.kind === "pay"
                        ? `Payment, line ${o.role.line} of the terms`
                        : o.role.kind === "change"
                          ? several
                            ? `Change, back to contract ${num(o.role.contract + 1)} (${placeText(o.role.place)})`
                            : `Change, back to the contract (${placeText(o.role.place)})`
                          : "Not in the terms"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
          <p data-fee={r.fee ?? undefined}>
            {r.fee === null
              ? "The fee cannot be known: an input does not say what its coin is worth."
              : `Fee: ${sats(r.fee)}, against a cap of ${sats(fresh.cap)}.`}
            {r.absolute ? ` The transaction is ${lockText(r.absolute)}.` : ""}
          </p>

          <h4>What it spends</h4>
          <TableScroll label="What it spends">
            <table className="data check-table">
              <caption className="sr-only">The coins the spend uses</caption>
              <thead>
                <tr>
                  <th scope="col">Input</th>
                  <th scope="col">Coin</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Whose</th>
                  <th scope="col">Signatures</th>
                </tr>
              </thead>
              <tbody>
                {r.inputs.map((x, i) => (
                  <tr key={`${x.txid}:${x.vout}`}>
                    <td>{i + 1}</td>
                    <td className="check-coin">
                      <code>
                        {x.txid.slice(0, 12)}...:{x.vout}
                      </code>
                    </td>
                    <td className="num">{x.value === null ? "not stated" : sats(x.value)}</td>
                    <td>
                      {x.contract !== null && x.place
                        ? holderText(x.contract, x.place, several)
                        : several
                          ? "None of these contracts'"
                          : "Not the contract's"}
                      {x.relative ? `; this spend ${lockText(x.relative)}` : ""}
                    </td>
                    <td data-ready={x.ready.length ? "yes" : "no"}>
                      {x.sigs.length
                        ? `${listed(x.sigs.map((s) => `${label(s.key)}${s.valid ? "" : " (does not hold)"}`).sort())}. `
                        : "None yet. "}
                      {readiness(x, label, several)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
          <p className="muted">
            Each coin&apos;s amount is as the PSBT states it: this page asks no server. A PSBT that
            includes the whole transaction a coin came from lets that amount be checked against the
            coin&apos;s id, and{" "}
            {r.inputs.every((x) => x.stated === "transaction")
              ? "this one does for every input."
              : "this one does not for every input, so let a signing device check it too."}
          </p>

          <h4>For the spend dossier</h4>
          <dl className="check-dossier">
            <div>
              <dt>Terms, SHA-256</dt>
              <dd>
                <code data-terms-hash="">{fresh.hash}</code>
              </dd>
            </div>
            <div>
              <dt>Transaction id</dt>
              <dd>
                <code>{r.txid}</code>
              </dd>
            </div>
            <div>
              <dt>Signed so far by</dt>
              <dd>{signers.length ? listed(signers) : "nobody yet"}</dd>
            </div>
          </dl>
          <details className="lab-code">
            <summary>The terms exactly as hashed</summary>
            <pre>{fresh.text}</pre>
          </details>
        </div>
      ) : null}
    </div>
  );
}
