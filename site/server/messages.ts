/**
 * Messages between a member and the stewards in the database (migration 0027): one conversation a
 * member, which the member and every steward can read and either may start. An email, when there
 * is an address to send it to, says only that something waits, never what it says. lib/messages.ts
 * holds the rules; they open once the privacy notice that names them is in force.
 */
import "server-only";
import {
  MEMBER_DAILY,
  messagesOpen,
  type Parsed,
  STEWARD_DAILY,
  tellStewards,
} from "@/lib/messages";
import { audit } from "./audit";
import { take } from "./auth/limits";
import { esc, frame, MailNotConfigured, sendMail } from "./auth/mail";
import type { Viewer } from "./auth/viewer";
import { pg } from "./db";
import { env } from "./env";
import { latestDoc } from "./register";

type Result = { ok: true; id: number; message: string } | { ok: false; message: string };

/** Whether messages are open: the newest privacy notice in the Register names them. */
export async function open(): Promise<boolean> {
  return messagesOpen((await latestDoc("privacy"))?.version);
}

export interface Message {
  id: number;
  from_member: boolean;
  /**
   * The steward who wrote it, by the name they gave (empty if none); null for the member's own.
   * Only stewards are shown it: a member reads "the stewards", as with an application.
   */
  steward_name: string | null;
  body: string;
  created_at: Date;
  read_at: Date | null;
}

/** A member's conversation with the stewards, oldest first. */
export async function conversation(memberId: string): Promise<Message[]> {
  return pg()<Message[]>`
    select g.id::int as id, g.from_member, case when g.from_member then null
             else coalesce(s.display_name, '') end as steward_name,
           g.body, g.created_at, g.read_at
      from asylon.messages g left join asylon.members s on s.id = g.steward_id
     where g.member_id = ${memberId}
     order by g.created_at, g.id`;
}

/**
 * Marks as read what the other side wrote and the reader has now opened: the stewards' messages
 * when the member opens them, the member's when a steward does. Returns how many it marked.
 */
export async function markRead(memberId: string, reader: "member" | "stewards"): Promise<number> {
  const rows = await pg()`
    update asylon.messages set read_at = now()
     where member_id = ${memberId} and read_at is null and from_member = ${reader === "stewards"}`;
  return rows.count;
}

/** How many of the stewards' messages the member has not opened yet. */
export async function unreadByMember(memberId: string): Promise<number> {
  const [row] = await pg()<{ n: number }[]>`
    select count(*)::int as n from asylon.messages
     where member_id = ${memberId} and not from_member and read_at is null`;
  return row?.n ?? 0;
}

const LIMITED = (n: number) => ({
  ok: false as const,
  message: `That is ${n} messages today, the most a day allows. Write again tomorrow.`,
});
const FAILED = {
  ok: false as const,
  message: "The database refused it, so nothing was sent. Try again.",
};

/** A member writes to the stewards; the stewards are emailed if nothing earlier waits unread. */
export async function writeAsMember(
  viewer: Viewer,
  parsed: Parsed & { ok: true },
): Promise<Result & { tell?: boolean }> {
  const limit = await take([
    { name: "message-d", who: viewer.memberId, limit: MEMBER_DAILY, windowSec: 86_400 },
  ]);
  if (!limit.ok) return LIMITED(MEMBER_DAILY);
  const before = await conversation(viewer.memberId);
  const [row] = await pg()<{ id: number }[]>`
    insert into asylon.messages (member_id, from_member, body)
    values (${viewer.memberId}, true, ${parsed.body}) returning id::int as id`;
  if (!row) return FAILED;
  return {
    ok: true,
    id: row.id,
    tell: tellStewards(before),
    message: "Sent. Every steward can read it; you will see here when one has.",
  };
}

export interface Member {
  id: string;
  display_name: string;
  email: string | null;
  stage: string;
}

export async function memberOf(id: string): Promise<Member | undefined> {
  const [m] = await pg()<Member[]>`
    select id, display_name, email, stage from asylon.members where id = ${id}`;
  return m;
}

