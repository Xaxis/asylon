/**
 * Proposed places in the database (asylon.proposals, migration 0008). Every write is audited here,
 * whichever way it came (the portal's forms or /api/mcp), under the member and, through MCP, the
 * token's name. A change that touches what the public sees revalidates /location, which is
 * prerendered and reads the featured places when it is built and whenever one changes.
 */
import "server-only";
import { revalidatePath } from "next/cache";
import { siteData } from "@/lib/location";
import {
  type Decision,
  nextStatus,
  type ProposalInput,
  PUBLIC_STATUSES,
  publicPoint,
  type Status,
} from "@/lib/proposals";
import { audit } from "./audit";
import { randomId } from "./crypto";
import { pg } from "./db";

/** Who is acting: a signed-in member, through the portal or through a token. */
export interface Actor {
  memberId: string;
  /** Who, in the records: the address, or the member id of a member without one. */
  actor: string;
  steward: boolean;
  admin: boolean;
  /** The access token's name, when the act came through /api/mcp. */
  via?: string;
}

export interface Proposal {
  id: string;
  proposer_id: string | null;
  name: string;
  lat: number;
  lon: number;
  country: string;
  why: string;
  sources: { url: string; says: string }[];
  status: Status;
  public_reason: string;
  decided_by: string | null;
  decided_at: Date | null;
  decision_note: string;
  featured_at: Date | null;
  region_id: string | null;
  created_at: Date;
  updated_at: Date;
}

/** A proposal as a steward or the admin sees it: its proposer by name and id, never by address. */
export interface ProposalWithProposer extends Proposal {
  proposer_name: string | null;
}

export type Outcome<T> = { ok: true; value: T } | { ok: false; reason: string };

// A function, not a constant: the database is reached only when a query runs, never on import.
const columns = () => pg()`p.id, p.proposer_id, p.name, p.lat, p.lon, p.country, p.why, p.sources,
  p.status, p.public_reason, p.decided_by, p.decided_at, p.decision_note, p.featured_at,
  p.region_id, p.created_at, p.updated_at`;

const isPublic = (s: Status) => PUBLIC_STATUSES.includes(s);

function auditOf(actor: Actor, action: string, detail: Record<string, unknown>) {
  return audit({
    actor: actor.actor,
    action,
    detail: { ...detail, ...(actor.via ? { via: "mcp", token: actor.via } : { via: "portal" }) },
  });
}

/** Most proposals a member may have waiting at once, so the queue stays one a person can read. */
export const MAX_OPEN = 25;

export async function propose(actor: Actor, input: ProposalInput): Promise<Outcome<Proposal>> {
  const [open] = await pg()<{ n: number }[]>`
    select count(*) as n from asylon.proposals
     where proposer_id = ${actor.memberId} and status = 'proposed'`;
  if ((open?.n ?? 0) >= MAX_OPEN)
    return {
      ok: false,
      reason: `You have ${MAX_OPEN} proposals waiting. Withdraw one, or wait for the founder.`,
    };
  const [row] = await pg()<Proposal[]>`
    insert into asylon.proposals as p (id, proposer_id, name, lat, lon, country, why, sources)
    values (${`p_${randomId(14)}`}, ${actor.memberId}, ${input.name}, ${input.lat}, ${input.lon},
            ${input.country}, ${input.why}, ${pg().json(input.sources)})
    returning ${columns()}`;
  if (!row) throw new Error("Saving the proposal returned no row.");
  await auditOf(actor, "proposal.created", { proposal: row.id, name: row.name });
  return { ok: true, value: row };
}

/** A member's own proposals, newest first. */
export async function myProposals(memberId: string): Promise<Proposal[]> {
  return pg()<Proposal[]>`
    select ${columns()} from asylon.proposals p
     where p.proposer_id = ${memberId} order by p.created_at desc`;
}

/** Every proposal, for the stewards and the admin, newest first. */
export async function allProposals(status?: Status): Promise<ProposalWithProposer[]> {
  return pg()<ProposalWithProposer[]>`
    select ${columns()}, nullif(m.display_name, '') as proposer_name
      from asylon.proposals p left join asylon.members m on m.id = p.proposer_id
     ${status ? pg()`where p.status = ${status}` : pg()``}
     order by p.created_at desc limit 500`;
}

