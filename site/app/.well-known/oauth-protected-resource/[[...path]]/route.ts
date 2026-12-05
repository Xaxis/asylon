/**
 * Protected resource metadata (RFC 9728) for Asylon's MCP server, at each endpoint's own path
 * (/api/mcp and /api/mcp/member), which is where an app looks first, and at the root. Each names as
 * its resource exactly the URL it describes, as RFC 9728 3.3 requires and a strict client checks: the
 * endpoint, or for the root the site. A token answers at either endpoint whichever was named.
 */
import { SCOPES } from "@/lib/scopes";
import { env } from "@/server/env";

export const dynamic = "force-dynamic";

const PATHS = new Set(["", "api/mcp", "api/mcp/member"]);

export async function GET(_req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await ctx.params;
  if (!PATHS.has(path.join("/")))
    return Response.json({ error: "not_found", message: "No such resource." }, { status: 404 });
  const origin = env().PUBLIC_ORIGIN;
  return Response.json(
    {
      resource: path.length ? `${origin}/${path.join("/")}` : origin,
      authorization_servers: [origin],
      scopes_supported: SCOPES,
      bearer_methods_supported: ["header"],
      resource_name: "Asylon",
      resource_documentation: `${origin}/members/account/connect`,
    },
    { headers: { "cache-control": "public, max-age=3600" } },
  );
}
