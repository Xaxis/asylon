/**
 * Applications to move along the path, and the steps a steward records. What may happen is decided
 * by the pure functions in lib/pathway.ts (canApply, nextStatus); this module reads the member's
 * own records for them and stores what they allow, each change in one transaction, audited, and
 * mailed to the applicant when the stewards decide. An acceptance moves the stage in the same
 * transaction, so its ledger entry is made exactly as a steward's move makes it.
 *
 * Who decides: the stewards, as on the stewards page, the admin among them. They accept people into
 * the founding group only. Membership of the co-operative is decided, once it exists, by the board
 * its members elect, with appeal to their assembly (law-fair-housing in data/decisions/legal.json,
 * Uruguay first); until then a declined applicant may ask the stewards to reconsider, once. No one
 * decides their own application.
 */
import "server-only";
import { after } from "next/server";
import {
  type Answers,
  type ApplyCheck,
  acceptance,
  applyFor,
  canApply,
  canReconsider,
  coolingEnds,
  type Decision,
  type Evidence,
  type Move,
  nextStatus,
  type PastApplication,
  profileMissing,
  type QuestState,
  type ReconsiderCheck,
  STATUS_LABEL,
  type Status,
  StoredAnswers,
  stageQuests,
  stewardDue,
  stewardMarks,
} from "@/lib/pathway";
import { pathway } from "@/lib/pathway-data";
import { CRITERIA, type Criterion, type Stage, stageOf } from "@/lib/stages";
import { audit } from "./audit";
import { esc, frame, MailNotConfigured, sendMail } from "./auth/mail";
import { pg } from "./db";
import { env } from "./env";
import { evidenceOf, getMember, type Member, maybePromote, moveStage, newId } from "./members";
import { overlookKey, tell } from "./overlook";
import type { Sql } from "./sql";

/** Who is acting: the viewer's identity and roles. */
export interface Actor {
  memberId: string;
  /** Who, in the records: the address, or the member id of a member without one. */
  actor: string;
  steward: boolean;
  admin: boolean;
  /** The access token's name, when the act came through /api/mcp. */
  via?: string;
}
const through = (a: Actor) => (a.via ? { via: "mcp", token: a.via } : { via: "portal" });
const roleOf = (a: Actor, applicant: boolean) =>
  applicant ? "applicant" : a.admin ? "admin" : "steward";

export interface Application {
  id: string;
  member_id: string;
  from_stage: Stage;
  stage: Stage;
  answers: StoredAnswers;
  status: Status;
  created_at: Date;
  updated_at: Date;
  decided_at: Date | null;
  decided_by: string | null;
  criterion: Criterion | null;
  decision_note: string;
  /** The declined application this one asks the stewards to reconsider, if it does. */
  reconsiders: string | null;
}

export type EventKind = "submitted" | "asked" | "answered" | "approved" | "declined" | "withdrawn";
export interface ApplicationEvent {
  id: number;
  application_id: string;
  at: Date;
  actor: string;
  role: "applicant" | "steward" | "admin";
  kind: EventKind;
  message: string;
}

export type Result = { ok: true; message: string } | { ok: false; message: string };

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

/** Why someone cannot apply now, in words. */
export function whyNot(check: Exclude<ApplyCheck, { ok: true }>): string {
  switch (check.why) {
    case "none":
      return "There is nothing to apply for from your stage: the next move is not made by application.";
    case "open":
      return "You already have an application open. You can answer it or withdraw it.";
    case "steps":
      return `First finish the steps for your stage: ${check.missing.map((m) => m.title).join("; ")}.`;
    case "cooling":
      return `You can apply to ${applyFor(check.to)} again from ${day.format(check.until)}.`;
  }
}

/** Why a decline cannot be reconsidered now, in words. */
export function whyNotAgain(why: Exclude<ReconsiderCheck, { ok: true }>["why"]): string {
  switch (why) {
    case "status":
      return "Only a declined application can be reconsidered.";
    case "once":
      return "The stewards have looked at this decision again already. You can apply afresh once the waiting period is over.";
    case "passed":
      return "The waiting period is over, so you can simply apply again.";
  }
}

/** Reads stored answers, keeping a row that no longer parses visible rather than hiding it. */
function answersOf(raw: unknown): StoredAnswers | null {
  const r = StoredAnswers.safeParse(raw);
  return r.success ? r.data : null;
}

