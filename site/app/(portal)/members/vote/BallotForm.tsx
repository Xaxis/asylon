"use client";

import { useMemo, useState } from "react";
import { KeySign } from "@/components/portal/KeySign";
import { useKeptForm } from "@/components/portal/useKeptForm";
import styles from "@/components/Vote.module.css";
import type { ActionState } from "@/lib/action";
import { ballotStatement, parseBallot } from "@/lib/vote";

export interface BallotItem {
  id: string;
  name: string;
  /** The member's rank for it in the ballot they cast, if they ranked it. */
  rank: number | null;
  /** The region's research summary, rendered on the server. */
  summary: React.ReactNode;
}

/**
 * The ballot: every region on it with its summary and a rank, 1 first. Equal numbers rank regions
 * equal; a region left blank is tied last with the other blanks. Works without JavaScript (the
 * action runs and the page renders again with the ballot as cast). Before the round opens the ranks
 * are shown but cannot be set. A member with a proven key may also sign the ballot: the text to sign
 * follows the ranks as they are set, and carries the salt the page was given.
 */
export function BallotForm({
  action,
  round,
  shortlist,
  items,
  open,
  cast,
  keys,
  origin,
  salt,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  round: number;
  /** The round's regions, in its own order, as the server builds the signed text from them. */
  shortlist: string[];
  items: BallotItem[];
  open: boolean;
  /** Whether the member has a ballot in this round already. */
  cast: boolean;
  /** The member's proven keys, not revoked. */
  keys: string[];
  /** The site's origin, which the signed text names. */
  origin: string;
  /** A fresh salt for this ballot, used only if it is signed. */
  salt: string;
}) {
  const { state, pending, form } = useKeptForm(action, { clear: false });
  const [ranks, setRanks] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((r) => [r.id, r.rank === null ? "" : String(r.rank)])),
  );
  const [address, setAddress] = useState("");
  // A ballot that was cast gives the page a new salt, so the text changes and a signature made
  // before cannot sign it: the key part starts over (it is keyed on the salt too).
  const [saltSeen, setSaltSeen] = useState(salt);
  if (salt !== saltSeen) {
    setSaltSeen(salt);
    setAddress("");
  }
  const statement = useMemo(() => {
    const parsed = parseBallot(
      Object.entries(ranks).map(([id, v]) => [`rank:${id}`, v]),
      shortlist,
    );
    if (!parsed.ok) return null;
    const names = Object.fromEntries(items.map((r) => [r.id, r.name]));
    return ballotStatement({ origin, round, shortlist, ballot: parsed.ballot, names, salt });
  }, [ranks, items, shortlist, origin, round, salt]);
  return (
    <form {...form} className="stack stack-5" data-form="ballot">
      <input type="hidden" name="round" value={round} />
      <input type="hidden" name="salt" value={salt} />
      <ol className={styles.ballot}>
        {items.map((r) => (
          <li key={r.id} className={styles.region} data-region={r.id}>
            <div className={styles.summary}>{r.summary}</div>
            <label className={styles.rank}>
              <span>Your rank for {r.name}</span>
              <select
                name={`rank:${r.id}`}
                value={ranks[r.id] ?? ""}
                onChange={(e) => setRanks((now) => ({ ...now, [r.id]: e.target.value }))}
                disabled={!open}
              >
                <option value="">Not ranked (tied last)</option>
                {items.map((_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: the ranks are the positions
                  <option key={i} value={i + 1}>
                    {i + 1}
                    {i === 0 ? ", first" : ""}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ol>
      {open && keys.length ? (
        <KeySign
          key={salt}
          keys={keys}
          address={address}
          onAddress={setAddress}
          statement={statement}
          explain={
            <>
              A signature by one of your proven keys makes this ballot evidence you hold yourself:
              with your receipt, anyone can check that your key signed exactly this ranking and that
              it was sealed into the ledger by a Bitcoin block, without taking our word for it. It
              changes nothing in the count, and a ballot without one counts the same. We keep the
              key&apos;s address, the signature and the text with your ballot, which only you see,
              and in your own ledger record.
            </>
          }
          empty="Rank at least one region and the text to sign appears here."
          first="Set your ranks above first: the text follows them."
          last="cast"
          none="None: cast without a key"
          hint="The salt in the text keeps the signature from giving your ranking away: without it, nobody can test guesses against the signature. Like your receipt, a signed ballot can show someone how you voted, so no one should ask you for it."
        />
      ) : null}
      {open ? (
        <div className="form-foot">
          <button type="submit" className="btn" disabled={pending}>
            {pending
              ? "Casting…"
              : `${cast ? "Change my ballot" : "Cast my ballot"}${address ? ", signed" : ""}`}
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
      ) : null}
    </form>
  );
}
