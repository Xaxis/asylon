/**
 * orangecheck wired into the site: the settings (config.ts) read once, provisioning a member who
 * just joined, deleting an erased member's Connect account, the daily job's part, and swapping a
 * sign-in token for a session. Each piece is off until its keys exist.
 */
import "server-only";
import {
  checkOcToken,
  checkSignInRule,
  revokeToken,
  spendOnce,
} from "@orangecheck/me-client/server";
import { after } from "next/server";
import { audit } from "../audit";
import { cookieFor, createSession, joinWithDid, memberByDid } from "../auth/sessions";
import { pg } from "../db";
import { env } from "../env";
import { overlookKey, tell } from "../overlook";
import { type OcConfig, ocConfig } from "./config";
import { connectClaimLink } from "./connect";
import { sessionCheck } from "./ended";
import { type Exchanged, exchange, type Linked, link } from "./exchange";
import { forgetMember, type OcDeps, pgStore, provisionLater, sweepOc } from "./provision";

let cached: OcConfig | undefined;

export function oc(): OcConfig {
  cached ??= ocConfig(process.env);
  return cached;
}

const deps = (): OcDeps => ({ connect: oc().connect, store: pgStore(pg()) });

// Settings errors name the variable and its allowed values, never a key.
const said = (e: unknown) => (e instanceof Error ? e.message : "unknown error");

/**
 * A member just signed in: if they still have no orangecheck identity (a new account, or an earlier
 * try that failed), it follows after the response. One with an identity, or whose Connect account
 * was deleted, is skipped. Never throws, so a sign-in cannot fail because of it.
 */
export function provisionAtSignIn(memberId: string): void {
  try {
    provisionLater(memberId, after, deps());
  } catch (e) {
    console.warn(`orangecheck: provisioning ${memberId} not started: ${said(e)}`);
  }
}

/**
 * A member was just erased. If the erasure queued their Connect account (the trigger in migration
 * 0010), it is deleted after the response; the daily job retries what fails. Never throws.
 */
export function forgetErased(memberId: string): void {
  try {
    const d = deps();
    if (!d.connect) return;
    after(async () => {
      const [queued] = await pg()<{ user_id: string }[]>`
        select user_id from asylon.oc_deletions where user_id = ${memberId}`;
      if (queued) await forgetMember(memberId, d);
    });
  } catch (e) {
    console.warn(`orangecheck: deleting ${memberId} not started: ${said(e)}`);
  }
}

/**
 * The daily job's part: provisioning and deletions still owed (bounded, so an outage cannot hold
 * up the ledger's steps), and spent sign-in tokens past their expiry, which can never be presented
 * again. Each is "off" until its keys exist, and then touches no table of migration 0010.
 */
export async function dailyOc() {
  const spent = oc().signIn
    ? (await pg()`delete from asylon.oc_spent where expires_at < now()`).count
    : "off";
  return { provisioning: await sweepOc(deps(), { limit: 50, budgetMs: 30_000 }), spent };
}

/**
 * A link, good once for 15 minutes, for the member to claim on ochk.app the account Connect made
 * them; or why there is none ("off" when Connect has no key here).
 */
export async function claimLink(
  memberId: string,
): Promise<{ ok: true; url: string } | { ok: false; reason: string }> {
  const c = oc().connect;
  if (!c) return { ok: false, reason: "off" };
  const r = await connectClaimLink({ apiKey: c.key, userId: memberId, origin: c.origin });
  return r.ok ? { ok: true, url: r.url } : { ok: false, reason: r.reason };
}

/** A spent token's jti, kept until the token expires, shared by every server. */
async function spend(jti: string, exp: number): Promise<boolean> {
  return spendOnce(jti, exp, {
    async add(id, expires) {
      const rows = await pg()<{ jti: string }[]>`
        insert into asylon.oc_spent (jti, expires_at)
        values (${id}, to_timestamp(${expires}::double precision))
        on conflict (jti) do nothing returning jti`;
      return rows.length === 1;
    },
  });
}

