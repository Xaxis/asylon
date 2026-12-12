/**
 * Browser sessions. The cookie carries 32 random bytes; the database keeps only their SHA-256, so
 * reading the sessions table never yields a working cookie. A session belongs to a member row and
 * dies with it.
 */
import { randomId, randomToken, sha256 } from "../crypto";
import { pg } from "../db";
import { endedStatus, type Handle, sessionCheck } from "../oc/ended";

export const COOKIE = "__Host-asylon_session";
export const IDLE_SEC = 14 * 24 * 3600;
export const MAX_SEC = 60 * 24 * 3600;
/** A session in use is marked seen (and its idle time renewed) at most this often. */
const TOUCH_EVERY_MS = 15 * 60 * 1000;

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export interface Session {
  id: string;
  memberId: string;
  /** Null for a member who joined with orangecheck and has not added an address. */
  email: string | null;
  createdAt: Date;
  seenAt: Date;
  idleUntil: Date;
  endsAt: Date;
  userAgent: string | null;
  ipPrefix: string | null;
  /** The orangecheck token's revocation handle, for a session that began with orangecheck. */
  oc: Handle | null;
  /**
   * orangecheck could not confirm the session is still live (its list is unreachable or stale):
   * pages still read, but changes are refused until it can (proxy.ts).
   */
  readOnly: boolean;
}

interface Row {
  id: string;
  member_id: string;
  email: string | null;
  created_at: Date;
  seen_at: Date;
  idle_until: Date;
  ends_at: Date;
  user_agent: string | null;
  ip_prefix: string | null;
  oc_rh: string | null;
  oc_aud: string | null;
  oc_iat: number | null;
}

const fromRow = (r: Row): Session => ({
  id: r.id,
  memberId: r.member_id,
  email: r.email,
  createdAt: r.created_at,
  seenAt: r.seen_at,
  idleUntil: r.idle_until,
  endsAt: r.ends_at,
  userAgent: r.user_agent,
  ipPrefix: r.ip_prefix,
  oc: r.oc_rh ? { rh: r.oc_rh, aud: r.oc_aud, iat: r.oc_iat } : null,
  readOnly: false,
});

/** The member for an address, created on its first verified sign-in. */
export async function memberFor(email: string): Promise<{ id: string; created: boolean }> {
  const [row] = await pg()<{ id: string; created: boolean }[]>`
    insert into asylon.members (id, email) values (${`m_${randomId(14)}`}, ${email})
    on conflict (email) do update set email = excluded.email
    returning id, (xmax = 0) as created`;
  if (!row) throw new Error("Finding the member returned no row.");
  return row;
}

/**
 * The member a sign-in with this orangecheck did:oc reaches, and where the did:oc came from: their
 * own sign-in, one they linked, or Connect (a Connect identity never signs in).
 */
export async function memberByDid(
  did: string,
): Promise<{ id: string; from: "connect" | "signin" | "linked" } | undefined> {
  // Their own did:oc, or the one they linked (migration 0012 keeps the two apart across members).
  const [row] = await pg()<{ id: string; from: "connect" | "signin" | "linked" }[]>`
    select id, case when did_oc = ${did} then did_oc_from else 'linked' end as "from"
    from asylon.members where did_oc = ${did} or did_oc_linked = ${did}`;
  return row;
}

/**
 * A new member for someone whose orangecheck matches no member: their did:oc and no email. Two
 * first sign-ins at once make one member: the second reads the first's row.
 */
export async function joinWithDid(did: string): Promise<{ id: string; created: boolean }> {
  const [made] = await pg()<{ id: string }[]>`
    insert into asylon.members (id, did_oc, did_oc_from)
    values (${`m_${randomId(14)}`}, ${did}, 'signin')
    on conflict (did_oc) do nothing
    returning id`;
  if (made) return { id: made.id, created: true };
  const found = await memberByDid(did);
  if (found?.from !== "signin") throw new Error("Joining with orangecheck found no member to use.");
  return { id: found.id, created: false };
}

