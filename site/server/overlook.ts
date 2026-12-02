// Tells Overlook (overlook.technology, the founder's own monitor) that something happened in the
// portal: an account was made, or an application was sent. Never who. An event carries its type,
// its time and an id, and nothing else: no user, no summary, no props. The id is an HMAC of the
// record's own id, so the same record always gives the same id and a resend is stored once, while
// the id names no one: Overlook never sees a member's or an application's id, and one member's two
// events share nothing.
//
// The wire protocol is Overlook's (its docs/using-the-client.md, section 7): a POST signed with
// the key's secret. Callers run tell() after the response (next/server's after()), so a slow or
// broken Overlook can neither delay nor fail what the member did.
//
// Plain Node runs this file too (its test), so it has no "server-only" and no path aliases.

export const INGEST = "https://overlook.technology/api/ingest";

/**
 * The only two things the portal tells Overlook. `user.signup` is Overlook's own type for a new
 * account, which it adds to the project's daily sign-ups.
 */
export type EventType = "user.signup" | "application.submitted";

/** What happened, and the record it happened to (a member's or an application's id). */
export interface PortalEvent {
  type: EventType;
  ref: string;
}

/** An ingest key, `ov_<id>.<secret>`: the id names the key, the secret signs. */
export interface Key {
  id: string;
  secret: string;
}

const KEY = /^ov_([a-z0-9]{12})\.(\S+)$/;

/**
 * The ingest key, on the production deployment only. A dev server, which reads the same .env, or a
 * preview that a drive signs up on must never count as a real member or application.
 */
export function overlookKey(env: Record<string, string | undefined>): Key | undefined {
  if (env.VERCEL_ENV !== "production") return undefined;
  const m = KEY.exec(env.OVERLOOK_KEY?.trim() ?? "");
  return m?.[1] && m[2] ? { id: m[1], secret: m[2] } : undefined;
}

const utf8 = new TextEncoder();

async function hmacHex(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    utf8.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, utf8.encode(text)));
  return Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** `v1=<hex HMAC-SHA256(secret, "<timestamp>.<raw body>")>`, the secret as UTF-8 text. */
export async function signature(secret: string, timestamp: string, body: string): Promise<string> {
  return `v1=${await hmacHex(secret, `${timestamp}.${body}`)}`;
}

/** The same record always gives the same id; the id alone gives back neither record nor person. */
export async function eventId(secret: string, e: PortalEvent): Promise<string> {
  return `${e.type}:${(await hmacHex(secret, `asylon.event:${e.type}:${e.ref}`)).slice(0, 32)}`;
}

interface Deps {
  fetch?: typeof fetch;
  timeoutMs?: number;
  log?: (message: string) => void;
  now?: () => number;
}

/** One signed POST of a raw JSON body to the ingest. Throws on a network error or the timeout. */
export async function post(
  key: Key,
  body: string,
  { fetch: send = fetch, timeoutMs = 3000, now = Date.now }: Deps = {},
): Promise<Response> {
  const timestamp = String(now());
  return send(INGEST, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-overlook-key": key.id,
      "x-overlook-timestamp": timestamp,
      "x-overlook-signature": await signature(key.secret, timestamp, body),
    },
    body,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

/**
 * Sends one event. It never throws and gives up after `timeoutMs`. A failure is logged by its
 * status or kind alone, never with the key, the body or the record.
 */
export async function tell(
  key: Key | undefined,
  event: PortalEvent,
  deps: Deps = {},
): Promise<"sent" | "skipped" | "failed"> {
  if (!key) return "skipped";
  const { log = console.warn, now = Date.now } = deps;
  try {
    const at = new Date(now()).toISOString();
    const body = JSON.stringify({
      events: [{ id: await eventId(key.secret, event), type: event.type, at }],
    });
    const res = await post(key, body, deps);
    if (!res.ok) {
      log(`overlook event answered ${res.status}`);
      return "failed";
    }
    const answer = (await res.json().catch(() => null)) as { rejected?: unknown } | null;
    if (typeof answer?.rejected === "number" && answer.rejected > 0) {
      log(`overlook event answered ${res.status} and rejected it`);
      return "failed";
    }
    return "sent";
  } catch (e) {
    const err = e as { name?: unknown; cause?: { code?: unknown } };
    const code = typeof err.cause?.code === "string" ? ` (${err.cause.code})` : "";
    log(`overlook event failed: ${typeof err.name === "string" ? err.name : "Error"}${code}`);
    return "failed";
  }
}
