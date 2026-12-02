"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { type ActionState, done, failed, firstIssue } from "@/lib/action";
import { SCOPES } from "@/lib/scopes";
import { DAY_CHOICES } from "@/lib/tokens";
import { audit } from "@/server/audit";
import { COOKIE, endSession } from "@/server/auth/sessions";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { eraseMember } from "@/server/members";
import { createToken, revokeAllTokens, revokeToken, TokenLimit } from "@/server/tokens";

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
  // Signing out everywhere ends the access tokens too: they are sign-ins of their own.
  const tokens = await revokeAllTokens(viewer.memberId);
  await audit({
    actor: viewer.actor,
    action: "auth.signed_out_others",
    detail: { count: rows.count, tokens },
  });
  revalidatePath("/members/account");
  const ended = [
    rows.count ? `${rows.count} other session${rows.count === 1 ? "" : "s"}` : "",
    tokens ? `${tokens} access token${tokens === 1 ? "" : "s"}` : "",
  ].filter(Boolean);
  return done(
    ended.length ? `Ended ${ended.join(" and ")}.` : "There were no other sessions or tokens.",
  );
}

/** What the token form gets back: the token itself once, when it is made. */
export type TokenState = (NonNullable<ActionState> & { token?: string; name?: string }) | null;

const tokenForm = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name the token, such as 'Claude Code on my laptop'.")
    .max(60, "A name is at most 60 characters."),
  scopes: z.array(z.enum(SCOPES)),
  days: z.coerce
    .number()
    .refine((d) => (DAY_CHOICES as readonly number[]).includes(d), "Choose how long it lasts."),
});

/** Makes an access token for the member, capped by their role, and shows it once. */
export async function makeToken(_prev: TokenState, form: FormData): Promise<TokenState> {
  const viewer = await requireViewer();
  const parsed = tokenForm.safeParse({
    name: form.get("name") ?? "",
    scopes: form.getAll("scope").map(String),
    days: form.get("days") ?? "",
  });
  if (!parsed.success) return failed(firstIssue(parsed.error));
  try {
    const { token, row } = await createToken(viewer.memberId, viewer, parsed.data);
    await audit({
      actor: viewer.actor,
      action: "token.created",
      detail: { token: row.id, name: row.name, scopes: row.scopes, expires: row.expires_at },
    });
    revalidatePath("/members/account");
    return {
      ok: true,
      message: `Made "${row.name}" with ${row.scopes.join(", ")}. Copy it now: it is shown once.`,
      at: Date.now(),
      token,
      name: row.name,
    };
  } catch (e) {
    if (e instanceof TokenLimit) return failed(e.message);
    throw e;
  }
}

export async function endToken(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = String(form.get("id") ?? "");
  const ended = await revokeToken(id, "member", viewer.memberId);
  if (!ended) return failed("That token is already revoked, or not yours.");
  await audit({
    actor: viewer.actor,
    action: "token.revoked",
    detail: { token: id, name: ended.name },
  });
  revalidatePath("/members/account");
  return done(`Revoked "${ended.name}". Anything using it is refused from now on.`);
}

/** Deletes the member's own account (eraseMember says what that keeps and what it erases). */
export async function deleteAccount(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  // A member who joined with orangecheck and has no address types the word instead.
  const expected = viewer.email ?? "delete";
  if (
    String(form.get("confirm") ?? "")
      .trim()
      .toLowerCase() !== expected.toLowerCase()
  ) {
    return failed(
      viewer.email
        ? "Type your email address exactly to confirm."
        : "Type the word delete to confirm.",
    );
  }
  await eraseMember(viewer.memberId);
  await audit({ actor: null, action: "member.deleted", detail: { memberId: viewer.memberId } });
  (await cookies()).delete(COOKIE);
  redirect("/?goodbye=1");
}
