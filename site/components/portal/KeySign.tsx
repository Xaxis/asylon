"use client";

import { CopyButton } from "./CopyButton";

/**
 * The optional key part of a form whose text the server rebuilds (a ballot, a pledge): what a
 * signature adds, the steps, the text as the form now stands, the key and the signature. The text
 * follows the form, so the parent builds it and keeps the chosen address (its button says
 * "signed"). Give it `key` = the page's salt or nonce, so a new one starts the part over.
 */
export function KeySign({
  keys,
  address,
  onAddress,
  statement,
  explain,
  empty,
  first,
  last,
  none,
  hint,
}: {
  /** The member's proven keys, not revoked. */
  keys: string[];
  address: string;
  onAddress: (address: string) => void;
  /** The text to sign, or null while the form holds nothing to sign. */
  statement: string | null;
  /** What a signature adds on this form. */
  explain: React.ReactNode;
  /** Said in place of the text while there is none. */
  empty: string;
  /** The first step: fill in the form, since the text follows it. */
  first: string;
  /** The last step, after pasting the signature. */
  last: string;
  /** The key list's first choice: no key. */
  none: string;
  hint: React.ReactNode;
}) {
  return (
    <details className="key-sign panel" data-key-sign="">
      <summary>Also sign it with a Bitcoin key (optional)</summary>
      <div className="stack" style={{ marginTop: "1rem" }}>
        <p className="muted" style={{ margin: 0 }}>
          {explain}
        </p>
        {statement ? (
          <>
            <ol className="muted" style={{ margin: 0, paddingLeft: "1.2rem", fontSize: "0.9rem" }}>
              <li>{first}</li>
              <li>
                Copy the text exactly, and in your wallet use Sign Message with the key you choose
                below.
              </li>
              <li>Paste the signature here, then {last}.</li>
            </ol>
            <pre className="statement">{statement}</pre>
            <div>
              <CopyButton text={statement} label="Copy the text" />
            </div>
          </>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            {empty}
          </p>
        )}
        <label className="field">
          <span>Key</span>
          <select name="key_address" value={address} onChange={(e) => onAddress(e.target.value)}>
            <option value="">{none}</option>
            {keys.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Signature (base64)</span>
          <textarea
            name="key_signature"
            rows={3}
            className="mono-break"
            spellCheck={false}
            disabled={!address}
          />
        </label>
        <p className="hint" style={{ margin: 0 }}>
          {hint}
        </p>
      </div>
    </details>
  );
}
