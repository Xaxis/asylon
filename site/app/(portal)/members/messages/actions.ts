"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { type ActionState, done, failed } from "@/lib/action";
import { parseMessage } from "@/lib/messages";
import { requireViewer } from "@/server/auth/viewer";
import { emailStewards, open, writeAsMember } from "@/server/messages";

/** A member writes to the stewards; the stewards' email goes out after the response. */
export async function writeAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  if (!(await open())) notFound();
  const parsed = parseMessage(form.get("body"));
  if (!parsed.ok) return failed(parsed.message);
  const out = await writeAsMember(viewer, parsed);
  if (!out.ok) return failed(out.message);
  if (out.tell) after(() => emailStewards(out.id));
  revalidatePath("/members/messages");
  return done(out.message);
}
