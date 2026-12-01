/**
 * /api/mcp: Asylon's MCP server over Streamable HTTP, with the SDK's web-standard transport
 * answering JSON. Stateless: a fresh server per request and no session id, so nothing strands a
 * client between deploys or functions, and GET (an event stream) and DELETE (ending a session) are
 * 405.
 *
 * Signed in by `Authorization: Bearer asy_...`, a member's access token; without one, only the
 * public read tools are offered. A browser request from another site is refused: the endpoint
 * answers assistants and scripts, and pages of this site, nothing else. Rate limited per address
 * and per token.
 */
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { type Rule, take } from "@/server/auth/limits";
import { clientIp, ipPrefix } from "@/server/auth/people";
import { env } from "@/server/env";
import { authenticate } from "@/server/mcp/caller";
import { mcpServer } from "@/server/mcp/server";

export const dynamic = "force-dynamic";

const MAX_BODY = 64 * 1024;

function rpcError(status: number, code: number, message: string, headers: HeadersInit = {}) {
  const h = new Headers(headers);
  h.set("content-type", "application/json");
  h.set("cache-control", "no-store");
  return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code, message } }), {
    status,
    headers: h,
  });
}

/** A request a browser sent from a page of another site. Assistants and scripts send no Origin. */
function foreignOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (origin === null) return false;
  return !new Set([env().PUBLIC_ORIGIN, new URL(req.url).origin]).has(origin);
}

async function limited(rules: Rule[]): Promise<Response | null> {
  const t = await take(rules);
  if (t.ok) return null;
  return rpcError(429, -32000, `Too many requests: wait ${t.retryAfterSec} seconds.`, {
    "retry-after": String(t.retryAfterSec),
  });
}

async function handle(req: Request): Promise<Response> {
  if (foreignOrigin(req))
    return rpcError(403, -32000, "This endpoint does not answer pages of other sites.");
  const ip = ipPrefix(clientIp(req.headers));
  const byAddress = await limited([
    { name: "mcp-ip-m", who: ip, limit: 60, windowSec: 60 },
    { name: "mcp-ip-h", who: ip, limit: 1000, windowSec: 3600 },
  ]);
  if (byAddress) return byAddress;

  const origin = env().PUBLIC_ORIGIN;
  const auth = await authenticate(req, origin);
  if (!auth.ok)
    return rpcError(401, -32001, auth.message, {
      "www-authenticate": `Bearer error="invalid_token", error_description="${auth.message.replace(/"/g, "'")}"`,
    });
  const { caller } = auth;
  if (caller.token) {
    const byToken = await limited([
      { name: "mcp-token-m", who: caller.token.tokenId, limit: 120, windowSec: 60 },
    ]);
    if (byToken) return byToken;
  }
  if (req.method !== "POST")
    return rpcError(405, -32000, "This MCP server is stateless: send every message as a POST.", {
      allow: "POST",
    });

  const server = mcpServer(caller);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: MAX_BODY,
  });
  await server.connect(transport);
  try {
    const res = await transport.handleRequest(req);
    const headers = new Headers(res.headers);
    headers.set("cache-control", "no-store");
    // The answer is whole once handled (JSON, not a stream), so the server can close with it.
    const body = res.body ? await res.text() : null;
    return new Response(body, { status: res.status, headers });
  } finally {
    await server.close();
  }
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
