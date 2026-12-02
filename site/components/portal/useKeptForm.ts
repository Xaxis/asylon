"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/action";

/**
 * useActionState for a form that keeps what was typed when the server refuses it. React resets a
 * form after every submission to a function action, refusals included, so a steward who forgot one
 * field lost the rest. Here the submission runs in a transition of its own, which React does not
 * follow with a reset; with `clear`, the form is reset only once the server has accepted it.
 * Without JavaScript the form still posts to the action and the page renders again.
 *
 * A select whose default is saved state needs `key={its default}`: React moves an input's default
 * when its defaultValue changes but never a select's, so the reset brought back the old choice
 * and the next save would have stored it again.
 */
export function useKeptForm(
  action: (prev: ActionState, data: FormData) => Promise<ActionState>,
  { clear }: { clear: boolean },
) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (clear && state?.ok) ref.current?.reset();
  }, [clear, state]);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => formAction(data));
  };
  return { state, pending, form: { ref, action: formAction, onSubmit } };
}
