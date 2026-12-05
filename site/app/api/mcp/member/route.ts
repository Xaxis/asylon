/**
 * /api/mcp/member: the same MCP server as /api/mcp, for members only. A request without a token is
 * answered 401 with where to sign in (RFC 9728), so an app such as claude.ai, given this address as
 * a connector, signs the member in through the portal with OAuth instead of asking for a token.
 */
import { mcpHandler } from "@/server/mcp/http";

export const dynamic = "force-dynamic";

const handle = mcpHandler({ signedIn: true });
export const POST = handle;
export const GET = handle;
export const DELETE = handle;
