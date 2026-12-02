// Provisioning every member an orangecheck identity (site/server/oc/provision.ts), with fetch
// replaced at the boundary and an in-memory store: only the member id is ever sent, a member is
// provisioned once, never after Connect deleted them and never when they signed in with their own
// orangecheck; it never throws, a new member's sign-in never waits on it, and erasure deletes.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { TEST_ORIGIN } from "../server/oc/config.ts";
import {
  forgetMember,
  type MemberOc,
  type OcDeps,
  type OcStore,
  provisionLater,
  provisionMember,
  sweepOc,
} from "../server/oc/provision.ts";

const KEY = "occk_test_fake_key_1111111111111111";
const connect = { key: KEY, origin: TEST_ORIGIN } as const;
const did = (n: number) => `did:oc:${n.toString(16).padStart(32, "0")}`;
const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
});

/** A database of members by id, with the deletion queue, as pgStore keeps them. */
function memory(members: Record<string, Partial<MemberOc> & { email?: string | null }>) {
  const rows = new Map(
    Object.entries(members).map(([id, m]) => [
      id,
      { did_oc: null, oc_refused_at: null, tried: 0, ...m } as MemberOc & {
        tried: number;
        email?: string | null;
      },
    ]),
  );
  const queue = new Map<string, string | null>();
  const store: OcStore = {
    async find(id) {
      const m = rows.get(id);
      return m ? { did_oc: m.did_oc, oc_refused_at: m.oc_refused_at } : undefined;
    },
    async tried(id) {
      const m = rows.get(id);
      if (m) m.tried++;
    },
    async saved(id, d) {
      const m = rows.get(id);
      if (!m) return "gone";
      m.did_oc = d;
      return "saved";
    },
    async refused(id) {
      const m = rows.get(id);
      if (m) m.oc_refused_at = new Date();
    },
    async pending(limit) {
      return [...rows]
        .filter(([, m]) => !m.did_oc && !m.oc_refused_at)
        .map(([id]) => id)
        .slice(0, limit);
    },
    async queueDeletion(id) {
      if (!queue.has(id)) queue.set(id, null);
    },
    async queued(limit) {
      return [...queue.keys()].slice(0, limit);
    },
    async forgotten(id) {
      queue.delete(id);
    },
    async deleteFailed(id, reason) {
      queue.set(id, reason);
    },
  };
  return { rows, queue, store };
}

type Call = { url: string; body: Record<string, unknown>; auth: string | null };

/** Connect as a fake: provisions a did per user id, deletes, and remembers deletions (410). */
function fakeConnect(over: Partial<{ status: number; body: unknown }> = {}) {
  const calls: Call[] = [];
  const accounts = new Map<string, string>();
  const deleted = new Set<string>();
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    calls.push({ url: String(url), body, auth: new Headers(init?.headers).get("authorization") });
    if (over.status) return Response.json(over.body ?? {}, { status: over.status });
    const id = String(body.user_id);
    if (String(url).endsWith("/delete")) {
      if (!accounts.has(id))
        return Response.json({ ok: false, reason: "unknown_user" }, { status: 404 });
      accounts.delete(id);
      deleted.add(id);
      return Response.json({ ok: true, result: "deleted" });
    }
    if (deleted.has(id) && body.consent !== true)
      return Response.json({ ok: false, reason: "account_deleted" }, { status: 410 });
    const is_new = !accounts.has(id);
    if (is_new) accounts.set(id, did(accounts.size + deleted.size + 1));
    return Response.json({ ok: true, did_oc: accounts.get(id), is_new });
  }) as typeof fetch;
  return { calls, accounts };
}

const quiet =
  (logs: string[] = []) =>
  (line: string) =>
    void logs.push(line);

