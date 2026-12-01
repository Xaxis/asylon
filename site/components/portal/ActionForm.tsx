"use client";

import type { ActionState } from "@/lib/action";
import { useKeptForm } from "./useKeptForm";

/**
 * A form posting to a server action. Works without JavaScript (the action runs and the page
 * renders again); with it, the result shows in place and the button says what is happening. A
 * refused form keeps what was typed; an accepted one is cleared to its (new) defaults.
 */
export function ActionForm({
  action,
  submit,
  busy = "Saving…",
  quiet = false,
  className = "stack",
  children,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  submit: string;
  busy?: string;
  quiet?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const { state, pending, form } = useKeptForm(action, { clear: true });
  return (
    <form {...form} className={className}>
      {children}
      <div className="form-foot">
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
