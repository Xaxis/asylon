"use client";

import { useKeptForm } from "@/components/portal/useKeptForm";
import type { ActionState } from "@/lib/action";

/**
 * ActionForm for an action that changes the very thing its row shows: publishing a document,
 * removing a steward, recording a member's call. The form stays in place when the row changes, so
 * its confirmation stays on screen; once `open` is false it shows only that message, no fields and
 * no button.
 */
export function RowForm({
  action,
  submit,
  busy,
  open,
  className = "stack",
  children,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  submit: string;
  busy: string;
  open: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const { state, pending, form } = useKeptForm(action, { clear: true });
  if (!open && !state) return null;
  return (
    <form {...form} className={className}>
      {open ? children : null}
      <div className="form-foot">
        {open ? (
          <button type="submit" className="btn quiet" disabled={pending}>
            {pending ? busy : submit}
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
