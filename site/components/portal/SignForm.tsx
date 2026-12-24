"use client";

import { useMemo, useState } from "react";
import type { ActionState } from "@/lib/action";
import { signatureStatement } from "@/lib/register";
import { CopyButton } from "./CopyButton";
import { useKeptForm } from "./useKeptForm";

export function SignForm({
  action,
  doc,
  memberId,
  defaultName,
  at,
  keys,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  doc: { id: string; version: number; title: string; sha256: string };
  memberId: string;
  defaultName: string;
  at: string;
  keys: string[];
}) {
  const { state, pending, form } = useKeptForm(action, { clear: false });
  const [name, setName] = useState(defaultName);
  const [address, setAddress] = useState("");
  const statement = useMemo(
    () => signatureStatement({ ...doc, name: name.trim(), memberId, at }),
    [doc, name, memberId, at],
  );
  return (
    <form {...form} className="panel stack" id="sign">
      <h2>Sign</h2>
      <input type="hidden" name="doc_id" value={doc.id} />
      <input type="hidden" name="doc_version" value={doc.version} />
      <input type="hidden" name="doc_sha256" value={doc.sha256} />
      <input type="hidden" name="at" value={at} />
      <label className="field">
        <span>Your full name</span>
        <input
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          minLength={2}
          maxLength={120}
          autoComplete="name"
        />
      </label>
      <div className="stack" style={{ "--stack": "0.4rem" } as React.CSSProperties}>
        <p className="label" style={{ margin: 0 }}>
          The statement you are signing
        </p>
        <pre className="statement">{statement}</pre>
      </div>
      {keys.length ? (
        <details className="key-sign">
          <summary>Also sign with a Bitcoin key (optional)</summary>
          <div className="stack" style={{ marginTop: "1rem" }}>
            <ol className="muted" style={{ margin: 0, paddingLeft: "1.2rem", fontSize: "0.9rem" }}>
              <li>Copy the statement above exactly.</li>
              <li>
                In your wallet, use Sign Message with the address below (Sparrow, Electrum, Bitcoin
                Core and most hardware wallets can).
              </li>
              <li>Paste the signature here.</li>
            </ol>
            <div>
              <CopyButton text={statement} label="Copy statement" />
            </div>
            <label className="field">
              <span>Address</span>
              <select
                name="key_address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              >
                <option value="">Choose a proven key</option>
                {keys.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Signature (base64)</span>
              <textarea name="key_signature" rows={3} className="mono-break" spellCheck={false} />
            </label>
          </div>
        </details>
      ) : null}
      <label className="check">
        <input type="checkbox" name="agree" required />
        <span>
          I have read &ldquo;{doc.title}&rdquo;, version {doc.version}, and I agree to it.
        </span>
      </label>
      <p className="hint" style={{ margin: 0 }}>
        A signature stays on the ledger once made: it records what you agreed to, and when.
      </p>
      <div className="form-foot">
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Signing…" : "Sign"}
        </button>
        {state && !state.ok ? (
          <p key={state.at} role="alert" className="form-error">
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