type Row = Omit<Application, "answers"> & { answers: unknown };
const withAnswers = (r: Row) => ({ ...r, answers: answersOf(r.answers) });

// The applicant's side ------------------------------------------------------------------------------

export interface Standing {
  member: Member;
  evidence: Evidence;
  steps: QuestState[];
  check: ApplyCheck;
  /** The latest application, when it is a decline the member may still ask to have reconsidered. */
  reconsider: { id: string; until: Date } | null;
  applications: (Omit<Application, "answers"> & {
    answers: StoredAnswers | null;
    events: ApplicationEvent[];
  })[];
}

/** Where a member stands on the path: their steps, whether they may apply, and their applications. */
export async function standing(memberId: string): Promise<Standing> {
  const member = await getMember(memberId);
  const [evidence, rows] = await Promise.all([
    evidenceOf(member),
    pg()<Row[]>`select * from asylon.applications where member_id = ${memberId}
                order by created_at desc`,
  ]);
  const events = rows.length
    ? await pg()<ApplicationEvent[]>`
        select id, application_id, at, actor, role, kind, message from asylon.application_events
         where application_id = any(${rows.map((r) => r.id)}) order by at, id`
    : [];
  const p = pathway();
  const now = new Date();
  // Only the latest application can be reconsidered: anything after a decline supersedes it.
  const last = rows[0];
  // Nothing comes after the latest, so it has not been asked for yet.
  const again = last?.from_stage === member.stage ? canReconsider(p, last, false, now) : null;
  return {
    member,
    evidence,
    steps: stageQuests(p, member.stage, evidence),
    check: canApply(p, { stage: member.stage, evidence, applications: rows, now }),
    reconsider: last && again?.ok ? { id: last.id, until: again.until } : null,
    applications: rows.map((r) => ({
      ...withAnswers(r),
      events: events.filter((e) => e.application_id === r.id),
    })),
  };
}

async function skillsOf(memberId: string) {
  return [
    ...(await pg()<{ id: string; level: number }[]>`
      select skill_id as id, level from asylon.member_skills where member_id = ${memberId}
       order by skill_id`),
  ];
}

/**
 * Sends an application for the stage after the member's own. The member's row is locked while the
 * steps are checked again, so two submissions cannot both pass; the database allows one open
 * application a member besides.
 */
export async function submit(a: Actor, answers: Answers): Promise<Result> {
  const p = pathway();
  const skills = await skillsOf(a.memberId);
  const out = await pg().begin(async (tx): Promise<Result & { id?: string; to?: Stage }> => {
    const [m] = await tx<
      Member[]
    >`select * from asylon.members where id = ${a.memberId} for update`;
    if (!m) return { ok: false, message: "There is no such member." };
    const past = await tx<PastApplication[]>`
      select stage, status, decided_at, reconsiders from asylon.applications
       where member_id = ${m.id}`;
    const check = canApply(p, {
      stage: m.stage,
      evidence: await evidenceOf(m, tx),
      applications: past,
      now: new Date(),
    });
    if (!check.ok) return { ok: false, message: whyNot(check) };
    const stored: StoredAnswers = { ...answers, skills };
    const id = newId("app");
    await tx`insert into asylon.applications (id, member_id, from_stage, stage, answers)
             values (${id}, ${m.id}, ${m.stage}, ${check.to}, ${tx.json(stored)})`;
    await tx`insert into asylon.application_events (application_id, actor, role, kind, answers)
             values (${id}, ${a.actor}, 'applicant', 'submitted', ${tx.json(stored)})`;
    return { ok: true, message: "", id, to: check.to };
  });
  if (!out.ok) return out;
  await audit({
    actor: a.actor,
    action: "application.submitted",
    detail: { applicationId: out.id, stage: out.to },
  });
  // Overlook counts the application, never whose it is or what it says (server/overlook.ts).
  const ref = out.id;
  if (ref) after(() => tell(overlookKey(process.env), { type: "application.submitted", ref }));
  return {
    ok: true,
    message: `Sent. Your application to ${applyFor(out.to as string)} is with the stewards.`,
  };
}

/**
 * Asks the stewards to look again at a decline, saying why: a new application for the same stage,
 * with the same answers, naming the one declined, so that decision stays on record as it was made.
 * Once a decline, while its cooling period lasts; the database holds it to once besides.
 */
