"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { type ActionState, done, failed } from "@/lib/action";
import { parseRefreshed, parseReminder } from "@/lib/reminders";
import { requireViewer } from "@/server/auth/viewer";
import { sendNoticesQuietly } from "@/server/notices";
import { addReminder, deleteReminder, markRefreshed, remindersOf } from "@/server/reminders";

const idOf = (form: FormData) => {
  const id = Number(form.get("reminder"));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

/** Sets reminders for a wallet; one already due goes out after the response. */
export async function addAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = parseReminder(form, new Date());
  if (!parsed.ok) return failed(parsed.message);
  const out = await addReminder(viewer, parsed.reminder);
  if (!out.ok) return failed(out.message);
  after(sendNoticesQuietly);
  revalidatePath("/members/reminders");
  return done(out.message);
}

/** Marks a wallet refreshed, then shows the page afresh at it, with its new dates. */
export async function refreshedAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = idOf(form);
  const mine = id ? (await remindersOf(viewer.memberId)).find((r) => r.id === id) : undefined;
  if (!id || !mine) return failed("That reminder is not yours.");
  const parsed = parseRefreshed(form, new Date(), mine.moved_on);
  if (!parsed.ok) return failed(parsed.message);
  const out = await markRefreshed(viewer, id, parsed.movedOn);
  if (!out.ok) return failed(out.message);
  revalidatePath("/members/reminders");
  redirect(`/members/reminders?refreshed=${id}#reminder-${id}`);
}

export async function deleteAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = idOf(form);
  if (!id) return failed("That reminder is not yours.");
  if (form.get("confirm") !== "on") return failed("Tick the box to delete them.");
  const out = await deleteReminder(viewer, id);
  if (!out.ok) return failed(out.message);
  revalidatePath("/members/reminders");
  redirect("/members/reminders?deleted=1");
}
