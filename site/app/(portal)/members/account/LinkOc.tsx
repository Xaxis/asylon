"use client";

import { type OcPopupOutcome, signInWithOcOutcome } from "@orangecheck/me-client/popup";
import { useEffect, useState } from "react";

// orangecheck's own words for a window that did not finish (ochk.io/docs/integration/sign-in-button).
const SAID: Record<"blocked" | "closed" | "failed", string> = {
  blocked:
    "Your browser blocked the orangecheck window. Allow pop-ups for this site, then try again.",
  closed: "The orangecheck window closed before you finished.",
  failed: "Linking didn't finish. Try again.",
};

/**
 * Link orangecheck: orangecheck's sign-in window opens, and the token it hands back is posted to
 * /api/auth/oc/link, which stores that account beside this member's (server/oc/exchange.ts, link).
 */
export function LinkOc({ popupOrigin }: { popupOrigin: string }) {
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
      const res = await fetch("/api/auth/oc/link", {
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
        // The page renders again from the server, with the link in place.
        window.location.reload();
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
    <div className="stack" style={{ "--stack": "0.75rem" } as React.CSSProperties}>
      <p style={{ margin: 0 }}>
        <button
          type="button"
          className="btn quiet"
          data-oc-link
          disabled={!ready || busy}
          onClick={() => {
            setError(null);
            setBusy(true);
            // The window opens inside the click, before anything is awaited, or it is blocked.
            void finish(signInWithOcOutcome({ popupOrigin }));
          }}
        >
          {busy ? "Linking…" : "Link orangecheck"}
        </button>
      </p>
      {error ? (
        <p role="alert" className="note" style={{ margin: 0, borderColor: "var(--signal)" }}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
