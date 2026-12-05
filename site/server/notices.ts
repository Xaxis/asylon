/**
 * Notices to a roll: one email to each member on a round's roll once it is open, and one reminder
 * to whoever has not answered once its close is near (site/lib/notices.ts has the texts and the
 * hours). Rounds are proposals (decisions by consent) and rounds of the vote on the location. An
 * entry in the exchange is told the same way to the one member who answers it, before it lapses.
 * Refresh reminders go last: each member's own, on its schedule (lib/reminders.ts).
 *
 * Each notice is claimed in the database first (its `told_at` or `reminded_at` set, under
 * `for update skip locked`) and released if the send fails, so runs that overlap never send one
 * twice and a failed one is tried again by the next run. Runs happen right after a round opens, on
 * the daily job, and whenever a member opens the decisions or vote pages, so a round that opens at a
 * set time, as the vote's can, is told within a day at most.
 *
 * Only production sends them, or a run against a database on this machine (the drives): a dev
 * server reading the production database through .env writes mail to a folder, and would otherwise
 * mark notices sent that no member ever received.
 */
import "server-only";
import { ANSWER_DAYS } from "@/lib/exchange";
import {
  type Notice,
  type NoticeRound,
  noticesOn,
  noticeText,
  REMIND_HOURS,
  type Roll,
  SETTLE_HOURS,
} from "@/lib/notices";
import { reminderMail, schedule, toSend } from "@/lib/reminders";
import { esc, frame, MailNotConfigured, sendMail } from "./auth/mail";
import { pg } from "./db";
import { env } from "./env";
import { refreshRule } from "./reminders";

/** At most this many notices a run; the rest go on the next. */
const CAP = 40;
/** Between sends, to stay well inside the mail provider's rate. */
const GAP_MS = 300;

interface Due extends NoticeRound {
  member_id: string;
  email: string;
}

