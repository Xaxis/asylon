/**
 * The exchange in the database (migration 0022): who has joined, and the entries of hours between
 * them, each confirmed entry an `exchange` ledger entry under no member that holds only its salted
 * hash. Every member in the exchange sees every balance; an entry's words are seen only by its two
 * sides. lib/exchange.ts holds the rules; the limits are design inputs in data/inputs/economy.json.
 */
import "server-only";
import { randomBytes } from "node:crypto";
import { canonical } from "@asylon/model/canonical";
import {
  ANSWER_DAYS,
  balances,
  type EntryInput,
  EXCHANGE_STAGES,
  entryRecord,
  hours,
  type Limits,
  type Move,
  type Status,
  statusOf,
  withinLimits,
} from "@/lib/exchange";
import { readJson } from "@/lib/repo";
import { audit } from "./audit";
import type { Viewer } from "./auth/viewer";
import { sha256 } from "./crypto";
import { pg } from "./db";
import { appendEntry } from "./ledger";
import type { Sql } from "./sql";

/** Whether a member on this stage may join and trade. */
export const mayTrade = (stage: string) => (EXCHANGE_STAGES as readonly string[]).includes(stage);

/** The limits in force, in minutes, from the design inputs. */
export function exchangeLimits(): Limits {
  const inputs = readJson<{ id: string; value: number; unit: string }[]>(
    "data/inputs/economy.json",
  );
  const minutes = (id: string) => {
    const e = inputs.find((x) => x.id === id);
    if (typeof e?.value !== "number" || e.unit !== "hours")
      throw new Error(`economy.json has no ${id} in hours`);
    return Math.round(e.value * 60);
  };
  return {
    debit: minutes("exchange_debit_limit_hours"),
    credit: minutes("exchange_credit_limit_hours"),
  };
}

export interface Account {
  member_id: string;
  name: string;
  stage: string;
  joined_at: Date;
  /** In minutes. */
  balance: number;
}

/** Every member in the exchange with their balance, and what erased accounts left, which keeps the sum at zero. */
export async function accounts(): Promise<{ accounts: Account[]; former: number }> {
  const [rows, moves] = await Promise.all([
    pg()<Omit<Account, "balance">[]>`
      select a.member_id, coalesce(nullif(m.display_name, ''), 'A member with no name yet') as name,
             m.stage, a.joined_at
        from asylon.exchange_accounts a join asylon.members m on m.id = a.member_id
       order by a.joined_at, a.member_id`,
    confirmedMoves(pg()),
  ]);
  const b = balances(moves);
  const list = rows.map((r) => ({ ...r, balance: b.get(r.member_id) ?? 0 }));
  // Members who left at zero hold nothing; an erased account's balance stays under null.
  return { accounts: list, former: b.get(null) ?? 0 };
}

async function confirmedMoves(sql: Sql): Promise<Move[]> {
  return sql<Move[]>`
    select payer, payee, minutes from asylon.exchange_entries where status = 'confirmed'`;
}

export async function accountOf(memberId: string): Promise<{ joined_at: Date } | null> {
  const [a] = await pg()<{ joined_at: Date }[]>`
    select joined_at from asylon.exchange_accounts where member_id = ${memberId}`;
  return a ?? null;
}

export interface Entry {
  id: number;
  /** Whether the viewing member gave the work (and was credited) or received it. */
  side: "gave" | "received";
  other: string;
  minutes: number;
  done_on: string;
  what: string;
  /** Whether the viewing member recorded it, so the other side answers. */
  mine: boolean;
  recorded_at: Date;
  status: Status;
  answered_at: Date | null;
  entry_sha256: string;
  ledger_seq: number | null;
}

/** Every entry the member is a side of, newest first. */
export async function entriesOf(memberId: string): Promise<Entry[]> {
  const rows = await pg()<
    (Omit<Entry, "status" | "side" | "other" | "mine"> & {
      payer: string | null;
      payee_name: string;
      payer_name: string;
      recorded_side: "payer" | "payee";
      stored: Exclude<Status, "lapsed">;
    })[]
  >`
    select e.id::int as id, e.payer, e.minutes, to_char(e.done_on, 'YYYY-MM-DD') as done_on,
           e.what, e.recorded_side, e.recorded_at, e.status as stored, e.answered_at,
           e.entry_sha256, e.ledger_seq,
           case when pm.id is null then 'A former member'
                else coalesce(nullif(pm.display_name, ''), 'A member with no name yet') end
             as payer_name,
           case when qm.id is null then 'A former member'
                else coalesce(nullif(qm.display_name, ''), 'A member with no name yet') end
             as payee_name
      from asylon.exchange_entries e
      left join asylon.members pm on pm.id = e.payer
      left join asylon.members qm on qm.id = e.payee
     where e.payer = ${memberId} or e.payee = ${memberId}
     order by e.recorded_at desc, e.id desc`;
  const now = new Date();
  return rows.map((r) => {
    const received = r.payer === memberId;
    return {
      id: r.id,
      side: received ? "received" : "gave",
      other: received ? r.payee_name : r.payer_name,
      minutes: r.minutes,
      done_on: r.done_on,
      what: r.what,
      mine: (r.recorded_side === "payer") === received,
      recorded_at: r.recorded_at,
      status: statusOf(r.stored, r.recorded_at, now),
      answered_at: r.answered_at,
      entry_sha256: r.entry_sha256,
      ledger_seq: r.ledger_seq,
    };
  });
}

