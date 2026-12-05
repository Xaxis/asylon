"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionState, done, failed } from "@/lib/action";
import { parseDrop, parseFinding, parseShortlist } from "@/lib/parcel-checks";
import { requireViewer } from "@/server/auth/viewer";
import {
  addToShortlist,
  dropFromShortlist,
  parcelScope,
  recordFinding,
} from "@/server/parcel-checks";

const NO_FARMS =
  "The region in force has no farms for sale gathered, so there is nothing to check.";

const refresh = (parcel: string) => {
  revalidatePath("/members/parcels");
  revalidatePath(`/members/parcels/${parcel}`);
};

/**
 * Puts a farm for sale in the region in force on the circle's shortlist, then opens its page, where
 * its checks are recorded: the list's own form is gone once the third farm fills it.
 */
export async function shortlistAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = parseShortlist(form);
  if (!parsed.ok) return failed(parsed.message);
  const scope = await parcelScope();
  if (!scope?.farms.size) return failed(NO_FARMS);
  const out = await addToShortlist(viewer, scope, parsed.parcel, parsed.reason);
  if (!out.ok) return failed(out.message);
  refresh(parsed.parcel);
  redirect(`/members/parcels/${parsed.parcel}`);
}

/**
 * Takes a farm off the shortlist, with the circle's reason, then opens its page afresh, which says
 * it was dropped and why: the form that dropped it is gone with it.
 */
export async function dropAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = parseDrop(form);
  if (!parsed.ok) return failed(parsed.message);
  const scope = await parcelScope();
  const name = scope?.farms.get(parsed.parcel)?.name ?? parsed.parcel;
  const out = await dropFromShortlist(viewer, parsed.parcel, parsed.reason, name);
  if (!out.ok) return failed(out.message);
  refresh(parsed.parcel);
  redirect(`/members/parcels/${parsed.parcel}`);
}

/** Records a measurement or a written check on a shortlisted farm. */
export async function findingAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = parseFinding(form);
  if (!parsed.ok) return failed(parsed.message);
  const scope = await parcelScope();
  if (!scope?.farms.size) return failed(NO_FARMS);
  const out = await recordFinding(viewer, scope, parsed.finding);
  if (!out.ok) return failed(out.message);
  refresh(parsed.finding.parcel);
  return done(out.message);
}
