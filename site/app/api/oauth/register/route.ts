/**
 * Dynamic client registration (RFC 7591) for apps that sign members in to the MCP server. Nothing
 * is stored: the client id carries the app's name and redirect URIs, signed by the server
 * (server/oauth.ts). Every app is a public client with PKCE; no client secret is ever issued.
 */
import { parseRegistration } from "@/lib/oauth";
import { take } from "@/server/auth/limits";
import { clientIp, ipPrefix } from "@/server/auth/people";
import { clientIdFor } from "@/server/oauth";

export const dynamic = "force-dynamic";

const MAX_BODY = 8 * 1024;
const NO_STORE = { "cache-control": "no-store" };

const error = (status: number, code: string, description: string, headers: HeadersInit = {}) =>
  Response.json(
    { error: code, error_description: description },
    { status, headers: { ...NO_STORE, ...headers } },
  );

export async function POST(req: Request) {
  const ip = ipPrefix(clientIp(req.headers));
  const t = await take([{ name: "oauth-register-ip", who: ip, limit: 30, windowSec: 600 }]);
  if (!t.ok)
    return error(429, "slow_down", `Too many registrations: wait ${t.retryAfterSec} seconds.`, {
      "retry-after": String(t.retryAfterSec),
    });
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json"))
    return error(400, "invalid_client_metadata", "Send the metadata as application/json.");
  const text = await req.text();
  if (text.length > MAX_BODY)
    return error(400, "invalid_client_metadata", `The metadata is at most ${MAX_BODY} bytes.`);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return error(400, "invalid_client_metadata", "The metadata is not JSON.");
  }
  const r = parseRegistration(body, new Date());
  if (!r.ok) return error(400, r.error, r.description);
  return Response.json(
    {
      client_id: clientIdFor(r.client),
      client_id_issued_at: r.client.issuedAt,
      client_name: r.client.name,
      redirect_uris: r.client.redirectUris,
      grant_types: ["authorization_code"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    { status: 201, headers: NO_STORE },
  );
}
