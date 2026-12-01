"use client";

import { canonical } from "@asylon/model/canonical";
import { useState } from "react";

/**
 * Checks a ledger receipt in the browser, with the browser's own SHA-256: nothing is sent anywhere.
 * The rules are model/src/merkle.ts's (the same as scripts/verify-receipt.ts).
 */

interface Step {
  label: string;
  ok: boolean | null;
  detail: string;
}

const hex = (b: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const bytes = (h: string) =>
  new Uint8Array((h.match(/../g) ?? []).map((x) => Number.parseInt(x, 16)));
const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const sha = async (b: Uint8Array) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", b as Uint8Array<ArrayBuffer>));

/** The OpenTimestamps detached-file header, then version 1 and the SHA-256 op. */
const OTS_MAGIC = "004f70656e54696d657374616d7073000050726f6f6600bf89e2e884e89294";

async function check(text: string): Promise<{ steps: Step[]; summary: string; ok: boolean }> {
  const steps: Step[] = [];
  let r: Record<string, unknown>;
  try {
    r = JSON.parse(text);
  } catch {
    return { steps, summary: "That is not a receipt: it isn't valid JSON.", ok: false };
  }
  if (r.format !== "asylon-receipt/1" || typeof r.leaf !== "string" || typeof r.salt !== "string")
    return { steps, summary: "That is not an Asylon receipt.", ok: false };

  const enc = new TextEncoder();
  const leaf = hex(
    await sha(concat(new Uint8Array([0]), enc.encode(`${canonical(r.record)}\n${r.salt}`))),
  );
  steps.push({
    label: "The record and its salt give the leaf",
    ok: leaf === r.leaf,
    detail: leaf === r.leaf ? `leaf ${leaf}` : `computed ${leaf}, receipt says ${String(r.leaf)}`,
  });

  if (!r.batch || typeof r.tree_root !== "string" || typeof r.root !== "string") {
    steps.push({
      label: "Sealed into a batch",
      ok: null,
      detail: "Not yet. Batches are sealed every night; download the receipt again tomorrow.",
    });
    return {
      steps,
      summary: "So far so good: the entry is not sealed yet.",
      ok: steps.every((s) => s.ok !== false),
    };
  }

  let h = bytes(r.leaf);
  const proof = (r.proof ?? []) as { side: string; hash: string }[];
  for (const step of proof) {
    const sib = bytes(step.hash);
    h = await sha(concat(new Uint8Array([1]), ...(step.side === "right" ? [h, sib] : [sib, h])));
  }
  const tree = hex(h);
  steps.push({
    label: `${proof.length} step${proof.length === 1 ? "" : "s"} up the Merkle tree give the batch's tree root`,
    ok: tree === r.tree_root,
    detail:
      tree === r.tree_root ? `tree root ${tree}` : `computed ${tree}, receipt says ${r.tree_root}`,
  });

  const prev = typeof r.prev_root === "string" ? bytes(r.prev_root) : new Uint8Array(32);
  const root = hex(await sha(concat(new Uint8Array([2]), prev, bytes(r.tree_root))));
  steps.push({
    label: "Chained to the batch before it, that gives the anchored root",
    ok: root === r.root,
    detail:
      root === r.root
        ? `root ${root}${r.prev_root ? `, after ${String(r.prev_root).slice(0, 16)}…` : ", the first batch"}`
        : `computed ${root}, receipt says ${r.root}`,
  });

  if (typeof r.ots === "string") {
    const file = Uint8Array.from(atob(r.ots), (c) => c.charCodeAt(0));
    const head = hex(file.slice(0, 31));
    const digest = hex(file.slice(33, 65));
    const fits = head === OTS_MAGIC && file[31] === 1 && file[32] === 0x08 && digest === r.root;
    steps.push({
      label: "The OpenTimestamps proof is for that root",
      ok: fits,
      detail: fits ? "The proof commits to the anchored root." : "The proof is for something else.",
    });
  }
  const ok = steps.every((s) => s.ok !== false);
  const height = typeof r.anchored_height === "number" ? r.anchored_height : null;
  return {
    steps,
    ok,
    summary: ok
      ? height
        ? `The receipt holds together. Asylon reports the batch in Bitcoin block ${height.toLocaleString("en-US")}; confirm that yourself with the proof below.`
        : "The receipt holds together. Its proof is waiting on the calendars for a Bitcoin block, which usually takes a few hours."
      : "The receipt does not hold together. Something in it was changed, or it is not from this ledger.",
  };
}

export function ReceiptCheck() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof check>> | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(t: string) {
    setBusy(true);
    try {
      setResult(await check(t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="receipt-check panel">
      <div className="field">
        <label htmlFor="receipt-file">Receipt file</label>
        <input
          id="receipt-file"
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const t = await f.text();
            setText(t);
            await run(t);
          }}
        />
      </div>
      <div className="field">
        <label htmlFor="receipt-text">Or paste it</label>
        <textarea
          id="receipt-text"
          rows={6}
          spellCheck={false}
          className="mono"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='{"format": "asylon-receipt/1", ...}'
        />
      </div>
      <div className="form-foot">
        <button
          type="button"
          className="btn"
          disabled={busy || !text.trim()}
          onClick={() => run(text)}
        >
          {busy ? "Checking…" : "Check receipt"}
        </button>
      </div>
      {result ? (
        <div className="receipt-result" role="status" aria-live="polite">
          <p className={result.ok ? "form-ok" : "form-error"}>{result.summary}</p>
          {result.steps.length ? (
            <ol className="check-steps">
              {result.steps.map((s) => (
                <li key={s.label} data-ok={s.ok === null ? "wait" : s.ok ? "yes" : "no"}>
                  <span className="check-mark" aria-hidden="true">
                    {s.ok === null ? "…" : s.ok ? "✓" : "✕"}
                  </span>
                  <span>
                    <strong>{s.label}</strong>
                    <span className="sr-only">
                      {s.ok === null ? " (waiting)" : s.ok ? " (passed)" : " (failed)"}
                    </span>
                    <span className="mono-break check-detail">{s.detail}</span>
                  </span>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
