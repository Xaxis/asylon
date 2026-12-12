import { signedInCookie } from "@/lib/signed-in";
import { audit } from "@/server/audit";
import { CLEAR_COOKIE, endSessionByToken } from "@/server/auth/sessions";
import { readSessionCookie } from "@/server/auth/viewer";

/**
 * Signing out ends the session in one step that never asks orangecheck anything (a session that
 * began there is checked against its ended-sessions list on every other use), and the cookies clear
 * even when the database cannot end it: the token lived only in the cookie, so nobody can use it.
 */
export async function POST(req: Request) {
  try {
    const ended = await endSessionByToken(readSessionCookie(req));
    if (ended) {
      await audit({ actor: ended.actor, action: "auth.signed_out", detail: { session: ended.id } });
    }
  } catch (e) {
    console.warn(`sign-out: the session was not ended: ${e instanceof Error ? e.message : e}`);
  }
  const headers = new Headers({ location: "/" });
  headers.append("set-cookie", CLEAR_COOKIE);
  headers.append("set-cookie", signedInCookie(0));
  return new Response(null, { status: 303, headers });
}