async function claim(roll: Roll, notice: Notice, limit: number): Promise<Due[]> {
  if (limit <= 0) return [];
  const sql = pg();
  const remind = `${REMIND_HOURS} hours`;
  const settle = `${SETTLE_HOURS} hours`;
  const lapse = `${ANSWER_DAYS} days`;
  // An entry's one answerer: the side that did not record it, still in the exchange.
  if (roll === "exchange")
    return sql<Due[]>`
      with due as (
        select e.id, m.id as member_id from asylon.exchange_entries e
          join asylon.members m
            on m.id = case when e.recorded_side = 'payer' then e.payee else e.payer end
          join asylon.exchange_accounts a on a.member_id = m.id
         where e.status = 'pending' and e.recorded_at > now() - ${lapse}::interval
           and m.email is not null and m.stage <> 'alumni'
           and ${
             notice === "open"
               ? sql`e.told_at is null`
               : sql`e.reminded_at is null and e.told_at <= now() - ${settle}::interval
                     and e.recorded_at <= now() - ${lapse}::interval + ${remind}::interval`
           }
         order by e.id limit ${limit}
           for update of e skip locked)
      update asylon.exchange_entries e
         set told_at = ${notice === "open" ? sql`now()` : sql`e.told_at`},
             reminded_at = ${notice === "open" ? sql`e.reminded_at` : sql`now()`}
        from due, asylon.members m
       where e.id = due.id and m.id = due.member_id
      returning e.id::int as id, null::text as kind, e.recorded_at + ${lapse}::interval as closes_at,
                due.member_id, m.email`;
  if (roll === "consent" && notice === "open")
    return sql<Due[]>`
      with due as (
        select e.round_id, e.member_id from asylon.consent_electors e
          join asylon.consent_rounds r on r.id = e.round_id
          join asylon.members m on m.id = e.member_id
         where e.told_at is null and r.closed_at is null and r.opens_at <= now()
           and r.closes_at > now() and m.email is not null and m.stage <> 'alumni'
         order by e.round_id, e.member_id limit ${limit}
           for update of e skip locked)
      update asylon.consent_electors e set told_at = now()
        from due, asylon.consent_rounds r, asylon.members m
       where e.round_id = due.round_id and e.member_id = due.member_id
         and r.id = e.round_id and m.id = e.member_id
      returning r.id, r.kind, r.closes_at, e.member_id, m.email`;
  if (roll === "consent")
    return sql<Due[]>`
      with due as (
        select e.round_id, e.member_id from asylon.consent_electors e
          join asylon.consent_rounds r on r.id = e.round_id
          join asylon.members m on m.id = e.member_id
         where e.reminded_at is null and r.closed_at is null
           and r.closes_at > now() and r.closes_at <= now() + ${remind}::interval
           and e.told_at <= now() - ${settle}::interval
           and m.email is not null and m.stage <> 'alumni'
           and not exists (select 1 from asylon.consent_responses x
                            where x.round_id = e.round_id and x.member_id = e.member_id)
         order by e.round_id, e.member_id limit ${limit}
           for update of e skip locked)
      update asylon.consent_electors e set reminded_at = now()
        from due, asylon.consent_rounds r, asylon.members m
       where e.round_id = due.round_id and e.member_id = due.member_id
         and r.id = e.round_id and m.id = e.member_id
      returning r.id, r.kind, r.closes_at, e.member_id, m.email`;
  if (notice === "open")
    return sql<Due[]>`
      with due as (
        select e.round_id, e.member_id from asylon.vote_electors e
          join asylon.vote_rounds r on r.id = e.round_id
          join asylon.members m on m.id = e.member_id
         where e.told_at is null and r.closed_at is null and r.opens_at <= now()
           and r.closes_at > now() and m.email is not null and m.stage <> 'alumni'
         order by e.round_id, e.member_id limit ${limit}
           for update of e skip locked)
      update asylon.vote_electors e set told_at = now()
        from due, asylon.vote_rounds r, asylon.members m
       where e.round_id = due.round_id and e.member_id = due.member_id
         and r.id = e.round_id and m.id = e.member_id
      returning r.id, null::text as kind, r.closes_at, e.member_id, m.email`;
  return sql<Due[]>`
    with due as (
      select e.round_id, e.member_id from asylon.vote_electors e
        join asylon.vote_rounds r on r.id = e.round_id
        join asylon.members m on m.id = e.member_id
       where e.reminded_at is null and r.closed_at is null
         and r.closes_at > now() and r.closes_at <= now() + ${remind}::interval
         and e.told_at <= now() - ${settle}::interval
         and m.email is not null and m.stage <> 'alumni'
         and not exists (select 1 from asylon.vote_ballots b
                          where b.round_id = e.round_id and b.member_id = e.member_id)
       order by e.round_id, e.member_id limit ${limit}
         for update of e skip locked)
    update asylon.vote_electors e set reminded_at = now()
      from due, asylon.vote_rounds r, asylon.members m
     where e.round_id = due.round_id and e.member_id = due.member_id
       and r.id = e.round_id and m.id = e.member_id
    returning r.id, null::text as kind, r.closes_at, e.member_id, m.email`;
}

/** Gives a claimed notice back, so the next run tries it again. */
async function release(roll: Roll, notice: Notice, d: Due): Promise<void> {
  const sql = pg();
  if (roll === "exchange" && notice === "open")
    await sql`update asylon.exchange_entries set told_at = null where id = ${d.id}`;
  else if (roll === "exchange")
    await sql`update asylon.exchange_entries set reminded_at = null where id = ${d.id}`;
  else if (roll === "consent" && notice === "open")
    await sql`update asylon.consent_electors set told_at = null
               where round_id = ${d.id} and member_id = ${d.member_id}`;
  else if (roll === "consent")
    await sql`update asylon.consent_electors set reminded_at = null
               where round_id = ${d.id} and member_id = ${d.member_id}`;
  else if (notice === "open")
    await sql`update asylon.vote_electors set told_at = null
               where round_id = ${d.id} and member_id = ${d.member_id}`;
  else
    await sql`update asylon.vote_electors set reminded_at = null
               where round_id = ${d.id} and member_id = ${d.member_id}`;
}

function mailOf(roll: Roll, notice: Notice, d: Due, origin: string) {
  return asMail(d.email, noticeText(roll, notice, d, d.member_id, origin), origin);
}

/** A notice's text as the mail that carries it: its paragraphs, then the link as a button. */
function asMail(
  to: string,
  t: { subject: string; lines: string[]; link: string; key: string },
  origin: string,
) {
  const p = (s: string) =>
    `<p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#3a403b;">${esc(s)}</p>`;
  const body = `${t.lines.map(p).join("\n")}
<p style="margin:4px 0 18px;"><a href="${esc(t.link)}" style="display:inline-block;padding:10px 18px;background:#3f5b45;color:#f8f6f0;border-radius:6px;text-decoration:none;font-size:15px;">Open it in the portal</a></p>`;
  return {
    to,
    subject: t.subject,
    text: `${t.lines.join("\n\n")}\n\n${t.link}\n`,
    html: frame(t.subject, body, origin),
    key: t.key,
  };
}

