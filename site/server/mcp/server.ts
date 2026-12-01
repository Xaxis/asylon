/**
 * Asylon as an MCP server: a fresh McpServer per request (app/api/mcp/route.ts), offering the tools
 * the caller's scopes allow (site/lib/mcp-tools.ts) and nothing else. Each answer is structured
 * content and the same JSON as text; a refusal is a tool error in plain words, never a protocol
 * error.
 *
 * Hooks for tools other work adds, once it merges. Each is a spec in site/lib/mcp-tools.ts (its
 * scope, an agent-facing description, a zod input) and a handler in ./handlers.ts that calls the
 * same server function the portal's form calls, with `actorOf(c)` as the viewer, so it is checked
 * and audited the same way:
 * - Settings (site/server/settings.ts, the settings work): `get_settings` (public: what is in force,
 *   from `readSettings`) and `save_setting` (admin: `saveSetting(key, value, reason, viewer)`,
 *   which takes a Viewer; build one from the token's member, steward and admin flags).
 * - Applications (the pathway's application work): `list_applications` (steward) and
 *   `decide_application` (steward or admin, as that work's own rules say).
 */
import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { type Tool, toolsFor } from "@/lib/mcp-tools";
import type { Caller } from "./caller";
import { HANDLERS, Refusal } from "./handlers";

/** Claude Code keeps a tool with this `_meta` key in view rather than behind its tool search. */
const ALWAYS_LOAD = "anthropic/alwaysLoad";
/** The scope a tool needs, for a client that wants to know before it calls. */
const SCOPE = "asylon/scope";

function instructions(c: Caller): string {
  const who = c.token
    ? `This connection acts for ${c.token.displayName || "a member"} (${c.token.admin ? "the founder, admin" : c.token.steward ? "a steward" : "a member"}) through the token "${c.token.tokenName}", with the scopes ${c.scopes.join(", ")}.`
    : "This connection is signed out: it reads the public research only. A member makes an access token on the Account page to propose places.";
  return [
    "Asylon is an open research program for a self-sustaining village of 10 to 100 people, built to be as safe as practical from the realistic end games of advanced AI, pandemics and large-scale destruction. Every number is a sourced input or derived by the model; every claim cites a source key.",
    who,
    "Start with get_choice for the published choice and why, or list_regions for the ranking; get_region gives one region's scores with their notes and source keys, and get_source opens a key. list_threats says what a village can and cannot do about each threat. plan_village runs the capacity and cost model; with overrides it is a what-if, and say so. model_point says what can honestly be computed for any point now and what research it still needs: never present a point as scored or ranked.",
    c.scopes.includes("propose")
      ? "propose_place proposes a candidate place; say what you will propose before you do it. A proposal is not a scored region until its research is written in the repository and scored."
      : "",
    c.scopes.includes("admin")
      ? "As the founder: feature_proposal puts a place on the public Location page with a public reason; hand_to_research, mark_scored, unfeature_proposal and decline_proposal move it on. Say what will change, and the public reason, before you do it."
      : "",
    "Be calm and plain. Give the person the `link` fields to open the site itself.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

async function answer(fn: () => Promise<Record<string, unknown>> | Record<string, unknown>) {
  try {
    const data = await fn();
    return {
      content: [{ type: "text", text: JSON.stringify(data) }],
      structuredContent: data,
    } satisfies CallToolResult;
  } catch (e) {
    if (e instanceof Refusal)
      return {
        isError: true,
        content: [{ type: "text", text: e.message }],
      } satisfies CallToolResult;
    console.error("mcp tool failed:", e instanceof Error ? e.message : e);
    return {
      isError: true,
      content: [
        { type: "text", text: "Something went wrong on Asylon's side. Try again shortly." },
      ],
    } satisfies CallToolResult;
  }
}

function register(server: McpServer, t: Tool, c: Caller) {
  const handler = HANDLERS[t.name] as (
    input: unknown,
    c: Caller,
  ) => ReturnType<typeof HANDLERS.get_connection>;
  server.registerTool(
    t.name,
    {
      title: t.title,
      description:
        t.scope === "public" ? t.description : `${t.description} Needs the ${t.scope} scope.`,
      inputSchema: t.input,
      annotations: { title: t.title, ...t.hints },
      _meta: {
        [SCOPE]: t.scope,
        ...("alwaysLoad" in t && t.alwaysLoad ? { [ALWAYS_LOAD]: true } : {}),
      },
    },
    (input: unknown) => answer(() => handler(input, c)),
  );
}

export function mcpServer(c: Caller): McpServer {
  const server = new McpServer(
    {
      name: "asylon",
      title: "Asylon",
      version: "1.0.0",
      websiteUrl: c.origin,
      icons: [{ src: `${c.origin}/icon.svg`, mimeType: "image/svg+xml" }],
    },
    { instructions: instructions(c), capabilities: { tools: { listChanged: false } } },
  );
  for (const t of toolsFor(c.scopes)) register(server, t, c);
  return server;
}
