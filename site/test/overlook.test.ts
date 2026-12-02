// The portal's events to Overlook (site/server/overlook.ts), with fetch mocked at the boundary: only
// production with a well-formed key sends; an event is one POST to the ingest with Overlook's
// headers and a signature anyone holding the secret can check; the body names no one; and a
// refusal, a broken network or a hang never throws, never waits past the timeout and never puts the
// key, the body or the record in a log line.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { eventId, INGEST, type Key, overlookKey, tell } from "../server/overlook.ts";

// A made-up key: Overlook has never issued it.
const KEY_ID = "abc123def456";
const SECRET = "test-secret-not-a-real-one_0123456789ABCDEF";
const KEY: Key = { id: KEY_ID, secret: SECRET };
const RAW = `ov_${KEY_ID}.${SECRET}`;
const NOW = Date.UTC(2026, 11, 2, 12, 0, 0);

// What the portal knows about the person; none of it may reach Overlook.
const MEMBER_ID = "m_Q2x9vT4kLm8pRz";
const APPLICATION_ID = "app_7Hc2Nw5yXb3s";
const EMAIL = "someone@example.com";
const NAME = "Ada Lovelace";

// Overlook's own checks on an event (apps/dashboard/src/server/ingest.ts in its repository).
const EVENT_ID = /^[A-Za-z0-9_.:-]{1,128}$/;
const TYPE = /^[a-z0-9_.:-]{1,64}$/;

interface Seen {
  url: string;
  init: RequestInit;
}

