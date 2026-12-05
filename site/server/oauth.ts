/**
 * OAuth for the MCP server, in the database (asylon.oauth_codes, migration 0026). A client id is
 * signed with a key derived from CODE_SECRET, so registering stores nothing. A code is issued when
 * the member approves, lives five minutes, is kept only as its hash, and is exchanged once for an
 * ordinary access token (server/tokens.ts); presented again, the token it gave is revoked.
 */
import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import {
  type ClientMeta,
  CODE_PREFIX,
  CODE_TTL_SEC,
  decodeClient,
  encodeClient,
  hashCode,
  isOurResource,
  looksLikeCode,
  pkceMatches,
} from "@/lib/oauth";
import type { Scope } from "@/lib/scopes";
import { audit } from "./audit";
import { isAdmin, isSteward } from "./auth/stewards";
import { pg } from "./db";
import { env } from "./env";
import { createToken, TokenLimit } from "./tokens";

const mac = (payload: string) =>
  createHmac("sha256", env().CODE_SECRET)
    .update(`asylon oauth client\n${payload}`)
    .digest("base64url");

export const clientIdFor = (c: ClientMeta): string => encodeClient(c, mac);
export const clientOf = (id: string): ClientMeta | null => decodeClient(id, mac);

/** A member's address: null when they sign in with orangecheck only, undefined when they are gone. */
async function emailOf(memberId: string): Promise<string | null | undefined> {
  const [m] = await pg()<{ email: string | null }[]>`
    select email from asylon.members where id = ${memberId}`;
  return m?.email;
}

/** Records the member's approval and returns the code, the only time it is ever seen. */
export async function issueCode(input: {
  memberId: string;
  clientId: string;
  clientName: string;
  redirectUri: string;
  challenge: string;
  scopes: Scope[];
  days: number;
  tokenName: string;
}): Promise<string> {
  const code = `${CODE_PREFIX}${randomBytes(32).toString("base64url")}`;
  await pg()`
    insert into asylon.oauth_codes (code_hash, member_id, client_id, client_name, redirect_uri,
                                    code_challenge, scopes, days, token_name, expires_at)
    values (${hashCode(code)}, ${input.memberId}, ${input.clientId}, ${input.clientName},
            ${input.redirectUri}, ${input.challenge}, ${input.scopes}, ${input.days},
            ${input.tokenName}, now() + make_interval(secs => ${CODE_TTL_SEC}))`;
  return code;
}

export type Exchange =
  | { ok: true; token: string; scopes: Scope[]; expiresAt: Date }
  | { ok: false; error: "invalid_grant" | "invalid_target"; description: string };

interface CodeRow {
  member_id: string;
  client_id: string;
  client_name: string;
  redirect_uri: string;
  code_challenge: string;
  scopes: Scope[];
  days: number;
  token_name: string;
  expired: boolean;
  used_at: Date | null;
  token_id: string | null;
}

/**
 * Exchanges a code for a token (RFC 6749 4.1.3 with PKCE): it must be live and unused, for the same
 * client and redirect URI, and the verifier must match the challenge. The member's role is read
 * again now, so a steward who stepped down since approving gets no steward scope.
 */
export async function exchangeCode(input: {
  code: string;
  clientId: string;
  redirectUri: string | null;
  verifier: string;
  resource: string | null;
  origin: string;
}): Promise<Exchange> {
  const no = (description: string): Exchange => ({
    ok: false,
    error: "invalid_grant",
    description,
  });
  if (!looksLikeCode(input.code)) return no("That is not an Asylon authorization code.");
  if (input.resource !== null && !isOurResource(input.resource, input.origin))
    return {
      ok: false,
      error: "invalid_target",
      description: `The resource is ${input.origin}/api/mcp/member.`,
    };
  const hash = hashCode(input.code);
  const found = await pg().begin(async (tx) => {
    const [row] = await tx<CodeRow[]>`
      select member_id, client_id, client_name, redirect_uri, code_challenge, scopes, days,
             token_name, expires_at < now() as expired, used_at, token_id
        from asylon.oauth_codes where code_hash = ${hash} for update`;
    if (!row) return { kind: "unknown" as const };
    if (row.used_at) {
      // A second use means the code leaked: end what the first use gave (RFC 6749 4.1.2).
      if (row.token_id)
        await tx`
          update asylon.access_tokens set revoked_at = now(), revoked_why = 'code_reused'
           where id = ${row.token_id} and revoked_at is null`;
      return { kind: "reused" as const, row };
    }
    if (row.expired) return { kind: "expired" as const };
    if (row.client_id !== input.clientId) return { kind: "mismatch" as const };
    if (input.redirectUri !== null && row.redirect_uri !== input.redirectUri)
      return { kind: "mismatch" as const };
    if (!pkceMatches(input.verifier, row.code_challenge)) return { kind: "pkce" as const };
    await tx`update asylon.oauth_codes set used_at = now() where code_hash = ${hash}`;
    return { kind: "fresh" as const, row };
  });
  switch (found.kind) {
    case "unknown":
      return no("That code is unknown.");
    case "reused":
      await audit({
        actor: (await emailOf(found.row.member_id)) ?? found.row.member_id,
        action: "oauth.code_reused",
        detail: { client: found.row.client_name, token: found.row.token_id },
      });
      return no("That code was already used, so the token it gave is revoked. Sign in again.");
    case "expired":
      return no(`That code has expired: it lasts ${CODE_TTL_SEC / 60} minutes. Sign in again.`);
    case "mismatch":
      return no("That code was given to another app or another redirect URI.");
    case "pkce":
      return no("The code_verifier does not match the code_challenge.");
  }
  const row = found.row;
  const email = await emailOf(row.member_id);
  if (email === undefined) return no("The member who approved this has no account any more.");
  const role = {
    steward: email !== null && (await isSteward(email)),
    admin: email !== null && isAdmin(email),
  };
  try {
    const made = await createToken(row.member_id, role, {
      name: row.token_name,
      scopes: row.scopes,
      days: row.days,
    });
    await pg()`update asylon.oauth_codes set token_id = ${made.row.id} where code_hash = ${hash}`;
    await audit({
      actor: email ?? row.member_id,
      action: "token.created",
      detail: {
        token: made.row.id,
        name: made.row.name,
        scopes: made.row.scopes,
        expires: made.row.expires_at,
        via: "oauth",
        returns_to: new URL(row.redirect_uri).host,
      },
    });
    return { ok: true, token: made.token, scopes: made.row.scopes, expiresAt: made.row.expires_at };
  } catch (e) {
    if (e instanceof TokenLimit) return no(e.message);
    throw e;
  }
}

/** Codes past their life by a day: the daily sweep deletes them. */
export async function sweepCodes(): Promise<number> {
  const rows = await pg()`
    delete from asylon.oauth_codes where expires_at < now() - interval '1 day'`;
  return rows.count;
}
