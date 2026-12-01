"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionState, failed, firstIssue } from "@/lib/action";
import { Answers, answersFrom } from "@/lib/pathway";
import { answer, reconsider, submit, withdraw } from "@/server/applications";
import { requireViewer } from "@/server/auth/viewer";

/** Control characters other than tab, newline and carriage return. */
const controlChar = (c: string) => {
  const n = c.charCodeAt(0);
  return (n < 32 && n !== 9 && n !== 10 && n !== 13) || n === 127;
};

/** Sends an application for the stage after the member's own, once its steps are done. */
export async function apply(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = Answers.safeParse(answersFrom((k) => form.get(k)));
  if (!parsed.success) return failed(firstIssue(parsed.error));
  const r = await submit(viewer, parsed.data);
  if (!r.ok) return failed(r.message);
  revalidatePath("/members", "layout");
  redirect("/members/apply?sent=1");
}

/** Answers the stewards' question, with the answers as they now stand. */
export async function reply(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = String(form.get("application_id") ?? "");
  const message = String(form.get("reply") ?? "").trim();
  if (message.length < 3 || message.length > 4000)
    return failed("Write your answer to the stewards' question.");
  if ([...message].some(controlChar))
    return failed("Your answer has characters that can't be stored.");
  const parsed = Answers.safeParse(answersFrom((k) => form.get(k)));
  if (!parsed.success) return failed(firstIssue(parsed.error));
  const r = await answer(viewer, id, message, parsed.data);
  if (!r.ok) return failed(r.message);
  revalidatePath("/members", "layout");
  redirect("/members/apply?answered=1");
}

/** Takes an open application back. */
export async function withdrawIt(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  if (form.get("confirm") !== "on") return failed("Confirm that you are withdrawing it.");
  const r = await withdraw(viewer, String(form.get("application_id") ?? ""));
  if (!r.ok) return failed(r.message);
  revalidatePath("/members", "layout");
  redirect("/members/apply?withdrawn=1");
}

/** Asks the stewards to look again at a decline, saying why. */
export async function reconsiderIt(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const why = String(form.get("why") ?? "").trim();
  if (why.length < 20 || why.length > 2000)
    return failed("Say why the decision should be looked at again: a few sentences.");
  if ([...why].some(controlChar))
    return failed("Your reasons have characters that can't be stored.");
  const r = await reconsider(viewer, String(form.get("application_id") ?? ""), why);
  if (!r.ok) return failed(r.message);
  revalidatePath("/members", "layout");
  redirect("/members/apply?reconsider=1");
}