/** Withdraws the member's own proposal. */
export async function withdraw(actor: Actor, id: string, why: string): Promise<Outcome<Proposal>> {
  return change(actor, id, "withdraw", { note: why, own: true });
}

/** The admin's decision on a proposal: feature, unfeature, research, score or decline. */
export async function decide(
  actor: Actor,
  id: string,
  decision: Exclude<Decision, "withdraw">,
  args: { reason?: string; note?: string; regionId?: string },
): Promise<Outcome<Proposal>> {
  if (!actor.admin) return { ok: false, reason: "Only the founder decides on proposals." };
  if (decision === "score") {
    const region = siteData().regions.find((r) => r.id === args.regionId);
    if (!region)
      return {
        ok: false,
        reason: `${args.regionId ?? "That"} is not a scored region in this deploy. Add it to data/regions.csv and its research to data/sites/, run pnpm data, deploy, then mark it scored.`,
      };
  }
  return change(actor, id, decision, args);
}

async function change(
  actor: Actor,
  id: string,
  decision: Decision,
  args: { reason?: string; note?: string; regionId?: string; own?: boolean },
): Promise<Outcome<Proposal>> {
  const out = await pg().begin(async (tx): Promise<Outcome<{ row: Proposal; from: Status }>> => {
    const [p] = await tx<{ status: Status; proposer_id: string | null }[]>`
      select status, proposer_id from asylon.proposals where id = ${id} for update`;
    if (!p || (args.own && p.proposer_id !== actor.memberId))
      return { ok: false, reason: "There is no such proposal of yours." };
    const step = nextStatus(p.status, decision);
    if (!step.ok) return step;
    const note = (args.note ?? args.reason ?? "").slice(0, 1000);
    const [row] = await tx<Proposal[]>`
      update asylon.proposals as p set
        status = ${step.to},
        public_reason = ${decision === "feature" ? (args.reason ?? "") : pg()`p.public_reason`},
        featured_at = ${decision === "feature" ? pg()`now()` : pg()`p.featured_at`},
        region_id = ${decision === "score" ? (args.regionId ?? null) : pg()`p.region_id`},
        decision_note = ${decision === "feature" ? pg()`p.decision_note` : note},
        decided_by = ${decision === "withdraw" ? pg()`p.decided_by` : actor.memberId},
        decided_at = ${decision === "withdraw" ? pg()`p.decided_at` : pg()`now()`},
        updated_at = now()
      where p.id = ${id}
      returning ${columns()}`;
    if (!row) throw new Error("Updating the proposal returned no row.");
    return { ok: true, value: { row, from: p.status } };
  });
  if (!out.ok) return out;
  const { row, from } = out.value;
  await auditOf(
    actor,
    decision === "withdraw" ? "proposal.withdrawn" : `admin.proposal_${decision}`,
    {
      proposal: row.id,
      name: row.name,
      from,
      to: row.status,
      ...(row.proposer_id && decision !== "withdraw" ? { memberId: row.proposer_id } : {}),
      ...(decision === "feature" ? { reason: row.public_reason } : { note: row.decision_note }),
      ...(row.region_id && decision === "score" ? { region: row.region_id } : {}),
    },
  );
  if (isPublic(from) || isPublic(row.status)) revalidatePath("/location");
  return { ok: true, value: row };
}

/** A place as the public sees it: no proposer, the point to one decimal place. */
export interface PublicPlace {
  id: string;
  name: string;
  lat: number;
  lon: number;
  country: string;
  why: string;
  reason: string;
  status: Status;
  featured_at: string | null;
  region_id: string | null;
  sources: { url: string; says: string }[];
}

export function toPublic(p: Proposal): PublicPlace {
  return {
    id: p.id,
    name: p.name,
    ...publicPoint(p),
    country: p.country,
    why: p.why,
    reason: p.public_reason,
    status: p.status,
    featured_at: p.featured_at ? p.featured_at.toISOString().slice(0, 10) : null,
    region_id: p.region_id,
    sources: p.sources,
  };
}

/** The featured, researching and scored places, oldest featured first. */
export async function publicPlaces(): Promise<PublicPlace[]> {
  const rows = await pg()<Proposal[]>`
    select ${columns()} from asylon.proposals p
     where p.status in ('featured', 'researching', 'scored')
     order by p.featured_at asc nulls last, p.created_at asc`;
  return rows.map(toPublic);
}
