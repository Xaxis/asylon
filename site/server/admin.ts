/**
 * What the admin panel reads: the portal's state at a glance. Read-only; every change the panel
 * makes goes through its own server action, which checks the admin and writes the audit log.
 */
import "server-only";
import { asStage, signingSteps } from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import { opensWith, publishEffect } from "@/lib/register";
import { ROOT } from "@/lib/repo";
import { pg, withClient } from "./db";
import { publishedVersions, type RegisterFile, readRegister } from "./documents";
import { env } from "./env";
import type { Member } from "./members";

/** A version's title as its file gives it ("Code of conduct"), or its id if the file is gone. */
export function titleOf(id: string, version: number): string {
  return readRegister(ROOT).find((f) => f.id === id && f.version === version)?.title ?? id;
}

/** A version in agreements/ and what the database holds of it. */
export type DocState =
  | { state: "published"; at: Date }
  // What publishing it would change, and the part of the portal it opens, if any.
  | { state: "unpublished"; effect: string; opens: string | undefined }
  // Published, but the file no longer hashes the same: publishing stops until it is a new version.
  | { state: "changed"; at: Date; published: string };

/** Every version in agreements/, with what the database holds of it. */
export async function register(): Promise<(RegisterFile & DocState)[]> {
  const files = readRegister(ROOT);
  const held = await withClient((c) => publishedVersions(c));
  // The newest published version of each document: the one members see now.
  const inForce = new Map<string, number>();
  for (const f of files)
    if (held.has(`${f.id}@${f.version}`) && f.version > (inForce.get(f.id) ?? 0))
      inForce.set(f.id, f.version);
  const steps = signingSteps(pathway());
  return files.map((f) => {
    const h = held.get(`${f.id}@${f.version}`);
    if (!h) {
      const next = steps.get(f.id)?.next;
      return {
        ...f,
        state: "unpublished",
        effect: publishEffect(f, inForce.get(f.id), next && asStage(next)),
        opens: opensWith(f, inForce.get(f.id)),
      };
    }
    if (h.sha256 !== f.sha256)
      return { ...f, state: "changed", at: h.published_at, published: h.sha256 };
    return { ...f, state: "published", at: h.published_at };
  });
}

/**
 * What waits on the founder alone, for their own overview: places members proposed that no one has
 * decided, versions whose publishing opens part of the portal, and published files that changed.
 */
export async function founderWaits(): Promise<{
  places: number;
  opens: { title: string; version: number; opens: string }[];
  changed: number;
}> {
  const [docs, [p]] = await Promise.all([
    register(),
    pg()<
      { n: number }[]
    >`select count(*)::int as n from asylon.proposals where status = 'proposed'`,
  ]);
  return {
    places: p?.n ?? 0,
    opens: docs.flatMap((d) =>
      d.state === "unpublished" && d.opens
        ? [{ title: d.title, version: d.version, opens: d.opens }]
        : [],
    ),
    changed: docs.filter((d) => d.state === "changed").length,
  };
}

export interface Overview {
  members: { total: number; week: number; month: number; byStage: Record<string, number> };
  signatures: { doc_id: string; doc_version: number; signed: number; withdrawn: number }[];
  keys: { keys: number; members: number };
  pledges: {
    count: number;
    members: number;
    totals: { kind: string; unit: string; count: number; amount: number }[];
  };
  notices: { count: number; last: Date | null };
  ledger: {
    open: number;
    lastBatch: string | null;
    lastBatchAt: Date | null;
    lastAnchored: number | null;
    lastAnchoredAt: Date | null;
    pending: number;
    unstamped: number;
  };
  mail: boolean;
  build: string;
}

