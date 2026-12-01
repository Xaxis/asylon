/**
 * Personal access tokens, the parts that need no database: the token's form, its hash and its
 * lifetime. A token is `asy_` and 32 random bytes in base64url; only its SHA-256 is stored, so the
 * table never holds a working token. Server only (node:crypto), but free of "server-only" so the
 * tests can import it.
 */
import { createHash, randomBytes } from "node:crypto";

export const TOKEN_PREFIX = "asy_";
const TOKEN_RE = /^asy_[A-Za-z0-9_-]{43}$/;

export const DEFAULT_DAYS = 90;
export const MAX_DAYS = 365;
/** The lifetimes the Account page offers. */
export const DAY_CHOICES = [7, 30, 90, 180, 365] as const;

export function newToken(): string {
  return `${TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`;
}

export const looksLikeToken = (t: string): boolean => TOKEN_RE.test(t);

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** When a token made now ends: `days` whole days, 90 by default, at most a year. */
export function expiryFor(days: number | undefined, now = new Date()): Date {
  const d = days === undefined ? DEFAULT_DAYS : Math.trunc(days);
  if (!Number.isFinite(d) || d < 1 || d > MAX_DAYS)
    throw new RangeError(`a token lasts 1 to ${MAX_DAYS} days, not ${String(days)}`);
  return new Date(now.getTime() + d * 86_400_000);
}

/** Whether a token may still be used: not revoked, and not yet expired. */
export function isLive(
  t: { expires_at: Date; revoked_at: Date | null },
  now = new Date(),
): boolean {
  return t.revoked_at === null && t.expires_at.getTime() > now.getTime();
}

export type Bearer =
  | { kind: "none" }
  | { kind: "token"; token: string }
  | { kind: "malformed"; reason: string };

/** Reads an Authorization header: no header, a well-formed Asylon token, or something else. */
export function readBearer(header: string | null): Bearer {
  if (header === null || header.trim() === "") return { kind: "none" };
  const m = /^Bearer\s+(\S+)\s*$/i.exec(header);
  if (!m?.[1]) return { kind: "malformed", reason: "Send Authorization: Bearer asy_..." };
  if (!looksLikeToken(m[1]))
    return { kind: "malformed", reason: "That is not an Asylon access token." };
  return { kind: "token", token: m[1] };
}
