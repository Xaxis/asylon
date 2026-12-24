/**
 * Refresh reminders (research/bitcoin-contracts.md 2.11), pure. A wallet with a relative timelock,
 * such as the inheritance template's, lets another path spend its coins once they have sat unmoved
 * for the lock's length; sending them to a new address of the same wallet (a refresh) starts the
 * lock again. A member tells the portal only the lock's length and the day the coins last moved,
 * never an address, a descriptor or an amount, and is reminded on the treasury's own refresh rule
 * scaled to that lock (`marks` in lib/watch.ts). server/reminders.ts stores them, and
 * server/notices.ts sends the emails.
 */
import { BLOCKS_PER_DAY, marks, type Refresh } from "./watch.ts";

/** At most this many reminders a member. */
export const MAX_REMINDERS = 10;
/** Bitcoin's target, a block every ten minutes: a lock in blocks is a time only on average. */
export const BLOCK_MS = 86_400_000 / BLOCKS_PER_DAY;
/** Bitcoin's first block was mined on this day: no coin moved before it. */
export const GENESIS = "2009-01-03";

export const LIMITS = {
  label: { min: 3, max: 60 },
  /** A week at least (shorter is a test lock), and at most BIP-68's largest relative lock. */
  blocks: { min: 7 * BLOCKS_PER_DAY, max: 65_535 },
} as const;

type Parsed<T> = ({ ok: true } & T) | { ok: false; message: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const text = (form: Pick<FormData, "get">, name: string) => String(form.get(name) ?? "").trim();
const utcDay = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
/** The date a day is, in UTC, as YYYY-MM-DD. */
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** A day the coins moved: a real date, not after tomorrow (a member a timezone ahead), not before Bitcoin. */
function readDay(raw: string, today: Date): Parsed<{ day: string }> {
  const when = DAY.test(raw) ? new Date(`${raw}T00:00:00Z`) : null;
  if (!when || Number.isNaN(when.getTime()) || isoDay(when) !== raw)
    return { ok: false, message: "Give the day the coins last moved." };
  if ((when.getTime() - utcDay(today)) / 86_400_000 > 1)
    return { ok: false, message: "Give a day that has come: the coins cannot have moved yet." };
  if (raw < GENESIS) return { ok: false, message: "Give a day since Bitcoin began, in 2009." };
  return { ok: true, day: raw };
}

export interface ReminderInput {
  label: string;
  lockBlocks: number;
  movedOn: string;
}

/**
 * A new reminder from its form: the member's name for the wallet, the lock (`lock`, one of the
 * offered locks in blocks, or `other` with the blocks in `blocks`) and the day the coins last moved.
 */
export function parseReminder(
  form: Pick<FormData, "get">,
  today: Date,
): Parsed<{ reminder: ReminderInput }> {
  const label = text(form, "label").replace(/\s+/g, " ");
  if (label.length < LIMITS.label.min)
    return {
      ok: false,
      message: `Name the wallet so you know which it is: at least ${LIMITS.label.min} characters.`,
    };
  if (label.length > LIMITS.label.max)
    return { ok: false, message: `Keep the name under ${LIMITS.label.max} characters.` };
  const lock = text(form, "lock");
  const typed = text(form, "blocks").replace(/[,\s]/g, "");
  // Without JavaScript the length box shows beside any choice: a length typed there with one of
  // the template's locks chosen would otherwise be dropped without a word.
  if (lock !== "other" && typed)
    return {
      ok: false,
      message:
        'You typed a lock length but chose one of the template\'s locks. Choose "Another relative lock" to use your length, or clear it.',
    };
  const raw = lock === "other" ? typed : lock;
  const lockBlocks = /^\d{1,6}$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isInteger(lockBlocks))
    return { ok: false, message: "Give the lock's length in blocks, such as 52560." };
  if (lockBlocks < LIMITS.blocks.min || lockBlocks > LIMITS.blocks.max)
    return {
      ok: false,
      message: `A lock here is ${LIMITS.blocks.min.toLocaleString("en-US")} to ${LIMITS.blocks.max.toLocaleString("en-US")} blocks: a week to about 455 days, the longest a relative lock can be.`,
    };
  const day = readDay(text(form, "moved_on"), today);
  if (!day.ok) return day;
  return { ok: true, reminder: { label, lockBlocks, movedOn: day.day } };
}