export async function reconsider(a: Actor, id: string, why: string): Promise<Result> {
  const p = pathway();
  const out = await pg().begin(async (tx): Promise<Result & { id?: string; to?: Stage }> => {
    const [m] = await tx<
      Member[]
    >`select * from asylon.members where id = ${a.memberId} for update`;
    const [row] = await tx<Row[]>`
      select * from asylon.applications where id = ${id} and member_id = ${a.memberId}`;
    if (!m || !row) return { ok: false, message: "There is no such application." };
    // Compared in the database: a timestamp read into JavaScript loses its microseconds.
    const later = await tx<{ id: string; reconsiders: string | null; status: Status }[]>`
      select l.id, l.reconsiders, l.status
        from asylon.applications l join asylon.applications d on d.id = ${id}
       where l.member_id = ${m.id} and l.id <> d.id and l.created_at > d.created_at`;
    const check = canReconsider(
      p,
      row,
      later.some((r) => r.reconsiders === id),
      new Date(),
    );
    if (!check.ok) return { ok: false, message: whyNotAgain(check.why) };
    if (later.length || m.stage !== row.from_stage)
      return {
        ok: false,
        message: "Your path has moved on since that decision. Apply afresh from where you are.",
      };
    const fresh = newId("app");
    await tx`insert into asylon.applications (id, member_id, from_stage, stage, answers, reconsiders)
             values (${fresh}, ${m.id}, ${row.from_stage}, ${row.stage},
                     ${tx.json(row.answers as StoredAnswers)}, ${id})`;
    await tx`insert into asylon.application_events (application_id, actor, role, kind, message, answers)
             values (${fresh}, ${a.actor}, 'applicant', 'submitted', ${why},
                     ${tx.json(row.answers as StoredAnswers)})`;
    return { ok: true, message: "", id: fresh, to: row.stage };
  });
  if (!out.ok) return out;
  await audit({
    actor: a.actor,
    action: "application.reconsider",
    detail: { applicationId: out.id, reconsiders: id, stage: out.to },
  });
  return { ok: true, message: "Sent. The stewards will look at their decision again." };
}

/** Locks an application for a change, with the move the state machine allows, or why not. */
async function locked(tx: Sql, a: Actor, id: string, move: Move) {
  const [row] = await tx<Row[]>`select * from asylon.applications where id = ${id} for update`;
  // An application that is not yours reads as missing to anyone who may not decide it.
  if (!row || (row.member_id !== a.memberId && !a.steward))
    return { ok: false as const, message: "There is no such application." };
  const applicant = row.member_id === a.memberId;
  const next = nextStatus(row.status, move, { applicant, decider: a.steward });
  if (!next.ok) return { ok: false as const, message: next.reason };
  return { ok: true as const, row, to: next.to, applicant };
}

/** The applicant answers the stewards' question, with their answers as they now stand. */
export async function answer(
  a: Actor,
  id: string,
  reply: string,
  answers: Answers,
): Promise<Result> {
  const skills = await skillsOf(a.memberId);
  const out = await pg().begin(async (tx): Promise<Result> => {
    const l = await locked(tx, a, id, "answer");
    if (!l.ok) return l;
    const stored: StoredAnswers = { ...answers, skills };
    await tx`update asylon.applications
                set status = ${l.to}, answers = ${tx.json(stored)}, updated_at = now()
              where id = ${id}`;
    await tx`insert into asylon.application_events (application_id, actor, role, kind, message, answers)
             values (${id}, ${a.actor}, 'applicant', 'answered', ${reply}, ${tx.json(stored)})`;
    return { ok: true, message: "Sent. Your application is with the stewards again." };
  });
  if (out.ok)
    await audit({ actor: a.actor, action: "application.answered", detail: { applicationId: id } });
  return out;
}

/** The applicant takes their application back. They may apply again at once. */
export async function withdraw(a: Actor, id: string): Promise<Result> {
  const out = await pg().begin(async (tx): Promise<Result> => {
    const l = await locked(tx, a, id, "withdraw");
    if (!l.ok) return l;
    await tx`update asylon.applications set status = ${l.to}, updated_at = now() where id = ${id}`;
    await tx`insert into asylon.application_events (application_id, actor, role, kind)
             values (${id}, ${a.actor}, 'applicant', 'withdrawn')`;
    return { ok: true, message: "Withdrawn. You can apply again whenever you are ready." };
  });
  if (out.ok)
    await audit({ actor: a.actor, action: "application.withdrawn", detail: { applicationId: id } });
  return out;
}

