/**
 * Refresh reminders in the database (migration 0024): a member's own reminders, each the name they
 * gave a wallet, its lock in blocks and the day its coins last moved, and how far its emails have
 * gone. lib/reminders.ts holds the rules; the rule's days are the treasury's `refresh` in
 * data/contracts.json, and the locks offered are the inheritance template's. server/notices.ts
 * sends the emails.
 */
import "server-only";
import { contracts } from "@/lib/agreements";
import { pathSigners } from "@/lib/keys";
import { MAX_REMINDERS, type ReminderInput, schedule } from "@/lib/reminders";
import type { Refresh } from "@/lib/watch";
import type { Viewer } from "./auth/viewer";
import { pg } from "./db";

type Result = { ok: boolean; message: string };
const FAILED: Result = {
  ok: false,
  message: "The database refused it, so nothing changed. Try again.",
};

/** The treasury's refresh rule, which every reminder follows scaled to its own lock. */
export function refreshRule(): Refresh {
  const rule = contracts().find((c) => c.id === "treasury")?.refresh;
  if (!rule) throw new Error("data/contracts.json: the treasury has no refresh rule");
  return rule;
}

export interface Preset {
  blocks: number;
  label: string;
}

/** The inheritance template's relative locks, shortest first: the locks most members remind. */
export function presets(): Preset[] {
  const inheritance = contracts().find((c) => c.id === "inheritance");
  const out: Preset[] = [];
  for (const p of inheritance?.onchain.paths ?? []) {
    const m = p.timelock?.match(/^older (\d+) blocks \(([^)]*)\)$/);
    if (!m) continue;
    const blocks = Number(m[1]);
    out.push({
      blocks,
      label: `Inheritance template: ${pathSigners(p.signers)}, after ${blocks.toLocaleString("en-US")} blocks (${m[2]})`,
    });
  }
  return out.sort((a, b) => a.blocks - b.blocks);
}

export interface Reminder {
  id: number;
  label: string;
  lock_blocks: number;
  moved_on: string;
  sent: number;
  created_at: Date;
  refreshed_at: Date | null;
}

export async function remindersOf(memberId: string): Promise<Reminder[]> {
  return pg()<Reminder[]>`
    select id::int as id, label, lock_blocks, to_char(moved_on, 'YYYY-MM-DD') as moved_on, sent,
           created_at, refreshed_at
      from asylon.refresh_reminders where member_id = ${memberId} order by id`;
}

/** When the first reminder of a schedule falls due: a run then sends the latest one due. */
const firstDue = (lockBlocks: number, movedOn: string) =>
  (schedule(lockBlocks, movedOn, refreshRule())[0] as { at: Date }).at;

type By = Pick<Viewer, "memberId">;

export async function addReminder(by: By, r: ReminderInput): Promise<Result> {
  try {
    const due = firstDue(r.lockBlocks, r.movedOn);
    const [row] = await pg()<{ id: number }[]>`
      insert into asylon.refresh_reminders (member_id, label, lock_blocks, moved_on, next_due_at)
      select ${by.memberId}, ${r.label}, ${r.lockBlocks}, ${r.movedOn}::date, ${due}
       where (select count(*) from asylon.refresh_reminders where member_id = ${by.memberId})
             < ${MAX_REMINDERS}
      returning id::int as id`;
    if (!row)
      return {
        ok: false,
        message: `You have ${MAX_REMINDERS} reminders, the most there can be. Delete one you no longer need first.`,
      };
    return { ok: true, message: `Reminders are set for "${r.label}".` };
  } catch (e) {
    console.error("reminders: add failed", e instanceof Error ? e.message : e);
    return FAILED;
  }
}

/** Marks a reminder's wallet refreshed on `movedOn`: its emails start again from that day. */
export async function markRefreshed(by: By, id: number, movedOn: string): Promise<Result> {
  try {
    const [r] = await pg()<{ lock_blocks: number }[]>`
      select lock_blocks from asylon.refresh_reminders
       where id = ${id} and member_id = ${by.memberId}`;
    if (!r) return { ok: false, message: "That reminder is not yours." };
    const due = firstDue(r.lock_blocks, movedOn);
    const done = await pg()`
      update asylon.refresh_reminders
         set moved_on = ${movedOn}::date, sent = 0, next_due_at = ${due}, refreshed_at = now()
       where id = ${id} and member_id = ${by.memberId}`;
    if (!done.count) return { ok: false, message: "That reminder is not yours." };
    return { ok: true, message: "Marked refreshed: the reminders start again from that day." };
  } catch (e) {
    console.error("reminders: refresh failed", e instanceof Error ? e.message : e);
    return FAILED;
  }
}

export async function deleteReminder(by: By, id: number): Promise<Result> {
  try {
    const done = await pg()`
      delete from asylon.refresh_reminders where id = ${id} and member_id = ${by.memberId}`;
    if (!done.count) return { ok: false, message: "That reminder is not yours." };
    return { ok: true, message: "Deleted: no more emails come for it." };
  } catch (e) {
    console.error("reminders: delete failed", e instanceof Error ? e.message : e);
    return FAILED;
  }
}

/** A member's reminders as the account export gives them. */
export async function myReminderRecords(memberId: string) {
  return pg()`
    select id::int as id, label, lock_blocks, to_char(moved_on, 'YYYY-MM-DD') as moved_on, sent,
           next_due_at, created_at, refreshed_at
      from asylon.refresh_reminders where member_id = ${memberId} order by id`;
}
