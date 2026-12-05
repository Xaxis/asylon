/**
 * OAuth 2.1 for Asylon's MCP server, the parts that need no database: how an app registers, what an
 * authorization request must hold, PKCE, and where the answer goes. An app such as claude.ai signs a
 * member in through the portal and gets an ordinary access token (lib/tokens.ts), so everything a
 * token is held to, its scopes capped by role on every use and its revocation, holds here too.
 *
 * Registration (RFC 7591) stores nothing: the client id carries the app's name and redirect URIs,
 * signed by the server, so an open endpoint never writes to the database. Only public clients, and
 * only PKCE with S256 (RFC 7636). Redirect URIs are https, or http to the member's own computer on
 * any port (RFC 8252 7.3). Server only (node:crypto), but free of "server-only" so tests import it.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { SCOPES, type Scope } from "./scopes.ts";

/** How long a code lives between the member's approval and the app's exchange of it. */
export const CODE_TTL_SEC = 300;
/** Ticked for the member when the app asks for nothing in particular. */
export const DEFAULT_SCOPES: readonly Scope[] = ["read", "mine"];
/** What an app's request may tick for the member. Steward and admin powers are ticked only by hand. */
export const PRETICK: readonly Scope[] = ["read", "mine", "propose"];
/** The scopes a client is told to ask for when it meets the members endpoint signed out. */
export const ASK_SCOPES = PRETICK.join(" ");

export const CLIENT_PREFIX = "asyc_";
export const CODE_PREFIX = "asyo_";
const CODE_RE = /^asyo_[A-Za-z0-9_-]{43}$/;
export const looksLikeCode = (c: string): boolean => CODE_RE.test(c);
export const hashCode = (c: string): string => createHash("sha256").update(c).digest("hex");

export const LIMITS = { name: 60, uris: 4, uri: 200, state: 1000 } as const;

// PKCE (RFC 7636 4.1 and 4.2): the verifier's characters and length, the challenge as S256 gives it.
const VERIFIER_RE = /^[A-Za-z0-9._~-]{43,128}$/;
const CHALLENGE_RE = /^[A-Za-z0-9_-]{43}$/;
export const looksLikeChallenge = (c: string): boolean => CHALLENGE_RE.test(c);

