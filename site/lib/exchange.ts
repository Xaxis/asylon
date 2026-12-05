/**
 * The exchange (research/bitcoin-contracts.md 2.8), pure: a mutual credit ledger of hours between
 * members. Each member who joins has a balance in hours that starts at zero. An entry moves hours
 * from the member who received the work to the member who gave it, so every balance together sums
 * to zero. One side records an entry and the other confirms it, and only a confirmed entry counts.
 * Limits cap how far below zero, and how far above, anyone's balance may go. Hours are never money:
 * nothing here is redeemable for dollars or bitcoin. server/exchange.ts stores it.
 */

/** Members on these stages may join: those the village has met (lib/stages.ts). */
export const EXCHANGE_STAGES = ["candidate", "founding", "resident"] as const;

/** Hours move in quarter hours, at most a long working week in one entry. */
export const STEP_MINUTES = 15;
export const MAX_ENTRY_MINUTES = 40 * 60;

/** An entry waits this many days for the other side to confirm it, then lapses. */
export const ANSWER_DAYS = 14;

/** Work is recorded within this many days of when it was done, and never ahead of it. */
export const RECORD_WITHIN_DAYS = 60;

export const LIMITS = { what: { min: 10, max: 500 } } as const;

/** How far a balance may go, in minutes: below zero to `debit`, above zero to `credit`. */
export interface Limits {
  debit: number;
  credit: number;
}

export type Side = "gave" | "received";

export interface EntryInput {
  /** Whether the member recording it gave the work or received it. */
  side: Side;
  other: string;
  minutes: number;
  doneOn: string;
  what: string;
}

type Parsed<T> = ({ ok: true } & T) | { ok: false; message: string };

const MEMBER_ID = /^m_[A-Za-z0-9]{8,40}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const text = (form: Pick<FormData, "get">, name: string) =>
  String(form.get(name) ?? "")
    .replace(/\r\n?/g, "\n")
    .trim();

/** Hours as members write them: "2", "1.5", "1,5", "0.25", or "1:30". */
export function readHours(raw: string): number | null {
  const s = raw.trim().replace(",", ".");
  const clock = /^(\d{1,2}):([0-5]\d)$/.exec(s);
  const minutes = clock
    ? Number(clock[1]) * 60 + Number(clock[2])
    : /^\d{1,3}(\.\d{1,2})?$/.test(s)
      ? Math.round(Number(s) * 60)
      : Number.NaN;
  return Number.isFinite(minutes) ? minutes : null;
}

/** Minutes as hours, the way the pages show them: "2 h", "1.5 h", "0.25 h", "-3.75 h". */
export function hours(minutes: number): string {
  const h = minutes / 60;
  return `${Number.isInteger(h) ? h : h.toFixed(2).replace(/0$/, "")} h`;
}

/** The date a day is, in UTC, as YYYY-MM-DD. */
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Recording an entry: which side the member was on, the other member, how long, on what day and
 * what was done. `today` is the server's day in UTC; a member a timezone ahead may write tomorrow.
 */
export function parseEntry(
  form: Pick<FormData, "get">,
  today: Date,
): Parsed<{ entry: EntryInput }> {
  const side = text(form, "side");
  if (side !== "gave" && side !== "received")
    return { ok: false, message: "Say whether you gave the work or received it." };
  const other = text(form, "other");
  if (!MEMBER_ID.test(other)) return { ok: false, message: "Choose the other member." };
  const minutes = readHours(text(form, "hours"));
  if (minutes === null || minutes <= 0)
    return { ok: false, message: "Give the hours as a number, such as 2 or 1.5." };
  if (minutes % STEP_MINUTES !== 0)
    return { ok: false, message: "Give the hours in quarter hours, such as 1.25 or 1.5." };
  if (minutes > MAX_ENTRY_MINUTES)
    return {
      ok: false,
      message: `One entry holds at most ${hours(MAX_ENTRY_MINUTES)}. Record a longer job as several.`,
    };
  const doneOn = text(form, "done_on");
  const when = DAY.test(doneOn) ? new Date(`${doneOn}T00:00:00Z`) : null;
  if (!when || Number.isNaN(when.getTime()) || isoDay(when) !== doneOn)
    return { ok: false, message: "Give the day the work was done." };
  const days =
    (Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - when.getTime()) /
    86_400_000;
  if (days < -1) return { ok: false, message: "Record work once it is done, not before." };
  if (days > RECORD_WITHIN_DAYS)
    return {
      ok: false,
      message: `Record work within ${RECORD_WITHIN_DAYS} days of doing it.`,
    };
  const what = text(form, "what");
  if (what.length < LIMITS.what.min)
    return {
      ok: false,
      message: `Say what was done: at least ${LIMITS.what.min} characters.`,
    };
  if (what.length > LIMITS.what.max)
    return { ok: false, message: `Keep what was done under ${LIMITS.what.max} characters.` };
  return { ok: true, entry: { side, other, minutes, doneOn, what } };
}

/** A confirmed entry as the balances read it: hours from the payer to the payee. */
export interface Move {
  payer: string | null;
  payee: string | null;
  minutes: number;
}

/**
 * Every balance, in minutes, from the confirmed entries. A side whose account was erased is kept
 * under `null`, so the balances still sum to zero.
 */
export function balances(moves: readonly Move[]): Map<string | null, number> {
  const out = new Map<string | null, number>();
  for (const m of moves) {
    out.set(m.payer, (out.get(m.payer) ?? 0) - m.minutes);
    out.set(m.payee, (out.get(m.payee) ?? 0) + m.minutes);
  }
  return out;
}

/**
 * Whether an entry may be confirmed against the two balances as they stand: null if it may, else
 * why not, in words for the member confirming.
 */
export function withinLimits(
  move: { payerBalance: number; payeeBalance: number; minutes: number },
  limits: Limits,
  names: { payer: string; payee: string },
): string | null {
  if (move.payerBalance - move.minutes < -limits.debit)
    return `This would take ${names.payer} below the limit of ${hours(-limits.debit)}: their balance is ${hours(move.payerBalance)}. Work some hours off first, or record fewer.`;
  if (move.payeeBalance + move.minutes > limits.credit)
    return `This would take ${names.payee} above the limit of ${hours(limits.credit)}: their balance is ${hours(move.payeeBalance)}. Spend some hours first, or record fewer.`;
  return null;
}

/**
 * What an entry's hash covers: the canonical JSON of this object is hashed with SHA-256 and the
 * hash goes to the public ledger when the entry is confirmed. The salt keeps anyone from guessing
 * an entry from its hash; it stays in the portal.
 */
export const entryRecord = (e: {
  id: number;
  payer: string;
  payee: string;
  minutes: number;
  doneOn: string;
  what: string;
  salt: string;
}) => ({
  done_on: e.doneOn,
  id: e.id,
  minutes: e.minutes,
  payee: e.payee,
  payer: e.payer,
  salt: e.salt,
  what: e.what,
});

export const STATUS_LABEL = {
  pending: "Waiting to be confirmed",
  confirmed: "Confirmed",
  declined: "Declined",
  cancelled: "Withdrawn",
  lapsed: "Lapsed unconfirmed",
} as const;
export type Status = keyof typeof STATUS_LABEL;

/** A pending entry lapses once it has waited ANSWER_DAYS for the other side. */
export function statusOf(stored: Exclude<Status, "lapsed">, recordedAt: Date, now: Date): Status {
  return stored === "pending" && now.getTime() - recordedAt.getTime() > ANSWER_DAYS * 86_400_000
    ? "lapsed"
    : stored;
}
