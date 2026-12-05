/**
 * Decisions by consent in the database (migration 0017): opening a round on a written proposal,
 * answering it, withdrawing it, and the close that counts it. What a round holds and when it passes
 * is site/lib/consent.ts.
 *
 * Openness: in a decision or an amendment the circle sees who consented and who objected, with each
 * objection's reason, as it would in a meeting; the portal shows them to the round's roll and to the
 * founder, and to no one else. A vote is secret: only its counts are ever shown, as with the
 * location vote's ballots. The public sees each closed round's proposal, reasons, counts and outcome,
 * never who proposed or answered. The ledger records a salted hash of each answer with no member in
 * the record.
 *
 * Closing happens in the daily job and on the first request to a page that shows the round after
 * its closing time (`closeDue`), once: the round's row is locked and a closed round is never
 * changed (a trigger in 0017).
 */
import "server-only";
import { randomBytes } from "node:crypto";
import { canonical } from "@asylon/model/canonical";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import {
  type ChainRound,
  type Kind,
  mayFollow,
  OPEN_PER_MEMBER,
  type Outcome,
  type Proposal,
  proposalRecord,
  type Response,
  ROLL_STAGES,
  responseRecord,
  type Tally,
  tally,
} from "@/lib/consent";
import { CIRCLE } from "@/lib/settings";
import { audit } from "./audit";
import type { Viewer } from "./auth/viewer";
import { sha256 } from "./crypto";
import { pg } from "./db";
import { appendEntry } from "./ledger";

export interface ConsentRound {
  id: number;
  kind: Kind;
  title: string;
  body: string;
  reasons: string;
  protected: boolean;
  follows: number | null;
  proposal_sha256: string;
  /** Spend terms in their canonical text (lib/terms.ts), for a resolution of the treasury. */
  terms: string | null;
  opens_at: Date;
  closes_at: Date;
  /** Null once the member who brought it erased their account. */
  opened_by: string | null;
  closed_at: Date | null;
  outcome: Outcome | null;
  /** The count, or for a withdrawn round who withdrew it. */
  result: Tally | { withdrawn_by: "proposer" | "founder" } | null;
  /** The round that follows this one, if one does. */
  followed_by: number | null;
}

/** A round's count when it has one: a withdrawn round has none. */
export const tallyOf = (r: Pick<ConsentRound, "result">): Tally | null =>
  r.result && "outcome" in r.result ? r.result : null;

/** Every round, newest first; with `id`, that one round only. */
async function readRounds(id: number | null): Promise<ConsentRound[]> {
  return pg()<ConsentRound[]>`
    select r.id, r.kind, r.title, r.body, r.reasons, r.protected, r.follows, r.proposal_sha256,
           r.terms, r.opens_at, r.closes_at, r.opened_by, r.closed_at, r.outcome, r.result,
           (select f.id from asylon.consent_rounds f where f.follows = r.id) as followed_by
      from asylon.consent_rounds r
     where ${id}::int is null or r.id = ${id}::int
     order by r.id desc`;
}

/** Every round, newest first. */
export const consentRounds = () => readRounds(null);

/** One round by its number, or null. */
export async function consentRound(id: number): Promise<ConsentRound | null> {
  const [r] = await readRounds(id);
  return r ?? null;
}

/** The rounds a round's chain holds, oldest first: those it follows, itself, those that follow it. */
export async function chainAround(id: number): Promise<(ChainRound & { id: number })[]> {
  return pg()<(ChainRound & { id: number })[]>`
    with recursive back as (
      select id, kind, outcome, follows, 0 as depth from asylon.consent_rounds where id = ${id}
      union all
      select r.id, r.kind, r.outcome, r.follows, b.depth - 1
        from asylon.consent_rounds r join back b on r.id = b.follows
    ), ahead as (
      select id, kind, outcome, 0 as depth from asylon.consent_rounds where id = ${id}
      union all
      select r.id, r.kind, r.outcome, a.depth + 1
        from asylon.consent_rounds r join ahead a on r.follows = a.id
    )
    select id, kind, outcome from (
      select id, kind, outcome, depth from back
      union
      select id, kind, outcome, depth from ahead
    ) c order by depth`;
}

