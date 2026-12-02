"use server";

import { revalidatePath } from "next/cache";
import { type ActionState, done, failed } from "@/lib/action";
import { parseBallot } from "@/lib/vote";
import { requireViewer } from "@/server/auth/viewer";
import { castBallot, round } from "@/server/vote";

/**
 * Casts or changes the member's ballot: a rank for each region on the round's ballot, parsed at the
 * edge against that round's own shortlist, then stored with its receipt (castBallot).
 */
export async function castBallotAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = Number(form.get("round"));
  const r = Number.isSafeInteger(id) && id > 0 ? await round(id) : null;
  if (!r) return failed("That round does not exist.");
  const parsed = parseBallot(form.entries(), r.shortlist);
  if (!parsed.ok) return failed(parsed.message);
  const out = await castBallot(viewer, r.id, parsed.ballot);
  if (!out.ok) return failed(out.message);
  revalidatePath("/members/vote");
  return done(out.message);
}
