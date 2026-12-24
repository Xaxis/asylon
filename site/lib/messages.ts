/**
 * Messages between a member and the stewards (migration 0027): the rules, with no I/O, so the
 * portal, its server actions and the tests read the same ones.
 */

/**
 * The privacy notice version that first names messages. They open only once it is in force: the
 * portal stores what a member writes, and the notice must say so before it does.
 */
export const MESSAGES_NOTICE = 13;

/** The longest message, as the table holds it. */
export const MAX_MESSAGE = 4000;

/** How many messages a member may send the stewards in a day, and a steward send in a day. */
export const MEMBER_DAILY = 10;
export const STEWARD_DAILY = 60;

/** Whether messages are open, given the newest privacy notice in the Register (none: closed). */
export function messagesOpen(noticeVersion: number | undefined): boolean {
  return noticeVersion !== undefined && noticeVersion >= MESSAGES_NOTICE;
}

export type Parsed = { ok: true; body: string } | { ok: false; message: string };

/** A message as written in the form: line endings made one kind, blank edges trimmed. */
export function parseMessage(raw: FormDataEntryValue | null): Parsed {
  const body = (typeof raw === "string" ? raw : "").replace(/\r\n?/g, "\n").trim();
  if (!body) return { ok: false, message: "Write something first." };
  if ([...body].length > MAX_MESSAGE)
    return {
      ok: false,
      message: `That is ${[...body].length} characters; a message holds at most ${MAX_MESSAGE}. Split it in two.`,
    };
  return { ok: true, body };
}

/** One message as either side reads it. */
export interface Said {
  from_member: boolean;
  read_at: Date | null;
}

/**
 * Whether a member's new message should be emailed to the stewards: only when nothing the member
 * wrote before it still waits unread, so a run of messages sends the stewards one email, not one
 * each. `before` is the conversation as it stood before the new message.
 */
export function tellStewards(before: readonly Said[]): boolean {
  return !before.some((m) => m.from_member && m.read_at === null);
}