// The stewards' side --------------------------------------------------------------------------------

const KIND: Record<Decision["move"], EventKind> = {
  ask: "asked",
  approve: "approved",
  decline: "declined",
};

/**
 * A steward's decision: ask for more (the application stays open), accept (the member moves to the
 * stage applied for, in the same transaction) or decline (with the criterion and a reason the
 * applicant reads). Each is audited and mailed to the applicant.
 */
export async function decide(
  a: Actor,
  id: string,
  d: Decision,
): Promise<Result & { mail?: Mailed }> {
  const out = await pg().begin(
    async (
      tx,
    ): Promise<
      Result & { member?: Member; app?: Omit<Application, "answers">; coolsFrom?: Date | null }
    > => {
      const l = await locked(tx, a, id, d.move);
      if (!l.ok) return l;
      const criterion = d.move === "ask" ? null : d.criterion;
      const [m] = await tx<Member[]>`select * from asylon.members where id = ${l.row.member_id}`;
      if (!m) return { ok: false, message: "The applicant's account no longer exists." };
      if (d.move === "approve") {
        if (m.stage !== l.row.from_stage)
          return {
            ok: false,
            message: `They have moved to ${stageOf(m.stage).label.toLowerCase()} since they applied. Decline this application, naming why, or ask them to withdraw it.`,
          };
        await moveStage(tx, m.id, l.row.stage, a.actor, d.note, d.criterion);
      }
      let decidedAt: Date | null = null;
      if (d.move === "ask")
        await tx`update asylon.applications set status = ${l.to}, updated_at = now() where id = ${id}`;
      else {
        const [u] = await tx<{ decided_at: Date }[]>`
          update asylon.applications
             set status = ${l.to}, updated_at = now(), decided_at = now(),
                 decided_by = ${a.actor}, criterion = ${criterion}, decision_note = ${d.note}
           where id = ${id}
       returning decided_at`;
        decidedAt = u?.decided_at ?? null;
      }
      await tx`insert into asylon.application_events (application_id, actor, role, kind, message)
               values (${id}, ${a.actor}, ${roleOf(a, false)}, ${KIND[d.move]}, ${d.note})`;
      // A reconsidering's wait runs from the decline it asked about (canApply).
      const [first] = l.row.reconsiders
        ? await tx<{ decided_at: Date | null }[]>`
            select decided_at from asylon.applications where id = ${l.row.reconsiders}`
        : [];
      return {
        ok: true,
        message: "",
        member: m,
        app: { ...l.row, status: l.to, decided_at: decidedAt },
        coolsFrom: first?.decided_at ?? decidedAt,
      };
    },
  );
  if (!out.ok || !out.member || !out.app) return out;
  const { member, app } = out;
  const criterion = d.move === "ask" ? null : d.criterion;
  await audit({
    actor: a.actor,
    action: `application.${KIND[d.move]}`,
    detail: { applicationId: id, memberId: member.id, stage: app.stage, criterion, ...through(a) },
  });
  if (d.move === "approve")
    await audit({
      actor: a.actor,
      action: "member.stage",
      detail: {
        memberId: member.id,
        to: app.stage,
        note: d.note,
        criterion,
        applicationId: id,
        ...through(a),
      },
    });
  let mail: Mailed = member.email === null ? "no_address" : "sent";
  try {
    if (member.email !== null) {
      await sendMail(
        decisionMail(
          { ...member, email: member.email },
          app,
          d,
          `${id}-${KIND[d.move]}-${Date.now()}`,
          out.coolsFrom,
        ),
      );
    }
  } catch (e) {
    mail = e instanceof MailNotConfigured ? "unconfigured" : "failed";
    if (mail === "failed") console.error("application mail failed", id, (e as Error).message);
  }
  return { ok: true, message: saidOf(app.status, app.stage, member.display_name, mail), mail };
}

export type Mailed = "sent" | "unconfigured" | "failed" | "no_address";
export const MAILED: readonly Mailed[] = ["sent", "unconfigured", "failed", "no_address"];

