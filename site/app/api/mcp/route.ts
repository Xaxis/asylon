/**
 * /api/mcp: Asylon's MCP server, open. Without a token, only the public read tools; with
 * `Authorization: Bearer asy_...`, a member's token, what its scopes allow. server/mcp/http.ts
 * answers it, and /api/mcp/member, which refuses a request without a token.
 */
import { mcpHandler } from "@/server/mcp/http";

export const dynamic = "force-dynamic";

const handle = mcpHandler({ signedIn: false });
export const POST = handle;
export const GET = handle;
export const DELETE = handle;
