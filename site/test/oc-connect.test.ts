// OC Connect over HTTP (site/server/oc/connect.ts), with fetch replaced at the boundary: the exact
// request (host, path, bearer key, a body of the member id alone, no redirect), the two allowed
// hosts, the did:oc pattern, and how every answer maps to a result without ever throwing.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { LIVE_ORIGIN, TEST_ORIGIN } from "../server/oc/config.ts";
import { connectClaimLink, connectDelete, connectProvision } from "../server/oc/connect.ts";

const KEY = "occk_test_fake_key_0000000000000000";
const DID = `did:oc:${"0123456789abcdef".repeat(2)}`;
const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
});

type Seen = { url: string; init: RequestInit };

/** Replaces fetch with one that records each request and answers `status` with `body`. */
function answer(status: number, body: unknown): Seen[] {
  const seen: Seen[] = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    seen.push({ url: String(url), init: init ?? {} });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  }) as typeof fetch;
  return seen;
}

test("provisioning posts the member id alone, with the key as a bearer, and follows no redirect", async () => {
  const seen = answer(200, { ok: true, did_oc: DID, is_new: true });
  const r = await connectProvision({ apiKey: KEY, userId: "m_abc", origin: LIVE_ORIGIN });
  assert.deepEqual(r, { ok: true, did_oc: DID, is_new: true });
  assert.equal(seen.length, 1);
  const [{ url, init }] = seen as [Seen];
  assert.equal(url, "https://ochk.io/api/connect/provision");
  assert.equal(init.method, "POST");
  // Never "follow": a redirect could carry the key elsewhere. Since me-client 0.71.1 a 3xx comes
  // back unread ("manual") and counts as no answer, where it was refused ("error") before.
  assert.equal(init.redirect, "manual", "a redirect could carry the key elsewhere");
  const headers = new Headers(init.headers);
  assert.equal(headers.get("authorization"), `Bearer ${KEY}`);
  assert.equal(headers.get("content-type"), "application/json");
  // Nothing about the person: no email, no email_verified, no consent.
  assert.deepEqual(JSON.parse(String(init.body)), { user_id: "m_abc" });
  assert.ok(init.signal instanceof AbortSignal, "the request can time out");
});

test("the test stack is a configured host, and deleting posts the member id alone too", async () => {
  const seen = answer(200, { ok: true, result: "deleted" });
  const r = await connectDelete({ apiKey: KEY, userId: "m_abc", origin: TEST_ORIGIN });
  assert.deepEqual(r, { ok: true, result: "deleted" });
  assert.equal(seen[0]?.url, "https://oc-www-test.vercel.app/api/connect/delete");
  assert.equal(seen[0]?.init.redirect, "manual");
  assert.deepEqual(JSON.parse(String(seen[0]?.init.body)), { user_id: "m_abc" });
});

test("whatever a caller hands in, Connect is sent the member id alone", async () => {
  const seen = answer(200, { ok: true, did_oc: DID, is_new: false });
  // The package would pass these on: this layer must not, even when a caller slips them past the types.
  const smuggled = {
    apiKey: KEY,
    userId: "m_abc",
    origin: LIVE_ORIGIN,
    email: "someone@example.com",
    emailVerified: true,
    consent: true,
  } as Parameters<typeof connectProvision>[0];
  await connectProvision(smuggled);
  assert.deepEqual(JSON.parse(String(seen[0]?.init.body)), { user_id: "m_abc" });
});

test("any host but the two allowed is refused before anything is sent", async () => {
  const seen = answer(200, { ok: true, did_oc: DID, is_new: true });
  for (const origin of ["https://ochk.io.evil.example", "http://ochk.io", "https://ochk.app", ""]) {
    await assert.rejects(
      connectProvision({ apiKey: KEY, userId: "m_abc", origin: origin as typeof LIVE_ORIGIN }),
      TypeError,
    );
    await assert.rejects(
      connectDelete({ apiKey: KEY, userId: "m_abc", origin: origin as typeof LIVE_ORIGIN }),
      TypeError,
    );
  }
  await assert.rejects(connectProvision({ apiKey: " ", userId: "m_abc", origin: LIVE_ORIGIN }));
  await assert.rejects(connectProvision({ apiKey: KEY, userId: "", origin: LIVE_ORIGIN }));
  await assert.rejects(
    connectProvision({ apiKey: KEY, userId: "m", origin: LIVE_ORIGIN, timeoutMs: 30_001 }),
  );
  assert.equal(seen.length, 0, "a caller's mistake sends nothing");
});

test("a 200 is a success only with a did:oc of the published shape and a boolean is_new", async () => {
  const bad = [
    { ok: true, did_oc: "did:oc:ABC", is_new: true },
    { ok: true, did_oc: `${DID}0`, is_new: true },
    { ok: true, did_oc: `did:key:${"0".repeat(32)}`, is_new: true },
    { ok: true, did_oc: DID, is_new: "yes" },
    { ok: false, did_oc: DID, is_new: true },
    [DID],
    "not json",
  ];
  for (const body of bad) {
    answer(200, body);
    assert.deepEqual(
      await connectProvision({ apiKey: KEY, userId: "m", origin: LIVE_ORIGIN }),
      { ok: false, reason: "unavailable", status: 200 },
      JSON.stringify(body),
    );
  }
  answer(200, { ok: true, did_oc: DID, is_new: false });
  assert.deepEqual(await connectProvision({ apiKey: KEY, userId: "m", origin: LIVE_ORIGIN }), {
    ok: true,
    did_oc: DID,
    is_new: false,
  });
});

