"use client";

import { useKeptForm } from "@/components/portal/useKeptForm";
import styles from "@/components/Vote.module.css";
import type { ActionState } from "@/lib/action";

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
 * are shown but cannot be set.
 */
export function BallotForm({
  action,
  round,
  items,
  open,
  cast,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  round: number;
  items: BallotItem[];
  open: boolean;
  /** Whether the member has a ballot in this round already. */
  cast: boolean;
}) {
  const { state, pending, form } = useKeptForm(action, { clear: false });
  return (
    <form {...form} className="stack stack-5" data-form="ballot">
      <input type="hidden" name="round" value={round} />
      <ol className={styles.ballot}>
        {items.map((r) => (
          <li key={r.id} className={styles.region} data-region={r.id}>
            <div className={styles.summary}>{r.summary}</div>
            <label className={styles.rank}>
              <span>Your rank for {r.name}</span>
              <select
                key={r.rank ?? "none"}
                name={`rank:${r.id}`}
                defaultValue={r.rank ?? ""}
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
      {open ? (
        <div className="form-foot">
          <button type="submit" className="btn" disabled={pending}>
            {pending ? "Casting…" : cast ? "Change my ballot" : "Cast my ballot"}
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