export function pkceMatches(verifier: string, challenge: string): boolean {
  if (!VERIFIER_RE.test(verifier) || !CHALLENGE_RE.test(challenge)) return false;
  return createHash("sha256").update(verifier).digest("base64url") === challenge;
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

function parseUrl(s: string): URL | null {
  try {
    return new URL(s);
  } catch {
    return null;
  }
}

const isLoopback = (u: URL) => u.protocol === "http:" && LOOPBACK.has(u.hostname);

/** Why a redirect URI cannot be registered, or null when it can. */
export function redirectProblem(uri: string): string | null {
  if (uri.length > LIMITS.uri) return `a redirect URI is at most ${LIMITS.uri} characters`;
  const u = parseUrl(uri);
  if (!u) return "a redirect URI must be a full URL";
  if (uri.includes("#")) return "a redirect URI has no fragment";
  if (u.username || u.password) return "a redirect URI carries no user name or password";
  if (u.protocol === "https:" || isLoopback(u)) return null;
  return "a redirect URI is https, or http to this computer (localhost, 127.0.0.1 or [::1])";
}

/**
 * Whether the redirect URI an app sends is one it registered: exactly, or for a loopback URI the
 * same but for its port, which a native app picks when it starts listening (RFC 8252 7.3).
 */
export function redirectMatches(registered: readonly string[], given: string): boolean {
  if (registered.includes(given)) return true;
  const g = parseUrl(given);
  if (!g || !isLoopback(g)) return false;
  return registered.some((r) => {
    const u = parseUrl(r);
    return (
      !!u &&
      isLoopback(u) &&
      u.hostname === g.hostname &&
      u.pathname === g.pathname &&
      u.search === g.search
    );
  });
}

export interface ClientMeta {
  /** The app's name for itself. Asylon cannot check it, and says so wherever it shows it. */
  name: string;
  redirectUris: string[];
  /** Seconds since 1970, when it registered. */
  issuedAt: number;
}

/** Printable text on one line: control characters dropped, runs of space made one. */
const oneLine = (s: string) =>
  s
    .replace(/\p{C}+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

export type Registration =
  | { ok: true; client: ClientMeta }
  | { ok: false; error: "invalid_redirect_uri" | "invalid_client_metadata"; description: string };

/** Reads a registration request (RFC 7591 2 and 3.1) into what the client id will carry. */
export function parseRegistration(body: unknown, now: Date): Registration {
  const bad = (description: string): Registration => ({
    ok: false,
    error: "invalid_client_metadata",
    description,
  });
  if (typeof body !== "object" || body === null || Array.isArray(body))
    return bad("Send the client's metadata as a JSON object.");
  const b = body as Record<string, unknown>;
  const uris = b.redirect_uris;
  if (!Array.isArray(uris) || uris.length < 1 || uris.length > LIMITS.uris)
    return {
      ok: false,
      error: "invalid_redirect_uri",
      description: `Give 1 to ${LIMITS.uris} redirect_uris.`,
    };
  for (const u of uris) {
    const why = typeof u === "string" ? redirectProblem(u) : "a redirect URI is a string";
    if (why) return { ok: false, error: "invalid_redirect_uri", description: `${why}.` };
  }
  const list = [...new Set(uris as string[])];
  for (const [field, need] of [
    ["grant_types", "authorization_code"],
    ["response_types", "code"],
  ] as const) {
    const v = b[field];
    if (v === undefined) continue;
    if (!Array.isArray(v) || !v.includes(need))
      return bad(`${field} must include ${need}: it is the only flow Asylon offers.`);
  }
  const named = typeof b.client_name === "string" ? oneLine(b.client_name) : "";
  const host = (parseUrl(list[0] as string) as URL).host;
  const name = (named || `An app at ${host}`).slice(0, LIMITS.name).trim();
  return {
    ok: true,
    client: { name, redirectUris: list, issuedAt: Math.floor(now.getTime() / 1000) },
  };
}

/** The client id: the app's registration as base64url JSON, then the server's MAC of it. */
export function encodeClient(c: ClientMeta, mac: (payload: string) => string): string {
  const payload = Buffer.from(
    JSON.stringify({ n: c.name, r: c.redirectUris, t: c.issuedAt }),
  ).toString("base64url");
  return `${CLIENT_PREFIX}${payload}.${mac(payload)}`;
}

/** The registration a client id carries, or null when it is malformed or not signed by us. */
export function decodeClient(id: string, mac: (payload: string) => string): ClientMeta | null {
  const m = /^asyc_([A-Za-z0-9_-]{1,3000})\.([A-Za-z0-9_-]{43})$/.exec(id);
  if (!m) return null;
  const [, payload, sig] = m as unknown as [string, string, string];
  const want = Buffer.from(mac(payload));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const j = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as unknown;
    if (typeof j !== "object" || j === null) return null;
    const { n, r, t } = j as { n: unknown; r: unknown; t: unknown };
    if (typeof n !== "string" || !n || n.length > LIMITS.name) return null;
    if (!Array.isArray(r) || r.length < 1 || r.length > LIMITS.uris) return null;
    if (!r.every((u) => typeof u === "string" && redirectProblem(u) === null)) return null;
    if (typeof t !== "number" || !Number.isInteger(t)) return null;
    return { name: n, redirectUris: r as string[], issuedAt: t };
  } catch {
    return null;
  }
}

/**
 * Whether a resource indicator (RFC 8707) names this site's MCP server: either endpoint, or the site
 * itself, which the root's protected resource metadata names.
 */
export function isOurResource(resource: string, origin: string): boolean {
  const u = parseUrl(resource);
  return (
    !!u &&
    !u.hash &&
    !u.search &&
    u.origin === new URL(origin).origin &&
    /^\/(api\/mcp(\/member)?\/?)?$/.test(u.pathname)
  );
}

export interface AuthRequest {
  clientId: string;
  client: ClientMeta;
  redirectUri: string;
  state: string | null;
  challenge: string;
  /** The scopes it asked for that Asylon has, in Asylon's order; unknown ones are dropped. */
  asked: Scope[];
  resource: string | null;
}

export type Authorize =
  | { ok: true; req: AuthRequest }
  /** Shown to the member, never sent on: the app or where it returns cannot be trusted. */
  | { ok: false; show: string }
  /**
   * The error for the app at its registered redirect URI (RFC 6749 4.1.2.1). Shown to the member with
   * a link to it, never followed on its own: anyone can register any https address (RFC 9700 4.11.2).
   */
  | { ok: false; redirect: string };

/** Where an answer to the app goes: its redirect URI with these added, and always the issuer. */
export function answer(
  redirectUri: string,
  params: Record<string, string | null>,
  origin: string,
): string {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v !== null) u.searchParams.set(k, v);
  // RFC 9207: the issuer, so an app talking to several servers knows whose answer this is.
  u.searchParams.set("iss", origin);
  return u.toString();
}