/** The proposer's name while their account exists, for the circle's pages only. */
export async function openerName(memberId: string | null): Promise<string | null> {
  if (!memberId) return null;
  const [m] = await pg()<{ display_name: string }[]>`
    select display_name from asylon.members where id = ${memberId}`;
  return m ? m.display_name || "A member with no name yet" : null;
}

/** Counts only, never whose: the roll and its answers so far. */
export async function standing(id: number): Promise<{
  roll: number;
  answered: number;
  consents: number;
  objections: number;
}> {
  const [t] = await pg()<
    { roll: number; answered: number; consents: number; objections: number }[]
  >`
    select (select count(*)::int from asylon.consent_electors where round_id = ${id}) as roll,
           count(*)::int as answered,
           count(*) filter (where response = 'consent')::int as consents,
           count(*) filter (where response = 'object')::int as objections
      from asylon.consent_responses where round_id = ${id}`;
  return t ?? { roll: 0, answered: 0, consents: 0, objections: 0 };
}

/** Whether the member is on the round's roll. */
export async function onRoll(memberId: string, id: number): Promise<boolean> {
  const [r] = await pg()<{ on: boolean }[]>`
    select exists (select 1 from asylon.consent_electors
                    where round_id = ${id} and member_id = ${memberId}) as on`;
  return !!r?.on;
}

/**
 * Who on the roll answered how, with each objection's reason, and who has not answered yet: what a
 * meeting would see. Never for a vote, whose answers are secret; the page asks only for a round
 * whose roll the viewer is on, or for the founder.
 */
export async function circleView(id: number): Promise<{
  answers: { name: string; response: Response; reason: string | null; changed_at: Date }[];
  waiting: string[];
}> {
  const rows = await pg()<
    { name: string; response: Response | null; reason: string | null; changed_at: Date | null }[]
  >`
    select coalesce(nullif(m.display_name, ''), 'A member with no name yet') as name,
           c.response, c.reason, c.changed_at
      from asylon.consent_electors e
      join asylon.consent_rounds r on r.id = e.round_id and r.kind <> 'vote'
      join asylon.members m on m.id = e.member_id
      left join asylon.consent_responses c on c.round_id = e.round_id and c.member_id = e.member_id
     where e.round_id = ${id}
     order by c.response is null, c.response desc, lower(m.display_name)`;
  return {
    answers: rows
      .filter((r) => r.response !== null)
      .map((r) => ({
        name: r.name,
        response: r.response as Response,
        reason: r.reason,
        changed_at: r.changed_at as Date,
      })),
    waiting: rows.filter((r) => r.response === null).map((r) => r.name),
  };
}

/** The member's own answer in a round, if they gave one. */
export async function myAnswer(
  memberId: string,
  id: number,
): Promise<{
  response: Response;
  reason: string | null;
  ledger_seq: number;
  given_at: Date;
  changed_at: Date;
  changes: number;
} | null> {
  const [a] = await pg()<
    {
      response: Response;
      reason: string | null;
      ledger_seq: number;
      given_at: Date;
      changed_at: Date;
      changes: number;
    }[]
  >`
    select response, reason, ledger_seq, given_at, changed_at, changes
      from asylon.consent_responses where round_id = ${id} and member_id = ${memberId}`;
  return a ? { ...a, ledger_seq: Number(a.ledger_seq) } : null;
}

type Result = { ok: true; message: string } | { ok: false; message: string };

/**
 * Opens a round on a proposal: the proposer checked (on a roll stage now, or the founder), their
 * open rounds counted, a follow-up checked against its chain, then the round, its roll (every member
 * at founding or resident now), a ledger entry naming the proposal's hash, and an audit row, all or
 * none. Refused while no one is on a roll stage: a round no one may answer decides nothing.
 */