/** The day a refresh moved the coins: a day that has come, and not before they last moved. */
export function parseRefreshed(
  form: Pick<FormData, "get">,
  today: Date,
  movedOn: string,
): Parsed<{ movedOn: string }> {
  const day = readDay(text(form, "moved_on"), today);
  if (!day.ok) return day;
  if (day.day < movedOn)
    return {
      ok: false,
      message: `Give the day of the refresh: on or after ${movedOn}, when the coins last moved.`,
    };
  return { ok: true, movedOn: day.day };
}

/** One reminder in a schedule: the rule's planned refresh, an alert, or the lock's estimated opening. */
export interface Due {
  kind: "planned" | "alert" | "open";
  at: Date;
}

/**
 * Every reminder for a lock of `lockBlocks` on coins that moved on `movedOn`, in order: the rule's
 * marks scaled to the lock, then its estimated opening. Counted from the start of that day in UTC,
 * so each date is as early as the coins' block can make it.
 */
export function schedule(lockBlocks: number, movedOn: string, rule: Refresh): Due[] {
  const start = Date.parse(`${movedOn}T00:00:00Z`);
  return [
    ...marks(lockBlocks, rule).map((m) => ({
      kind: m.kind,
      at: new Date(start + m.at * BLOCK_MS),
    })),
    { kind: "open" as const, at: new Date(start + lockBlocks * BLOCK_MS) },
  ];
}

/**
 * Which reminder to send at `now`, of a schedule `sent` of which are sent: the latest one due. Ones
 * missed before it are never sent late: a member told the lock is near needs no older planned date.
 */
export function toSend(s: Due[], sent: number, now: Date): number | null {
  let out: number | null = null;
  for (let i = sent; i < s.length; i++) if ((s[i] as Due).at <= now) out = i;
  return out;
}

/** Where a reminder stands at `now`: the kind of the latest date passed, or fine before any. */
export function stateOf(s: Due[], now: Date): "fine" | Due["kind"] {
  let out: "fine" | Due["kind"] = "fine";
  for (const d of s) if (d.at <= now) out = d.kind;
  return out;
}

/** The rule as fractions of the lock, for the page to say how the dates are found. */
export function ruleShares(rule: Refresh): { planned: number; alerts: number[] } {
  const lockDays = rule.older / BLOCKS_PER_DAY;
  return {
    planned: rule.every_days / lockDays,
    alerts: rule.alert_days.map((d) => d / lockDays),
  };
}

const longDay = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
/** A day as members read it, from a YYYY-MM-DD or a Date: "December 5, 2026". */
export const dayName = (d: string | Date) =>
  longDay.format(typeof d === "string" ? new Date(`${d}T00:00:00Z`) : d);

export interface ReminderMail {
  subject: string;
  lines: string[];
  link: string;
  /** One mail for each reminder of each moved_on, however often it is retried. */
  key: string;
}

/**
 * The email for reminder `index` of a schedule. It names the day the coins moved and when the lock
 * opens, never the member's name for the wallet: which wallet it is stays in the portal.
 */