/** What a decision did, in words, for the steward who made it. */
export function saidOf(status: Status, stage: Stage, name: string, mail: Mailed): string {
  const done =
    status === "more_info"
      ? "Asked. The application waits for their answer."
      : status === "approved"
        ? `Accepted. ${name || "The applicant"} is now ${acceptance(stage)}.`
        : status === "declined"
          ? "Declined."
          : `${STATUS_LABEL[status]}.`;
  const sent = {
    sent: "They have been emailed.",
    unconfigured: "Email isn't configured, so nothing was sent.",
    failed: "The email to them failed; tell them another way.",
    no_address:
      "They joined with orangecheck and gave no email address, so they read it on their home page.",
  }[mail];
  return `${done} ${sent}`;
}

/** The words for a decision just made, read back from the database for the queue's page. */
export async function saidFor(id: string, mail: Mailed): Promise<string | null> {
  const [r] = await pg()<{ status: Status; stage: Stage; display_name: string }[]>`
    select a.status, a.stage, m.display_name
      from asylon.applications a join asylon.members m on m.id = a.member_id
     where a.id = ${id}`;
  return r ? saidOf(r.status, r.stage, r.display_name, mail) : null;
}

/** The email an applicant gets for each decision: what was decided, and where to go next. */
export function decisionMail(
  m: Pick<Member, "display_name"> & { email: string },
  app: Pick<Application, "stage" | "decided_at" | "reconsiders">,
  d: Decision,
  key: string,
  /** When the wait after a decline starts: the first decline's date for a reconsidering. */
  coolsFrom: Date | null = app.decided_at,
) {
  const origin = env().PUBLIC_ORIGIN;
  const hello = m.display_name ? `Hello ${m.display_name.split(" ")[0]},` : "Hello,";
  let subject: string;
  let lines: string[];
  if (d.move === "ask") {
    subject = "A question about your application";
    lines = [
      `The stewards have a question about your application to ${applyFor(app.stage)}:`,
      d.note,
      `You can answer it, and change your answers if you like, at ${origin}/members/apply.`,
    ];
  } else if (d.move === "approve") {
    subject = `You are ${acceptance(app.stage)}`;
    lines = [
      `The stewards accepted your application: you are ${acceptance(app.stage)}.`,
      `Their note: ${d.note}`,
      `The criterion it rests on: ${CRITERIA[d.criterion]}.`,
      "This is the founding group's decision, not membership of the co-operative: once the co-operative is formed, the board its members elect decides who joins.",
      `Your path and the steps ahead are at ${origin}/members.`,
    ];
  } else {
    const until = day.format(coolingEnds(pathway(), coolsFrom ?? new Date()));
    subject = `About your application to ${applyFor(app.stage)}`;
    lines = [
      app.reconsiders
        ? `The stewards looked again at your application to ${applyFor(app.stage)}, and have declined it, for now.`
        : `The stewards have declined your application to ${applyFor(app.stage)}, for now.`,
      `The criterion it rests on: ${CRITERIA[d.criterion]}.`,
      `Their reason: ${d.note}`,
      app.reconsiders
        ? `You can apply again from ${until}. Your steps and records stay as they are. ${origin}/members/apply`
        : `If you think the decision misreads the criterion, you can ask the stewards to reconsider it, once, until ${until}, saying why. Otherwise you can apply again from ${until}. Your steps and records stay as they are. ${origin}/members/apply`,
    ];
  }
  const text = [hello, ...lines].join("\n\n");
  const body = [hello, ...lines]
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#3a403b;">${esc(p).replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
  return { to: m.email, subject, text: `${text}\n`, html: frame(subject, body, origin), key };
}

export interface QueueItem {
  app: Omit<Application, "answers"> & { answers: StoredAnswers | null };
  member: Member;
  steps: QuestState[];
  events: ApplicationEvent[];
  history: {
    from_stage: string | null;
    to_stage: string;
    at: Date;
    by_email: string | null;
    note: string;
    criterion: string | null;
  }[];
  earlier: {
    id: string;
    stage: Stage;
    status: Status;
    created_at: Date;
    decided_at: Date | null;
    decided_by: string | null;
    criterion: Criterion | null;
    decision_note: string;
  }[];
}

