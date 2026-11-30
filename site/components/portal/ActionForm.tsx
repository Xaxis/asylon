"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/action";

/**
 * A form posting to a server action. Works without JavaScript (the action runs and the page
 * renders again); with it, the result shows in place and the button says what is happening.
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
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className={className}>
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
