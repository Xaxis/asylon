/**
 * Browser sessions. The cookie carries 32 random bytes; the database keeps only their SHA-256, so
 * reading the sessions table never yields a working cookie. A session belongs to a member row and
 * dies with it.
 */
import { randomId, randomToken, sha256 } from "../crypto";
import { pg } from "../db";

export const COOKIE = "__Host-asylon_session";
export const IDLE_SEC = 14 * 24 * 3600;
export const MAX_SEC = 60 * 24 * 3600;
/** A session in use is marked seen (and its idle time renewed) at most this often. */
const TOUCH_EVERY_MS = 15 * 60 * 1000;

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export interface Session {
  id: string;
  memberId: string;
  email: string;
  createdAt: Date;
  seenAt: Date;
  idleUntil: Date;
  endsAt: Date;
  userAgent: string | null;
  ipPrefix: string | null;
}

interface Row {
  id: string;
  member_id: string;
  email: string;
  created_at: Date;
  seen_at: Date;
  idle_until: Date;
  ends_at: Date;
  user_agent: string | null;
  ip_prefix: string | null;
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

export async function createSession(
  memberId: string,
  email: string,
  meta: { userAgent: string | null; ipPrefix: string },
): Promise<{ token: string; session: Session }> {
  const token = randomToken(32);
  const now = Date.now();
  const [row] = await pg()<Row[]>`
    insert into asylon.sessions (id, token_hash, member_id, email, idle_until, ends_at, user_agent, ip_prefix)
    values (${`s_${randomToken(9)}`}, ${sha256(token)}, ${memberId}, ${email},
            ${new Date(now + IDLE_SEC * 1000)}, ${new Date(now + MAX_SEC * 1000)},
            ${meta.userAgent}, ${meta.ipPrefix})
    returning *`;
  if (!row) throw new Error("Creating a session returned no row.");
  return { token, session: fromRow(row) };
}

/** The live session behind a cookie token; `touched` when this use renewed it. */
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
  const now = new Date();
  if (now.getTime() - s.seenAt.getTime() < TOUCH_EVERY_MS) return { session: s, touched: false };
  const idleUntil = new Date(Math.min(now.getTime() + IDLE_SEC * 1000, s.endsAt.getTime()));
  await pg()`update asylon.sessions set seen_at = ${now}, idle_until = ${idleUntil} where id = ${s.id}`;
  return { session: { ...s, seenAt: now, idleUntil }, touched: true };
}

export async function endSessionByToken(token: string | undefined): Promise<void> {
  if (!token || !TOKEN.test(token)) return;
  await pg()`delete from asylon.sessions where token_hash = ${sha256(token)}`;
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
export async function sweep(): Promise<{ sessions: number; codes: number; limits: number }> {
  const sessions = await pg()`
    delete from asylon.sessions where idle_until < now() or ends_at < now()`;
  const codes = await pg()`delete from asylon.auth_codes where expires_at < now()`;
  const limits = await pg()`
    delete from asylon.rate_limits where reset_at < now() - interval '1 day'`;
  return { sessions: sessions.count, codes: codes.count, limits: limits.count };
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
