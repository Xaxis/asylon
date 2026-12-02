/**
 * The gate for the members portal. Public pages never pass through here (see `config.matcher`).
 *
 * - Without a live session, /members pages redirect to /signin and member APIs answer 401.
 * - A server action must come from this site's own origin, on top of Next's own check.
 * - Every portal page gets a strict content security policy with a fresh nonce: only scripts Next
 *   itself renders run, so text a member typed cannot execute.
 */
import { type NextRequest, NextResponse } from "next/server";
import { COOKIE, findSession } from "./server/auth/sessions";
import { sha256 } from "./server/crypto";

const OPEN: RegExp[] = [
  /^\/signin$/,
  /^\/api\/auth\/(code|verify|signout|oc)$/,
  /^\/api\/cron\//,
  /^\/api\/ledger(\/.*)?$/,
  /^\/api\/health$/,
  // Bearer tokens, not cookies: the route signs its callers in itself (app/api/mcp/route.ts).
  /^\/api\/mcp$/,
];

// Live sessions seen recently, so most requests skip the database. Short enough that an ended
// session dies within half a minute; pages and actions check again on their own.
const recent = new Map<string, { until: number; readOnly: boolean }>();
const FRESH_MS = 30_000;

/**
 * Whether the cookie is a live session, and whether it may only read: a session that began with
 * orangecheck while orangecheck cannot confirm it is still live (server/oc/ended.ts).
 */
async function live(token: string | undefined): Promise<{ readOnly: boolean } | undefined> {
  if (!token) return undefined;
  const key = sha256(token);
  const seen = recent.get(key);
  if (seen && seen.until > Date.now()) return seen;
  const found = await findSession(token);
  if (!found) {
    recent.delete(key);
    return undefined;
  }
  if (recent.size > 500) recent.clear();
  const entry = { until: Date.now() + FRESH_MS, readOnly: found.session.readOnly };
  recent.set(key, entry);
  return entry;
}

const READS = new Set(["GET", "HEAD", "OPTIONS"]);

/** `https` is false only when PUBLIC_ORIGIN is plain http (a production build checked locally). */
export function contentSecurityPolicy(nonce: string, dev: boolean, https = true): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https && !dev ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const ours = new Set([req.nextUrl.origin, process.env.PUBLIC_ORIGIN]);
  return !!origin && ours.has(origin) && req.headers.get("sec-fetch-site") !== "cross-site";
}

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (req.method === "POST" && req.headers.has("next-action") && !sameOrigin(req)) {
    return NextResponse.json(
      { error: "cross_site", message: "This has to come from Asylon itself." },
      { status: 403 },
    );
  }

  const open = OPEN.some((re) => re.test(pathname));
  const session = open ? undefined : await live(req.cookies.get(COOKIE)?.value);
  if (session?.readOnly && !READS.has(req.method)) {
    return NextResponse.json(
      {
        error: "revocations_unavailable",
        message:
          "orangecheck can't confirm your sign-in just now, so changes are paused. Try again in a few minutes.",
      },
      { status: 503, headers: { "cache-control": "no-store", "retry-after": "120" } },
    );
  }
  if (!open && !session) {
    const isPage =
      req.method === "GET" && !pathname.startsWith("/api/") && !req.headers.has("next-action");
    if (isPage) {
      const url = req.nextUrl.clone();
      url.pathname = "/signin";
      url.search = pathname === "/members" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
    return NextResponse.json(
      { error: "signed_out", message: "Sign in first." },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }

  if (pathname.startsWith("/api/")) return NextResponse.next();
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");
  const csp = contentSecurityPolicy(
    nonce,
    process.env.NODE_ENV === "development",
    !(process.env.PUBLIC_ORIGIN ?? "https:").startsWith("http:"),
  );
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("content-security-policy", csp);
  return res;
}

export const config = {
  matcher: ["/members/:path*", "/members", "/signin", "/api/:path*"],
};
