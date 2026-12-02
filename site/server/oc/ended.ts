// "End every session" on orangecheck ends a member's Asylon sessions that began with orangecheck
// too. Each such session keeps its sign-in token's revocation handle, audience and issue time
// (asylon.sessions.oc_rh, oc_aud, oc_iat), and every use of it is checked against the list ochk.io
// keeps for this project (auth-core's integratorRevocationCheck, which reads it at most once a
// minute and checks from memory).
//
// It is a no-op until the project's two keys exist and OC_DOMAIN_VERIFIED=1 says the list is served
// for this origin (config.ts). Sessions that began with an email code are never checked.
//
// Plain Node runs this file too (its test), so it has no "server-only" and no path aliases.

import { integratorRevocationCheck, type RevocationCheck } from "@orangecheck/auth-core";
import { ocConfig, type SignIn } from "./config.ts";

/** What a session's own check says: go on, end it, or allow reads and refuse writes. */
export type Ended = "live" | "revoked" | "unverified";

export interface Handle {
  rh: string | null;
  aud: string | null;
  iat: number | null;
}

/** One check per process, or null when the check is off. */
export function endedCheck(
  signIn: SignIn | null,
  options: { fetch?: typeof fetch; now?: () => number } = {},
): RevocationCheck | null {
  if (!signIn?.endedSessions) return null;
  return integratorRevocationCheck({
    projectKey: signIn.projectKey,
    signingSecret: signIn.signingSecret,
    meOrigin: signIn.meOrigin,
    ...options,
  });
}

/**
 * A session's standing. Only the handle, audience and issue time are passed, never the token's jti
 * or sub: a jti check would end the session the token was exchanged for.
 */
export async function endedStatus(check: RevocationCheck | null, h: Handle): Promise<Ended> {
  if (!check || !h.rh) return "live";
  return check.status({ rh: h.rh, aud: h.aud ?? undefined, iat: h.iat ?? undefined });
}

let shared: RevocationCheck | null | undefined;

/** The process's own check, made on first use from the environment. */
export function sessionCheck(): RevocationCheck | null {
  if (shared === undefined) shared = endedCheck(ocConfig(process.env).signIn);
  return shared;
}