test("a new member is sent to Connect by their id alone, and their did:oc is stored", async () => {
  const { rows, store } = memory({ m_one: { email: "someone@example.com" } });
  const { calls } = fakeConnect();
  assert.equal(await provisionMember("m_one", { connect, store, log: quiet() }), "provisioned");
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.url, `${TEST_ORIGIN}/api/connect/provision`);
  assert.equal(calls[0]?.auth, `Bearer ${KEY}`);
  // The member has an email address; Connect never sees it, nor consent.
  assert.deepEqual(calls[0]?.body, { user_id: "m_one" });
  assert.equal(rows.get("m_one")?.did_oc, did(1));
  assert.equal(rows.get("m_one")?.tried, 1, "the attempt is marked before it is sent");
});

test("provisioning is idempotent: a member with a did:oc is never sent again", async () => {
  const { store } = memory({ m_one: {} });
  const { calls } = fakeConnect();
  const deps: OcDeps = { connect, store, log: quiet() };
  assert.equal(await provisionMember("m_one", deps), "provisioned");
  assert.equal(await provisionMember("m_one", deps), "skipped");
  assert.equal(await sweepOc(deps).then((s) => s !== "off" && s.provisioned), 0);
  assert.equal(calls.length, 1);
});

test("a member who signed in with their own orangecheck is never provisioned", async () => {
  const { store } = memory({ m_own: { did_oc: did(99), email: null } });
  const { calls } = fakeConnect();
  assert.equal(await provisionMember("m_own", { connect, store }), "skipped");
  assert.deepEqual(await store.pending(10), []);
  assert.equal(calls.length, 0);
});

test("with no Connect key nothing is sent, scheduled or swept", async () => {
  const { store } = memory({ m_one: {} });
  const { calls } = fakeConnect();
  const scheduled: unknown[] = [];
  provisionLater("m_one", (t) => scheduled.push(t), { connect: null, store });
  assert.equal(await provisionMember("m_one", { connect: null, store }), "off");
  assert.equal(await forgetMember("m_one", { connect: null, store }), "off");
  assert.equal(await sweepOc({ connect: null, store }), "off");
  assert.equal(scheduled.length, 0);
  assert.equal(calls.length, 0);
});

test("a new member's sign-in never waits on provisioning, which runs after it", async () => {
  const { rows, store } = memory({ m_new: {} });
  let started = 0;
  // Connect hangs until the request times out.
  globalThis.fetch = ((_u: string, init: RequestInit) => {
    started++;
    return new Promise((_r, reject) =>
      init.signal?.addEventListener("abort", () => reject(init.signal?.reason)),
    );
  }) as typeof fetch;
  const later: (() => Promise<unknown>)[] = [];
  const logs: string[] = [];
  const returned = provisionLater("m_new", (task) => later.push(task), {
    connect,
    store,
    log: quiet(logs),
    timeoutMs: 50,
  });
  assert.equal(returned, undefined, "nothing to await");
  assert.equal(started, 0, "nothing is sent before the sign-in has answered");
  assert.equal(later.length, 1, "it is handed to the scheduler (Next's after)");
  assert.equal(await later[0]?.(), "failed", "the hang ends at the timeout, as a result");
  assert.equal(started, 1);
  assert.equal(rows.get("m_new")?.did_oc, null);
  assert.deepEqual(logs, ["orangecheck: provisioning m_new answered unavailable (0)"]);
  // A scheduler that throws (no request to run after) is logged, never thrown.
  provisionLater(
    "m_new",
    () => {
      throw new Error("after() was called outside a request scope");
    },
    { connect, store, log: quiet(logs) },
  );
  assert.equal(logs.at(-1), "orangecheck: provisioning m_new not scheduled: Error");
});

test("provisioning never throws, and its log names the kind of failure, never the key", async () => {
  const { store } = memory({ m_one: {} });
  const logs: string[] = [];
  globalThis.fetch = (async () => {
    throw new TypeError(`fetch failed with Bearer ${KEY}`);
  }) as typeof fetch;
  assert.equal(await provisionMember("m_one", { connect, store, log: quiet(logs) }), "failed");
  const broken: OcStore = {
    ...store,
    async find() {
      throw new Error(`database down, key ${KEY}`);
    },
  };
  assert.equal(
    await provisionMember("m_one", { connect, store: broken, log: quiet(logs) }),
    "failed",
  );
  assert.equal(logs.length, 2);
  for (const line of logs) assert.ok(!line.includes(KEY), line);
});

