"use server";

import { redirect } from "next/navigation";
import { type ActionState, failed } from "@/lib/action";
import { answer, LIMITS, parseAuthorize } from "@/lib/oauth";
import { capScopes } from "@/lib/scopes";
import { DAY_CHOICES, isLive } from "@/lib/tokens";
import { audit } from "@/server/audit";
import { requireViewer } from "@/server/auth/viewer";
import { env } from "@/server/env";
import { clientOf, issueCode } from "@/server/oauth";
import { listTokens, MAX_TOKENS } from "@/server/tokens";

/** The request as the page's hidden fields carried it, read again by the same rules. */
function requestFrom(form: FormData) {
  const get = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" && v !== "" ? v : undefined;
  };
  return parseAuthorize(
    {
      response_type: "code",
      code_challenge_method: "S256",
      client_id: get("client_id"),
      redirect_uri: get("redirect_uri"),
      state: get("state"),
      code_challenge: get("code_challenge"),
      resource: get("resource"),
    },
    clientOf,
    env().PUBLIC_ORIGIN,
  );
}

/** The member approves: a one-time code goes to the app, which exchanges it for a token. */
export async function approve(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const r = requestFrom(form);
  if (!r.ok) return failed("This request is no longer valid. Start again from the app.");
  const { req } = r;
  const scopes = capScopes(form.getAll("scope").map(String), viewer);
  const days = Number(form.get("days"));
  if (!(DAY_CHOICES as readonly number[]).includes(days))
    return failed("Choose how long it lasts.");
  const name = String(form.get("name") ?? "").trim();
  if (!name || name.length > LIMITS.name)
    return failed(
      `Name it, in at most ${LIMITS.name} characters, to know it on your Account page.`,
    );
  const live = (await listTokens(viewer.memberId)).filter((t) => isLive(t)).length;
  if (live >= MAX_TOKENS)
    return failed(`You have ${MAX_TOKENS} live tokens. Revoke one on your Account page first.`);
  const code = await issueCode({
    memberId: viewer.memberId,
    clientId: req.clientId,
    clientName: req.client.name,
    redirectUri: req.redirectUri,
    challenge: req.challenge,
    scopes,
    days,
    tokenName: name,
  });
  await audit({
    actor: viewer.actor,
    action: "oauth.approved",
    detail: { app: req.client.name, returns_to: new URL(req.redirectUri).host, scopes, days },
  });
  redirect(answer(req.redirectUri, { code, state: req.state }, env().PUBLIC_ORIGIN));
}

/** The member denies: the app is told so, and nothing is given. */
export async function deny(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireViewer();
  const r = requestFrom(form);
  if (!r.ok) return failed("This request is no longer valid. Nothing was given.");
  redirect(
    answer(
      r.req.redirectUri,
      {
        error: "access_denied",
        error_description: "The member did not approve it.",
        state: r.req.state,
      },
      env().PUBLIC_ORIGIN,
    ),
  );
}
