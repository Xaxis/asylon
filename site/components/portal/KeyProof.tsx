"use client";

import { useActionState, useEffect, useState } from "react";
import type { DraftState } from "@/app/(portal)/members/keys/actions";
import type { ActionState } from "@/lib/action";
import { CopyButton } from "./CopyButton";
import { useKeptForm } from "./useKeptForm";

export function KeyProof({
  prepare,
  prove,
  minutes,
  resume = null,
}: {
  prepare: (prev: DraftState, data: FormData) => Promise<DraftState>;
  prove: (prev: ActionState, data: FormData) => Promise<ActionState>;
  /** How long a message stays signable. */
  minutes: number;
  /** The member's newest message still signable, shown again after a reload. */
  resume?: DraftState;
}) {
  const [draft, prepareAction, preparing] = useActionState(prepare, resume);
  const { state, pending, form } = useKeptForm(prove, { clear: false });
  // A proof uses its message up: once one is accepted after the message was made, both forms start
  // over, through the key below, and stay that way until the next acceptance.
  const [round, setRound] = useState<number | "form">("form");
  useEffect(() => {
    if (state?.ok && state.at) setRound(state.at);
  }, [state]);
  const used = Boolean(state?.ok && draft && (state.at ?? 0) > draft.at);
  const live = draft?.ok && !used ? draft : null;
  return (
    <section className="panel stack" aria-labelledby="prove">
      <h2 id="prove">Prove a key</h2>
      <p className="muted" style={{ margin: 0 }}>
        You need a wallet that can sign a message: Sparrow, Electrum, Bitcoin Core and most hardware
        wallets can; many phone and exchange wallets cannot.
      </p>
      <ol className="steps">
        <li>
          <span className="mark">1</span>
          <form
            key={round}
            action={prepareAction}
            className="stack"
            style={{ "--stack": "0.5rem" } as React.CSSProperties}
          >
            <label className="field" style={{ margin: 0 }}>
              <span>A Bitcoin address you control</span>
              <input
                name="address"
                placeholder="bc1q…"
                spellCheck={false}
                autoComplete="off"
                className="mono-break"
                required
              />
              <span className="hint">
                Native segwit (bc1q), one key. Keep it for signing: a fresh address you never use
                for funds.
              </span>
            </label>
            <div className="form-foot">
              <button type="submit" className="btn quiet" disabled={preparing}>
                {preparing ? "Writing…" : "Get the message"}
              </button>
              {draft && !draft.ok ? (
                <p key={draft.at} role="alert" className="form-error">
                  {draft.message}
                </p>
              ) : null}
            </div>
          </form>
        </li>
        <li>
          <span className="mark">2</span>
          {live ? (
            <div className="stack" style={{ "--stack": "0.5rem" } as React.CSSProperties}>
              <p>In your wallet, choose Sign Message, pick that address, and sign exactly this:</p>
              <pre className="statement">{live.text}</pre>
              <div>
                <CopyButton text={live.text} label="Copy message" />
              </div>
              <p className="hint">
                It is an OC Attest attestation, a standard anyone can check offline. It names this
                site and a random reference, never your name or email. It works once, within{" "}
                {minutes} minutes.
              </p>
            </div>
          ) : (
            <p className="muted">The message to sign appears here once you enter your address.</p>
          )}
        </li>
        <li>
          <span className="mark">3</span>
          <form
            key={round}
            {...form}
            className="stack"
            style={{ "--stack": "0.75rem" } as React.CSSProperties}
          >
            <input type="hidden" name="attestation" value={live?.id ?? ""} />
            <label className="field" style={{ margin: 0 }}>
              <span>The signature it gives you</span>
              <textarea
                name="signature"
                rows={3}
                className="mono-break"
                spellCheck={false}
                required
                disabled={!live}
              />
            </label>
            <label className="field" style={{ margin: 0 }}>
              <span>A label, for you (optional)</span>
              <input name="label" maxLength={60} placeholder="Hardware wallet" disabled={!live} />
            </label>
            <div className="form-foot">
              <button type="submit" className="btn" disabled={pending || !live}>
                {pending ? "Checking…" : "Prove this key"}
              </button>
              {state ? (
                <p
                  key={state.at}
                  role={state.ok ? "status" : "alert"}
                  className={state.ok ? "form-ok" : "form-error"}
                >
                  {state.message}
                </p>
              ) : null}
            </div>
          </form>
        </li>
      </ol>
    </section>
  );
}
