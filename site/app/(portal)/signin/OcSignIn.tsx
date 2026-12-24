"use client";

import { type OcPopupOutcome, signInWithOcOutcome } from "@orangecheck/me-client/popup";
import { useEffect, useState } from "react";

// orangecheck's own words for a window that did not finish (ochk.io/docs/integration/sign-in-button).
const SAID: Record<"blocked" | "closed" | "failed", string> = {
  blocked: "Your browser blocked the sign-in window. Allow pop-ups for this site, then try again.",
  closed: "The sign-in window closed before you finished.",
  failed: "Sign-in didn't finish. Try again.",
};

/**
 * Sign in with orangecheck: a window from orangecheck opens, and the token it hands back is posted
 * to /api/auth/oc, which checks it and starts an Asylon session (server/oc/exchange.ts).
 */
export function OcSignIn({ popupOrigin, next }: { popupOrigin: string; next: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Until React has hydrated, a click does nothing; the button says so by waiting.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  async function finish(opened: Promise<OcPopupOutcome>) {
    try {
      const outcome = await opened;
      if (outcome.status !== "signed_in") {
        if (outcome.status !== "aborted") setError(SAID[outcome.status]);
        return;
      }
      const res = await fetch("/api/auth/oc", {
        method: "POST",
        // The header is the one place the token travels (ochk.io/docs/me/quickstart, step 2).
        headers: { authorization: `Bearer ${outcome.token}` },
        credentials: "same-origin",
      });
      let data: Record<string, unknown> = {};
      try {
        data = (await res.json()) as Record<string, unknown>;
      } catch {
        // A body that is not JSON leaves the default message.
      }
      if (res.ok) {
        // A hard navigation, so every server component renders as the signed-in member.
        window.location.assign(
          data.new_member === true && next === "/members" ? "/members/welcome" : next,
        );
        return;
      }
      setError(typeof data.message === "string" && data.message ? data.message : SAID.failed);
    } catch {
      setError("Couldn't reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack signin-oc" style={{ "--stack": "0.75rem" } as React.CSSProperties}>
      <p className="signin-or muted">or</p>
      <button
        type="button"
        className="btn quiet"
        data-oc-sign-in
        disabled={!ready || busy}
        style={{ width: "100%" }}
        onClick={() => {
          setError(null);
          setBusy(true);
          // The window opens inside the click, before anything is awaited, or it is blocked.
          void finish(signInWithOcOutcome({ popupOrigin }));
        }}
      >
        {busy ? "Signing in…" : "Sign in with orangecheck"}
      </button>
      {/* The one thing to know before choosing: which door reaches an account made by email. */}
      <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
        Joined with your email? Sign in with it, then link orangecheck on your Account page.
      </p>
      <details className="signin-how">
        <summary>How orangecheck sign-in works</summary>
        <p className="muted">
          orangecheck (ochk.io) is a separate service that keeps a sign-in of its own, so you can
          use the portal without giving us an email address. Sign-in tokens are issued by ochk.io
          and checked here against its public keys. Asylon gets your orangecheck id, not your email.
          If no account here has that id, a new one opens with no email address, so we send you no
          mail.
        </p>
      </details>
      {error ? (
        <p role="alert" className="note" style={{ margin: 0, borderColor: "var(--signal)" }}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