export async function createSession(
  memberId: string,
  email: string | null,
  meta: { userAgent: string | null; ipPrefix: string },
  oc: Handle | null = null,
): Promise<{ token: string; session: Session }> {
  const token = randomToken(32);
  const now = Date.now();
  const id = `s_${randomToken(9)}`;
  const idle = new Date(now + IDLE_SEC * 1000);
  const ends = new Date(now + MAX_SEC * 1000);
  // An email sign-in names none of migration 0010's columns, so it works with or without them.
  const [row] = oc
    ? await pg()<Row[]>`
        insert into asylon.sessions (id, token_hash, member_id, email, idle_until, ends_at,
                                     user_agent, ip_prefix, oc_rh, oc_aud, oc_iat)
        values (${id}, ${sha256(token)}, ${memberId}, ${email}, ${idle}, ${ends},
                ${meta.userAgent}, ${meta.ipPrefix}, ${oc.rh}, ${oc.aud}, ${oc.iat})
        returning *`
    : await pg()<Row[]>`
        insert into asylon.sessions (id, token_hash, member_id, email, idle_until, ends_at,
                                     user_agent, ip_prefix)
        values (${id}, ${sha256(token)}, ${memberId}, ${email}, ${idle}, ${ends},
                ${meta.userAgent}, ${meta.ipPrefix})
        returning *`;
  if (!row) throw new Error("Creating a session returned no row.");
  return { token, session: fromRow(row) };
}

/**
 * The live session behind a cookie token; `touched` when this use renewed it. A session that began
 * with orangecheck is also checked against the sessions its holder ended there (oc/ended.ts): an
 * ended one is deleted, and one that cannot be confirmed is read-only.
 */
export async function findSession(
  token: string | undefined,
): Promise<{ session: Session; touched: boolean } | undefined> {
  if (!token || !TOKEN.test(token)) return undefined;
  const [row] = await pg()<Row[]>`
    select * from asylon.sessions
    where token_hash = ${sha256(token)} and idle_until > now() and ends_at > now()
    limit 1`;
  if (!row) return undefined;
  const s = fromRow(row);
  if (s.oc) {
    const ended = await endedStatus(sessionCheck(), s.oc);
    if (ended === "revoked") {
      await pg()`delete from asylon.sessions where id = ${s.id}`;
      return undefined;
    }
    s.readOnly = ended === "unverified";
  }
  const now = new Date();
  if (now.getTime() - s.seenAt.getTime() < TOUCH_EVERY_MS) return { session: s, touched: false };
  const idleUntil = new Date(Math.min(now.getTime() + IDLE_SEC * 1000, s.endsAt.getTime()));
  await pg()`update asylon.sessions set seen_at = ${now}, idle_until = ${idleUntil} where id = ${s.id}`;
  return { session: { ...s, seenAt: now, idleUntil }, touched: true };
}

/** Ends the session behind a cookie token, live or not, and says whose it was. */
export async function endSessionByToken(
  token: string | undefined,
): Promise<{ id: string; actor: string } | undefined> {
  if (!token || !TOKEN.test(token)) return undefined;
  const [ended] = await pg()<{ id: string; actor: string }[]>`
    delete from asylon.sessions where token_hash = ${sha256(token)}
    returning id, coalesce(email, member_id::text) as actor`;
  return ended;
}

export async function endSession(id: string, memberId: string): Promise<void> {
  await pg()`delete from asylon.sessions where id = ${id} and member_id = ${memberId}`;
}

export async function endAllSessions(memberId: string): Promise<number> {
  const rows = await pg()`delete from asylon.sessions where member_id = ${memberId}`;
  return rows.count;
}

export async function listSessions(memberId: string): Promise<Session[]> {
  const rows = await pg()<Row[]>`
    select * from asylon.sessions
    where member_id = ${memberId} and idle_until > now() and ends_at > now()
    order by seen_at desc`;
  return rows.map(fromRow);
}

/** Drops ended sessions, used-up codes and stale counters; the daily cron calls it. */
export async function sweep(): Promise<{
  sessions: number;
  codes: number;
  limits: number;
  attestations: number;
}> {
  const sessions = await pg()`
    delete from asylon.sessions where idle_until < now() or ends_at < now()`;
  const codes = await pg()`delete from asylon.auth_codes where expires_at < now()`;
  const limits = await pg()`
    delete from asylon.rate_limits where reset_at < now() - interval '1 day'`;
  // Key proof messages nobody signed in time (app/(portal)/members/keys/actions.ts).
  const attestations = await pg()`delete from asylon.key_attestations where expires_at < now()`;
  return {
    sessions: sessions.count,
    codes: codes.count,
    limits: limits.count,
    attestations: attestations.count,
  };
}

export function cookieFor(token: string, session: Session): string {
  const maxAge = Math.max(
    0,
    Math.floor(
      (Math.min(session.idleUntil.getTime(), session.endsAt.getTime()) - Date.now()) / 1000,
    ),
  );
  return `${COOKIE}=${token}; Path=/; Max-Age=${String(maxAge)}; HttpOnly; Secure; SameSite=Lax`;
}

export const CLEAR_COOKIE = `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