test("refusals keep Connect's reason when it is a known one, and anything else is unavailable", async () => {
  const cases: [number, unknown, string][] = [
    [410, { ok: false, reason: "account_deleted" }, "account_deleted"],
    [429, { ok: false, reason: "daily_limit" }, "daily_limit"],
    [429, { ok: false, reason: "rate_limited" }, "rate_limited"],
    [401, { ok: false, reason: "missing_api_key" }, "invalid_api_key"],
    [401, { ok: false, reason: "invalid_api_key" }, "invalid_api_key"],
    [403, { ok: false, reason: "app_suspended" }, "app_suspended"],
    [400, { ok: false, reason: "bad_request" }, "bad_request"],
    [418, { ok: false, reason: "made_up" }, "unavailable"],
    [500, "<html>oops</html>", "unavailable"],
  ];
  for (const [status, body, reason] of cases) {
    answer(status, body);
    assert.deepEqual(
      await connectProvision({ apiKey: KEY, userId: "m", origin: LIVE_ORIGIN }),
      { ok: false, reason, status },
      `${status} ${JSON.stringify(body)}`,
    );
  }
  // A redirect is read as no answer, as an outage is: its status and body are not passed on.
  for (const status of [301, 302, 307, 308]) {
    answer(status, null);
    assert.deepEqual(
      await connectProvision({ apiKey: KEY, userId: "m", origin: LIVE_ORIGIN }),
      { ok: false, reason: "unavailable", status: 0 },
      `${status}`,
    );
  }
  answer(410, { ok: false, reason: "account_deleted" });
  assert.deepEqual(
    await connectDelete({ apiKey: KEY, userId: "m", origin: LIVE_ORIGIN }),
    { ok: false, reason: "unavailable", status: 410 },
    "account_deleted is not a deletion's answer",
  );
  for (const reason of ["unknown_user", "holds_earnings", "not_deletable"]) {
    answer(reason === "unknown_user" ? 404 : 409, { ok: false, reason });
    const r = await connectDelete({ apiKey: KEY, userId: "m", origin: LIVE_ORIGIN });
    assert.equal(r.ok === false && r.reason, reason);
  }
  answer(200, { ok: true, result: "erased" });
  assert.deepEqual(await connectDelete({ apiKey: KEY, userId: "m", origin: LIVE_ORIGIN }), {
    ok: false,
    reason: "unavailable",
    status: 200,
  });
});

test("an outage, a refused redirect and a timeout are results, never throws", async () => {
  globalThis.fetch = (async () => {
    throw new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } });
  }) as typeof fetch;
  assert.deepEqual(await connectProvision({ apiKey: KEY, userId: "m", origin: LIVE_ORIGIN }), {
    ok: false,
    reason: "unavailable",
    status: 0,
  });
  // A hang: fetch resolves only when its signal aborts.
  globalThis.fetch = ((_url: string, init: RequestInit) =>
    new Promise((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    })) as typeof fetch;
  const started = Date.now();
  assert.deepEqual(
    await connectDelete({ apiKey: KEY, userId: "m", origin: LIVE_ORIGIN, timeoutMs: 50 }),
    { ok: false, reason: "unavailable", status: 0 },
  );
  assert.ok(Date.now() - started < 2000, "gave up at its timeout");
});

test("a claim link is asked for with the member id alone, and only an ochk.app link comes back", async () => {
  const url = "https://ochk.app/connect/claim#t=abc";
  const seen = answer(200, { ok: true, url, expires_at: "2026-12-04T18:00:00Z" });
  const smuggled = { apiKey: KEY, userId: "m_abc", origin: LIVE_ORIGIN, email: "x@example.com" };
  const r = await connectClaimLink(smuggled as Parameters<typeof connectClaimLink>[0]);
  assert.deepEqual(r, { ok: true, url, expires_at: "2026-12-04T18:00:00Z" });
  assert.equal(seen[0]?.url, "https://ochk.io/api/connect/claim-link");
  assert.equal(seen[0]?.init.redirect, "manual");
  assert.deepEqual(JSON.parse(String(seen[0]?.init.body)), { user_id: "m_abc" });
  // A link to anywhere else is not a link: the member is never sent off ochk.app.
  for (const other of [
    "https://evil.example/connect/claim#t=abc",
    "http://ochk.app/connect/claim#t=abc",
  ]) {
    answer(200, { ok: true, url: other, expires_at: "2026-12-04T18:00:00Z" });
    const bad = await connectClaimLink({ apiKey: KEY, userId: "m_abc", origin: LIVE_ORIGIN });
    assert.equal(bad.ok, false, other);
  }
  answer(409, { ok: false, reason: "already_claimed" });
  const claimed = await connectClaimLink({ apiKey: KEY, userId: "m_abc", origin: LIVE_ORIGIN });
  assert.deepEqual(claimed, { ok: false, reason: "already_claimed", status: 409 });
});
