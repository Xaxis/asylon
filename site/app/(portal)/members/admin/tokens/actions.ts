"use server";

import { revalidatePath } from "next/cache";
import { type ActionState, done, failed } from "@/lib/action";
import { audit } from "@/server/audit";
import { requireAdmin } from "@/server/auth/viewer";
import { revokeToken } from "@/server/tokens";

/** Revokes any member's access token. */
export async function revokeAny(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  if (form.get("confirm") !== "on") return failed("Tick the box to refuse this token.");
  const ended = await revokeToken(id, "admin");
  if (!ended) return failed("That token is already revoked, or there is no such token.");
  await audit({
    actor: admin.actor,
    action: "admin.token_revoked",
    detail: { memberId: ended.member_id, token: id, name: ended.name },
  });
  revalidatePath("/members/admin/tokens");
  return done(`Revoked "${ended.name}". Anything using it is refused from now on.`);
}
