/**
 * Every tool the MCP server at /api/mcp offers: its name, the scope it needs, what it is for (written
 * for an agent: when to use it and what comes back), its input, parsed with zod at the edge, and its
 * hints. Pure, so the server (site/server/mcp/server.ts), the Connect page and the tests share one
 * list. A caller is offered only the tools its token's scopes allow; with no token, the public ones.
 */
import { z } from "zod";
import {
  countryCode,
  latitude,
  longitude,
  proposalId,
  proposalInput,
  reason,
  regionId,
  STATUSES,
} from "./proposals.ts";
import type { Scope } from "./scopes.ts";
import { reasonSchema } from "./settings.ts";
import { CRITERION_IDS, type Criterion } from "./stages.ts";

/** "public" needs no token; the others need that scope. */
export type ToolScope = "public" | Exclude<Scope, "read">;

export interface ToolHints {
  readOnlyHint: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint: boolean;
}

export interface ToolSpec {
  name: string;
  title: string;
  scope: ToolScope;
  description: string;
  input: z.ZodObject;
  hints: ToolHints;
  /** Claude Code keeps it in view rather than behind its tool search. */
  alwaysLoad?: boolean;
}

/** Keeps each tool's own name and input type, so every handler is typed by its schema. */
const tool = <const N extends string, I extends z.ZodObject>(
  t: Omit<ToolSpec, "name" | "input"> & { name: N; input: I },
) => t;

const READ: ToolHints = { readOnlyHint: true, idempotentHint: true, openWorldHint: false };
const change = (destructive: boolean, idempotent: boolean): ToolHints => ({
  readOnlyHint: false,
  destructiveHint: destructive,
  idempotentHint: idempotent,
  openWorldHint: false,
});

const CATEGORIES = ["ai", "bio", "war", "grid", "natural", "climate", "social"] as const;

const none = z.strictObject({});