export async function overview(): Promise<Overview> {
  const sql = pg();
  const [counts, stages, signatures, totals, ledger] = await Promise.all([
    sql<
      {
        total: number;
        week: number;
        month: number;
        keys: number;
        key_members: number;
        pledges: number;
        pledgers: number;
        notices: number;
        last_notice: Date | null;
      }[]
    >`
      select (select count(*) from asylon.members) as total,
             (select count(*) from asylon.members where created_at > now() - interval '7 days') as week,
             (select count(*) from asylon.members where created_at > now() - interval '30 days') as month,
             (select count(*) from asylon.keys where revoked_at is null) as keys,
             (select count(distinct member_id) from asylon.keys where revoked_at is null) as key_members,
             (select count(*) from asylon.pledges where status = 'active') as pledges,
             (select count(distinct member_id) from asylon.pledges where status = 'active') as pledgers,
             (select count(*) from asylon.notices) as notices,
             (select max(created_at) from asylon.notices) as last_notice`,
    sql<{ stage: string; n: number }[]>`
      select stage, count(*) as n from asylon.members group by stage`,
    sql<Overview["signatures"]>`
      select doc_id, doc_version,
             count(*) filter (where revoked_at is null) as signed,
             count(*) filter (where revoked_at is not null) as withdrawn
        from asylon.signatures group by doc_id, doc_version order by doc_id, doc_version`,
    sql<Overview["pledges"]["totals"]>`
      select kind, unit, count(*) as count, sum(amount) as amount
        from asylon.pledges where status = 'active' group by kind, unit order by kind, unit`,
    sql<
      {
        open: number;
        last_batch: string | null;
        last_batch_at: Date | null;
        last_anchored: number | null;
        last_anchored_at: Date | null;
        pending: number;
        unstamped: number;
      }[]
    >`
      select (select count(*) from asylon.ledger_entries where batch_id is null) as open,
             b.id as last_batch, b.created_at as last_batch_at,
             a.anchored_height as last_anchored, a.anchored_at as last_anchored_at,
             (select count(*) from asylon.ledger_batches
               where anchored_height is null and ots ? 'proof') as pending,
             (select count(*) from asylon.ledger_batches where not ots ? 'proof') as unstamped
        from (select 1) one
        left join lateral (select id, created_at from asylon.ledger_batches
                            order by last_seq desc limit 1) b on true
        left join lateral (select anchored_height, anchored_at from asylon.ledger_batches
                            where anchored_height is not null
                            order by anchored_height desc limit 1) a on true`,
  ]);
  const c = counts[0];
  const l = ledger[0];
  return {
    members: {
      total: c?.total ?? 0,
      week: c?.week ?? 0,
      month: c?.month ?? 0,
      byStage: Object.fromEntries(stages.map((s) => [s.stage, s.n])),
    },
    signatures: [...signatures],
    keys: { keys: c?.keys ?? 0, members: c?.key_members ?? 0 },
    pledges: { count: c?.pledges ?? 0, members: c?.pledgers ?? 0, totals: [...totals] },
    notices: { count: c?.notices ?? 0, last: c?.last_notice ?? null },
    ledger: {
      open: l?.open ?? 0,
      lastBatch: l?.last_batch ?? null,
      lastBatchAt: l?.last_batch_at ?? null,
      lastAnchored: l?.last_anchored ?? null,
      lastAnchoredAt: l?.last_anchored_at ?? null,
      pending: l?.pending ?? 0,
      unstamped: l?.unstamped ?? 0,
    },
    // Whether a key is present, never the key.
    mail: env().RESEND_API_KEY !== undefined,
    build: process.env.ASYLON_BUILD ?? "dev",
  };
}

export interface MemberRow {
  id: string;
  email: string | null;
  display_name: string;
  stage: string;
  created_at: Date;
  sessions: number;
}

/** Every member, newest first, with how many live sessions each has. */
export async function members(): Promise<MemberRow[]> {
  return pg()<MemberRow[]>`
    select m.id, m.email, m.display_name, m.stage, m.created_at,
           (select count(*) from asylon.sessions s
             where s.member_id = m.id and s.idle_until > now() and s.ends_at > now()) as sessions
      from asylon.members m order by m.created_at desc limit 1000`;
}

/** One member's whole record, for the admin's member page. */
export async function memberRecord(id: string) {
  const sql = pg();
  const [member] = await sql<(Member & { updated_at: Date })[]>`
    select * from asylon.members where id = ${id}`;
  if (!member) return null;
  const [history, signatures, keys, pledges, counts, appointed] = await Promise.all([
    sql<
      {
        from_stage: string | null;
        to_stage: string;
        at: Date;
        by_email: string | null;
        note: string;
        criterion: string | null;
      }[]
    >`
      select from_stage, to_stage, at, by_email, note, criterion
        from asylon.stage_history where member_id = ${id} order by at desc`,
    sql<
      {
        doc_id: string;
        doc_version: number;
        signed_name: string;
        key_address: string | null;
        signed_at: Date;
        revoked_at: Date | null;
      }[]
    >`
      select doc_id, doc_version, signed_name, key_address, signed_at, revoked_at
        from asylon.signatures where member_id = ${id} order by signed_at desc`,
    sql<
      {
        address: string;
        network: string;
        label: string;
        verified_at: Date;
        revoked_at: Date | null;
      }[]
    >`
      select address, network, label, verified_at, revoked_at
        from asylon.keys where member_id = ${id} order by verified_at desc`,
    sql<
      {
        kind: string;
        amount: number;
        unit: string;
        condition: string;
        status: string;
        created_at: Date;
        withdrawn_at: Date | null;
        signed: boolean;
      }[]
    >`
      select kind, amount, unit, condition, status, created_at, withdrawn_at,
             key_address is not null as signed
        from asylon.pledges where member_id = ${id} order by created_at desc`,
    sql<{ sessions: number; entries: number; skills: number; checklist: number }[]>`
      select (select count(*) from asylon.sessions
               where member_id = ${id} and idle_until > now() and ends_at > now()) as sessions,
             (select count(*) from asylon.ledger_entries where member_id = ${id}) as entries,
             (select count(*) from asylon.member_skills where member_id = ${id}) as skills,
             (select count(*) from asylon.checklist where member_id = ${id}) as checklist`,
    sql<{ appointed_at: Date }[]>`
      select appointed_at from asylon.steward_appointments
       where member_id = ${id} and removed_at is null`,
  ]);
  return {
    member,
    history: [...history],
    signatures: [...signatures],
    keys: [...keys],
    pledges: [...pledges],
    counts: counts[0] ?? { sessions: 0, entries: 0, skills: 0, checklist: 0 },
    appointedAt: appointed[0]?.appointed_at ?? null,
  };
}
