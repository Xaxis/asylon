"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ActionState, done, failed, firstIssue } from "@/lib/action";
import { profileMissing } from "@/lib/pathway";
import { CAPITAL, PHASES, RELOCATE } from "@/lib/stages";
import { listText } from "@/lib/text";
import { audit } from "@/server/audit";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { maybePromote } from "@/server/members";

/** Control characters other than tab, newline and carriage return. */
const controlChar = (c: string) => {
  const n = c.charCodeAt(0);
  return (n < 32 && n !== 9 && n !== 10 && n !== 13) || n === 127;
};

const text = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} can be at most ${max} characters.`)
    .refine((s) => ![...s].some(controlChar), `${label} has characters that can't be stored.`);

const Profile = z.object({
  display_name: text(80, "Your name"),
  home_region: text(120, "Where you live"),
  country: text(80, "Country"),
  household_adults: z.coerce.number().int().min(0).max(20),
  household_children: z.coerce.number().int().min(0).max(20),
  relocate_window: z.enum(Object.keys(RELOCATE) as [keyof typeof RELOCATE]),
  phases: z.array(z.enum(Object.keys(PHASES) as [keyof typeof PHASES])),
  capital_band: z.enum(Object.keys(CAPITAL) as [keyof typeof CAPITAL]),
  hours_per_month: z.coerce
    .number()
    .int()
    .min(0, "Hours can't be negative.")
    .max(400, "At most 400 hours a month."),
  about: text(4000, "About you"),
  directory_opt_in: z.boolean(),
  email_updates: z.boolean(),
});

export async function saveProfile(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = Profile.safeParse({
    display_name: form.get("display_name") ?? "",
    home_region: form.get("home_region") ?? "",
    country: form.get("country") ?? "",
    household_adults: form.get("household_adults") ?? 1,
    household_children: form.get("household_children") ?? 0,
    relocate_window: form.get("relocate_window") ?? "unsure",
    phases: form.getAll("phases"),
    capital_band: form.get("capital_band") ?? "undisclosed",
    hours_per_month: form.get("hours_per_month") || 0,
    about: form.get("about") ?? "",
    directory_opt_in: form.get("directory_opt_in") === "on",
    email_updates: form.get("email_updates") === "on",
  });
  if (!parsed.success) return failed(firstIssue(parsed.error));
  const p = parsed.data;
  await pg()`
    update asylon.members set
      display_name = ${p.display_name}, home_region = ${p.home_region}, country = ${p.country},
      household_adults = ${p.household_adults}, household_children = ${p.household_children},
      relocate_window = ${p.relocate_window}, phases = ${p.phases}, capital_band = ${p.capital_band},
      hours_per_month = ${p.hours_per_month}, about = ${p.about},
      directory_opt_in = ${p.directory_opt_in}, email_updates = ${p.email_updates}, updated_at = now()
    where id = ${viewer.memberId}`;
  await audit({ actor: viewer.actor, action: "member.profile" });
  const promoted = await maybePromote(viewer.memberId);
  revalidatePath("/members", "layout");
  if (promoted) return done("Saved. You are now a correspondent.");
  // A save that leaves the step undone says what it still needs, or the member is left wondering.
  const missing = profileMissing(p);
  return done(
    missing.length
      ? `Saved. To count as your introduction it still needs ${listText(missing)}.`
      : "Saved.",
  );
}