/** A fetch that records each request and answers with `status` and `body`. */
function recorder(status = 202, body: unknown = { accepted: 1, duplicates: 0, rejected: 0 }) {
  const seen: Seen[] = [];
  const send = (async (url: string | URL | Request, init?: RequestInit) => {
    seen.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return { seen, send };
}

const quiet = () => assert.fail("nothing to log");

test("only the production deployment with a well-formed key has a key", () => {
  assert.deepEqual(overlookKey({ OVERLOOK_KEY: ` ${RAW} `, VERCEL_ENV: "production" }), KEY);
  assert.equal(overlookKey({ OVERLOOK_KEY: RAW, VERCEL_ENV: "preview" }), undefined);
  assert.equal(overlookKey({ OVERLOOK_KEY: RAW, VERCEL_ENV: "development" }), undefined);
  assert.equal(overlookKey({ OVERLOOK_KEY: RAW }), undefined, "a dev server has no VERCEL_ENV");
  assert.equal(overlookKey({ VERCEL_ENV: "production" }), undefined);
  assert.equal(overlookKey({ OVERLOOK_KEY: " ", VERCEL_ENV: "production" }), undefined);
  assert.equal(overlookKey({ OVERLOOK_KEY: SECRET, VERCEL_ENV: "production" }), undefined);
  assert.equal(overlookKey({ OVERLOOK_KEY: `ov_${KEY_ID}.`, VERCEL_ENV: "production" }), undefined);
});

test("with no key nothing is sent", async () => {
  const { seen, send } = recorder();
  const event = { type: "user.signup", ref: MEMBER_ID } as const;
  assert.equal(await tell(undefined, event, { fetch: send, log: quiet }), "skipped");
  const notProduction = overlookKey({ OVERLOOK_KEY: RAW });
  assert.equal(await tell(notProduction, event, { fetch: send, log: quiet }), "skipped");
  assert.equal(seen.length, 0);
});

test("an event is one signed POST to Overlook's ingest", async () => {
  const { seen, send } = recorder();
  const out = await tell(
    KEY,
    { type: "user.signup", ref: MEMBER_ID },
    { fetch: send, now: () => NOW, log: quiet },
  );
  assert.equal(out, "sent");
  assert.equal(seen.length, 1);
  const [req] = seen;
  assert.ok(req);
  assert.equal(req.url, "https://overlook.technology/api/ingest");
  assert.equal(req.url, INGEST);
  assert.equal(req.init.method, "POST");
  const headers = req.init.headers as Record<string, string>;
  const signature = headers["x-overlook-signature"] ?? "";
  assert.deepEqual(headers, {
    "content-type": "application/json",
    "x-overlook-key": KEY_ID,
    "x-overlook-timestamp": String(NOW),
    "x-overlook-signature": signature,
  });
  assert.ok(req.init.signal instanceof AbortSignal, "the request can be cut off");

  // The signature, checked as Overlook checks it, with the secret as UTF-8 text.
  const body = req.init.body;
  assert.equal(typeof body, "string");
  const want = createHmac("sha256", Buffer.from(SECRET, "utf8"))
    .update(`${String(NOW)}.${body as string}`)
    .digest("hex");
  assert.match(signature, /^v1=[0-9a-f]{64}$/);
  assert.equal(signature, `v1=${want}`);
  const other = createHmac("sha256", "another secret")
    .update(`${String(NOW)}.${body as string}`)
    .digest("hex");
  assert.notEqual(signature, `v1=${other}`, "another secret does not verify");
});

test("the body says what happened and when, and names no one", async () => {
  for (const [type, ref] of [
    ["user.signup", MEMBER_ID],
    ["application.submitted", APPLICATION_ID],
  ] as const) {
    const { seen, send } = recorder();
    await tell(KEY, { type, ref }, { fetch: send, now: () => NOW, log: quiet });
    const raw = seen[0]?.init.body as string;
    const batch = JSON.parse(raw) as { events: Record<string, unknown>[] };
    assert.deepEqual(Object.keys(batch), ["events"]);
    assert.equal(batch.events.length, 1);
    const [event] = batch.events;
    assert.deepEqual(
      Object.keys(event ?? {}).sort(),
      ["at", "id", "type"],
      "no user, summary or props",
    );
    assert.equal(event?.type, type);
    assert.match(String(event?.type), TYPE);
    assert.equal(event?.at, new Date(NOW).toISOString());
    assert.match(String(event?.id), EVENT_ID);
    for (const what of [ref, MEMBER_ID, APPLICATION_ID, EMAIL, NAME, SECRET])
      assert.ok(!raw.includes(what), `the body does not carry ${what}`);
    assert.ok(!raw.includes("@"), "no email address of any kind");
  }
});

test("the id is the same for the same record, so a resend is stored once, and differs otherwise", async () => {
  const signup = { type: "user.signup", ref: MEMBER_ID } as const;
  const id = await eventId(SECRET, signup);
  assert.equal(await eventId(SECRET, signup), id);
  assert.notEqual(await eventId(SECRET, { type: "user.signup", ref: "m_another000000" }), id);
  assert.notEqual(await eventId(SECRET, { type: "application.submitted", ref: MEMBER_ID }), id);

  const ids: unknown[] = [];
  for (let i = 0; i < 2; i++) {
    const { seen, send } = recorder();
    await tell(KEY, signup, { fetch: send, now: () => NOW + i * 1000, log: quiet });
    ids.push(
      (JSON.parse(seen[0]?.init.body as string) as { events: { id: unknown }[] }).events[0]?.id,
    );
  }
  assert.equal(ids[0], id);
  assert.equal(ids[1], id, "a second send of the same event carries the same id");
});

test("a 401 or a 500 is logged by its status alone and never throws", async () => {
  for (const status of [401, 500]) {
    const logs: string[] = [];
    const { send } = recorder(status, { error: "unauthorized" });
    const out = await tell(
      KEY,
      { type: "application.submitted", ref: APPLICATION_ID },
      { fetch: send, log: (m) => logs.push(m) },
    );
    assert.equal(out, "failed");
    assert.deepEqual(logs, [`overlook event answered ${status}`]);
  }
});

test("an event Overlook takes but rejects is logged, by status alone", async () => {
  const logs: string[] = [];
  const { send } = recorder(202, { accepted: 0, duplicates: 0, rejected: 1 });
  const event = { type: "user.signup", ref: MEMBER_ID } as const;
  assert.equal(await tell(KEY, event, { fetch: send, log: (m) => logs.push(m) }), "failed");
  assert.deepEqual(logs, ["overlook event answered 202 and rejected it"]);
});

test("a broken network or a hang is given up on, logged by kind, and never throws", async () => {
  const logs: string[] = [];
  const log = (m: string) => logs.push(m);
  const event = { type: "user.signup", ref: MEMBER_ID } as const;

  const broken = (async () => {
    throw new TypeError(`fetch failed with ${RAW}`, { cause: { code: "ECONNREFUSED" } });
  }) as typeof fetch;
  assert.equal(await tell(KEY, event, { fetch: broken, log }), "failed");

  const hang = ((_url: string | URL | Request, init?: RequestInit) =>
    new Promise((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    })) as typeof fetch;
  const started = performance.now();
  assert.equal(await tell(KEY, event, { fetch: hang, timeoutMs: 50, log }), "failed");
  assert.ok(performance.now() - started < 1000, "it does not wait past its timeout");

  assert.deepEqual(logs, [
    "overlook event failed: TypeError (ECONNREFUSED)",
    "overlook event failed: TimeoutError",
  ]);
  for (const line of logs)
    for (const secret of [SECRET, KEY_ID, MEMBER_ID])
      assert.ok(!line.includes(secret), `"${line}" carries nothing it should not`);
});
