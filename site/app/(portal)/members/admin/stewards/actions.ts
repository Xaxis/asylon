"use server";

import { revalidatePath } from "next/cache";
import { type ActionState, done, failed } from "@/lib/action";
import { audit } from "@/server/audit";
import { parseEmail } from "@/server/auth/people";
import { appointSteward, removeSteward } from "@/server/auth/stewards";
import { requireAdmin } from "@/server/auth/viewer";

const noteOf = (form: FormData) =>
  String(form.get("note") ?? "")
    .trim()
    .slice(0, 500);

export async function appoint(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  // From a member's record the member is named by id, so one with no address can be appointed.
  const memberId = String(form.get("member_id") ?? "");
  const email = memberId ? null : parseEmail(form.get("email"));
  if (!memberId && !email) return failed("That doesn't look like an email address.");
  const note = noteOf(form);
  if (note.length < 3) return failed("Say briefly why, for the record.");
  const r = await appointSteward(email ?? { memberId }, note, admin.actor);
  if (!r.ok) return failed(r.reason);
  await audit({
    actor: admin.actor,
    action: "admin.steward_appointed",
    detail: { memberId: r.memberId, note },
  });
  revalidatePath("/members", "layout");
  return done(email ? `Appointed ${email} a steward.` : "Appointed them a steward.");
}

export async function remove(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const memberId = String(form.get("member_id") ?? "");
  const note = noteOf(form);
  if (form.get("confirm") !== "on") return failed("Confirm that you are ending their role.");
  if (note.length < 3) return failed("Say briefly why, for the record.");
  const r = await removeSteward(memberId, note, admin.actor);
  if (!r.ok) return failed(r.reason);
  await audit({ actor: admin.actor, action: "admin.steward_removed", detail: { memberId, note } });
  revalidatePath("/members", "layout");
  return done("Removed. They are a member as before, without the steward's role.");
}
