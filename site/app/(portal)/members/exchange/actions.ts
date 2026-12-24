"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { type ActionState, done, failed } from "@/lib/action";
import { parseEntry } from "@/lib/exchange";
import { requireViewer } from "@/server/auth/viewer";
import { answer, exchangeLimits, join, leave, record } from "@/server/exchange";
import { sendNoticesQuietly } from "@/server/notices";

/** Joins the exchange, then shows it afresh: the page becomes the member's account. */
export async function joinAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  if (form.get("understood") !== "on")
    return failed("Tick the box to say you understand that hours are not money.");
  const out = await join(viewer);
  if (!out.ok) return failed(out.message);
  revalidatePath("/members/exchange");
  redirect("/members/exchange");
}

export async function leaveAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  if (form.get("confirm") !== "on") return failed("Tick the box to confirm you are leaving.");
  const out = await leave(viewer);
  if (!out.ok) return failed(out.message);
  revalidatePath("/members/exchange");
  redirect("/members/exchange");
}

/** Records an entry for the other member to confirm. */
export async function recordAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = parseEntry(form, new Date());
  if (!parsed.ok) return failed(parsed.message);
  const out = await record(viewer, parsed.entry, exchangeLimits());
  if (!out.ok) return failed(out.message);
  // The other member hears of it now, not at the next daily run.
  after(sendNoticesQuietly);
  revalidatePath("/members/exchange");
  return done(out.message);
}

/**
 * Confirms, declines or withdraws an entry, then shows the page afresh at that entry, which now
 * says how it was answered: the form that answered it is gone with it.
 */
export async function answerAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = Number(form.get("entry"));
  const how = String(form.get("how") ?? "");
  if (!Number.isSafeInteger(id) || id <= 0) return failed("That entry is not yours to answer.");
  if (how !== "confirm" && how !== "decline" && how !== "withdraw")
    return failed("Choose to confirm, decline or withdraw it.");
  if (how === "withdraw" && form.get("confirm") !== "on")
    return failed("Tick the box to withdraw it.");
  const out = await answer(viewer, id, how, exchangeLimits());
  if (!out.ok) return failed(out.message);
  revalidatePath("/members/exchange");
  redirect(`/members/exchange?answered=${id}#entry-${id}`);
}