/** A steward writes to a member on behalf of the stewards; the member is emailed if they can be. */
export async function writeAsSteward(
  steward: Viewer,
  member: Member,
  parsed: Parsed & { ok: true },
): Promise<Result> {
  if (member.id === steward.memberId)
    return {
      ok: false,
      message: "This is your own conversation with the stewards: write to them from Messages.",
    };
  const limit = await take([
    { name: "message-steward-d", who: steward.memberId, limit: STEWARD_DAILY, windowSec: 86_400 },
  ]);
  if (!limit.ok) return LIMITED(STEWARD_DAILY);
  const [row] = await pg()<{ id: number }[]>`
    insert into asylon.messages (member_id, from_member, steward_id, body)
    values (${member.id}, false, ${steward.memberId}, ${parsed.body}) returning id::int as id`;
  if (!row) return FAILED;
  await audit({
    actor: steward.actor,
    action: "message.sent",
    detail: { memberId: member.id, messageId: row.id },
  });
  return {
    ok: true,
    id: row.id,
    message: member.email
      ? "Sent. They are emailed that the stewards wrote, without what you wrote."
      : "Sent. They gave no email address, so it waits for them on their overview.",
  };
}

export interface Conversation {
  member_id: string;
  display_name: string;
  email: string | null;
  stage: string;
  last_at: Date;
  /** The member wrote last: the conversation waits on the stewards. */
  waiting: boolean;
  /** How many of the member's messages no steward has opened yet. */
  unread: number;
}

/** Every conversation, those waiting on the stewards first (longest waiting first), then newest. */
export async function conversations(): Promise<Conversation[]> {
  return pg()<Conversation[]>`
    select m.id as member_id, m.display_name, m.email, m.stage, c.last_at, c.waiting, c.unread
      from (select member_id, max(created_at) as last_at,
                   (array_agg(from_member order by created_at desc, id desc))[1] as waiting,
                   count(*) filter (where from_member and read_at is null)::int as unread
              from asylon.messages group by member_id) c
      join asylon.members m on m.id = c.member_id
     order by c.waiting desc, case when c.waiting then c.last_at end asc, c.last_at desc`;
}

/** How many members wait on an answer from the stewards. */
export async function waitingOnStewards(): Promise<number> {
  const [row] = await pg()<{ n: number }[]>`
    select count(*)::int as n from (
      select distinct on (member_id) from_member from asylon.messages
       order by member_id, created_at desc, id desc) last where from_member`;
  return row?.n ?? 0;
}

/** The member's messages for their export: who wrote each, what, and when it was read. */
export async function myMessageRecords(memberId: string) {
  return (await conversation(memberId)).map((m) => ({
    from: m.from_member ? "you" : "the stewards",
    body: m.body,
    sent_at: m.created_at,
    read_at: m.read_at,
  }));
}

/** Every address that counts as a steward's: the site's settings, the admin, and appointments. */
async function stewardAddresses(): Promise<string[]> {
  const rows = await pg()<{ email: string }[]>`
    select m.email from asylon.steward_appointments a join asylon.members m on m.id = a.member_id
     where a.removed_at is null and m.email is not null`;
  const admin = env().ADMIN_EMAIL;
  return [
    ...new Set([...env().OWNER_EMAILS, ...(admin ? [admin] : []), ...rows.map((r) => r.email)]),
  ];
}

function mailOf(to: string, subject: string, line: string, href: string, key: string) {
  const origin = env().PUBLIC_ORIGIN;
  const url = `${origin}${href}`;
  const note = "What was written stays in the portal: no email from us carries it.";
  return {
    to,
    subject,
    key,
    text: `${line}\n\n${url}\n\n${note}\n`,
    html: frame(
      subject,
      `<p style="margin:0 0 14px;font-size:15px;line-height:1.5;">${esc(line)}</p>
<p style="margin:0 0 14px;"><a href="${esc(url)}" style="color:#3f5b45;">Read it in the portal</a></p>
<p style="margin:0;font-size:13px;color:#5b625c;">${esc(note)}</p>`,
      origin,
    ),
  };
}

/** Emails every steward that a member wrote. Never says who, or what. */
export async function emailStewards(messageId: number): Promise<void> {
  for (const to of await stewardAddresses()) {
    try {
      await sendMail(
        mailOf(
          to,
          "A member wrote to the stewards",
          "A member has written to the stewards in the Asylon portal.",
          "/members/stewards/messages",
          `message-${messageId}-${to}`,
        ),
      );
    } catch (e) {
      if (!(e instanceof MailNotConfigured))
        console.error("message mail failed", messageId, (e as Error).message);
    }
  }
}

/** Emails a member that the stewards wrote, if they gave an address. Never says what. */
export async function emailMember(member: Member, messageId: number): Promise<void> {
  if (!member.email) return;
  try {
    await sendMail(
      mailOf(
        member.email,
        "The stewards wrote to you",
        "The stewards have written to you in the Asylon portal.",
        "/members/messages",
        `message-${messageId}`,
      ),
    );
  } catch (e) {
    if (!(e instanceof MailNotConfigured))
      console.error("message mail failed", messageId, (e as Error).message);
  }
}