export const TOOLS = [
  tool({
    name: "get_connection",
    title: "Who this connection is",
    scope: "public",
    description:
      "Says who this connection reads as: signed out (public tools only), or a member by display name with their role, the token's name, its scopes and when it ends, and which tools those scopes open. Call it first when unsure what you may do.",
    input: none,
    hints: READ,
    alwaysLoad: true,
  }),
  tool({
    name: "list_regions",
    title: "List and search the scored regions",
    scope: "public",
    description:
      "Lists the candidate regions Asylon has researched and scored, in ranked order. Each row: id, name, country, rank (overall), protection_rank (its place on protection among the regions a household of US citizens can reach, null when it does not reach the legal floors), reaches, protection (resilience, 0 to 10), practicality (feasibility, 0 to 10), overall, gated (the legal criterion that capped practicality) and every criterion's score. Filter by words in the name or id, by country, or to the regions that reach the floors. Use get_region for one region's notes and source keys.",
    input: z.strictObject({
      query: z
        .string()
        .trim()
        .max(80)
        .optional()
        .describe("Words that must appear in the name or id."),
      country: z
        .string()
        .regex(/^[A-Za-z]{2}$/, "A two-letter country code.")
        .optional()
        .describe("Only this country, as its ISO code (US, NZ, UY)."),
      reaches_only: z
        .boolean()
        .optional()
        .describe(
          "Only regions a household of US citizens can reach (the published rule's floors).",
        ),
      order: z
        .enum(["rank", "protection"])
        .optional()
        .describe(
          "rank: overall rank (default). protection: the published rule's protection order.",
        ),
      limit: z.number().int().min(1).max(100).optional().describe("Rows, up to 100. Default 25."),
    }),
    hints: READ,
    alwaysLoad: true,
  }),
  tool({
    name: "get_region",
    title: "One region in full",
    scope: "public",
    description:
      "One scored region in full: its ranks, protection and practicality, every criterion's score with the rule that made it, and, for researched criteria, the research note and its source keys (open them with get_source); the facts the computed criteria came from; the nearest nuclear target; which scores were filled with the cross-country median for want of research; strengths, weaknesses and confidence.",
    input: z.strictObject({ id: regionId.describe("The region id, such as uy-lavalleja.") }),
    hints: READ,
  }),
  tool({
    name: "get_choice",
    title: "The current choice and its rule",
    scope: "public",
    description:
      "The choice the site shows now: the primary region and its backups in force (under the founder's settings, if any, with how they were picked), beside the research's own decision; the rule that picked them (protection first among the regions every household can reach), the legal floors, the village size in force, and the write-up's why and against for each region it covers (each point with source keys).",
    input: none,
    hints: READ,
  }),
  tool({
    name: "get_settings",
    title: "The founder's settings in force",
    scope: "public",
    description:
      "What the founder has set that changes the public site, as every page discloses it: the ranking (location.ranking), a pinned primary and backups (location.pin) and the village size (plan.people). For each: the value, the same value in words, the reason given, when, by whom (the founder, a steward by name, or the founding circle by a binding vote) and its version. A key not listed is at the published default. get_choice shows the choice these settings lead to.",
    input: none,
    hints: READ,
  }),
  tool({
    name: "get_votes",
    title: "The founding circle's vote",
    scope: "public",
    description:
      "The founding circle's vote on where the village goes, read only. Without a round: how it works (who votes, the Schulze method, when a round binds) and every round with its dates, state and, once counted, its result in brief. With a round: that round in full: its ballot, and once counted the turnout and roll, whether it binds, the order, the first choice and backups, both matrices (head to head, and strongest paths as support and opposition), the advisory count apart, and every counted ballot's ledger leaf. Never anyone's ballot, and never who voted. Ballots are cast only in the members area, not here.",
    input: z.strictObject({
      round: z
        .number()
        .int()
        .positive()
        .optional()
        .describe("A round's number, 1 for the first. Leave out for every round in brief."),
    }),
    hints: READ,
  }),
  tool({
    name: "get_source",
    title: "A source by key",
    scope: "public",
    description:
      "Looks up a source key cited anywhere in Asylon (a [@key] in the research, a key in a score's sources): title, authors, publisher, date, URL, type, when it was read and what it is used for.",
    input: z.strictObject({
      key: z
        .string()
        .regex(/^[a-z0-9][a-z0-9_-]{0,79}$/, "A source key is lowercase letters, digits, - or _.")
        .describe("The source key, such as xia2022nuclearwinter."),
    }),
    hints: READ,
  }),
  tool({
    name: "list_threats",
    title: "The threats and what a village can do",
    scope: "public",
    description:
      "The threat model: each threat's id, name, category, one-line summary, likelihood over 25 years in words, severity (1 to 5) and what a village of 10 to 100 can fully defend, can only soften, and cannot touch. Filter by category. Use get_threat for mechanism, warning signs, defenses and sources.",
    input: z.strictObject({
      category: z.enum(CATEGORIES).optional().describe("Only this category."),
    }),
    hints: READ,
  }),
  tool({
    name: "get_threat",
    title: "One threat in full",
    scope: "public",
    description:
      "One threat in full: mechanism, likelihood with its basis, note and sources, severity, warning signs, defenses (most effective first), what a village can defend, soften and not touch, and which site criteria location acts through.",
    input: z.strictObject({
      id: z
        .string()
        .regex(/^[a-z0-9][a-z0-9-]{0,79}$/, "A threat id is lowercase words joined by -.")
        .describe("The threat id from list_threats."),
    }),
    hints: READ,
  }),
  tool({
    name: "get_roadmap",
    title: "The phased roadmap",
    scope: "public",
    description:
      "The phases from one household today (Phase 0) to a village of 100: each phase's goal, size, how long it takes and when it falls, its checklist and the gates it must pass, with sources.",
    input: none,
    hints: READ,
  }),
  tool({
    name: "plan_village",
    title: "The plan for a region, size and diet",
    scope: "public",
    description:
      "Runs Asylon's capacity and cost model for a region, a number of people and a diet: land by use, each system's capital and yearly cost as low, central and high, totals and per person, what the inputs cannot price, and the inputs that move the cost most. Give overrides to ask a what-if: each named model input is set to your value (no swing) and echoed back beside its published value, and the answer is labelled a what-if, not the published plan. The region defaults to the chosen primary.",
    input: z.strictObject({
      region: regionId.optional().describe("A scored region id. Default: the chosen primary."),
      people: z.number().int().min(1).max(500).describe("How many people, 1 to 500."),
      diet: z
        .enum(["plant", "meat"])
        .optional()
        .describe("plant: plants with dairy and eggs (default). meat: more meat."),
      overrides: z
        .record(
          z.string().regex(/^[a-z0-9_]{1,80}$/, "An input id is lowercase words joined by _."),
          z.number(),
        )
        .refine((o) => Object.keys(o).length <= 20, "At most 20 overrides.")
        .optional()
        .describe('Model inputs to change, by id, such as { "kcal_per_person_day": 2800 }.'),
    }),
    hints: READ,
  }),
  tool({
    name: "model_point",
    title: "Model any point",
    scope: "public",
    description:
      "For any latitude, longitude and country, what Asylon can honestly say now: the criteria its own data can score for that point (distance to the nearest listed nuclear target; the island rule for an island country; the country's criteria if the country is researched), each with its rule; the country's research record; and every criterion it cannot score yet with what it needs (a dataset the scripts fetch, or region research), plus each region research field with its rubric. A point gets no overall score and no rank: it becomes a region only once its research is written and scored.",
    input: z.strictObject({ lat: latitude, lon: longitude, country: countryCode }),
    hints: READ,
    alwaysLoad: true,
  }),
  tool({
    name: "waiting_for_me",
    title: "What waits for you",
    scope: "mine",
    description:
      "Lists what waits on this member in the portal, as the overview does: proposals on whose roll they are and have not answered, with when each closes; an open round of the vote on the location they have not voted in; how many exchange entries wait for them to confirm or decline, with when the first lapses; their own wallets due a refresh, by the name they gave each, with when its lock opens; and how many messages from the stewards they have not opened, never what the messages say. Each has a link to the page where they answer it. It only reads: answering happens in the portal, never through a token.",
    input: none,
    hints: READ,
  }),
  tool({
    name: "propose_place",
    title: "Propose a candidate place",
    scope: "propose",
    description:
      "Proposes a place for Asylon to consider as a candidate region: a name, a representative point for the area (a town or valley, never a home), the country, why it deserves research, and optionally sources by URL with what each says. It starts as proposed, seen by the stewards and the founder. If the founder features it, its name, point (to one decimal place, about 11 km), country and why are shown on the public site and kept in the public research record; the proposer's name and address never are. Say what you will propose before you do it.",
    input: proposalInput.strict(),
    hints: change(false, false),
  }),
  tool({
    name: "my_proposals",
    title: "Your proposals",
    scope: "propose",
    description:
      "Lists the places this member has proposed, newest first: id, name, point, country, why, sources, status, the founder's public reason when featured, the last decision's note and, once scored, the region id.",
    input: none,
    hints: READ,
  }),
  tool({
    name: "withdraw_proposal",
    title: "Withdraw your proposal",
    scope: "propose",
    description:
      "Withdraws one of this member's own proposals while it is proposed or featured; a featured one leaves the public site. Not possible once it is handed to research or scored.",
    input: z.strictObject({
      id: proposalId,
      reason: z.string().trim().max(1000).optional().describe("Why, for the record. Optional."),
    }),
    hints: change(true, true),
  }),
  tool({
    name: "list_proposals",
    title: "Every proposal",
    scope: "steward",
    description:
      "Every proposed place, newest first, optionally of one status: the proposal, its proposer (display name and member id, never an address), status, decisions, and what can be computed for its point now (model_point's computed criteria).",
    input: z.strictObject({ status: z.enum(STATUSES).optional().describe("Only this status.") }),
    hints: READ,
  }),
  tool({
    name: "feature_proposal",
    title: "Feature a proposal on the site",
    scope: "admin",
    description:
      "Features a proposed (or declined) place on the public Location page, under 'Places the founder is considering', with your reason shown beside it. The page says plainly it is not ranked or scored. Say what you will feature and the reason before you do it.",
    input: z.strictObject({
      id: proposalId,
      reason: reason.describe("Why the founder is considering it. Shown publicly."),
    }),
    hints: change(false, true),
  }),
  tool({
    name: "unfeature_proposal",
    title: "Take a proposal off the site",
    scope: "admin",
    description:
      "Takes a featured place off the public Location page and back to proposed. The reason is kept in the record, not shown publicly.",
    input: z.strictObject({ id: proposalId, reason: reason.describe("Why, for the record.") }),
    hints: change(true, true),
  }),
  tool({
    name: "hand_to_research",
    title: "Hand a proposal to research",
    scope: "admin",
    description:
      "Marks a featured place as handed to research: it stays on the public page as research under way, and scripts/pull-proposals.ts writes it to data/proposals.json so its research can be written in the repository like every other region's.",
    input: z.strictObject({
      id: proposalId,
      note: reason.describe("What research should look at first."),
    }),
    hints: change(false, true),
  }),
  tool({
    name: "mark_scored",
    title: "Mark a proposal scored",
    scope: "admin",
    description:
      "Marks a place in research as scored once its region is in data/regions.csv, its research in data/sites/ and `pnpm data` has scored it. Takes the region id, which must be one of the scored regions this deploy holds.",
    input: z.strictObject({
      id: proposalId,
      region_id: regionId.describe("The scored region's id."),
    }),
    hints: change(false, true),
  }),
  tool({
    name: "decline_proposal",
    title: "Decline a proposal",
    scope: "admin",
    description:
      "Declines a proposed, featured or researching place; a featured one leaves the public page. The reason is shown to the proposer, not publicly. A declined place may be featured later.",
    input: z.strictObject({ id: proposalId, reason: reason.describe("Why, for the proposer.") }),
    hints: change(true, true),
  }),
  tool({
    name: "read_audit_log",
    title: "Read the audit log",
    scope: "admin",
    description:
      "The newest entries of the audit log: when, what was done, by whom (display name and member id; addresses are masked) and through which token, with the entry's detail. Filter by an action prefix such as 'admin.' or 'proposal.'.",
    input: z.strictObject({
      limit: z
        .number()
        .int()
        .min(1)
        .max(200)
        .optional()
        .describe("Entries, up to 200. Default 50."),
      action: z
        .string()
        .regex(/^[a-z_.]{1,60}$/, "An action prefix is lowercase words, . and _.")
        .optional()
        .describe("Only actions starting with this, such as 'proposal.'."),
    }),
    hints: READ,
  }),
  tool({
    name: "save_setting",
    title: "Change one of the founder's settings",
    scope: "admin",
    description:
      "Saves one setting as a new version, exactly as the admin page's form does: the value is checked by the same rules, the change and its reason are written to the audit log and as a public ledger entry, and every public page follows it from its next visit and says what was set. Keys and values: plan.people, a whole number of people; location.pin, {primary, backups: [id, id]} with region ids from list_regions; location.ranking, an object shaped as get_settings shows it. null puts a key back to its published default. Read get_settings first, and say what you will change and why before you do: it is public and permanent in the record.",
    input: z.strictObject({
      key: z.enum(["location.ranking", "location.pin", "plan.people"]),
      value: z
        .union([z.number(), z.record(z.string(), z.unknown()), z.null()])
        .describe("The new value for the key, or null for the published default."),
      reason: reasonSchema.describe("Why, shown publicly with the setting."),
    }),
    hints: change(false, false),
  }),
  tool({
    name: "list_applications",
    title: "The open applications",
    scope: "steward",
    description:
      "The applications waiting for the stewards, oldest first, as the queue shows them: who applied (display name and member id, never an address), from which stage to which, its status, the applicant's answers, the steps of the stage they applied from and whether each is done, the conversation so far, their earlier applications and decisions, and the stage history. It also gives the written criteria a decision may rest on and what may never count. Read it before decide_application.",
    input: none,
    hints: READ,
  }),
  tool({
    name: "decide_application",
    title: "Decide an application",
    scope: "steward",
    description:
      "A steward's decision on one open application, exactly as the queue's form makes it: approve (the member moves to the stage applied for; an acceptance into the founding group, never membership of the co-operative), ask (a question; it stays open) or decline (the reason is what the applicant reads, and they may ask once to reconsider). Approve and decline name one written criterion from list_applications; no decision may rest on beliefs or the grounds it lists as never counting. The applicant is emailed and the decision is audited under you and this token. Nobody decides their own application. This decides someone's place in a village: say what you will decide, on which criterion and why, and have your person confirm it, before you call it.",
    input: z.strictObject({
      id: z
        .string()
        .regex(
          /^app_[A-Za-z0-9_-]{12}$/,
          "An application id is app_ and 12 letters, digits, _ or -.",
        )
        .describe("The application, from list_applications."),
      move: z.enum(["approve", "ask", "decline"]),
      criterion: z
        .enum(CRITERION_IDS as [Criterion, ...Criterion[]])
        .optional()
        .describe("The written criterion an approval or decline rests on. Not for a question."),
      note: z
        .string()
        .trim()
        .min(3)
        .max(2000)
        .describe(
          "Why, for the record; for ask, the question; for decline, the reason the applicant reads.",
        ),
    }),
    hints: change(true, false),
  }),
] as const;

export type Tool = (typeof TOOLS)[number];
export type ToolName = Tool["name"];
/** A tool's input once zod has parsed it. */
export type InputOf<N extends ToolName> = z.output<Extract<Tool, { name: N }>["input"]>;

/** The tools a caller with these scopes is offered: the public ones, and each scope's own. */
export function toolsFor(scopes: readonly Scope[]): Tool[] {
  return TOOLS.filter((t) => t.scope === "public" || scopes.includes(t.scope));
}