export function reminderMail(
  r: { id: number; movedOn: string },
  s: Due[],
  index: number,
  now: Date,
  origin: string,
): ReminderMail {
  const due = s[index] as Due;
  const open = s.at(-1) as Due;
  const opens = dayName(open.at);
  const moved = dayName(r.movedOn);
  const link = `${origin}/members/reminders#reminder-${r.id}`;
  const key = `reminder-${r.id}-${r.movedOn}-${index}`;
  const which =
    "Which wallet it is, and the name you gave it, are in the portal only, never in email.";
  const estimate =
    "A block comes every ten minutes only on average, so the day it opens is an estimate.";
  const how =
    "To refresh it, send its coins to a new address of the same wallet: the lock starts again from that block. Then mark it refreshed in the portal, and the reminders start again from that day.";
  const left = s.length - 1 - index;
  if (due.kind === "open")
    return {
      subject: "A timelocked wallet's lock may now be open",
      lines: [
        `A reminder you set in the Asylon portal: the coins in a wallet you hold have sat unmoved since ${moved}, and its lock was due to open about ${opens}. If they have not moved, its other path can spend them now.`,
        `If you still hold the wallet, refresh it at once. ${how} If you have refreshed it already, mark it so in the portal. ${which}`,
        `${estimate} This is the last reminder until you mark it refreshed.`,
      ],
      link,
      key,
    };
  if (due.kind === "planned")
    return {
      subject: "Time to refresh a timelocked wallet",
      lines: [
        `A reminder you set in the Asylon portal: the coins in a wallet you hold last moved on ${moved}, and its lock opens about ${opens}. This is the planned time to refresh it, well before it opens.`,
        `${how} ${which}`,
        `${estimate} ${left === 1 ? "One more reminder follows" : `${left} more reminders follow`} if it is not marked refreshed, the last when the lock may be open.`,
      ],
      link,
      key,
    };
  const days = Math.max(1, Math.round((open.at.getTime() - now.getTime()) / 86_400_000));
  return {
    subject: `Refresh a timelocked wallet: its lock opens about ${opens}`,
    lines: [
      `A reminder you set in the Asylon portal: the coins in a wallet you hold have sat unmoved since ${moved}, and its lock opens about ${opens}, in about ${days} ${days === 1 ? "day" : "days"}. It is not yet marked refreshed.`,
      `Once it opens, the wallet's other path can spend the coins: in the inheritance template, two of your heirs and your executor together. ${how}`,
      `${which} ${estimate}`,
    ],
    link,
    key,
  };
}

const SUMMARY: Record<Due["kind"], string> = {
  planned: "Time to refresh a timelocked wallet",
  alert: "Refresh a timelocked wallet before its lock opens",
  open: "A timelocked wallet's lock may now be open",
};

/** Text as an iCalendar TEXT value: backslashes, semicolons, commas and newlines escaped. */
const icsText = (s: string) => s.replace(/[;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");
const icsDay = (d: Date) => isoDay(d).replace(/-/g, "");
const icsStamp = (d: Date) => `${d.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;

/** A content line folded at 75 octets, each continuation starting with a space (RFC 5545 3.1). */
const utf8 = new TextEncoder();
function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = utf8.encode(ch).length;
    if (bytes + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

/**
 * A reminder's dates as an iCalendar file, for the member's own calendar: an all-day event on each
 * date of the schedule, each with an alarm that morning. Like the emails it names the days and links
 * to the portal, never the member's name for the wallet. An event keeps its id when the wallet is
 * marked refreshed, so a calendar that matches events by id moves them when the new file is opened.
 */
export function reminderCalendar(
  r: { id: number; movedOn: string },
  s: Due[],
  now: Date,
  origin: string,
): string {
  const host = new URL(origin).host;
  const link = `${origin}/members/reminders#reminder-${r.id}`;
  const opens = dayName((s.at(-1) as Due).at);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Asylon//Refresh reminders//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  s.forEach((d, i) => {
    const next = new Date(d.at.getTime() + 86_400_000);
    const about =
      d.kind === "open"
        ? `If its coins have not moved since ${dayName(r.movedOn)}, its other path can spend them now.`
        : `Its coins last moved on ${dayName(r.movedOn)}, and its lock opens about ${opens}.`;
    const what = `${about} Which wallet it is stays in the portal: ${link} A block comes every ten minutes only on average, so the dates are estimates.`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:reminder-${r.id}-${i}@${host}`,
      `DTSTAMP:${icsStamp(now)}`,
      `DTSTART;VALUE=DATE:${icsDay(d.at)}`,
      `DTEND;VALUE=DATE:${icsDay(next)}`,
      `SUMMARY:${icsText(SUMMARY[d.kind])}`,
      `DESCRIPTION:${icsText(what)}`,
      `URL:${link}`,
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${icsText(SUMMARY[d.kind])}`,
      "TRIGGER:PT9H",
      "END:VALARM",
      "END:VEVENT",
    );
  });
  lines.push("END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