type Result = { ok: boolean; message: string };
type By = Pick<Viewer, "memberId" | "actor">;

const FAILED: Result = {
  ok: false,
  message: "The database refused it, so nothing changed. Try again.",
};

async function stageOf(tx: Sql, memberId: string) {
  const [m] = await tx<{ stage: string; name: string; joined: boolean }[]>`
    select m.stage, coalesce(nullif(m.display_name, ''), 'A member with no name yet') as name,
           exists (select 1 from asylon.exchange_accounts a where a.member_id = m.id) as joined
      from asylon.members m where m.id = ${memberId}`;
  return m ?? null;
}

/** Joins the exchange at a balance of zero. */
export async function join(by: By): Promise<Result> {
  try {
    return await pg().begin(async (tx) => {
      const me = await stageOf(tx, by.memberId);
      if (!me || !mayTrade(me.stage))
        return {
          ok: false,
          message: "The exchange opens to members at candidate, founding member or resident.",
        };
      if (me.joined) return { ok: true, message: "You are in the exchange." };
      await tx`insert into asylon.exchange_accounts (member_id) values (${by.memberId})`;
      await audit({ actor: by.actor, action: "exchange.joined", detail: {} }, tx);
      return { ok: true, message: "You are in the exchange, at a balance of zero." };
    });
  } catch (e) {
    console.error("exchange: join failed", e instanceof Error ? e.message : e);
    return FAILED;
  }
}

