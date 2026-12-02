// OC Connect over its documented HTTP API (ochk.io/docs/connect), shaped like @orangecheck/me-client's
// connectProvision and connectDelete so this file can be swapped for them once they take an
// `origin` (me-client 0.66.0 always calls https://ochk.io, which leaves no way to reach the test
// stack). Same rules as me-client: the key goes only to one of the two allowed hosts and never
// follows a redirect; an outage, a timeout or an answer of the wrong shape is a result, never a
// throw; only a caller's mistake throws, before anything is sent.
//
// Plain Node runs this file too (its test, the backfill script), so it has no "server-only" and no
// path aliases.

import { LIVE_ORIGIN, type OcOrigin, TEST_ORIGIN } from "./config.ts";

export interface ConnectOptions {
  apiKey: string;
  /** The member's opaque id: the only thing about them Connect is sent. */
  userId: string;
  origin: OcOrigin;
  timeoutMs?: number;
}

export type ProvisionRefusal =
  | "account_deleted"
  | "daily_limit"
  | "rate_limited"
  | "invalid_api_key"
  | "app_suspended"
  | "bad_request"
  | "unavailable";
export type DeleteRefusal =
  | "unknown_user"
  | "holds_earnings"
  | "not_deletable"
  | "rate_limited"
  | "invalid_api_key"
  | "bad_request"
  | "unavailable";

export interface Refused<R extends string> {
  ok: false;
  reason: R;
  status: number;
}
export type ProvisionResult =
  | { ok: true; did_oc: string; is_new: boolean }
  | Refused<ProvisionRefusal>;
export type DeleteResult =
  | { ok: true; result: "deleted" | "detached" | "already_deleted" }
  | Refused<DeleteRefusal>;

const DEFAULT_TIMEOUT_MS = 5000;
const MAX_TIMEOUT_MS = 30_000;
const DID_OC = /^did:oc:[0-9a-f]{32}$/;

const PROVISION_REASONS = new Set<ProvisionRefusal>([
  "account_deleted",
  "daily_limit",
  "rate_limited",
  "invalid_api_key",
  "app_suspended",
  "bad_request",
]);
const DELETE_REASONS = new Set<DeleteRefusal>([
  "unknown_user",
  "holds_earnings",
  "not_deletable",
  "rate_limited",
  "invalid_api_key",
  "bad_request",
]);
const DELETE_RESULTS = new Set(["deleted", "detached", "already_deleted"]);

function fail(message: string): never {
  throw new TypeError(`orangecheck connect: ${message}`);
}

function checked(o: ConnectOptions): Required<ConnectOptions> {
  if (o.origin !== LIVE_ORIGIN && o.origin !== TEST_ORIGIN) {
    fail(`origin must be ${LIVE_ORIGIN} or ${TEST_ORIGIN}`);
  }
  if (typeof o.apiKey !== "string" || o.apiKey.trim() === "") fail("apiKey is required");
  if (typeof o.userId !== "string" || o.userId.length < 1 || o.userId.length > 256) {
    fail("userId must be 1 to 256 characters");
  }
  const t = o.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!(typeof t === "number" && t > 0 && t <= MAX_TIMEOUT_MS)) {
    fail(`timeoutMs must be above 0 and at most ${String(MAX_TIMEOUT_MS)}`);
  }
  return { ...o, timeoutMs: t };
}

type Answer = { status: number; body: Record<string, unknown> | null };

async function post(o: Required<ConnectOptions>, path: string): Promise<Answer> {
  try {
    const res = await fetch(`${o.origin}${path}`, {
      method: "POST",
      // These endpoints never redirect, so a redirect is an error: the key goes nowhere else.
      redirect: "error",
      headers: { "content-type": "application/json", authorization: `Bearer ${o.apiKey}` },
      body: JSON.stringify({ user_id: o.userId }),
      signal: AbortSignal.timeout(o.timeoutMs),
    });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    const isObject = body !== null && typeof body === "object" && !Array.isArray(body);
    return { status: res.status, body: isObject ? (body as Record<string, unknown>) : null };
  } catch {
    return { status: 0, body: null };
  }
}

function refused<R extends string>(a: Answer, known: Set<R>): Refused<R | "unavailable"> {
  const raw = a.body?.reason;
  const said = raw === "missing_api_key" ? "invalid_api_key" : raw;
  const reason = typeof said === "string" && known.has(said as R) ? (said as R) : "unavailable";
  return { ok: false, reason, status: a.status };
}

/** Makes (or finds again: it is idempotent per user id) the member's orangecheck identity. */
export async function connectProvision(options: ConnectOptions): Promise<ProvisionResult> {
  const o = checked(options);
  const a = await post(o, "/api/connect/provision");
  if (a.status !== 200) return refused(a, PROVISION_REASONS);
  const b = a.body;
  return b?.ok === true &&
    typeof b.did_oc === "string" &&
    DID_OC.test(b.did_oc) &&
    typeof b.is_new === "boolean"
    ? { ok: true, did_oc: b.did_oc, is_new: b.is_new }
    : { ok: false, reason: "unavailable", status: 200 };
}

/** Deletes the member's Connect account, or detaches it when the person has claimed it. */
export async function connectDelete(options: ConnectOptions): Promise<DeleteResult> {
  const o = checked(options);
  const a = await post(o, "/api/connect/delete");
  if (a.status !== 200) return refused(a, DELETE_REASONS);
  const b = a.body;
  return b?.ok === true && typeof b.result === "string" && DELETE_RESULTS.has(b.result)
    ? { ok: true, result: b.result as "deleted" | "detached" | "already_deleted" }
    : { ok: false, reason: "unavailable", status: 200 };
}
