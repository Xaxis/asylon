// Every member gets an orangecheck identity through OC Connect as soon as their account is made
// (or, if that try failed, at their next sign-in or the daily job, whichever comes first), keyed by the member's opaque id and nothing else: no email, so orangecheck learns nothing about
// who they are, and no consent flag, so the account can hold no money. It stays with orangecheck
// until the member claims it at ochk.app.
//
// - Provisioning never holds up or fails a sign-in: it runs after the response, never throws, and
//   a failure is logged by its kind and retried by the daily job.
// - It is idempotent: a member who has a did:oc is never sent again, and Connect answers the same
//   did:oc for the same id anyway.
// - A member who signed in with their own orangecheck is never provisioned (two accounts).
// - After Connect deletes a member's account it answers account_deleted. That member is then never
//   provisioned again; only their own request, sent with consent, could make one.
// - Erasing a member queues their Connect account for deletion (a trigger, migration 0010), which
//   is sent at once and retried daily until Connect confirms.
//
// Plain Node runs this file too (its test, the backfill script), so it has no "server-only" and no
// path aliases.

import type { Sql } from "../sql.ts";
import type { Connect } from "./config.ts";
import { connectDelete, connectProvision } from "./connect.ts";

export interface MemberOc {
  did_oc: string | null;
  oc_refused_at: Date | null;
}

/** Where provisioning reads and writes, so the rules here can be tested without a database. */
export interface OcStore {
  /** The member's orangecheck state, or undefined when there is no such member. */
  find(memberId: string): Promise<MemberOc | undefined>;
  /** Marks an attempt, before the request leaves. */
  tried(memberId: string): Promise<void>;
  /** Stores a Connect did:oc. "gone" when the member was erased meanwhile. */
  saved(memberId: string, didOc: string): Promise<"saved" | "gone">;
  /** Connect answered account_deleted: never again without the member's consent. */
  refused(memberId: string): Promise<void>;
  /** Members still without an identity, oldest first. */
  pending(limit: number): Promise<string[]>;
  queueDeletion(userId: string): Promise<void>;
  queued(limit: number): Promise<string[]>;
  /** Connect is done with this id: the queue forgets it. */
  forgotten(userId: string): Promise<void>;
  deleteFailed(userId: string, reason: string): Promise<void>;
}

export interface OcDeps {
  connect: Connect | null;
  store: OcStore;
  log?: (line: string) => void;
  timeoutMs?: number;
}

export type ProvisionOutcome =
  | "off"
  | "skipped"
  | "provisioned"
  | "existing"
  | "refused"
  | "failed";
export type DeleteOutcome = "off" | "deleted" | "dropped" | "failed";

const warn = (line: string) => console.warn(line);

/** The name of what went wrong, never its message: a message could quote a request. */
const kindOf = (e: unknown): string =>
  e instanceof Error ? e.name : typeof e === "string" ? "error" : "unknown";

/** Makes the member's orangecheck identity, or finds it again. Never throws. */
export async function provisionMember(memberId: string, deps: OcDeps): Promise<ProvisionOutcome> {
  const { connect, store, log = warn } = deps;
  if (!connect) return "off";
  try {
    const m = await store.find(memberId);
    // Gone, already holding a did:oc (from Connect, or their own sign-in), or deleted on Connect.
    if (!m || m.did_oc || m.oc_refused_at) return "skipped";
    await store.tried(memberId);
    const r = await connectProvision({
      apiKey: connect.key,
      userId: memberId,
      origin: connect.origin,
      ...(deps.timeoutMs ? { timeoutMs: deps.timeoutMs } : {}),
    });
    if (r.ok) {
      if ((await store.saved(memberId, r.did_oc)) === "gone") await store.queueDeletion(memberId);
      return r.is_new ? "provisioned" : "existing";
    }
    if (r.reason === "account_deleted") {
      await store.refused(memberId);
      log(`orangecheck: ${memberId} was deleted on Connect; not provisioned again`);
      return "refused";
    }
    log(`orangecheck: provisioning ${memberId} answered ${r.reason} (${String(r.status)})`);
    return "failed";
  } catch (e) {
    log(`orangecheck: provisioning ${memberId} failed: ${kindOf(e)}`);
    return "failed";
  }
}

/**
 * Starts provisioning a new member without waiting for it. `schedule` is Next's `after`, so the
 * sign-in answers first and orangecheck can neither slow it down nor fail it.
 */
export function provisionLater(
  memberId: string,
  schedule: (task: () => Promise<unknown>) => void,
  deps: OcDeps,
): void {
  if (!deps.connect) return;
  try {
    schedule(() => provisionMember(memberId, deps));
  } catch (e) {
    (deps.log ?? warn)(`orangecheck: provisioning ${memberId} not scheduled: ${kindOf(e)}`);
  }
}

