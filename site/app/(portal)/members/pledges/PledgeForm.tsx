"use client";

import { useEffect, useMemo, useState } from "react";
import { KeySign } from "@/components/portal/KeySign";
import { useKeptForm } from "@/components/portal/useKeptForm";
import type { ActionState } from "@/lib/action";
import { isPledgeWhat, PLEDGE_KINDS, type PledgeWhat, pledgeStatement } from "@/lib/pledges";

/**
 * The new pledge form. Works without JavaScript (the action runs and the page renders again). A
 * member with a proven key may also sign the pledge: the text to sign follows the form as it is
 * filled in, and carries the nonce the page was given.
 */
export function PledgeForm({
  action,
  keys,
  origin,
  nonce,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  /** The member's proven keys, not revoked. */
  keys: string[];
  /** The site's origin, which the signed text names. */
  origin: string;
  /** A fresh nonce for this page, used only if the pledge is signed. */
  nonce: string;
}) {
  const { state, pending, form } = useKeptForm(action, { clear: false });
  const [what, setWhat] = useState<PledgeWhat>("capital_usd");
  const [amount, setAmount] = useState("");
  const [condition, setCondition] = useState("");
  const [address, setAddress] = useState("");
  // A recorded pledge gives the page a new nonce, so a signature made before cannot sign the next
  // one: the key part starts over (it is keyed on the nonce too).
  const [nonceSeen, setNonceSeen] = useState(nonce);
  if (nonce !== nonceSeen) {
    setNonceSeen(nonce);
    setAddress("");
  }
  // Once the server records it, the form starts empty for the next.
  useEffect(() => {
    if (state?.ok) {
      setWhat("capital_usd");
      setAmount("");
      setCondition("");
    }
  }, [state]);
  const statement = useMemo(() => {
    const n = Number(amount);
    if (!amount.trim() || !Number.isFinite(n) || n <= 0 || n > 1e9) return null;
    return pledgeStatement({ origin, what, amount: n, condition, nonce });
  }, [origin, what, amount, condition, nonce]);
  return (
    <form {...form} className="panel stack" data-form="pledge">
      <h2>New pledge</h2>
      <input type="hidden" name="nonce" value={nonce} />
      <div className="fields">
        <label className="field">
          <span>What</span>
          <select
            name="what"
            value={what}
            onChange={(e) => isPledgeWhat(e.target.value) && setWhat(e.target.value)}
          >
            {Object.entries(PLEDGE_KINDS).map(([id, k]) => (
              <option key={id} value={id}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Amount</span>
          <input
            name="amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
      </div>
      <label className="field">
        <span>Conditions (optional)</span>
        <textarea
          name="condition"
          rows={2}
          maxLength={1000}
          value={condition}
          onChange={(e) => setCondition(e.target.value)}
          placeholder="If at least 20 households commit, and the site is within a day's drive of family."
        />
      </label>
      {keys.length ? (
        <KeySign
          key={nonce}
          keys={keys}
          address={address}
          onAddress={setAddress}
          statement={statement}
          explain={
            <>
              A signature by one of your proven keys makes this pledge your own statement, not only
              our record of it: with your receipt, anyone can check that your key signed exactly
              this amount and these conditions, and that the ledger sealed it by a Bitcoin block. It
              binds you no more than a pledge without one, and you can still withdraw it. We keep
              the key&apos;s address, the signature and the text with the pledge and in your own
              ledger record.
            </>
          }
          empty="Enter an amount and the text to sign appears here."
          first="Fill in the pledge above first: the text follows it."
          last="record it"
          none="None: record it without a key"
          hint="The text says the pledge binds no one and that you can withdraw it, so a signed pledge can never be read as a promise to pay. Withdrawing it later is recorded on the ledger beside it."
        />
      ) : null}
      <div className="form-foot">
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Recording…" : `Record pledge${address ? ", signed" : ""}`}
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
