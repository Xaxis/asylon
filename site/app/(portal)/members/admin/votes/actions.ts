"use server";

import { after } from "next/server";
import { type ActionState, done, failed, firstIssue } from "@/lib/action";
import { roundDates, shortlistWarning } from "@/lib/vote";
import { requireAdmin } from "@/server/auth/viewer";
import { sendNoticesQuietly } from "@/server/notices";
import { ballotRegions, openRound } from "@/server/vote";

/**
 * Opens a round of the founding circle's vote for the founder: the shortlist and the window as the
 * form posted them, checked again on the server (openRound). A shortlist in too few countries for
 * two backups abroad is opened with a warning, never refused, as a pin is.
 */
export async function openRoundAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  if (form.get("confirm") !== "on")
    return failed("Tick the box: a round cannot be changed or called off once open.");
  const dates = roundDates.safeParse({
    opens: String(form.get("opens") ?? ""),
    closes: String(form.get("closes") ?? ""),
  });
  if (!dates.success) return failed(firstIssue(dates.error));
  const shortlist = form.getAll("shortlist").map(String);
  const r = await openRound(admin, {
    shortlist,
    opens: dates.data.opens,
    closes: dates.data.closes,
  });
  if (!r.ok) return failed(r.message);
  // A round open now tells its roll by email after the response; one set to open later, on a run
  // after it opens (server/notices.ts).
  after(sendNoticesQuietly);
  const warn = shortlistWarning(shortlist, ballotRegions().countryOf);
  return done(warn ? `${r.message} ${warn}` : r.message);
}