/** Leaves the exchange, only at a balance of zero with nothing waiting. */
export async function leave(by: By): Promise<Result> {
  try {
    return await pg().begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtext('asylon.exchange'))`;
      const b = balances(await confirmedMoves(tx)).get(by.memberId) ?? 0;
      if (b !== 0)
        return {
          ok: false,
          message: `Your balance is ${hours(b)}. You can leave once it is back to zero.`,
        };
      const [waiting] = await tx<{ n: number }[]>`
        select count(*)::int as n from asylon.exchange_entries
         where status = 'pending' and recorded_at >= now() - make_interval(days => ${ANSWER_DAYS})
           and (payer = ${by.memberId} or payee = ${by.memberId})`;
      if (waiting && waiting.n > 0)
        return {
          ok: false,
          message:
            "An entry with you is still waiting to be confirmed. Answer or withdraw it first.",
        };
      await tx`delete from asylon.exchange_accounts where member_id = ${by.memberId}`;
      await audit({ actor: by.actor, action: "exchange.left", detail: {} }, tx);
      return { ok: true, message: "You have left the exchange. Your past entries stay on record." };
    });
  } catch (e) {
    console.error("exchange: leave failed", e instanceof Error ? e.message : e);
    return FAILED;
  }
}

/**
 * Records an entry for the other side to confirm. It is refused at once if it would break a limit
 * as the balances stand now, and checked again when confirmed.
 */
export async function record(by: By, e: EntryInput, limits: Limits): Promise<Result> {
  if (e.other === by.memberId) return { ok: false, message: "Choose another member." };
  try {
    return await pg().begin(async (tx) => {
      const me = await stageOf(tx, by.memberId);
      if (!me?.joined || !mayTrade(me.stage))
        return { ok: false, message: "Join the exchange first." };
      const other = await stageOf(tx, e.other);
      if (!other?.joined || !mayTrade(other.stage))
        return { ok: false, message: "That member is not in the exchange." };
      const [payer, payee] = e.side === "gave" ? [e.other, by.memberId] : [by.memberId, e.other];
      const names =
        e.side === "gave"
          ? { payer: other.name, payee: "you" }
          : { payer: "you", payee: other.name };
      const b = balances(await confirmedMoves(tx));
      const over = withinLimits(
        { payerBalance: b.get(payer) ?? 0, payeeBalance: b.get(payee) ?? 0, minutes: e.minutes },
        limits,
        names,
      );
      if (over) return { ok: false, message: over };
      const [next] = await tx<{ id: number }[]>`
        select nextval(pg_get_serial_sequence('asylon.exchange_entries', 'id'))::int as id`;
      if (!next) return FAILED;
      const id = next.id;
      const salt = randomBytes(32).toString("hex");
      const hash = sha256(
        canonical(
          entryRecord({
            id,
            payer,
            payee,
            minutes: e.minutes,
            doneOn: e.doneOn,
            what: e.what,
            salt,
          }),
        ),
      );
      await tx`
        insert into asylon.exchange_entries
          (id, payer, payee, minutes, done_on, what, recorded_side, salt, entry_sha256)
        values (${id}, ${payer}, ${payee}, ${e.minutes}, ${e.doneOn}, ${e.what},
                ${e.side === "gave" ? "payee" : "payer"}, ${salt}, ${hash})`;
      await audit(
        { actor: by.actor, action: "exchange.recorded", detail: { entry: id, minutes: e.minutes } },
        tx,
      );
      return {
        ok: true,
        message: `Recorded ${hours(e.minutes)} with ${other.name}. It counts once they confirm it, within ${ANSWER_DAYS} days.`,
      };
    });
  } catch (err) {
    console.error("exchange: record failed", err instanceof Error ? err.message : err);
    return FAILED;
  }
}

/** The other side confirms or declines an entry; the side that recorded it may withdraw it. */
export async function answer(
  by: By,
  id: number,
  how: "confirm" | "decline" | "withdraw",
  limits: Limits,
): Promise<Result> {
  try {
    return await pg().begin(async (tx) => {
      // One answer at a time, so two confirmations cannot together pass a limit each passes alone.
      await tx`select pg_advisory_xact_lock(hashtext('asylon.exchange'))`;
      const [e] = await tx<
        {
          payer: string | null;
          payee: string | null;
          minutes: number;
          recorded_side: "payer" | "payee";
          recorded_at: Date;
          status: Exclude<Status, "lapsed">;
          entry_sha256: string;
        }[]
      >`
        select payer, payee, minutes, recorded_side, recorded_at, status, entry_sha256
          from asylon.exchange_entries where id = ${id} for update`;
      const recorder = e ? (e.recorded_side === "payer" ? e.payer : e.payee) : null;
      const answerer = e ? (e.recorded_side === "payer" ? e.payee : e.payer) : null;
      const mayAnswer = how === "withdraw" ? recorder === by.memberId : answerer === by.memberId;
      if (!e || !mayAnswer) return { ok: false, message: "That entry is not yours to answer." };
      const status = statusOf(e.status, e.recorded_at, new Date());
      if (status === "lapsed")
        return {
          ok: false,
          message: `It waited more than ${ANSWER_DAYS} days and lapsed. Record it again if it still stands.`,
        };
      if (status !== "pending") return { ok: false, message: "That entry was already answered." };

      if (how !== "confirm") {
        const next = how === "decline" ? "declined" : "cancelled";
        await tx`
          update asylon.exchange_entries set status = ${next}, answered_at = now() where id = ${id}`;
        await audit({ actor: by.actor, action: `exchange.${next}`, detail: { entry: id } }, tx);
        return {
          ok: true,
          message:
            how === "decline" ? "Declined. It does not count." : "Withdrawn. It does not count.",
        };
      }

      const me = await stageOf(tx, by.memberId);
      const other = e.payer && e.payee ? await stageOf(tx, recorder ?? "") : null;
      if (!me?.joined || !mayTrade(me.stage) || !other?.joined || !mayTrade(other.stage))
        return {
          ok: false,
          message: "Both sides must still be in the exchange for an entry to count.",
        };
      const b = balances(await confirmedMoves(tx));
      const payerIsMe = e.payer === by.memberId;
      const over = withinLimits(
        {
          payerBalance: b.get(e.payer) ?? 0,
          payeeBalance: b.get(e.payee) ?? 0,
          minutes: e.minutes,
        },
        limits,
        payerIsMe ? { payer: "you", payee: other.name } : { payer: other.name, payee: "you" },
      );
      if (over) return { ok: false, message: over };
      const entry = await appendEntry(tx, {
        kind: "exchange",
        refId: `exchange-${id}`,
        memberId: null,
        record: {
          type: "exchange_confirmed",
          entry: id,
          entry_sha256: e.entry_sha256,
          at: new Date().toISOString(),
        },
      });
      await tx`
        update asylon.exchange_entries
           set status = 'confirmed', answered_at = now(), ledger_seq = ${entry.seq}
         where id = ${id}`;
      await audit({ actor: by.actor, action: "exchange.confirmed", detail: { entry: id } }, tx);
      const after = (b.get(by.memberId) ?? 0) + (payerIsMe ? -e.minutes : e.minutes);
      return { ok: true, message: `Confirmed. Your balance is now ${hours(after)}.` };
    });
  } catch (err) {
    console.error("exchange: answer failed", err instanceof Error ? err.message : err);
    return FAILED;
  }
}

/** What the member's export holds: their account and every entry they are a side of, salts included. */
export async function myExchangeRecords(memberId: string) {
  const [account, entries] = await Promise.all([
    accountOf(memberId),
    pg()`
      select id::int as id, case when payer = ${memberId} then 'received' else 'gave' end as side,
             minutes, to_char(done_on, 'YYYY-MM-DD') as done_on, what, recorded_side, recorded_at,
             status, answered_at, salt, entry_sha256, ledger_seq
        from asylon.exchange_entries
       where payer = ${memberId} or payee = ${memberId} order by id`,
  ]);
  return { account, entries };
}
