"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionState, failed, firstIssue } from "@/lib/action";
import { Decision } from "@/lib/pathway";
import { decide } from "@/server/applications";
import { requireSteward } from "@/server/auth/viewer";

/** The two pages the queue is on: the admin's panel and the stewards' own. */
const QUEUES = ["/members/admin/applications", "/members/stewards/applications"];

/**
 * A steward's decision on an application: approve, ask for more, or decline. Stewards decide, as
 * on the stewards page, the admin among them; the admin's queue posts here too. A refusal answers
 * in place; a decision goes back to the queue, which reads it back and says what was done.
 */
export async function decideApplication(_prev: ActionState, form: FormData): Promise<ActionState> {
  const steward = await requireSteward();
  const move = String(form.get("move") ?? "");
  const parsed = Decision.safeParse(
    move === "ask"
      ? { move, note: form.get("note") ?? "" }
      : { move, criterion: form.get("criterion") || undefined, note: form.get("note") ?? "" },
  );
  if (!parsed.success) return failed(firstIssue(parsed.error));
  const id = String(form.get("application_id") ?? "");
  const r = await decide(steward, id, parsed.data);
  if (!r.ok) return failed(r.message);
  revalidatePath("/members", "layout");
  const back = String(form.get("back") ?? "");
  redirect(
    `${QUEUES.includes(back) ? back : QUEUES[1]}?decided=${encodeURIComponent(id)}&mail=${r.mail ?? "sent"}`,
  );
}
