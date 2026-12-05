"use server";

import { revalidatePath } from "next/cache";
import { type ActionState, done, failed } from "@/lib/action";
import { parseBallot } from "@/lib/vote";
import { requireViewer } from "@/server/auth/viewer";
import { keyFromForm } from "@/server/key-sign";
import { castBallot, round } from "@/server/vote";

/**
 * Casts or changes the member's ballot: a rank for each region on the round's ballot, parsed at the
 * edge against that round's own shortlist, then stored with its receipt (castBallot). A member who
 * chose one of their keys also sends the signature and the salt the signed text carries; castBallot
 * checks both before anything is written.
 */
export async function castBallotAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = Number(form.get("round"));
  const r = Number.isSafeInteger(id) && id > 0 ? await round(id) : null;
  if (!r) return failed("That round does not exist.");
  const parsed = parseBallot(form.entries(), r.shortlist);
  if (!parsed.ok) return failed(parsed.message);
  const signed = keyFromForm(form, "or set the key back to none to cast without one.");
  if (!signed.ok) return failed(signed.message);
  const key = signed.key ? { ...signed.key, salt: String(form.get("salt") ?? "") } : undefined;
  const out = await castBallot(viewer, r.id, parsed.ballot, key);
  if (!out.ok) return failed(out.message);
  revalidatePath("/members/vote");
  return done(out.message);
}
