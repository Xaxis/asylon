import { readBearer } from "@/server/auth/flow";
import { take } from "@/server/auth/limits";
import { clientIp, ipPrefix } from "@/server/auth/people";
import { apiViewer } from "@/server/auth/viewer";
import { LINK_FRESH_MS, linkToken, oc } from "@/server/oc/site";

export const dynamic = "force-dynamic";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

/**
 * Link orangecheck: a member signed in by email in the last ten minutes sends the token
 * orangecheck's sign-in window handed them, in Authorization: Bearer, and that orangecheck account reaches their account from
 * then on (server/oc/exchange.ts, link). Who is asking is checked before the token is spent. Not
 * found while sign-in with orangecheck is off.
 */
export async function POST(req: Request) {
  if (!oc().signIn) return json(404, { error: "not_found", message: "There's nothing here." });
  const viewer = await apiViewer(req);
  if (viewer instanceof Response) return viewer;
  if (!viewer.email || viewer.session.oc) {
    return json(403, {
      error: "email_sign_in",
      message: "Linking needs a sign-in with your email code. Sign in with your email, then link.",
    });
  }
  if (Date.now() - viewer.session.createdAt.getTime() > LINK_FRESH_MS) {
    return json(403, {
      error: "stale",
      message: "Linking needs a sign-in from the last 10 minutes. Sign in again, then link.",
    });
  }
  const input = readBearer(req);
  if (input instanceof Response) return input;
  const ip = ipPrefix(clientIp(req.headers));
  const taken = await take([
    { name: "oc-link-h", who: viewer.memberId, limit: 10, windowSec: 3600 },
  ]);
  if (!taken.ok) {
    return json(429, {
      error: "slow_down",
      message: "Too many tries. Wait a few minutes and try again.",
      retry_after: taken.retryAfterSec,
    });
  }
  const r = await linkToken(input.token, viewer.memberId, viewer.actor, ip);
  return json(r.status, r.body);
}
