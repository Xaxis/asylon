"use client";

import { useEffect, useRef, useState } from "react";

type Step = { kind: "email" } | { kind: "code"; email: string };

async function post(
  path: string,
  body: unknown,
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    credentials: "same-origin",
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // A body that is not JSON leaves the default message.
  }
  return { ok: res.ok, status: res.status, data };
}

/** The server's own sentence when it sent one, the fallback otherwise. */
function messageOf(data: Record<string, unknown>, fallback: string): string {
  return typeof data.message === "string" && data.message !== "" ? data.message : fallback;
}

/** `children`: another way in, shown under the email form (OcSignIn, when it is on). */
export function SignInForm({ next, children }: { next: string; children?: React.ReactNode }) {
  const [step, setStep] = useState<Step>({ kind: "email" });
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  // Until React has hydrated, a tap on the button would submit the form natively, reloading the
  // page and losing the address. The button waits for hydration, which keeps anything typed first.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const typed = emailRef.current?.value;
    if (typed) setEmail(typed);
    setReady(true);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (step.kind === "code") codeRef.current?.focus();
  }, [step]);

  async function sendCode(address: string) {
    setBusy(true);
    setError(null);
    try {
      const r = await post("/api/auth/code", { email: address });
      if (!r.ok) {
        setError(messageOf(r.data, "Something went wrong. Try again."));
        if (typeof r.data.retry_after === "number") setCooldown(r.data.retry_after);
        return;
      }
      setStep({ kind: "code", email: address.trim().toLowerCase() });
      setCode("");
      setCooldown(30);
    } catch {
      setError("Couldn't reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(value: string) {
    if (step.kind !== "code") return;
    setBusy(true);
    setError(null);
    try {
      const r = await post("/api/auth/verify", { email: step.email, code: value });
      if (r.ok) {
        // A hard navigation, so every server component renders as the signed-in member.
        window.location.assign(
          r.data.new_member === true && next === "/members" ? "/members/welcome" : next,
        );
        return;
      }
      setError(messageOf(r.data, "That didn't work. Try again."));
      setCode("");
      codeRef.current?.focus();
    } catch {
      setError("Couldn't reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card signin-card">
      {step.kind === "email" ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy && email.trim()) void sendCode(email);
          }}
        >
          <h2 style={{ fontSize: "1.6rem" }}>Sign in or join</h2>
          <p className="muted" style={{ margin: 0 }}>
            We&apos;ll email you a six-digit code. No password to keep.
          </p>
          <label className="field">
            <span>Email</span>
            <input
              ref={emailRef}
              id="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              // biome-ignore lint/a11y/noAutofocus: the page exists to take this one field
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </label>
          <button
            type="submit"
            className="btn"
            disabled={!ready || busy || cooldown > 0}
            style={{ width: "100%" }}
          >
            {busy ? "Sending…" : cooldown > 0 ? `Wait ${String(cooldown)}s` : "Email me a code"}
          </button>
        </form>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy && code.length === 6) void verify(code);
          }}
        >
          <h2 style={{ fontSize: "1.6rem" }}>Check your email</h2>
          <p className="muted" style={{ margin: 0 }}>
            A code is on its way to <strong style={{ color: "var(--ink)" }}>{step.email}</strong>.
            It works once, for 10 minutes. Not there? Look in spam or junk.
          </p>
          <label className="field">
            <span>Code</span>
            <input
              id="code"
              ref={codeRef}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              value={code}
              className="code-input"
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(v);
                if (v.length === 6 && !busy) void verify(v);
              }}
              placeholder="000000"
            />
          </label>
          <button
            type="submit"
            className="btn"
            disabled={busy || code.length !== 6}
            style={{ width: "100%" }}
          >
            {busy ? "Checking…" : "Sign in"}
          </button>
          <div className="signin-row">
            <button
              type="button"
              className="linkish"
              onClick={() => {
                // The wait was for the address just used. The server keeps its own per address
                // and names it, so another address is not held up by this one's.
                setStep({ kind: "email" });
                setError(null);
                setCooldown(0);
              }}
            >
              Different email
            </button>
            <button
              type="button"
              className="linkish"
              disabled={busy || cooldown > 0}
              onClick={() => void sendCode(step.email)}
            >
              {cooldown > 0 ? `New code in ${String(cooldown)}s` : "Send a new code"}
            </button>
          </div>
        </form>
      )}
      {error ? (
        <p
          role="alert"
          className="note"
          style={{ marginTop: "1rem", borderColor: "var(--signal)" }}
        >
          {error}
        </p>
      ) : null}
      {step.kind === "email" ? children : null}
    </div>
  );
}
