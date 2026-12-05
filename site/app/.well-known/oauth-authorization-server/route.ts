/**
 * Authorization server metadata (RFC 8414): how an app signs a member in to Asylon's MCP server.
 * The authorization endpoint is a portal page, so the member signs in as they always do and approves
 * there; the token it gives is an ordinary access token, revocable on the Account page.
 */
import { CODE_TTL_SEC } from "@/lib/oauth";
import { SCOPES } from "@/lib/scopes";
import { env } from "@/server/env";

export const dynamic = "force-dynamic";

export function GET() {
  const origin = env().PUBLIC_ORIGIN;
  return Response.json(
    {
      issuer: origin,
      authorization_endpoint: `${origin}/members/account/connect/authorize`,
      token_endpoint: `${origin}/api/oauth/token`,
      registration_endpoint: `${origin}/api/oauth/register`,
      scopes_supported: SCOPES,
      response_types_supported: ["code"],
      response_modes_supported: ["query"],
      grant_types_supported: ["authorization_code"],
      token_endpoint_auth_methods_supported: ["none"],
      code_challenge_methods_supported: ["S256"],
      authorization_response_iss_parameter_supported: true,
      service_documentation: `${origin}/members/account/connect`,
      // Not standard: how long a code lives, for whoever reads this by hand.
      asylon_code_lifetime_seconds: CODE_TTL_SEC,
    },
    { headers: { "cache-control": "public, max-age=3600" } },
  );
}