/** Open applications, oldest first, each with the applicant's steps, answers and history. */
export async function queue(): Promise<QueueItem[]> {
  const rows = await pg()<Row[]>`
    select * from asylon.applications where status in ('pending', 'more_info') order by created_at`;
  const p = pathway();
  const items: QueueItem[] = [];
  for (const r of rows) {
    const member = await getMember(r.member_id);
    const [evidence, events, history, earlier] = await Promise.all([
      evidenceOf(member),
      pg()<ApplicationEvent[]>`
        select id, application_id, at, actor, role, kind, message from asylon.application_events
         where application_id = ${r.id} order by at, id`,
      pg()<QueueItem["history"]>`
        select from_stage, to_stage, at, by_email, note, criterion from asylon.stage_history
         where member_id = ${r.member_id} order by at desc`,
      pg()<QueueItem["earlier"]>`
        select id, stage, status, created_at, decided_at, decided_by, criterion, decision_note
          from asylon.applications
         where member_id = ${r.member_id} and id <> ${r.id} order by created_at desc`,
    ]);
    items.push({
      app: withAnswers(r),
      member,
      // The steps of the stage they applied from: what the application rests on.
      steps: stageQuests(p, r.from_stage, evidence),
      events: [...events],
      history: [...history],
      earlier: [...earlier],
    });
  }
  return items;
}

/** The latest decisions, newest first, for the record under the queue. */
export async function decided(limit = 20) {
  return pg()<
    {
      id: string;
      display_name: string;
      stage: Stage;
      status: Status;
      decided_at: Date | null;
      updated_at: Date;
      decided_by: string | null;
      criterion: Criterion | null;
      decision_note: string;
    }[]
  >`
    select a.id, m.display_name, a.stage, a.status, a.decided_at, a.updated_at, a.decided_by,
           a.criterion, a.decision_note
      from asylon.applications a join asylon.members m on m.id = a.member_id
     where a.status not in ('pending', 'more_info')
     order by a.updated_at desc limit ${limit}`;
}

/** How many applications wait on the stewards, and how many on the applicant. */
export async function openCounts(): Promise<{ pending: number; more_info: number }> {
  const [row] = await pg()<{ pending: number; more_info: number }[]>`
    select count(*) filter (where status = 'pending') as pending,
           count(*) filter (where status = 'more_info') as more_info
      from asylon.applications where status in ('pending', 'more_info')`;
  return { pending: row?.pending ?? 0, more_info: row?.more_info ?? 0 };
}

// Steps a steward records ---------------------------------------------------------------------------

/** How long a call or visit just recorded stays on the stewards' list, marked done. */
const RECORDED_SHOWN_MS = 2 * 86_400_000;

/** A member whose own stage asks for a step only a steward records: a call, a visit. */
export interface StewardDueRow {
  id: string;
  email: string | null;
  name: string;
  stage: Stage;
  /** When they reached the stage. */
  since: Date;
  mark: string;
  title: string;
  /** Every other step of their stage is done: only this stands before they can apply. */
  ready: boolean;
  done: number;
  of: number;
  /** Recorded in the last two days: kept on the list, marked done, so every steward sees it. */
  recorded: { at: Date; by: string } | null;
}

/**
 * Who waits on the stewards for a call or a visit, from the same steps their home page reads: those
 * with nothing else left first, then those furthest along, then the longest at their stage. One
 * query for everyone, however many.
 */
