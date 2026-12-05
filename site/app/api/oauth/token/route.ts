/**
 * The token endpoint (RFC 6749 3.2 and 4.1.3, with PKCE): an app exchanges the code the member's
 * approval gave it, once, for an access token. No refresh tokens: when the token ends, the app asks
 * the member to sign in again.
 */

import { basicClient } from "@/lib/oauth";
import { take } from "@/server/auth/limits";
import { clientIp, ipPrefix } from "@/server/auth/people";
import { env } from "@/server/env";
import { clientOf, exchangeCode } from "@/server/oauth";

export const dynamic = "force-dynamic";

const MAX_BODY = 8 * 1024;
const NO_STORE = { "cache-control": "no-store", pragma: "no-cache" };

const error = (status: number, code: string, description: string, headers: HeadersInit = {}) =>
  Response.json(
    { error: code, error_description: description },
    { status, headers: { ...NO_STORE, ...headers } },
  );

export async function POST(req: Request) {
  const ip = ipPrefix(clientIp(req.headers));
  const t = await take([{ name: "oauth-token-ip", who: ip, limit: 30, windowSec: 60 }]);
  if (!t.ok)
    return error(429, "slow_down", `Too many requests: wait ${t.retryAfterSec} seconds.`, {
      "retry-after": String(t.retryAfterSec),
    });
  const type = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!type.startsWith("application/x-www-form-urlencoded"))
    return error(400, "invalid_request", "Send the request as application/x-www-form-urlencoded.");
  const text = await req.text();
  if (text.length > MAX_BODY)
    return error(400, "invalid_request", `The request is at most ${MAX_BODY} bytes.`);
  const f = new URLSearchParams(text);
  const one = (k: string): string | null => {
    const all = f.getAll(k);
    return all.length === 1 ? (all[0] as string) : null;
  };
  for (const k of ["grant_type", "code", "client_id", "code_verifier", "redirect_uri", "resource"])
    if (f.getAll(k).length > 1)
      return error(400, "invalid_request", `${k} is given more than once.`);
  if (one("grant_type") !== "authorization_code")
    return error(400, "unsupported_grant_type", "Asylon offers the authorization_code grant only.");
  // A public client names itself in the body, or as HTTP Basic's user name (RFC 6749 2.3.1).
  const basic = basicClient(req.headers.get("authorization"));
  if (basic === false)
    return error(
      400,
      "invalid_request",
      "Authorization is HTTP Basic with the client id, or absent.",
    );
  const named = one("client_id");
  if (basic !== null && named !== null && basic !== named)
    return error(400, "invalid_request", "The client id in the body and in Authorization differ.");
  const clientId = basic ?? named ?? "";
  if (!clientOf(clientId))
    return error(
      401,
      "invalid_client",
      "That client is not registered with Asylon. Register again.",
      basic !== null ? { "www-authenticate": 'Basic realm="asylon"' } : {},
    );
  const code = one("code");
  const verifier = one("code_verifier");
  if (!code || !verifier)
    return error(400, "invalid_request", "Send the code and its code_verifier.");
  const origin = env().PUBLIC_ORIGIN;
  const r = await exchangeCode({
    code,
    clientId,
    redirectUri: one("redirect_uri"),
    verifier,
    resource: one("resource"),
    origin,
  });
  if (!r.ok) return error(400, r.error, r.description);
  return Response.json(
    {
      access_token: r.token,
      token_type: "Bearer",
      expires_in: Math.max(0, Math.floor((r.expiresAt.getTime() - Date.now()) / 1000)),
      scope: r.scopes.join(" "),
    },
    { headers: NO_STORE },
  );
}
