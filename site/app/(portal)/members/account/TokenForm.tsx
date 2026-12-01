"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { CopyButton } from "@/components/portal/CopyButton";
import { SCOPE_LABEL, type Scope } from "@/lib/scopes";
import type { TokenState } from "./actions";

/**
 * Makes an access token. The token comes back once, in this form's state, with the line that
 * connects Claude Code; reloading the page never shows it again. Works without JavaScript: the
 * form posts to the action and the page renders again with the token in it.
 */
export function TokenForm({
  action,
  allowed,
  days,
  origin,
}: {
  action: (prev: TokenState, data: FormData) => Promise<TokenState>;
  allowed: Scope[];
  days: readonly number[];
  origin: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  };
  const line = state?.token
    ? `claude mcp add --transport http asylon ${origin}/api/mcp --header "Authorization: Bearer ${state.token}"`
    : "";
  return (
    <form ref={ref} action={formAction} onSubmit={onSubmit} className="stack">
      <div className="fields">
        <label className="field">
          <span>Name</span>
          <input name="name" maxLength={60} required placeholder="Claude Code on my laptop" />
        </label>
        <label className="field">
          <span>Lasts</span>
          <select name="days" defaultValue="90">
            {days.map((d) => (
              <option key={d} value={d}>
                {d === 365 ? "A year" : `${d} days`}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="stack" style={{ "--stack": "0.4rem" } as React.CSSProperties}>
        <legend>What it may do</legend>
        {allowed.map((s) => (
          <label key={s} className="check">
            <input
              type="checkbox"
              name="scope"
              value={s}
              defaultChecked={s === "read"}
              disabled={s === "read"}
            />
            <span>
              <strong>{s}</strong>: {SCOPE_LABEL[s]}
              {s === "read" ? " (always)" : ""}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="form-foot">
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Making…" : "Make a token"}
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
      {state?.token ? (
        <div className="panel stack" data-token-shown>
          <p style={{ margin: 0 }}>
            <strong>Your token</strong>, shown this once. Keep it like a password.
          </p>
          <p style={{ margin: 0 }}>
            <code style={{ overflowWrap: "anywhere" }} data-token>
              {state.token}
            </code>{" "}
            <CopyButton text={state.token} label="Copy token" />
          </p>
          <p style={{ margin: 0 }}>To connect Claude Code, run:</p>
          <p style={{ margin: 0 }}>
            <code style={{ overflowWrap: "anywhere" }}>{line}</code>{" "}
            <CopyButton text={line} label="Copy line" />
          </p>
          <p className="muted" style={{ margin: 0 }}>
            <Link href="/members/account/connect">Connecting Claude Desktop and the tools</Link>
          </p>
        </div>
      ) : null}
    </form>
  );
}
