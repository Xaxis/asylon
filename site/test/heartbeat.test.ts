// The daily cron's ping to Overlook (site/server/heartbeat.ts): only production pings, a ping
// reaches the URL as a bare POST, and a monitor that fails, refuses or hangs never throws, never
// waits past its timeout and never puts the URL in a log line.
import assert from "node:assert/strict";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { beat, heartbeatUrl } from "../server/heartbeat.ts";

const KEY = "fake-key-for-tests-0000000000000000000000000";
const FAKE = `https://overlook.example/api/beat/${KEY}`;

test("only the production deployment has a heartbeat URL", () => {
  const url = { OVERLOOK_HEARTBEAT_URL: ` ${FAKE} ` };
  assert.equal(heartbeatUrl({ ...url, VERCEL_ENV: "production" }), FAKE);
  assert.equal(heartbeatUrl({ ...url, VERCEL_ENV: "preview" }), undefined);
  assert.equal(heartbeatUrl({ ...url, VERCEL_ENV: "development" }), undefined);
  assert.equal(heartbeatUrl(url), undefined, "a dev server has no VERCEL_ENV");
  assert.equal(heartbeatUrl({ VERCEL_ENV: "production" }), undefined);
  assert.equal(heartbeatUrl({ VERCEL_ENV: "production", OVERLOOK_HEARTBEAT_URL: " " }), undefined);
});

test("with no URL nothing is sent", async () => {
  let calls = 0;
  const send = (async () => {
    calls++;
    return new Response("OK");
  }) as typeof fetch;
  assert.equal(await beat(undefined, { fetch: send }), "skipped");
  assert.equal(calls, 0);
});

test("a beat is one POST to the URL with no body, and a 200 is sent", async () => {
  const seen: { url: string; init?: RequestInit }[] = [];
  const send = (async (url: string | URL | Request, init?: RequestInit) => {
    seen.push({ url: String(url), init });
    return new Response("OK", { status: 200 });
  }) as typeof fetch;
  assert.equal(await beat(FAKE, { fetch: send, log: () => assert.fail("nothing to log") }), "sent");
  assert.equal(seen.length, 1);
  assert.equal(seen[0]?.url, FAKE);
  assert.equal(seen[0]?.init?.method, "POST");
  assert.equal(seen[0]?.init?.body, undefined);
  assert.ok(seen[0]?.init?.signal instanceof AbortSignal, "the request can be cut off");
});

test("a refused or broken ping is logged by kind alone and never throws", async () => {
  const logs: string[] = [];
  const log = (m: string) => logs.push(m);
  const notFound = (async () => new Response("Not found", { status: 404 })) as typeof fetch;
  assert.equal(await beat(FAKE, { fetch: notFound, log }), "failed");
  const broken = (async () => {
    throw new TypeError(`fetch failed for ${FAKE}`, { cause: { code: "ENOTFOUND" } });
  }) as typeof fetch;
  assert.equal(await beat(FAKE, { fetch: broken, log }), "failed");
  assert.deepEqual(logs, [
    "heartbeat ping answered 404",
    "heartbeat ping failed: TypeError (ENOTFOUND)",
  ]);
});

test("a monitor that hangs is given up on at the timeout", async () => {
  const logs: string[] = [];
  const hang = ((_url: string | URL | Request, init?: RequestInit) =>
    new Promise((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    })) as typeof fetch;
  const started = performance.now();
  assert.equal(
    await beat(FAKE, { fetch: hang, timeoutMs: 50, log: (m) => logs.push(m) }),
    "failed",
  );
  assert.ok(performance.now() - started < 1000, "it does not wait past its timeout");
  assert.deepEqual(logs, ["heartbeat ping failed: TimeoutError"]);
});

test("with the real fetch, the beat reaches a server and failures stay quiet", async () => {
  const got: { method?: string; url?: string; body: string }[] = [];
  let slow = false;
  const server = createServer((req: IncomingMessage, res) => {
    let body = "";
    req.on("data", (c) => {
      body += c;
    });
    req.on("end", () => {
      got.push({ method: req.method, url: req.url, body });
      if (slow) setTimeout(() => res.end("OK"), 1000);
      else res.end("OK");
    });
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const { port } = server.address() as AddressInfo;
  const local = `http://127.0.0.1:${port}/api/beat/${KEY}`;
  const logs: string[] = [];
  const log = (m: string) => logs.push(m);
  try {
    assert.equal(await beat(local, { log }), "sent");
    assert.deepEqual(got, [{ method: "POST", url: `/api/beat/${KEY}`, body: "" }]);

    slow = true;
    assert.equal(await beat(local, { timeoutMs: 100, log }), "failed");
  } finally {
    server.closeAllConnections();
    await new Promise((ok) => server.close(ok));
  }
  assert.equal(await beat(local, { log }), "failed", "nothing listens once it is closed");
  assert.equal(await beat(`not a url ${KEY}`, { log }), "failed");
  assert.equal(logs.length, 3);
  for (const line of logs) assert.ok(!line.includes(KEY), `no URL in "${line}"`);
});
