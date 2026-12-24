"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { type ActionState, done, failed } from "@/lib/action";
import { parseMessage } from "@/lib/messages";
import { requireSteward } from "@/server/auth/viewer";
import { emailMember, memberOf, open, writeAsSteward } from "@/server/messages";

/** A steward writes to a member for the stewards; the member's email goes out after the response. */
export async function answerAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const steward = await requireSteward();
  if (!(await open())) notFound();
  const member = await memberOf(String(form.get("member_id") ?? ""));
  if (!member) return failed("That member is no longer on the roll.");
  const parsed = parseMessage(form.get("body"));
  if (!parsed.ok) return failed(parsed.message);
  const out = await writeAsSteward(steward, member, parsed);
  if (!out.ok) return failed(out.message);
  after(() => emailMember(member, out.id));
  revalidatePath(`/members/stewards/messages/${member.id}`);
  revalidatePath("/members/stewards/messages");
  return done(out.message);
}
