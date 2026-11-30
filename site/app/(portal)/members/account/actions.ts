"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { type ActionState, done, failed } from "@/lib/action";
import { audit } from "@/server/audit";
import { COOKIE, endAllSessions, endSession } from "@/server/auth/sessions";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";

export async function endOne(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = String(form.get("id") ?? "");
  if (id === viewer.session.id) return failed("That's this browser. Use Sign out instead.");
  await endSession(id, viewer.memberId);
  revalidatePath("/members/account");
  return done("Signed out there.");
}

export async function endOthers(_prev: ActionState): Promise<ActionState> {
  const viewer = await requireViewer();
  const rows =
    await pg()`delete from asylon.sessions where member_id = ${viewer.memberId} and id <> ${viewer.session.id}`;
  await audit({
    actor: viewer.email,
    action: "auth.signed_out_others",
    detail: { count: rows.count },
  });
  revalidatePath("/members/account");
  return done(
    rows.count
      ? `Signed out of ${rows.count} other session${rows.count === 1 ? "" : "s"}.`
      : "There were no other sessions.",
  );
}

/**
 * Deletes the member. Ledger entries keep their leaf hash, so receipts of others in the same batch
 * still verify, but lose their record and salt: nothing about the member can be recovered from them.
 */
export async function deleteAccount(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  if (
    String(form.get("confirm") ?? "")
      .trim()
      .toLowerCase() !== viewer.email.toLowerCase()
  ) {
    return failed("Type your email address exactly to confirm.");
  }
  await pg().begin(async (tx) => {
    await tx`update asylon.ledger_entries set record = ${tx.json({ erased: true })}, salt = ''
              where member_id = ${viewer.memberId}`;
    await tx`delete from asylon.members where id = ${viewer.memberId}`;
  });
  await endAllSessions(viewer.memberId);
  await audit({ actor: null, action: "member.deleted", detail: { memberId: viewer.memberId } });
  (await cookies()).delete(COOKIE);
  redirect("/?goodbye=1");
}
