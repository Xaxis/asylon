/**
 * Who is calling /api/mcp: no one (the public read tools), or a member through one of their access
 * tokens, with the scopes that token holds as capped by the member's role today.
 */
import "server-only";
import type { Scope } from "@/lib/scopes";
import { readBearer } from "@/lib/tokens";
import { findToken, type TokenCaller } from "../tokens";

export interface Caller {
  token: TokenCaller | null;
  /** Empty when signed out: only the public tools. */
  scopes: Scope[];
  /** This site's origin, for the links answers give. */
  origin: string;
}

export type Authenticated = { ok: true; caller: Caller } | { ok: false; message: string };

/**
 * Reads the Authorization header. No header is a signed-out caller; a header that names no live
 * token is refused outright rather than served as signed out, so a client knows its token failed.
 */
export async function authenticate(req: Request, origin: string): Promise<Authenticated> {
  const b = readBearer(req.headers.get("authorization"));
  if (b.kind === "none") return { ok: true, caller: { token: null, scopes: [], origin } };
  if (b.kind === "malformed") return { ok: false, message: b.reason };
  const token = await findToken(b.token);
  if (!token)
    return {
      ok: false,
      message:
        "That token is unknown, revoked or expired. Sign in again from your app, or make a new token on your Account page.",
    };
  return { ok: true, caller: { token, scopes: token.scopes, origin } };
}
