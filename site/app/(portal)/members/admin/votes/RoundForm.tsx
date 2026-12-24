"use client";

import { useState } from "react";
import { useKeptForm } from "@/components/portal/useKeptForm";
import styles from "@/components/Vote.module.css";
import type { ActionState } from "@/lib/action";
import { SHORTLIST, shortlistWarning } from "@/lib/vote";

export interface Choosable {
  id: string;
  name: string;
  country: string;
  protection: number;
  proposed: boolean;
}

/**
 * The founder's form to open a round: which regions go on the ballot (only those that pass the
 * published floors are offered; the server refuses any other), and when the round opens and
 * closes, in UTC. Says before the save when the regions are in too few countries for two backups
 * abroad.
 */
export function RoundForm({
  open,
  action,
  regions,
  start,
  opens,
  closes,
}: {
  /** False while a round is under way: then only the last message shows, as in RowForm. */
  open: boolean;
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  regions: Choosable[];
  start: string[];
  opens: string;
  closes: string;
}) {
  const { state, pending, form } = useKeptForm(action, { clear: false });
  const [chosen, setChosen] = useState(new Set(start));
  const country = new Map(regions.map((r) => [r.id, r.country]));
  const ids = regions.filter((r) => chosen.has(r.id)).map((r) => r.id);
  const warning = ids.length ? shortlistWarning(ids, (id) => country.get(id) ?? "") : null;
  const toggle = (id: string, on: boolean) =>
    setChosen((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  if (!open)
    return state ? (
      <form {...form} data-form="open-round">
        <p
          key={state.at}
          role={state.ok ? "status" : "alert"}
          className={state.ok ? "form-ok" : "form-error"}
        >
          {state.message}
        </p>
      </form>
    ) : null;
  return (
    <form {...form} className="stack stack-5" data-form="open-round">
      <fieldset className="stack">
        <legend>
          On the ballot: {ids.length} of the {regions.length} regions that pass the floors
        </legend>
        <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }} data-order="">
          In the research&apos;s order: first by how many ways of weighing protection put a region
          in the top five, then by its rank under the published weighing. The score beside each is
          its protection score under that weighing, so a lower score can stand above a higher one.
        </p>
        <ul className={styles.checks} data-shortlist="">
          {regions.map((r, i) => (
            <li key={r.id}>
              <label className="check">
                <input
                  type="checkbox"
                  name="shortlist"
                  value={r.id}
                  checked={chosen.has(r.id)}
                  onChange={(e) => toggle(r.id, e.target.checked)}
                />
                <span>
                  {i + 1}. {r.name} ({r.country}), protection {r.protection.toFixed(1)}
                  {r.proposed ? ", proposed by a member" : ""}
                </span>
              </label>
            </li>
          ))}
        </ul>
        {ids.length < SHORTLIST.min ? (
          <p className="form-error">Put at least {SHORTLIST.min} regions on the ballot.</p>
        ) : null}
        {warning ? (
          <p className="note" data-warning="">
            {warning}
          </p>
        ) : null}
      </fieldset>
      <div className="fields">
        <label className="field">
          <span>Opens (UTC; blank or past is now)</span>
          <input name="opens" type="datetime-local" defaultValue={opens} step={60} />
        </label>
        <label className="field">
          <span>Closes (UTC)</span>
          <input name="closes" type="datetime-local" defaultValue={closes} step={60} required />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" name="confirm" required />
        <span>
          Open it as set. A round cannot be changed or called off once open, and its roll is emailed
          as it opens.
        </span>
      </label>
      <div className="form-foot">
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Opening…" : "Open the round"}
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
