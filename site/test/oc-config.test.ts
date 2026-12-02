// What of orangecheck is on (site/server/oc/config.ts) and the ended-sessions check
// (site/server/oc/ended.ts): nothing is on without its keys, the hosts are one of two, the live
// Connect app is the production deployment's alone, and the check is a no-op until the list is
// served for this origin.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LIVE_ME_ORIGIN,
  LIVE_ORIGIN,
  ocConfig,
  TEST_ME_ORIGIN,
  TEST_ORIGIN,
} from "../server/oc/config.ts";
import { endedCheck, endedStatus } from "../server/oc/ended.ts";

const keys = {
  OC_CONNECT_KEY: "occk_fake",
  OC_PROJECT_KEY: "pk_test_fake",
  OC_SIGNING_SECRET: "fake-signing-secret",
};

test("without keys everything is off", () => {
  assert.deepEqual(ocConfig({}), { connect: null, signIn: null });
  assert.deepEqual(ocConfig({ VERCEL_ENV: "production", OC_CONNECT_KEY: " " }), {
    connect: null,
    signIn: null,
  });
  // Sign-in needs both of the project's keys.
  assert.equal(ocConfig({ OC_PROJECT_KEY: "pk_test_fake" }).signIn, null);
  assert.equal(ocConfig({ OC_SIGNING_SECRET: "s" }).signIn, null);
});

test("the production Connect app is used only by the production deployment", () => {
  assert.equal(ocConfig({ OC_CONNECT_KEY: "k" }).connect, null, "a dev server reads the same .env");
  assert.equal(ocConfig({ OC_CONNECT_KEY: "k", VERCEL_ENV: "preview" }).connect, null);
  assert.deepEqual(ocConfig({ OC_CONNECT_KEY: "k", VERCEL_ENV: "production" }).connect, {
    key: "k",
    origin: LIVE_ORIGIN,
  });
  assert.deepEqual(ocConfig({ OC_CONNECT_KEY: "k" }, { liveConnect: true }).connect, {
    key: "k",
    origin: LIVE_ORIGIN,
  });
  // The test stack works anywhere.
  assert.deepEqual(ocConfig({ OC_CONNECT_KEY: " k ", OC_ORIGIN: TEST_ORIGIN }).connect, {
    key: "k",
    origin: TEST_ORIGIN,
  });
});

test("hosts are production's by default, the test stack's when set, and nothing else", () => {
  const live = ocConfig(keys).signIn;
  assert.equal(live?.issuer, LIVE_ORIGIN);
  assert.equal(live?.meOrigin, LIVE_ME_ORIGIN);
  assert.equal(live?.endedSessions, false);
  const test_ = ocConfig({ ...keys, OC_ORIGIN: TEST_ORIGIN, OC_ME_ORIGIN: TEST_ME_ORIGIN }).signIn;
  assert.equal(test_?.issuer, TEST_ORIGIN);
  assert.equal(test_?.meOrigin, TEST_ME_ORIGIN);
  for (const bad of ["https://ochk.io/", "http://ochk.io", "https://evil.example", "ochk.io"]) {
    assert.throws(() => ocConfig({ ...keys, OC_ORIGIN: bad }), /OC_ORIGIN must be one of/);
    assert.throws(() => ocConfig({ ...keys, OC_ME_ORIGIN: bad }), /OC_ME_ORIGIN must be one of/);
  }
  assert.throws(
    () => ocConfig({ OC_ORIGIN: "https://evil.example" }),
    (e: Error) => {
      assert.ok(!e.message.includes("evil"), "the bad value is not echoed");
      return true;
    },
  );
});

test("the ended-sessions check is off until the list is served for this origin", async () => {
  assert.equal(endedCheck(null), null);
  assert.equal(endedCheck(ocConfig(keys).signIn), null, "keys alone do not turn it on");
  const off = await endedStatus(null, { rh: "rh_1", aud: "https://asylon.space", iat: 1 });
  assert.equal(off, "live", "a no-op answers live");
});

test("once on, it reads the project's list from the me host, signed, and ends what it lists", async () => {
  const now = Date.UTC(2026, 11, 2, 12) / 1000;
  const seen: { url: string; headers: Headers }[] = [];
  let feed: unknown = { v: 1, tokens: [], accounts: {}, handles: { rh_ended: now - 10 }, at: now };
  const fetchFake = (async (url: string | URL | Request, init?: RequestInit) => {
    seen.push({ url: String(url), headers: new Headers(init?.headers) });
    return feed === null ? new Response("down", { status: 503 }) : Response.json(feed);
  }) as typeof fetch;
  const signIn = ocConfig({
    ...keys,
    OC_ME_ORIGIN: TEST_ME_ORIGIN,
    OC_ORIGIN: TEST_ORIGIN,
    OC_DOMAIN_VERIFIED: "1",
  }).signIn;
  const check = endedCheck(signIn, { fetch: fetchFake, now: () => now * 1000 });
  assert.ok(check);
  const aud = "http://localhost:4644";
  assert.equal(await endedStatus(check, { rh: "rh_ended", aud, iat: now - 60 }), "revoked");
  assert.equal(
    await endedStatus(check, { rh: "rh_ended", aud, iat: now - 5 }),
    "live",
    "a session begun after the cut-off stays",
  );
  assert.equal(await endedStatus(check, { rh: "rh_other", aud, iat: now - 60 }), "live");
  assert.equal(await endedStatus(check, { rh: null, aud, iat: null }), "live", "email sessions");
  assert.equal(seen.length, 1, "read once and checked from memory");
  const url = new URL(seen[0]?.url ?? "");
  assert.equal(url.origin, TEST_ME_ORIGIN);
  assert.equal(url.pathname, "/api/integrator/revocations");
  assert.equal(url.searchParams.get("project_key"), keys.OC_PROJECT_KEY);
  assert.equal(url.searchParams.get("aud"), aud);
  assert.match(seen[0]?.headers.get("x-oc-signature") ?? "", /^t=\d+,v1=[0-9a-f]{64}$/);
  assert.ok(!seen[0]?.url.includes(keys.OC_SIGNING_SECRET), "the secret only signs");

  // A list that cannot be read: reads go on, writes wait (proxy.ts), never "signed out".
  feed = null;
  const down = endedCheck(signIn, { fetch: fetchFake, now: () => now * 1000 });
  assert.equal(await endedStatus(down, { rh: "rh_other", aud, iat: now - 60 }), "unverified");
});
