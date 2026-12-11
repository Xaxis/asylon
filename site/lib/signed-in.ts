/**
 * Whether this browser is signed in, for the pages that cannot ask the server.
 *
 * The public pages are prerendered once for everyone, so they cannot know who reads them. The
 * portal's gate (proxy.ts) sets this cookie on every portal page it serves to a live session and
 * clears it when a session is found dead; signing out and deleting an account clear it too. It
 * holds no identity, only that a member signed in here, and the session cookie stays the only
 * proof: a stale mark sends a member to the portal, which asks them to sign in and clears it.
 *
 * The head script reads it before the first paint and marks the document, and the stylesheet shows
 * one of each pair of prompts (`.if-out` for a visitor, `.if-in` for a member), so a member never
 * sees "Join" flash before their own link. No server or client imports, so either side may read it.
 */
export const SIGNED_IN_COOKIE = "__Host-asylon_in";

/**
 * The mark for a member's browser, for as long as `maxAgeSec`: the gate passes an idle session's
 * life (server/auth/sessions.ts), renewed on each portal page. Readable by the page's own script,
 * unlike the session cookie: it is a mark, not a key. Zero clears it.
 */
export function signedInCookie(maxAgeSec: number): string {
  const value = maxAgeSec > 0 ? "1" : "";
  return `${SIGNED_IN_COOKIE}=${value}; Path=/; Max-Age=${String(maxAgeSec)}; Secure; SameSite=Lax`;
}

export const SIGNED_IN_SCRIPT = `try{if(/(?:^|;\\s*)${SIGNED_IN_COOKIE}=1(?:;|$)/.test(document.cookie))document.documentElement.dataset.signedIn=""}catch(e){}`;
