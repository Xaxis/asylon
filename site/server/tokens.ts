/**
 * Personal access tokens in the database (asylon.access_tokens, migration 0008). A member makes,
 * names, sees and revokes their own on the Account page; the admin sees and revokes any. The token
 * is shown once, when it is made; only its hash is kept. Scopes are capped by role when a token is
 * made (`capScopes`) and again whenever it is used (`findToken`).
 */
import "server-only";
import { capScopes, type Role, type Scope } from "@/lib/scopes";
import { expiryFor, hashToken, isLive, looksLikeToken, newToken } from "@/lib/tokens";
import { isAdmin, isSteward } from "./auth/stewards";
import { randomId } from "./crypto";
import { pg } from "./db";

export interface TokenRow {
  id: string;
  member_id: string;
  name: string;
  scopes: Scope[];
  created_at: Date;
  last_used_at: Date | null;
  expires_at: Date;
  revoked_at: Date | null;
  revoked_why: "member" | "admin" | "signed_out" | "code_reused" | null;
}

/** Every token a member may have at once, live or not yet swept. */
export const MAX_TOKENS = 20;

/** Makes a token and returns it, the only time it is ever seen. */
export async function createToken(
  memberId: string,
  role: Role,
  input: { name: string; scopes: readonly string[]; days?: number },
): Promise<{ token: string; row: TokenRow }> {
  const scopes = capScopes(input.scopes, role);
  const expires = expiryFor(input.days);
  const token = newToken();
  return pg().begin(async (tx) => {
    const [n] = await tx<{ n: number }[]>`
      select count(*) as n from asylon.access_tokens
       where member_id = ${memberId} and revoked_at is null and expires_at > now()`;
    if ((n?.n ?? 0) >= MAX_TOKENS)
      throw new TokenLimit(`You have ${MAX_TOKENS} live tokens. Revoke one first.`);
    const [row] = await tx<TokenRow[]>`
      insert into asylon.access_tokens (id, member_id, name, token_hash, scopes, expires_at)
      values (${`t_${randomId(14)}`}, ${memberId}, ${input.name}, ${hashToken(token)},
              ${scopes}, ${expires})
      returning id, member_id, name, scopes, created_at, last_used_at, expires_at, revoked_at,
                revoked_why`;
    if (!row) throw new Error("Making the token returned no row.");
    return { token, row };
  });
}

export class TokenLimit extends Error {}

/** A member's tokens, live first, newest first; revoked and expired ones for a month after. */
export async function listTokens(memberId: string): Promise<TokenRow[]> {
  return pg()<TokenRow[]>`
    select id, member_id, name, scopes, created_at, last_used_at, expires_at, revoked_at, revoked_why
      from asylon.access_tokens
     where member_id = ${memberId}
       and coalesce(revoked_at, expires_at) > now() - interval '30 days'
     order by (revoked_at is null and expires_at > now()) desc, created_at desc`;
}

export interface AdminTokenRow extends TokenRow {
  display_name: string;
  email: string | null;
}

/** Every token, for the admin: whose it is, its name, scopes and last use. */
export async function allTokens(): Promise<AdminTokenRow[]> {
  return pg()<AdminTokenRow[]>`
    select t.id, t.member_id, t.name, t.scopes, t.created_at, t.last_used_at, t.expires_at,
           t.revoked_at, t.revoked_why, m.display_name, m.email
      from asylon.access_tokens t join asylon.members m on m.id = t.member_id
     where coalesce(t.revoked_at, t.expires_at) > now() - interval '30 days'
     order by (t.revoked_at is null and t.expires_at > now()) desc, t.last_used_at desc nulls last,
              t.created_at desc
     limit 500`;
}

/** Revokes one token: the member's own (`memberId` given) or any (the admin). Returns its name. */
export async function revokeToken(
  id: string,
  why: "member" | "admin",
  memberId?: string,
): Promise<{ name: string; member_id: string } | undefined> {
  const [row] = await pg()<{ name: string; member_id: string }[]>`
    update asylon.access_tokens set revoked_at = now(), revoked_why = ${why}
     where id = ${id} and revoked_at is null
       ${memberId === undefined ? pg()`` : pg()`and member_id = ${memberId}`}
    returning name, member_id`;
  return row;
}

/** Ends every live token a member has: signing out everywhere does this. */
export async function revokeAllTokens(memberId: string): Promise<number> {
  const rows = await pg()`
    update asylon.access_tokens set revoked_at = now(), revoked_why = 'signed_out'
     where member_id = ${memberId} and revoked_at is null`;
  return rows.count;
}

/** Who a live token speaks for, with the scopes their role allows today. */
export interface TokenCaller {
  tokenId: string;
  tokenName: string;
  memberId: string;
  email: string | null;
  displayName: string;
  steward: boolean;
  admin: boolean;
  /** The token's scopes, capped by the member's role now. */
  scopes: Scope[];
  expiresAt: Date;
}

/** A token's last use is written at most this often. */
const TOUCH_EVERY_MS = 60_000;

/** The caller behind a token, or undefined when it is unknown, revoked or expired. */
export async function findToken(token: string): Promise<TokenCaller | undefined> {
  if (!looksLikeToken(token)) return undefined;
  const [row] = await pg()<(TokenRow & { email: string | null; display_name: string })[]>`
    select t.id, t.member_id, t.name, t.scopes, t.created_at, t.last_used_at, t.expires_at,
           t.revoked_at, t.revoked_why, m.email, m.display_name
      from asylon.access_tokens t join asylon.members m on m.id = t.member_id
     where t.token_hash = ${hashToken(token)}`;
  if (!row || !isLive(row)) return undefined;
  const steward = row.email !== null && (await isSteward(row.email));
  const admin = row.email !== null && isAdmin(row.email);
  if (!row.last_used_at || Date.now() - row.last_used_at.getTime() > TOUCH_EVERY_MS)
    await pg()`update asylon.access_tokens set last_used_at = now() where id = ${row.id}`;
  return {
    tokenId: row.id,
    tokenName: row.name,
    memberId: row.member_id,
    email: row.email,
    displayName: row.display_name,
    steward,
    admin,
    scopes: capScopes(row.scopes, { steward, admin }),
    expiresAt: row.expires_at,
  };
}
