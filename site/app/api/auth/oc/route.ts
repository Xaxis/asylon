import { readBearer } from "@/server/auth/flow";
import { take } from "@/server/auth/limits";
import { browserName, clientIp, ipPrefix } from "@/server/auth/people";
import { exchangeToken, oc } from "@/server/oc/site";

export const dynamic = "force-dynamic";

const H = 3600;

function json(status: number, body: unknown, cookie?: string): Response {
  const headers = new Headers({ "content-type": "application/json", "cache-control": "no-store" });
  if (cookie) headers.append("set-cookie", cookie);
  return new Response(JSON.stringify(body), { status, headers });
}

/**
 * Sign in with orangecheck: the page sends the token the popup handed it, in Authorization: Bearer,
 * and gets an Asylon session for it (server/oc/exchange.ts). Not found while sign-in with orangecheck is off.
 */
export async function POST(req: Request) {
  if (!oc().signIn) return json(404, { error: "not_found", message: "There's nothing here." });
  const input = readBearer(req);
  if (input instanceof Response) return input;
  const ip = ipPrefix(clientIp(req.headers));
  const taken = await take([
    { name: "oc-ip-h", who: ip, limit: 30, windowSec: H },
    { name: "oc-all-h", who: "all", limit: 600, windowSec: H },
  ]);
  if (!taken.ok) {
    return json(429, {
      error: "slow_down",
      message: "Too many sign-ins from here. Wait a few minutes and try again.",
      retry_after: taken.retryAfterSec,
    });
  }
  const r = await exchangeToken(input.token, {
    userAgent: browserName(req.headers.get("user-agent")),
    ipPrefix: ip,
  });
  return r.status === 200 ? json(200, r.body, r.cookie) : json(r.status, r.body);
}
