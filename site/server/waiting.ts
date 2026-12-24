/**
 * What waits on a member to answer, for the overview: proposals on whose roll they are and have
 * not answered, an open round of the vote on the location they have not voted in, entries in the
 * exchange for them to confirm, their own wallets due a refresh, and messages from the stewards
 * they have not opened. Each is found on its own page
 * too; this gathers them so none is missed.
 */
import "server-only";
import { ANSWER_DAYS } from "@/lib/exchange";
import { type Due, schedule, stateOf } from "@/lib/reminders";
import { pg } from "./db";
import { unreadByMember } from "./messages";
import { refreshRule, remindersOf } from "./reminders";

export interface Waiting {
  /** Open proposals awaiting the member's answer, soonest close first. */
  proposals: { id: number; kind: string; closes_at: Date }[];
  /** The open round of the vote awaiting the member's ballot, if any. */
  vote: { id: number; closes_at: Date } | null;
  /** Exchange entries for the member to confirm, with when the soonest lapses. */
  entries: { count: number; lapses_at: Date | null };
  /** The member's own wallets past their planned refresh, with when each lock opens. */
  refresh: { id: number; label: string; state: Due["kind"]; opens_at: Date }[];
  /** How many messages from the stewards the member has not opened. */
  messages: number;
}

export async function waitingFor(memberId: string): Promise<Waiting> {
  const sql = pg();
  const [proposals, votes, [entries], reminders, messages] = await Promise.all([
    sql<Waiting["proposals"]>`
      select r.id, r.kind, r.closes_at from asylon.consent_rounds r
        join asylon.consent_electors e on e.round_id = r.id and e.member_id = ${memberId}
       where r.closed_at is null and r.opens_at <= now() and r.closes_at > now()
         and not exists (select 1 from asylon.consent_responses x
                          where x.round_id = r.id and x.member_id = ${memberId})
       order by r.closes_at, r.id`,
    sql<{ id: number; closes_at: Date }[]>`
      select r.id, r.closes_at from asylon.vote_rounds r
        join asylon.vote_electors e on e.round_id = r.id and e.member_id = ${memberId}
       where r.closed_at is null and r.opens_at <= now() and r.closes_at > now()
         and not exists (select 1 from asylon.vote_ballots b
                          where b.round_id = r.id and b.member_id = ${memberId})
       order by r.closes_at limit 1`,
    sql<{ count: number; lapses_at: Date | null }[]>`
      select count(*)::int as count,
             min(recorded_at) + make_interval(days => ${ANSWER_DAYS}) as lapses_at
        from asylon.exchange_entries
       where status = 'pending' and recorded_at > now() - make_interval(days => ${ANSWER_DAYS})
         and case when recorded_side = 'payer' then payee else payer end = ${memberId}`,
    remindersOf(memberId),
    unreadByMember(memberId),
  ]);
  const rule = refreshRule();
  const now = new Date();
  const refresh: Waiting["refresh"] = [];
  for (const r of reminders) {
    const s = schedule(r.lock_blocks, r.moved_on, rule);
    const state = stateOf(s, now);
    if (state !== "fine")
      refresh.push({ id: r.id, label: r.label, state, opens_at: (s.at(-1) as Due).at });
  }
  return {
    proposals,
    vote: votes[0] ?? null,
    entries: entries ?? { count: 0, lapses_at: null },
    refresh,
    messages,
  };
}