export async function stewardWork(): Promise<StewardDueRow[]> {
  const p = pathway();
  const stages = p.stages
    .filter((s) => s.quests.some((q) => q.evidence.kind === "steward"))
    .map((s) => s.stage);
  const rows = await pg()<
    (Pick<Member, "id" | "email" | "display_name" | "home_region" | "about" | "stage"> & {
      stage_changed_at: Date;
      skills: number;
      phase0: number;
      keys: number;
      signed: string[];
      marks: { mark: string; at: string; by: string }[];
    })[]
  >`
    select m.id, m.email, m.display_name, m.home_region, m.about, m.stage, m.stage_changed_at,
           (select count(*) from asylon.member_skills s where s.member_id = m.id) as skills,
           (select count(*) from asylon.checklist c where c.member_id = m.id) as phase0,
           (select count(*) from asylon.keys k where k.member_id = m.id and k.revoked_at is null) as keys,
           array(select doc_id from asylon.signatures g
                  where g.member_id = m.id and g.revoked_at is null) as signed,
           coalesce((select json_agg(json_build_object('mark', k.mark, 'at', k.at, 'by', k.by_email))
                       from asylon.member_marks k where k.member_id = m.id), '[]'::json) as marks
      from asylon.members m where m.stage = any(${stages})`;
  const now = Date.now();
  const out: StewardDueRow[] = [];
  for (const m of rows) {
    const evidence: Evidence = {
      profile: profileMissing(m).length === 0,
      signed: m.signed,
      skills: m.skills,
      phase0: m.phase0,
      keys: m.keys,
      marks: m.marks.map((k) => k.mark),
    };
    const steps = stageQuests(p, m.stage, evidence);
    const base = { id: m.id, email: m.email, name: m.display_name, stage: m.stage };
    const due = stewardDue(steps);
    if (due && due.step.quest.evidence.kind === "steward") {
      const { mark } = due.step.quest.evidence;
      out.push({
        ...base,
        since: m.stage_changed_at,
        mark,
        title: due.step.title,
        ready: due.ready,
        done: due.done,
        of: due.of,
        recorded: null,
      });
      continue;
    }
    // Recorded lately: the stage's own steward step, with when and by whom.
    for (const q of steps) {
      if (q.quest.evidence.kind !== "steward") continue;
      const { mark } = q.quest.evidence;
      const k = m.marks.find((r) => r.mark === mark);
      if (!k || now - new Date(k.at).getTime() > RECORDED_SHOWN_MS) continue;
      const others = steps.filter((o) => o.quest.evidence.kind !== "steward");
      const done = others.filter((o) => o.done).length;
      out.push({
        ...base,
        since: m.stage_changed_at,
        mark,
        title: q.title,
        ready: done === others.length,
        done,
        of: others.length,
        recorded: { at: new Date(k.at), by: k.by },
      });
    }
  }
  const rank = (d: StewardDueRow) => (d.recorded ? 2 : d.ready ? 0 : 1);
  return out.sort(
    (a, b) =>
      rank(a) - rank(b) ||
      b.done / (b.of || 1) - a.done / (a.of || 1) ||
      a.since.getTime() - b.since.getTime(),
  );
}

/** Records a step the portal cannot see (a call, a visit), once. */
export async function recordMark(
  a: Actor,
  memberId: string,
  mark: string,
  note: string,
): Promise<Result> {
  if (memberId === a.memberId && !a.admin)
    return { ok: false, message: "Another steward records your steps." };
  const known = stewardMarks(pathway()).find((m) => m.mark === mark);
  if (!known) return { ok: false, message: "Choose a step to record." };
  const [m] = await pg()<{ id: string }[]>`select id from asylon.members where id = ${memberId}`;
  if (!m) return { ok: false, message: "There is no such member." };
  const added = await pg()`
    insert into asylon.member_marks (member_id, mark, by_email, note)
    values (${memberId}, ${mark}, ${a.actor}, ${note})
    on conflict (member_id, mark) do nothing`;
  if (added.count === 0) return { ok: false, message: `${known.title}: already recorded.` };
  await audit({ actor: a.actor, action: "member.mark_recorded", detail: { memberId, mark } });
  await maybePromote(memberId);
  return { ok: true, message: `Recorded: ${known.title}.` };
}

/** Takes back a step recorded in error. A steward never records or clears their own, but the founder may. */
export async function clearMark(a: Actor, memberId: string, mark: string): Promise<Result> {
  if (memberId === a.memberId && !a.admin)
    return { ok: false, message: "Another steward clears your steps." };
  const [gone] = await pg()<{ at: Date; by_email: string; note: string }[]>`
    delete from asylon.member_marks where member_id = ${memberId} and mark = ${mark}
    returning at, by_email, note`;
  if (!gone) return { ok: false, message: "That step was not recorded." };
  // What was removed stays in the audit: when it was recorded, by whom, and the note.
  await audit({
    actor: a.actor,
    action: "member.mark_cleared",
    detail: { memberId, mark, recorded: gone.at, by: gone.by_email, note: gone.note },
  });
  const known = stewardMarks(pathway()).find((m) => m.mark === mark);
  return { ok: true, message: `Cleared: ${known?.title ?? mark}. It shows as not done again.` };
}
