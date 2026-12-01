"use client";

import { useState } from "react";
import { useKeptForm } from "@/components/portal/useKeptForm";
import type { ActionState } from "@/lib/action";
import { type Context, pinWarnings } from "@/lib/settings";

/**
 * One setting's form: its fields, a required reason, Save, and (when the setting is in force) a
 * way back to the published default, which needs a reason too. What was chosen stays on screen
 * after a save, so the form always shows what is now in force.
 */
export function SettingForm({
  action,
  settingKey,
  submit,
  reset,
  inForce,
  reasonLabel,
  reasonMax = 500,
  children,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  settingKey: string;
  submit: string;
  reset: string;
  inForce: boolean;
  reasonLabel: string;
  reasonMax?: number;
  children: React.ReactNode;
}) {
  const { state, pending, form } = useKeptForm(action, { clear: false });
  return (
    <form {...form} className="stack stack-5" data-setting={settingKey}>
      <input type="hidden" name="key" value={settingKey} />
      {children}
      <label className="field">
        <span>{reasonLabel}</span>
        <input name="reason" maxLength={reasonMax} required autoComplete="off" />
      </label>
      <div className="form-foot">
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Saving…" : submit}
        </button>
        {inForce ? (
          <button type="submit" name="reset" value="1" className="btn quiet" disabled={pending}>
            {reset}
          </button>
        ) : null}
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

/** The three regions of a pin, with the rule's warning when a backup shares the primary's country. */
export function PinFields({
  regions,
  start,
  people,
}: {
  regions: { id: string; name: string; country: string }[];
  start: { primary: string; backups: [string, string] };
  people: number;
}) {
  const [primary, setPrimary] = useState(start.primary);
  const [b1, setB1] = useState(start.backups[0]);
  const [b2, setB2] = useState(start.backups[1]);
  const ctx: Context = { regions, people };
  const warnings = pinWarnings({ primary, backups: [b1, b2], reason: "" }, ctx);
  const same = new Set([primary, b1, b2]).size < 3;
  const sorted = [...regions].sort((a, b) => a.name.localeCompare(b.name));
  const select = (name: string, label: string, value: string, set: (v: string) => void) => (
    <label className="field">
      <span>{label}</span>
      <select name={name} value={value} onChange={(e) => set(e.target.value)}>
        {sorted.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name} ({r.country})
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <div className="fields">
        {select("primary", "First choice", primary, setPrimary)}
        {select("backup1", "First backup", b1, setB1)}
        {select("backup2", "Second backup", b2, setB2)}
      </div>
      {same ? (
        <p className="form-error">The first choice and the two backups must be three regions.</p>
      ) : null}
      {warnings.map((w) => (
        <p key={w} className="note">
          {w}
        </p>
      ))}
    </>
  );
}