/** Reads an authorization request (RFC 6749 4.1.1 with PKCE and RFC 8707). */
export function parseAuthorize(
  q: Record<string, string | undefined>,
  clientOf: (id: string) => ClientMeta | null,
  origin: string,
): Authorize {
  const clientId = q.client_id ?? "";
  const client = clientOf(clientId);
  if (!client)
    return {
      ok: false,
      show: "This app is not registered with Asylon, or its registration was altered. Start again from the app.",
    };
  const given = q.redirect_uri;
  const redirectUri =
    given === undefined
      ? client.redirectUris.length === 1
        ? client.redirectUris[0]
        : undefined
      : redirectMatches(client.redirectUris, given)
        ? given
        : undefined;
  if (!redirectUri)
    return {
      ok: false,
      show: "The address this request would return to is not one the app registered, so Asylon will not send you there.",
    };
  const state = q.state ?? null;
  const fail = (error: string, description: string): Authorize => ({
    ok: false,
    redirect: answer(
      redirectUri,
      {
        error,
        error_description: description,
        state: state && state.length <= LIMITS.state ? state : null,
      },
      origin,
    ),
  });
  if (state !== null && state.length > LIMITS.state)
    return fail("invalid_request", `state is at most ${LIMITS.state} characters.`);
  if (q.response_type !== "code")
    return fail("unsupported_response_type", "Asylon offers the authorization code flow only.");
  if (q.code_challenge_method !== "S256" || !looksLikeChallenge(q.code_challenge ?? ""))
    return fail("invalid_request", "PKCE with code_challenge_method S256 is required.");
  const resource = q.resource ?? null;
  if (resource !== null && !isOurResource(resource, origin))
    return fail("invalid_target", `The resource is ${origin}/api/mcp/member.`);
  const words = new Set((q.scope ?? "").split(" ").filter(Boolean));
  return {
    ok: true,
    req: {
      clientId,
      client,
      redirectUri,
      state,
      challenge: q.code_challenge as string,
      asked: SCOPES.filter((s) => words.has(s)),
      resource,
    },
  };
}

/**
 * The client id an app sends as HTTP Basic's user name (RFC 6749 2.3.1, form-encoded), with any
 * password: Asylon issues no secrets, and PKCE proves the code is the app's. Null without the header,
 * false when it is not Basic with a client id.
 */
export function basicClient(header: string | null): string | null | false {
  if (header === null) return null;
  const m = /^Basic +([A-Za-z0-9+/]+={0,2})$/i.exec(header.trim());
  if (!m) return false;
  const plain = Buffer.from(m[1] as string, "base64").toString("utf8");
  const colon = plain.indexOf(":");
  if (colon < 1) return false;
  try {
    return decodeURIComponent(plain.slice(0, colon).replace(/\+/g, " "));
  } catch {
    return false;
  }
}

/** The scopes ticked for the member at first: what the app asked that may be pre-ticked. */
export function preticked(asked: readonly Scope[], allowed: readonly Scope[]): Scope[] {
  const want = asked.length ? asked : DEFAULT_SCOPES;
  const ticked = want.filter((s) => PRETICK.includes(s) && allowed.includes(s));
  return ticked.length ? ticked : DEFAULT_SCOPES.filter((s) => allowed.includes(s));
}

/** The token's name as the member first sees it: the app's name and where it returns. */
export function tokenNameFor(client: ClientMeta, redirectUri: string): string {
  const host = new URL(redirectUri).host;
  const tail = ` (${host})`;
  if (tail.length >= LIMITS.name) return client.name.slice(0, LIMITS.name);
  return `${client.name.slice(0, LIMITS.name - tail.length).trim()}${tail}`;
}
