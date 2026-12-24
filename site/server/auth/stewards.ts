/**
 * Who administers. Anyone may be a member. Stewards move members along the pathway and post
 * notices: the addresses in OWNER_EMAILS, the admin, and the members the admin appoints. The admin
 * is the founder alone (ADMIN_EMAIL), above the stewards and separate from them: stewards are
 * elected and change (charter, section 5).
 */
import { pg } from "../db";
import { env } from "../env";
import { appendEntry } from "../ledger";

export function isAdmin(email: string): boolean {
  const admin = env().ADMIN_EMAIL;
  return admin !== undefined && email.toLowerCase() === admin;
}

/** A steward by the site's settings: named in OWNER_EMAILS, or the admin. Not removable here. */
export function isSettingsSteward(email: string): boolean {
  return env().OWNER_EMAILS.includes(email.toLowerCase()) || isAdmin(email);
}

export async function isSteward(email: string): Promise<boolean> {
  if (isSettingsSteward(email)) return true;
  const [row] = await pg()<{ n: number }[]>`
    select count(*) as n from asylon.steward_appointments a
      join asylon.members m on m.id = a.member_id
     where m.email = ${email.toLowerCase()} and a.removed_at is null`;
  return (row?.n ?? 0) > 0;
}

export interface Appointment {
  id: number;
  member_id: string;
  email: string;
  display_name: string;
  appointed_at: Date;
  appointed_by: string;
  note: string;
  removed_at: Date | null;
  removed_by: string | null;
  removal_note: string;
}

/** Every appointment, current ones first, then the newest. */
export async function appointments(): Promise<Appointment[]> {
  return pg()<Appointment[]>`
    select a.id, a.member_id, m.email, m.display_name, a.appointed_at, a.appointed_by, a.note,
           a.removed_at, a.removed_by, a.removal_note
      from asylon.steward_appointments a join asylon.members m on m.id = a.member_id
     order by (a.removed_at is null) desc, a.appointed_at desc`;
}

export type Change = { ok: true; memberId: string } | { ok: false; reason: string };

/**
 * Appoints a member a steward, with its ledger entry, like a stage change. The member is named by
 * their address, or by their id when they joined with orangecheck and gave none (the Members
 * record). A steward by the site's settings, or one already appointed, is refused.
 */
export async function appointSteward(
  who: string | { memberId: string },
  note: string,
  by: string,
): Promise<Change> {
  if (typeof who === "string" && isSettingsSteward(who))
    return { ok: false, reason: "That address is already a steward by the site's settings." };
  return pg().begin(async (tx) => {
    const [m] = await tx<{ id: string; email: string | null }[]>`
      select id, email from asylon.members
       where ${typeof who === "string" ? tx`email = ${who.toLowerCase()}` : tx`id = ${who.memberId}`}
         for update`;
    if (!m)
      return {
        ok: false,
        reason:
          typeof who === "string"
            ? "No member has that address. They sign in once to become a member first."
            : "There is no such member.",
      };
    if (m.email && isSettingsSteward(m.email))
      return { ok: false, reason: "They are already a steward by the site's settings." };
    const [open] = await tx<{ id: number }[]>`
      select id from asylon.steward_appointments where member_id = ${m.id} and removed_at is null`;
    if (open) return { ok: false, reason: "That member is already a steward." };
    await tx`insert into asylon.steward_appointments (member_id, appointed_by, note)
             values (${m.id}, ${by}, ${note})`;
    await appendEntry(tx, {
      kind: "steward",
      refId: m.id,
      memberId: m.id,
      record: { type: "steward", member: m.id, change: "appointed", at: new Date().toISOString() },
    });
    return { ok: true, memberId: m.id };
  });
}

/** Ends a member's appointment, with its ledger entry. The row is closed, never deleted. */
export async function removeSteward(memberId: string, note: string, by: string): Promise<Change> {
  return pg().begin(async (tx) => {
    const [a] = await tx<{ id: number }[]>`
      update asylon.steward_appointments
         set removed_at = now(), removed_by = ${by}, removal_note = ${note}
       where member_id = ${memberId} and removed_at is null
      returning id`;
    if (!a) return { ok: false, reason: "That member is not an appointed steward." };
    await appendEntry(tx, {
      kind: "steward",
      refId: memberId,
      memberId,
      record: {
        type: "steward",
        member: memberId,
        change: "removed",
        at: new Date().toISOString(),
      },
    });
    return { ok: true, memberId };
  });
}