export async function openConsentRound(
  by: Pick<Viewer, "memberId" | "actor" | "admin">,
  p: Proposal,
): Promise<Result & { id?: number }> {
  try {
    const out = await pg().begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtext('asylon.consent'))`;
      const [m] = await tx<{ stage: string }[]>`
        select stage from asylon.members where id = ${by.memberId}`;
      if (!by.admin && !(ROLL_STAGES as readonly string[]).includes(m?.stage ?? ""))
        return {
          ok: false,
          message:
            "Proposals come from the founding circle: members at founding or resident, and the founder.",
        } as const;
      const [{ open } = { open: 0 }] = await tx<{ open: number }[]>`
        select count(*)::int as open from asylon.consent_rounds
         where opened_by = ${by.memberId} and closed_at is null`;
      if (open >= OPEN_PER_MEMBER)
        return {
          ok: false,
          message: `You have ${OPEN_PER_MEMBER} proposals open already: wait for one to close, or withdraw one.`,
        } as const;
      if (p.follows !== null) {
        const chain = await tx<ChainRound[]>`
          with recursive back as (
            select id, kind, outcome, follows, 0 as depth from asylon.consent_rounds where id = ${p.follows}
            union all
            select r.id, r.kind, r.outcome, r.follows, b.depth + 1
              from asylon.consent_rounds r join back b on r.id = b.follows
          )
          select kind, outcome from back order by depth desc`;
        const may = mayFollow(p.kind, chain);
        if (!may.ok) return may;
        const [taken] = await tx<{ id: number }[]>`
          select id from asylon.consent_rounds where follows = ${p.follows}`;
        if (taken)
          return {
            ok: false,
            message: `Proposal ${taken.id} follows that one already: answer or revise that one.`,
          } as const;
      }
      const [{ roll } = { roll: 0 }] = await tx<{ roll: number }[]>`
        select count(*)::int as roll from asylon.members where stage = any(${[...ROLL_STAGES]})`;
      if (roll === 0)
        return {
          ok: false,
          message:
            "No one is at founding or resident yet, so no one could answer: a round opens once the founding circle has members.",
        } as const;
      const [{ next } = { next: 1 }] = await tx<{ next: number }[]>`
        select coalesce(max(id), 0) + 1 as next from asylon.consent_rounds`;
      const record = proposalRecord(next, p);
      const hash = sha256(canonical(record));
      const [r] = await tx<{ opens_at: Date; closes_at: Date }[]>`
        insert into asylon.consent_rounds
          (id, kind, title, body, reasons, protected, follows, proposal_sha256, terms, closes_at,
           opened_by)
        values (${next}, ${p.kind}, ${p.title}, ${p.body}, ${p.reasons}, ${p.protected}, ${p.follows},
                ${hash}, ${p.terms}, now() + make_interval(days => ${p.days}::int), ${by.memberId})
        returning opens_at, closes_at`;
      if (!r) throw new Error("The round was not written.");
      await tx`
        insert into asylon.consent_electors (round_id, member_id, stage)
        select ${next}, id, stage from asylon.members where stage = any(${[...ROLL_STAGES]})`;
      await appendEntry(tx, {
        kind: "consent",
        refId: `consent-${next}`,
        memberId: null,
        record: {
          type: "consent_opened",
          round: next,
          kind: p.kind,
          protected: p.protected,
          follows: p.follows,
          proposal_sha256: hash,
          terms_sha256: record.terms_sha256,
          opens_at: r.opens_at.toISOString(),
          closes_at: r.closes_at.toISOString(),
          roll,
        },
      });
      await audit(
        {
          actor: by.actor,
          action: "consent.opened",
          detail: { round: next, kind: p.kind, follows: p.follows, days: p.days, roll },
        },
        tx,
      );
      return { ok: true, id: next, closes: r.closes_at } as const;
    });
    if (!out.ok) return out;
    revalidatePath("/members/decisions");
    return {
      ok: true,
      id: out.id,
      message: `Proposal ${out.id} is open until ${out.closes.toISOString().slice(0, 16).replace("T", " ")} UTC.`,
    };
  } catch (e) {
    console.error("consent: open failed", e instanceof Error ? e.message : e);
    return {
      ok: false,
      message: "The database refused the proposal, so nothing was opened. Try again.",
    };
  }
}

/**
 * Gives or changes the member's answer in a round now open: a new salt, the answer's hash on the
 * ledger under the member (so it is among their receipts) with no member or answer in the record,
 * and the answer itself, in one transaction. Only the round's roll answers; the trigger in 0017
 * refuses anyone else and any answer of the wrong kind, so a page out of date writes nothing.
 */
export async function answerRound(
  by: Pick<Viewer, "memberId">,
  id: number,
  response: Response,
  reason: string | null,
): Promise<Result> {
  try {
    return await pg().begin(async (tx) => {
      const [r] = await tx<{ kind: Kind; open: boolean }[]>`
        select kind, (closed_at is null and now() >= opens_at and now() < closes_at) as open
          from asylon.consent_rounds where id = ${id} for share`;
      if (!r?.open)
        return { ok: false, message: "This proposal is not open for answers." } as const;
      if ((r.kind === "vote") !== (response === "yes" || response === "no"))
        return {
          ok: false,
          message: "This page is out of date. Reload it and answer again.",
        } as const;
      const [on] = await tx<{ stage: string }[]>`
        select stage from asylon.consent_electors where round_id = ${id} and member_id = ${by.memberId}`;
      if (!on)
        return {
          ok: false,
          message:
            "Only the roll answers: the members at founding or resident when this proposal opened.",
        } as const;
      const [before] = await tx<{ changes: number }[]>`
        select changes from asylon.consent_responses
         where round_id = ${id} and member_id = ${by.memberId} for update`;
      const change = before ? before.changes + 1 : 0;
      const salt = randomBytes(32).toString("hex");
      const hash = sha256(canonical(responseRecord(id, response, reason, salt)));
      const { seq } = await appendEntry(tx, {
        kind: "response",
        refId: `consent-${id}`,
        memberId: by.memberId,
        record: {
          type: "response",
          round: id,
          response_sha256: hash,
          change,
          at: new Date().toISOString(),
        },
      });
      await tx`
        insert into asylon.consent_responses
          (round_id, member_id, response, reason, salt, response_sha256, ledger_seq)
        values (${id}, ${by.memberId}, ${response}, ${reason}, ${salt}, ${hash}, ${seq})
        on conflict (round_id, member_id) do update
          set response = excluded.response, reason = excluded.reason, salt = excluded.salt,
              response_sha256 = excluded.response_sha256, ledger_seq = excluded.ledger_seq,
              changed_at = now(), changes = asylon.consent_responses.changes + 1`;
      const what =
        response === "object"
          ? "Your objection is recorded, with its reason, for the circle to answer."
          : response === "consent"
            ? "Your consent is recorded."
            : "Your vote is recorded.";
      return {
        ok: true,
        message: `${what} Its receipt is with your others; you can change it until the proposal closes.`,
      } as const;
    });
  } catch (e) {
    console.error("consent: answer failed", e instanceof Error ? e.message : e);
    return {
      ok: false,
      message: "The database refused the answer, so nothing was recorded. Try again.",
    };
  }
}

/** Withdraws an open round, by its proposer or the founder: it closes with no count. */
export async function withdrawRound(
  by: Pick<Viewer, "memberId" | "actor" | "admin">,
  id: number,
): Promise<Result> {
  try {
    const out = await pg().begin(async (tx) => {
      const [r] = await tx<{ opened_by: string | null }[]>`
        select opened_by from asylon.consent_rounds
         where id = ${id} and closed_at is null for update`;
      if (!r) return { ok: false, message: "This proposal is closed already." } as const;
      const proposer = r.opened_by === by.memberId;
      if (!proposer && !by.admin)
        return {
          ok: false,
          message: "Only its proposer or the founder withdraws a proposal.",
        } as const;
      const withdrawnBy = proposer ? "proposer" : "founder";
      await tx`
        update asylon.consent_rounds
           set closed_at = now(), outcome = 'withdrawn', result = ${tx.json({ withdrawn_by: withdrawnBy })}
         where id = ${id}`;
      await appendEntry(tx, {
        kind: "consent",
        refId: `consent-${id}`,
        memberId: null,
        record: {
          type: "consent_withdrawn",
          round: id,
          withdrawn_by: withdrawnBy,
          at: new Date().toISOString(),
        },
      });
      await audit(
        { actor: by.actor, action: "consent.withdrawn", detail: { round: id, by: withdrawnBy } },
        tx,
      );
      return { ok: true } as const;
    });
    if (!out.ok) return out;
    revalidatePath("/members/decisions");
    return {
      ok: true,
      message: `Proposal ${id} is withdrawn. A revised proposal can follow it.`,
    };
  } catch (e) {
    console.error("consent: withdraw failed", e instanceof Error ? e.message : e);
    return {
      ok: false,
      message: "The database refused, so the proposal is still open. Try again.",
    };
  }
}

/**
 * Counts one round past its closing time, once: locks it, reads every answer, counts by the
 * round's rule, writes the count into the round and puts its fingerprint on the ledger. Returns
 * null when the round was not due (still open, or closed already).
 */
export async function closeConsentRound(
  id: number,
  how: "cron" | "request",
): Promise<{ id: number; outcome: Outcome } | null> {
  return pg().begin(async (tx) => {
    const [r] = await tx<{ kind: Kind; protected: boolean }[]>`
      select kind, protected from asylon.consent_rounds
       where id = ${id} and closed_at is null and closes_at <= now() for update`;
    if (!r) return null;
    const answers = await tx<{ response: Response }[]>`
      select response from asylon.consent_responses where round_id = ${id}`;
    const [{ roll } = { roll: 0 }] = await tx<{ roll: number }[]>`
      select count(*)::int as roll from asylon.consent_electors where round_id = ${id}`;
    const t = tally(
      r,
      roll,
      answers.map((a) => a.response),
    );
    await tx`
      update asylon.consent_rounds
         set closed_at = now(), outcome = ${t.outcome}, result = ${tx.json(t)}
       where id = ${id}`;
    await appendEntry(tx, {
      kind: "consent",
      refId: `consent-${id}`,
      memberId: null,
      record: {
        type: "consent_closed",
        round: id,
        outcome: t.outcome,
        roll: t.roll,
        answered: t.answered,
        consents: t.consents,
        objections: t.objections,
        yes: t.yes,
        no: t.no,
        result_sha256: sha256(canonical(t)),
        at: new Date().toISOString(),
      },
    });
    await audit(
      {
        actor: CIRCLE,
        action: "consent.closed",
        detail: {
          round: id,
          outcome: t.outcome,
          roll: t.roll,
          answered: t.answered,
          closed_by: how,
        },
      },
      tx,
    );
    return { id, outcome: t.outcome };
  });
}

/**
 * Counts every round past its closing time. From a page, the pages are told to regenerate after
 * the response; from a route handler at once. Never throws: a round it could not count is logged,
 * returned in `failed`, and tried again by the next request or the next day.
 */
export async function closeDueConsent(
  how: "cron" | "request",
  refresh: "now" | "after" = how === "cron" ? "now" : "after",
): Promise<{ closed: number[]; failed: string[] }> {
  const closed: number[] = [];
  const failed: string[] = [];
  let due: { id: number }[];
  try {
    due = await pg()<{ id: number }[]>`
      select id from asylon.consent_rounds where closed_at is null and closes_at <= now()`;
  } catch (e) {
    console.error("consent: could not read the rounds", e instanceof Error ? e.message : e);
    return { closed, failed: ["the proposals could not be read"] };
  }
  for (const { id } of due) {
    try {
      const r = await closeConsentRound(id, how);
      if (r) closed.push(r.id);
    } catch (e) {
      failed.push(`proposal ${id}`);
      console.error(`consent: counting proposal ${id} failed`, e instanceof Error ? e.message : e);
    }
  }
  if (closed.length) {
    const regenerate = () => revalidatePath("/members/decisions");
    if (refresh === "now") regenerate();
    else after(regenerate);
  }
  return { closed, failed };
}

/** The member's own answers, for their export: their own, nothing of anyone else. */
export async function myAnswers(memberId: string) {
  return pg()`
    select round_id, response, reason, salt, response_sha256, ledger_seq, given_at, changed_at, changes
      from asylon.consent_responses where member_id = ${memberId} order by round_id`;
}

/** The proposals the member opened, for their export. */
export async function myProposals(memberId: string) {
  return pg()`
    select id, kind, title, body, reasons, protected, follows, terms, proposal_sha256, opens_at,
           closes_at, closed_at, outcome
      from asylon.consent_rounds where opened_by = ${memberId} order by id`;
}

/**
 * The answer behind one of the member's ledger entries, for its receipt: the answer, its reason and
 * salt, which rebuild the record's hash; null once a later answer replaced it.
 */
export async function answerForEntry(
  memberId: string,
  seq: number,
): Promise<{ round: number; response: Response; reason: string | null; salt: string } | null> {
  const [a] = await pg()<
    { round_id: number; response: Response; reason: string | null; salt: string }[]
  >`
    select round_id, response, reason, salt from asylon.consent_responses
     where member_id = ${memberId} and ledger_seq = ${seq}`;
  return a ? { round: a.round_id, response: a.response, reason: a.reason, salt: a.salt } : null;
}