interface DueReminder {
  id: number;
  lock_blocks: number;
  moved_on: string;
  sent: number;
  next_due_at: Date;
  email: string;
}

/**
 * Sends the refresh reminders due, up to `limit`: for each, only the latest one due. Each is claimed
 * by moving its count on, only if no other run has (the count and day it was read with), and put
 * back if the send fails.
 */
async function sendReminders(limit: number, origin: string, run: NoticeRun): Promise<boolean> {
  if (limit <= 0) return true;
  const sql = pg();
  const rule = refreshRule();
  const due = await sql<DueReminder[]>`
    select r.id::int as id, r.lock_blocks, to_char(r.moved_on, 'YYYY-MM-DD') as moved_on, r.sent,
           r.next_due_at, m.email
      from asylon.refresh_reminders r join asylon.members m on m.id = r.member_id
     where r.next_due_at <= now() and m.email is not null
     order by r.next_due_at, r.id limit ${limit}`;
  for (const [i, r] of due.entries()) {
    const now = new Date();
    const s = schedule(r.lock_blocks, r.moved_on, rule);
    const index = toSend(s, r.sent, now);
    const next = index === null ? (s[r.sent]?.at ?? null) : (s[index + 1]?.at ?? null);
    const claimed = await sql`
      update asylon.refresh_reminders set sent = ${index === null ? r.sent : index + 1},
             next_due_at = ${next}
       where id = ${r.id} and sent = ${r.sent} and moved_on = ${r.moved_on}::date`;
    if (!claimed.count || index === null) continue;
    try {
      await sendMail(
        asMail(
          r.email,
          reminderMail({ id: r.id, movedOn: r.moved_on }, s, index, now, origin),
          origin,
        ),
      );
      run.sent++;
    } catch (e) {
      await sql`
        update asylon.refresh_reminders set sent = ${r.sent}, next_due_at = ${r.next_due_at}
         where id = ${r.id} and sent = ${index + 1} and moved_on = ${r.moved_on}::date`;
      run.failed++;
      if (e instanceof MailNotConfigured) return false;
      console.error("refresh reminder failed", r.id, (e as Error).message);
    }
    if (i < due.length - 1) await new Promise((res) => setTimeout(res, GAP_MS));
  }
  return true;
}

export interface NoticeRun {
  sent: number;
  failed: number;
  off?: true;
}

/**
 * Sends the notices due, up to CAP a run. Never throws for a mail that fails: it is released and
 * counted. A database error does throw, for the daily job to report.
 */
export async function sendNotices(): Promise<NoticeRun> {
  if (!noticesOn(process.env)) return { sent: 0, failed: 0, off: true };
  const origin = env().PUBLIC_ORIGIN;
  const run: NoticeRun = { sent: 0, failed: 0 };
  const order: [Roll, Notice][] = [
    ["consent", "open"],
    ["vote", "open"],
    ["exchange", "open"],
    ["consent", "remind"],
    ["vote", "remind"],
    ["exchange", "remind"],
  ];
  for (const [roll, notice] of order) {
    const due = await claim(roll, notice, CAP - run.sent - run.failed);
    for (const [i, d] of due.entries()) {
      try {
        await sendMail(mailOf(roll, notice, d, origin));
        run.sent++;
      } catch (e) {
        await release(roll, notice, d);
        run.failed++;
        // Without a mail key nothing can be sent: leave the rest unclaimed rather than release each.
        if (e instanceof MailNotConfigured) {
          for (const rest of due.slice(i + 1)) await release(roll, notice, rest);
          return run;
        }
        console.error("roll notice failed", roll, notice, d.id, (e as Error).message);
      }
      if (i < due.length - 1) await new Promise((r) => setTimeout(r, GAP_MS));
    }
  }
  await sendReminders(CAP - run.sent - run.failed, origin, run);
  return run;
}

/** For pages and actions, after the response: sends what is due and never throws. */
export async function sendNoticesQuietly(): Promise<void> {
  try {
    await sendNotices();
  } catch (e) {
    console.error("roll notices", (e as Error).message);
  }
}
