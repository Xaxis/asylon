"use client";

import { useState } from "react";
import type { ActionState } from "@/lib/action";
import { keyChallenge } from "@/lib/register";
import { CopyButton } from "./CopyButton";
import { useKeptForm } from "./useKeptForm";

export function KeyProof({
  action,
  memberId,
  day,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  memberId: string;
  day: string;
}) {
  // An accepted proof starts a fresh form through the key below, its own state included.
  const { state, pending, form } = useKeptForm(action, { clear: false });
  const [address, setAddress] = useState("");
  const message = keyChallenge(memberId, address.trim() || "<your address>", day);
  return (
    <form {...form} className="panel stack" key={state?.ok ? state.at : "form"}>
      <h2>Prove a key</h2>
      <ol className="steps">
        <li>
          <span className="mark">1</span>
          <label className="field" style={{ margin: 0 }}>
            <span>A Bitcoin address you control</span>
            <input
              name="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="bc1q…"
              spellCheck={false}
              autoComplete="off"
              className="mono-break"
              required
            />
            <span className="hint">
              Native segwit (bc1q), taproot (bc1p), nested segwit (3…) or legacy (1…). A fresh
              receive address is best.
            </span>
          </label>
        </li>
        <li>
          <span className="mark">2</span>
          <div className="stack" style={{ "--stack": "0.5rem" } as React.CSSProperties}>
            <p>In your wallet, choose Sign Message, pick that address, and sign exactly this:</p>
            <pre className="statement">{message}</pre>
            <div>
              <CopyButton text={message} label="Copy message" />
            </div>
          </div>
        </li>
        <li>
          <span className="mark">3</span>
          <div className="stack" style={{ "--stack": "0.75rem" } as React.CSSProperties}>
            <label className="field" style={{ margin: 0 }}>
              <span>The signature it gives you</span>
              <textarea
                name="signature"
                rows={3}
                className="mono-break"
                spellCheck={false}
                required
              />
            </label>
            <label className="field" style={{ margin: 0 }}>
              <span>A label, for you (optional)</span>
              <input name="label" maxLength={60} placeholder="Hardware wallet" />
            </label>
          </div>
        </li>
      </ol>
      <div className="form-foot">
        <button type="submit" className="btn" disabled={pending}>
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
  );
}
