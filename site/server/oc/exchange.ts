// Sign in with orangecheck: the popup hands the page a token that ochk.io issued for this site's
// origin; the page posts it here, and it is swapped for an ordinary Asylon session
// (ochk.io/docs/me/sdk, "if your own session replaces the token"):
//
// 1. The token is checked against ochk.io's public keys, for this exact origin.
// 2. The project's sign-in rule, and the list of ended sessions, must allow it.
// 3. Its jti is spent, once, in the database: a token starts one session at most.
// 4. The member is found by their did:oc, or made: someone whose orangecheck matches no member gets
//    a new member with that did:oc and no email, as a first email sign-in makes one. They are never
//    provisioned through Connect, which would give them a second orangecheck account.
// 5. The session keeps the token's revocation handle, so ending every session on orangecheck ends
//    it too; then the token itself is revoked, since the session replaces it.
//
// Everything that reaches the network or the database is passed in, so the rules can be tested.
// Plain Node runs this file too (its test), so it has no "server-only" and no path aliases.

import type { Ended, Handle } from "./ended.ts";

/** The parts of a checked token this uses (auth-core's SessionPayload). */
export interface OcSession {
  did_oc: string;
  jti: string;
  exp?: number;
  iat?: number;
  rh?: string;
  aud?: string | string[];
}

export type TokenCheck<S extends OcSession> =
  | { status: "valid"; session: S }
  | { status: "invalid"; reason?: string }
  | { status: "unavailable" };

export interface ExchangeDeps<S extends OcSession> {
  /** checkOcToken with this site's origin as the audience. */
  check(token: string): Promise<TokenCheck<S>>;
  /** checkSignInRule with the project key. */
  rule(session: S): Promise<{ ok: true } | { ok: false; status: number }>;
  /** The list of ended sessions, for the token being exchanged ("live" when the check is off). */
  ended(session: S): Promise<Ended>;
  spend(jti: string, exp: number): Promise<boolean>;
  /** The member who signs in with this did:oc, and how the did:oc came to them. */
  memberByDid(did: string): Promise<{ id: string; from: "connect" | "signin" } | undefined>;
  /** A new member for this did:oc, or the one a simultaneous first sign-in made. */
  join(did: string): Promise<{ id: string; created: boolean }>;
  /** Starts the Asylon session and returns its cookie. */
  startSession(memberId: string, handle: Handle): Promise<{ cookie: string; sessionId: string }>;
  revoke(token: string): Promise<{ ok: boolean }>;
  audit(action: string, actor: string | null, detail: Record<string, unknown>): Promise<void>;
  log?: (line: string) => void;
  /** The origin tokens must be bound to. */
  audience: string;
}

export type Exchanged =
  | { status: 200; body: { ok: true; new_member: boolean }; cookie: string }
  | { status: 400 | 401 | 403 | 409 | 500 | 503; body: { error: string; message: string } };

const no = (
  status: 400 | 401 | 403 | 409 | 500 | 503,
  error: string,
  message: string,
): Exchanged => ({ status, body: { error, message } });

const TRY_AGAIN = "orangecheck couldn't be reached just now. Try again in a minute.";

export async function exchange<S extends OcSession>(
  token: unknown,
  deps: ExchangeDeps<S>,
): Promise<Exchanged> {
  const log = deps.log ?? ((line: string) => console.warn(line));
  if (typeof token !== "string" || token.length < 1 || token.length > 4096) {
    return no(400, "bad_request", "That sign-in didn't come through. Try again.");
  }
  const checked = await deps.check(token);
  if (checked.status === "unavailable") return no(503, "key_set_unavailable", TRY_AGAIN);
  if (checked.status !== "valid") {
    return checked.reason === "audience"
      ? no(401, "audience", "That sign-in was made for another site. Try again from this page.")
      : no(401, "invalid_token", "That sign-in didn't check out. Try again.");
  }
  const s = checked.session;
  const rule = await deps.rule(s);
  if (!rule.ok) {
    return rule.status >= 500
      ? no(503, "rule_unavailable", TRY_AGAIN)
      : no(403, "not_allowed", "orangecheck didn't allow this sign-in for Asylon.");
  }
  const ended = await deps.ended(s);
  if (ended === "revoked")
    return no(401, "ended", "That orangecheck session has ended. Sign in again.");
  if (ended === "unverified") return no(503, "revocations_unavailable", TRY_AGAIN);
  if (!(await deps.spend(s.jti, s.exp ?? 0))) {
    return no(409, "token_spent", "That sign-in was already used. Sign in again.");
  }
  try {
    const found = await deps.memberByDid(s.did_oc);
    if (found && found.from !== "signin") {
      // A Connect identity never signs in, so this row points somewhere it should not.
      log(`orangecheck: a sign-in matched ${found.id}, whose did:oc came from Connect; refused`);
      return no(409, "conflict", "This orangecheck account can't sign in here. Use your email.");
    }
    const member = found ? { id: found.id, created: false } : await deps.join(s.did_oc);
    const { cookie, sessionId } = await deps.startSession(member.id, {
      rh: s.rh ?? null,
      aud: deps.audience,
      iat: s.iat ?? null,
    });
    await deps.audit(member.created ? "auth.joined" : "auth.signed_in", member.id, {
      via: "orangecheck",
      session: sessionId,
    });
    return { status: 200, body: { ok: true, new_member: member.created }, cookie };
  } finally {
    // Spent, and replaced by the session (or refused): orangecheck forgets the token either way.
    const revoked = await deps.revoke(token).catch(() => ({ ok: false }));
    if (!revoked.ok) log("orangecheck: a spent sign-in token could not be revoked");
  }
}
