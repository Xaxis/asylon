import { signedInCookie } from "@/lib/signed-in";
import { audit } from "@/server/audit";
import { CLEAR_COOKIE, endSessionByToken, findSession } from "@/server/auth/sessions";
import { readSessionCookie } from "@/server/auth/viewer";

export async function POST(req: Request) {
  const token = readSessionCookie(req);
  const found = await findSession(token);
  await endSessionByToken(token);
  if (found) {
    await audit({
      actor: found.session.email,
      action: "auth.signed_out",
      detail: { session: found.session.id },
    });
  }
  const headers = new Headers({ location: "/" });
  headers.append("set-cookie", CLEAR_COOKIE);
  headers.append("set-cookie", signedInCookie(0));
  return new Response(null, { status: 303, headers });
}