// Connect's answers that end a deletion (ochk.io/docs/connect): done, claimed by the person
// (detached, theirs now), never made, or one this app cannot delete. Anything else is retried.
const FINAL = new Set(["unknown_user", "holds_earnings", "not_deletable"]);

/** Deletes a queued member's Connect account. Never throws. */
export async function forgetMember(userId: string, deps: OcDeps): Promise<DeleteOutcome> {
  const { connect, store, log = warn } = deps;
  if (!connect) return "off";
  try {
    const r = await connectDelete({
      apiKey: connect.key,
      userId,
      origin: connect.origin,
      ...(deps.timeoutMs ? { timeoutMs: deps.timeoutMs } : {}),
    });
    if (r.ok) {
      await store.forgotten(userId);
      return "deleted";
    }
    if (FINAL.has(r.reason)) {
      await store.forgotten(userId);
      if (r.reason !== "unknown_user") log(`orangecheck: ${userId} cannot be deleted: ${r.reason}`);
      return "dropped";
    }
    await store.deleteFailed(userId, r.reason);
    log(
      `orangecheck: deleting ${userId} answered ${r.reason} (${String(r.status)}); kept to retry`,
    );
    return "failed";
  } catch (e) {
    log(`orangecheck: deleting ${userId} failed: ${kindOf(e)}`);
    return "failed";
  }
}

export interface Sweep {
  provisioned: number;
  existing: number;
  refused: number;
  failed: number;
  deleted: number;
  delete_failed: number;
}

/**
 * The daily job's part, and the backfill's: provisions members still without an identity and
 * sends the queued deletions. A failure stops the run (an outage, a bad key or the day's limit
 * would only repeat); tomorrow's picks up where it stopped. `budgetMs` bounds the whole run.
 */
export async function sweepOc(
  deps: OcDeps,
  { limit = 200, budgetMs = Number.POSITIVE_INFINITY } = {},
): Promise<Sweep | "off"> {
  if (!deps.connect) return "off";
  const out: Sweep = {
    provisioned: 0,
    existing: 0,
    refused: 0,
    failed: 0,
    deleted: 0,
    delete_failed: 0,
  };
  const started = Date.now();
  const inTime = () => Date.now() - started < budgetMs;
  for (const id of await deps.store.queued(limit)) {
    if (!inTime()) break;
    const r = await forgetMember(id, deps);
    if (r === "failed") {
      out.delete_failed++;
      break;
    }
    if (r === "deleted" || r === "dropped") out.deleted++;
  }
  for (const id of await deps.store.pending(limit)) {
    if (!inTime()) break;
    const r = await provisionMember(id, deps);
    if (r === "provisioned" || r === "existing" || r === "refused" || r === "failed") out[r]++;
    if (r === "failed") break;
  }
  return out;
}

/** The store over the database. */
export function pgStore(sql: Sql): OcStore {
  return {
    async find(memberId) {
      const [m] = await sql<MemberOc[]>`
        select did_oc, oc_refused_at from asylon.members where id = ${memberId}`;
      return m;
    },
    async tried(memberId) {
      await sql`update asylon.members set oc_tried_at = now() where id = ${memberId}`;
    },
    async saved(memberId, didOc) {
      const r = await sql`
        update asylon.members set did_oc = ${didOc}, did_oc_from = 'connect'
         where id = ${memberId} and (did_oc is null or did_oc = ${didOc})`;
      if (r.count > 0) return "saved";
      const [m] = await sql<{ id: string }[]>`select id from asylon.members where id = ${memberId}`;
      if (m) throw new Error("The member already holds another did:oc.");
      return "gone";
    },
    async refused(memberId) {
      await sql`update asylon.members set oc_refused_at = now() where id = ${memberId}`;
    },
    async pending(limit) {
      const rows = await sql<{ id: string }[]>`
        select id from asylon.members
         where did_oc is null and oc_refused_at is null
         order by created_at limit ${limit}`;
      return rows.map((r) => r.id);
    },
    async queueDeletion(userId) {
      await sql`insert into asylon.oc_deletions (user_id) values (${userId})
                on conflict (user_id) do nothing`;
    },
    async queued(limit) {
      const rows = await sql<{ user_id: string }[]>`
        select user_id from asylon.oc_deletions order by queued_at limit ${limit}`;
      return rows.map((r) => r.user_id);
    },
    async forgotten(userId) {
      await sql`delete from asylon.oc_deletions where user_id = ${userId}`;
    },
    async deleteFailed(userId, reason) {
      await sql`update asylon.oc_deletions set tries = tries + 1, last_reason = ${reason}
                 where user_id = ${userId}`;
    },
  };
}