/** Swaps an orangecheck sign-in token for an Asylon session (exchange.ts says how). */
export async function exchangeToken(
  token: unknown,
  meta: { userAgent: string | null; ipPrefix: string },
): Promise<Exchanged> {
  const signIn = oc().signIn;
  if (!signIn) throw new Error("orangecheck sign-in is off.");
  const audience = env().PUBLIC_ORIGIN;
  return exchange(token, {
    audience,
    check: (t) => checkOcToken(t, { audience, issuer: signIn.issuer }),
    rule: (s) => checkSignInRule(s, { projectKey: signIn.projectKey, meOrigin: signIn.meOrigin }),
    // The whole session: its jti and sub too, for the token being exchanged.
    ended: async (s) => (await sessionCheck()?.status(s)) ?? "live",
    spend,
    memberByDid,
    async join(did) {
      const member = await joinWithDid(did);
      // Overlook counts the new account as it does an email sign-up, never whose it is.
      if (member.created)
        after(() => tell(overlookKey(process.env), { type: "user.signup", ref: member.id }));
      return member;
    },
    async startSession(memberId, handle) {
      const [m] = await pg()<{ email: string | null }[]>`
        select email from asylon.members where id = ${memberId}`;
      const { token: t, session } = await createSession(memberId, m?.email ?? null, meta, handle);
      return { cookie: cookieFor(t, session), sessionId: session.id };
    },
    revoke: (t) => revokeToken(t, { issuer: signIn.issuer }),
    audit: (action, actor, detail) =>
      audit({ actor, action, detail: { ...detail, ip: meta.ipPrefix } }),
  });
}

/** How recent the email sign-in must be to link an orangecheck account (ochk's playbook, step 4). */
export const LINK_FRESH_MS = 10 * 60_000;

/**
 * Links the orangecheck account a token proves to a member signed in by email in the last ten
 * minutes (exchange.ts, link). The route checks who is asking; this checks the token.
 */
export async function linkToken(
  token: unknown,
  memberId: string,
  actor: string,
  ip: string,
): Promise<Linked> {
  const signIn = oc().signIn;
  if (!signIn) throw new Error("orangecheck sign-in is off.");
  const audience = env().PUBLIC_ORIGIN;
  return link(token, memberId, {
    check: (t) => checkOcToken(t, { audience, issuer: signIn.issuer }),
    rule: (s) => checkSignInRule(s, { projectKey: signIn.projectKey, meOrigin: signIn.meOrigin }),
    ended: async (s) => (await sessionCheck()?.status(s)) ?? "live",
    spend,
    memberByDid,
    async store(id, did) {
      try {
        const rows = await pg()`
          update asylon.members set did_oc_linked = ${did}, oc_linked_at = now()
          where id = ${id} and did_oc_linked is null and email is not null`;
        return rows.count === 1 ? "linked" : "has_one";
      } catch (e) {
        // The unique column or migration 0012's trigger: another member has this did:oc.
        if ((e as { code?: string }).code === "23505") return "taken";
        throw e;
      }
    },
    revoke: (t) => revokeToken(t, { issuer: signIn.issuer }),
    audit: (action, detail) => audit({ actor, action, detail: { ...detail, ip } }),
  });
}

/**
 * Unlinks the member's linked orangecheck account and ends every session it started, so nothing
 * signed in with it stays. Returns whether there was one.
 */
export async function unlinkOc(memberId: string, actor: string): Promise<boolean> {
  return pg().begin(async (tx) => {
    const [was] = await tx<{ did: string | null }[]>`
      select did_oc_linked as did from asylon.members where id = ${memberId} for update`;
    if (!was?.did) return false;
    await tx`update asylon.members set did_oc_linked = null, oc_linked_at = null
      where id = ${memberId}`;
    const ended = await tx`
      delete from asylon.sessions where member_id = ${memberId} and oc_rh is not null`;
    await audit(
      { actor, action: "oc.unlinked", detail: { did_oc: was.did, sessions: ended.count } },
      tx,
    );
    return true;
  });
}
