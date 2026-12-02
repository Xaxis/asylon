"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionState, done, failed } from "@/lib/action";
import { audit } from "@/server/audit";
import { clearLimitsOf } from "@/server/auth/limits";
import { maskEmail, parseEmail } from "@/server/auth/people";
import { endAllSessions } from "@/server/auth/sessions";
import { requireAdmin } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { eraseMember } from "@/server/members";
import { revokeAllTokens } from "@/server/tokens";

const plural = (x: number, one: string) => `${x} ${one}${x === 1 ? "" : "s"}`;

/** The member's address, null when they joined with orangecheck and gave none. */
async function found(memberId: string): Promise<{ email: string | null } | undefined> {
  const [m] = await pg()<
    { email: string | null }[]
  >`select email from asylon.members where id = ${memberId}`;
  return m;
}

/** Signs a member out everywhere, as when a device is lost. */
export async function endSessions(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const memberId = String(form.get("member_id") ?? "");
  if (!(await found(memberId))) return failed("There is no such member.");
  if (memberId === admin.memberId) return failed("That's you. Use your Account page instead.");
  if (form.get("confirm") !== "on") return failed("Confirm that you are signing them out.");
  const count = await endAllSessions(memberId);
  // Signing out everywhere ends their access tokens too.
  const tokens = await revokeAllTokens(memberId);
  await audit({
    actor: admin.actor,
    action: "admin.sessions_ended",
    detail: { memberId, count, tokens },
  });
  revalidatePath("/members/admin", "layout");
  const ended = [
    count ? plural(count, "session") : "",
    tokens ? plural(tokens, "access token") : "",
  ]
    .filter(Boolean)
    .join(" and ");
  return done(
    ended
      ? `Ended ${ended}. They sign in again with a new code.`
      : "They had no sessions or tokens to end.",
  );
}

/** Ends the sign-in limits counted against one address, member or not, for someone locked out. */
export async function clearLimits(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const email = parseEmail(form.get("email"));
  if (!email) return failed("That doesn't look like an email address.");
  const count = await clearLimitsOf(email);
  await audit({
    actor: admin.actor,
    action: "admin.limits_cleared",
    detail: { email: maskEmail(email), count },
  });
  revalidatePath("/members/admin/members", "layout");
  return done(
    count
      ? `Cleared ${plural(count, "sign-in limit")} on ${email}. They can ask for a code now.`
      : `There were no sign-in limits on ${email}.`,
  );
}

/**
 * Deletes a member's account for them, exactly as the Account page does it for themselves
 * (eraseMember), behind their address typed out in full (their member id when they have none).
 */
export async function erase(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const memberId = String(form.get("member_id") ?? "");
  const m = await found(memberId);
  if (!m) return failed("There is no such member.");
  if (memberId === admin.memberId) return failed("That's you. Use your Account page instead.");
  // A member with no address (they joined with orangecheck) is confirmed by their member id.
  const typed = String(form.get("confirm") ?? "").trim();
  if (m.email ? typed.toLowerCase() !== m.email : typed !== memberId)
    return failed(
      m.email
        ? "Type the member's email address exactly to confirm."
        : "Type the member's id exactly to confirm.",
    );
  await eraseMember(memberId);
  await audit({ actor: admin.actor, action: "admin.member_erased", detail: { memberId } });
  revalidatePath("/members", "layout");
  redirect("/members/admin/members?erased=1");
}