test("after Connect deletes a member it answers 410, and that member is never sent again", async () => {
  const { rows, store, queue } = memory({ m_gone: {} });
  const { calls } = fakeConnect();
  const deps: OcDeps = { connect, store, log: quiet() };
  assert.equal(await provisionMember("m_gone", deps), "provisioned");
  // The account is deleted on Connect while the member row stays (say, by the owner on ochk.app).
  await store.queueDeletion("m_gone");
  assert.equal(await forgetMember("m_gone", deps), "deleted");
  assert.equal(queue.size, 0);
  rows.set("m_gone", { ...(rows.get("m_gone") as MemberOc & { tried: number }), did_oc: null });
  assert.equal(await provisionMember("m_gone", deps), "refused");
  assert.equal(calls.at(-1)?.url, `${TEST_ORIGIN}/api/connect/provision`);
  assert.deepEqual(calls.at(-1)?.body, { user_id: "m_gone" }, "never with consent unasked");
  assert.ok(rows.get("m_gone")?.oc_refused_at, "the refusal is kept");
  const sent = calls.length;
  assert.equal(await provisionMember("m_gone", deps), "skipped");
  assert.deepEqual(await store.pending(10), []);
  assert.equal(calls.length, sent, "never sent again");
});

test("an erased member's queued deletion is sent, and kept to retry only when it may work later", async () => {
  const { store, queue } = memory({});
  const logs: string[] = [];
  const deps: OcDeps = { connect, store, log: quiet(logs) };
  const cases: [number, unknown, string, boolean][] = [
    [200, { ok: true, result: "deleted" }, "deleted", false],
    [200, { ok: true, result: "detached" }, "deleted", false],
    [200, { ok: true, result: "already_deleted" }, "deleted", false],
    [404, { ok: false, reason: "unknown_user" }, "dropped", false],
    [409, { ok: false, reason: "not_deletable" }, "dropped", false],
    [429, { ok: false, reason: "rate_limited" }, "failed", true],
    [503, {}, "failed", true],
    [401, { ok: false, reason: "invalid_api_key" }, "failed", true],
  ];
  for (const [status, body, outcome, kept] of cases) {
    await store.queueDeletion("m_erased");
    fakeConnect({ status, body });
    assert.equal(await forgetMember("m_erased", deps), outcome, JSON.stringify(body));
    assert.equal(queue.has("m_erased"), kept, JSON.stringify(body));
    queue.clear();
  }
});

test("a member erased while their provisioning was in flight is queued for deletion", async () => {
  const { store, queue } = memory({ m_racing: {} });
  fakeConnect();
  const vanishing: OcStore = { ...store, saved: async () => "gone" };
  assert.equal(await provisionMember("m_racing", { connect, store: vanishing }), "provisioned");
  assert.deepEqual([...queue.keys()], ["m_racing"]);
});

test("the daily sweep provisions those still without one and stops at the first failure", async () => {
  const { rows, store } = memory({ m_a: {}, m_b: {}, m_own: { did_oc: did(7) } });
  const { calls } = fakeConnect();
  const out = await sweepOc({ connect, store, log: quiet() });
  assert.deepEqual(out, {
    provisioned: 2,
    existing: 0,
    refused: 0,
    failed: 0,
    deleted: 0,
    delete_failed: 0,
  });
  assert.deepEqual(
    calls.map((c) => c.body.user_id),
    ["m_a", "m_b"],
  );
  assert.ok(rows.get("m_a")?.did_oc && rows.get("m_b")?.did_oc);

  const second = memory({ m_c: {}, m_d: {} });
  const outage = fakeConnect({ status: 503, body: {} });
  const out2 = await sweepOc({ connect, store: second.store, log: quiet() });
  assert.equal(out2 !== "off" && out2.failed, 1);
  assert.equal(outage.calls.length, 1, "an outage is not repeated for every member");
});
