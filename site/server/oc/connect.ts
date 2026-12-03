// OC Connect through @orangecheck/me-client (0.67.0 takes an `origin`, so the test stack is reachable
// too). The package keeps the rules: the key goes only to one of the two allowed hosts and never
// follows a redirect; an outage, a timeout or an answer of the wrong shape is a result, never a
// throw; only a caller's mistake throws, before anything is sent.
//
// This layer keeps Asylon's own promise on top: Connect is sent the member's opaque id and nothing
// else about them. The package would also take an email, whether it was verified, and consent; only
// the four fields below are ever passed on, whatever a caller hands in. The origin is required, so
// nothing reaches the live stack by default.
//
// Plain Node runs this file too (its test, the backfill script), so it has no "server-only" and no
// path aliases.

import {
  connectDelete as packageDelete,
  connectProvision as packageProvision,
} from "@orangecheck/me-client/server";
import type { OcOrigin } from "./config.ts";

export interface ConnectOptions {
  apiKey: string;
  /** The member's opaque id: the only thing about them Connect is sent. */
  userId: string;
  origin: OcOrigin;
  timeoutMs?: number;
}

const only = (o: ConnectOptions) => ({
  apiKey: o.apiKey,
  userId: o.userId,
  origin: o.origin,
  timeoutMs: o.timeoutMs,
});

// The package throws a caller's mistake synchronously; async turns it into a rejection, so a caller
// that only awaits or .catch()es the promise still sees it.

/** Makes (or finds again: it is idempotent per user id) the member's orangecheck identity. */
export const connectProvision = async (o: ConnectOptions) => packageProvision(only(o));

/** Deletes the member's Connect account, or detaches it when the person has claimed it. */
export const connectDelete = async (o: ConnectOptions) => packageDelete(only(o));
