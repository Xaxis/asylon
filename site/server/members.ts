import "server-only";
import { randomBytes } from "node:crypto";
import { type Evidence, profileMissing, stageQuests, stepOf } from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import { type Criterion, STAGE_IDS, type Stage } from "@/lib/stages";
import { audit } from "./audit";
import { endAllSessions } from "./auth/sessions";
import { pg } from "./db";
import { appendEntry } from "./ledger";
import { forgetErased } from "./oc/site";
import type { Sql } from "./sql";

export interface Member {
  id: string;
  /** Null for a member who joined with orangecheck and has not added an address. */
  email: string | null;
  /** Their orangecheck id: made for them through Connect, or their own from signing in with it. */
  did_oc: string | null;
  did_oc_from: "connect" | "signin" | null;
  /** The orangecheck account the member linked to sign in with (migration 0012). */
  did_oc_linked: string | null;
  created_at: Date;
  display_name: string;
  stage: Stage;
  stage_changed_at: Date;
  home_region: string;
  country: string;
  household_adults: number;
  household_children: number;
  relocate_window: string;
  phases: string[];
  capital_band: string;
  hours_per_month: number;
  about: string;
  directory_opt_in: boolean;
  email_updates: boolean;
}

export const newId = (prefix: string) => `${prefix}_${randomBytes(9).toString("base64url")}`;

export async function getMember(id: string): Promise<Member> {
  const [m] = await pg()<Member[]>`select * from asylon.members where id = ${id}`;
  if (!m) throw new Error("No such member.");
  return m;
}

/** What a member has done so far, for the overview and for moving to correspondent. */
export async function progress(memberId: string, q: Sql = pg()) {
  const [row] = await q<
    {
      skills: number;
      checklist: number;
      pledges: number;
      keys: number;
      signed: string[];
      entries: number;
    }[]
  >`
    select
      (select count(*) from asylon.member_skills where member_id = ${memberId}) as skills,
      (select count(*) from asylon.checklist where member_id = ${memberId}) as checklist,
      (select count(*) from asylon.pledges where member_id = ${memberId} and status = 'active') as pledges,
      (select count(*) from asylon.keys where member_id = ${memberId} and revoked_at is null) as keys,
      array(select doc_id from asylon.signatures where member_id = ${memberId} and revoked_at is null) as signed,
      (select count(*) from asylon.ledger_entries where member_id = ${memberId}) as entries`;
  return row ?? { skills: 0, checklist: 0, pledges: 0, keys: 0, signed: [], entries: 0 };
}

export function profileComplete(m: Member): boolean {
  return profileMissing(m).length === 0;
}

/**
 * What the portal knows of a member for the published steps (data/pathway.json). Inside a
 * transaction, pass it: a read through the pool there waits on a second connection.
 */
export async function evidenceOf(m: Member, q: Sql = pg()): Promise<Evidence> {
  const [p, marks] = await Promise.all([
    progress(m.id, q),
    q<{ mark: string }[]>`select mark from asylon.member_marks where member_id = ${m.id}`,
  ]);
  return {
    profile: profileComplete(m),
    signed: p.signed,
    skills: p.skills,
    phase0: p.checklist,
    keys: p.keys,
    marks: marks.map((r) => r.mark),
  };
}

/**
 * Moves a member to a stage, with history, an audit line and a ledger entry. A steward's move names
 * the written criterion it rests on; a move the portal makes itself has none. False when they were
 * at that stage already: then nothing is written.
 */
export async function setStage(
  memberId: string,
  to: Stage,
  by: string,
  note = "",
  criterion: Criterion | null = null,
): Promise<boolean> {
  const from = await pg().begin((tx) => moveStage(tx, memberId, to, by, note, criterion));
  if (from === null) return false;
  await audit({ actor: by, action: "member.stage", detail: { memberId, to, note, criterion } });
  return true;
}

/**
 * setStage's work inside a transaction the caller holds (an approved application moves the stage
 * in the same transaction that closes it): history, and a ledger entry that names no address. The
 * caller writes the audit line. Returns the stage moved from, or null when already there.
 */
export async function moveStage(
  tx: Sql,
  memberId: string,
  to: Stage,
  by: string,
  note: string,
  criterion: Criterion | null,
): Promise<Stage | null> {
  if (!STAGE_IDS.includes(to)) throw new Error("Unknown stage.");
  const [m] = await tx<
    { stage: Stage }[]
  >`select stage from asylon.members where id = ${memberId} for update`;
  if (!m) throw new Error("No such member.");
  if (m.stage === to) return null;
  await tx`update asylon.members set stage = ${to}, stage_changed_at = now(), updated_at = now() where id = ${memberId}`;
  await tx`insert into asylon.stage_history (member_id, from_stage, to_stage, by_email, note, criterion)
           values (${memberId}, ${m.stage}, ${to}, ${by}, ${note}, ${criterion})`;
  await appendEntry(tx, {
    kind: "stage",
    refId: memberId,
    memberId,
    record: { type: "stage", member: memberId, from: m.stage, to, at: new Date().toISOString() },
  });
  return m.stage;
}

/**
 * A stage that moves on by itself (data/pathway.json: interested, today) moves the member on once
 * every one of its published steps is done.
 */
export async function maybePromote(memberId: string): Promise<boolean> {
  const m = await getMember(memberId);
  const step = stepOf(pathway(), m.stage);
  if (step?.advance !== "automatic") return false;
  const steps = stageQuests(pathway(), m.stage, await evidenceOf(m));
  if (!steps.every((s) => s.done)) return false;
  // False if a second save got there first: only one of them says "you are now".
  return setStage(
    memberId,
    step.next,
    "system",
    `The published steps are done: ${steps.map((s) => s.title).join("; ")}.`,
  );
}

/**
 * Deletes a member, as the privacy notice promises: profile, skills, applications, pledges, keys,
 * signatures, ballots, answers to proposals, refresh reminders, messages with the stewards,
 * sessions and access tokens go now
 * (each references the member on delete cascade), and so do the places they proposed that never
 * went public (the trigger in migration 0008; a featured place stays, never naming its proposer).
 * What the circle keeps (a proposal they brought, a spend or parcel check they recorded, an
 * exchange entry) is set to no one (on delete set null). Ledger entries keep their leaf hash, so receipts of others in the same batch
 * still verify, but lose their record and salt: nothing about the member can be recovered from
 * them. The orangecheck identity made for them through Connect is deleted too (oc/provision.ts);
 * an orangecheck account of their own is theirs and is left alone. A member deletes their own
 * account from the Account page; the admin can do it for them.
 */
export async function eraseMember(memberId: string): Promise<void> {
  await pg().begin(async (tx) => {
    await tx`update asylon.ledger_entries set record = ${tx.json({ erased: true })}, salt = ''
              where member_id = ${memberId}`;
    await tx`delete from asylon.members where id = ${memberId}`;
  });
  await endAllSessions(memberId);
  forgetErased(memberId);
}
