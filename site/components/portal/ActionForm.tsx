"use client";

import type { ActionState } from "@/lib/action";
import { useKeptForm } from "./useKeptForm";
import { useLeaveGuard } from "./useLeaveGuard";

/**
 * A form posting to a server action. Works without JavaScript (the action runs and the page
 * renders again); with it, the result shows in place and the button says what is happening. A
 * refused form keeps what was typed; an accepted one is cleared to its (new) defaults. Leaving it
 * with changes not saved asks first (useLeaveGuard).
 */
export function ActionForm({
  action,
  submit,
  busy = "Saving…",
  quiet = false,
  sticky = false,
  className = "stack",
  children,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  submit: string;
  busy?: string;
  quiet?: boolean;
  /** A long form: its button and result stay at the foot of the screen while the form is on it. */
  sticky?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const { state, pending, form } = useKeptForm(action, { clear: true });
  useLeaveGuard(form.ref, state);
  return (
    <form {...form} className={className}>
      {children}
      <div className={sticky ? "form-foot form-foot-sticky" : "form-foot"}>
        <button type="submit" className={quiet ? "btn quiet" : "btn"} disabled={pending}>
          {pending ? busy : submit}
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
