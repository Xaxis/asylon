// OAuth for the MCP server (lib/oauth.ts): PKCE, which redirect URIs an app may register and how
// they match, the signed client id, and how an authorization request is read: what is shown to the
// member and never sent on, what goes back to the app, and what is ticked for the member at first.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import {
  answer,
  basicClient,
  type ClientMeta,
  decodeClient,
  encodeClient,
  isOurResource,
  parseAuthorize,
  parseRegistration,
  pkceMatches,
  preticked,
  redirectMatches,
  redirectProblem,
  tokenNameFor,
} from "../lib/oauth.ts";

const mac = (p: string) => createHmac("sha256", "test key").update(p).digest("base64url");
const otherMac = (p: string) => createHmac("sha256", "another key").update(p).digest("base64url");
const ORIGIN = "https://asylon.space";
const NOW = new Date("2026-12-05T12:00:00Z");
const CLAUDE = "https://claude.ai/api/mcp/auth_callback";

test("PKCE S256 matches RFC 7636's own example, and nothing else", () => {
  const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
  assert.equal(pkceMatches(verifier, challenge), true);
  assert.equal(pkceMatches(`${verifier.slice(0, -1)}B`, challenge), false);
  assert.equal(pkceMatches(challenge, challenge), false, "the challenge is not its own verifier");
  assert.equal(pkceMatches("short", challenge), false, "a verifier is 43 to 128 characters");
  assert.equal(pkceMatches(`${verifier}!`, challenge), false, "only unreserved characters");
});

test("an app registers https redirect URIs, or http to the member's own computer", () => {
  for (const ok of [
    CLAUDE,
    "http://localhost:33418/callback",
    "http://127.0.0.1/cb",
    "http://[::1]:8080/x",
  ])
    assert.equal(redirectProblem(ok), null, ok);
  for (const bad of [
    "http://claude.ai/callback",
    "javascript:alert(1)",
    "claude://callback",
    "https://claude.ai/cb#frag",
    "https://user:pw@claude.ai/cb",
    "/relative",
    `https://claude.ai/${"x".repeat(200)}`,
  ])
    assert.notEqual(redirectProblem(bad), null, bad);
});

test("a redirect URI matches exactly, but a loopback one on any port (RFC 8252 7.3)", () => {
  const reg = [CLAUDE, "http://127.0.0.1:1234/callback"];
  assert.ok(redirectMatches(reg, CLAUDE));
  assert.ok(redirectMatches(reg, "http://127.0.0.1:5555/callback"));
  assert.ok(!redirectMatches(reg, "http://127.0.0.1:5555/other"));
  assert.ok(!redirectMatches(reg, "http://localhost:1234/callback"), "the host must be the same");
  assert.ok(!redirectMatches(reg, `${CLAUDE}?x=1`));
  assert.ok(!redirectMatches(reg, "https://claude.ai.evil.example/api/mcp/auth_callback"));
});

test("registration keeps the name on one line, the URIs once each, and stores what it needs", () => {
  const r = parseRegistration(
    { client_name: "Claude\n\u0000 Desktop  ", redirect_uris: [CLAUDE, CLAUDE], logo_uri: "x" },
    NOW,
  );
  assert.deepEqual(r, {
    ok: true,
    client: { name: "Claude Desktop", redirectUris: [CLAUDE], issuedAt: 1796472000 },
  });
  const unnamed = parseRegistration({ redirect_uris: ["http://localhost:9/cb"] }, NOW);
  assert.equal(unnamed.ok && unnamed.client.name, "An app at localhost:9");
  const refused = (body: unknown, error: string) => {
    const x = parseRegistration(body, NOW);
    assert.equal(x.ok ? "accepted" : x.error, error, JSON.stringify(body));
  };
  refused(null, "invalid_client_metadata");
  refused([], "invalid_client_metadata");
  refused({ redirect_uris: [] }, "invalid_redirect_uri");
  refused({ redirect_uris: ["http://evil.example/cb"] }, "invalid_redirect_uri");
  refused(
    { redirect_uris: Array.from({ length: 5 }, (_, i) => `${CLAUDE}${i}`) },
    "invalid_redirect_uri",
  );
  refused(
    { redirect_uris: [CLAUDE], grant_types: ["client_credentials"] },
    "invalid_client_metadata",
  );
  refused({ redirect_uris: [CLAUDE], response_types: ["token"] }, "invalid_client_metadata");
});

test("a client id carries its registration, and any change to it, or another key, is refused", () => {
  const c: ClientMeta = { name: "Claude", redirectUris: [CLAUDE], issuedAt: 1796472000 };
  const id = encodeClient(c, mac);
  assert.match(id, /^asyc_[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(decodeClient(id, mac), c);
  assert.equal(decodeClient(id, otherMac), null);
  const [payload, sig] = id.slice(5).split(".") as [string, string];
  const forged = Buffer.from(
    JSON.stringify({ n: "Claude", r: ["https://evil.example/cb"], t: 1796472000 }),
  ).toString("base64url");
  assert.equal(decodeClient(`asyc_${forged}.${sig}`, mac), null, "another payload, the old MAC");
  assert.equal(decodeClient(`asyc_${payload}.${sig.slice(0, -1)}A`, mac), null);
  // Signed by us but not a registration we would make: still refused.
  const odd = Buffer.from(JSON.stringify({ n: "x", r: ["http://evil.example/"], t: 1 })).toString(
    "base64url",
  );
  assert.equal(decodeClient(`asyc_${odd}.${mac(odd)}`, mac), null);
  assert.equal(decodeClient("asy_nope", mac), null);
});

const clientId = encodeClient(
  { name: "Claude", redirectUris: [CLAUDE, "http://127.0.0.1:1/cb"], issuedAt: 1 },
  mac,
);
const clientOf = (id: string) => decodeClient(id, mac);
const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const good = {
  client_id: clientId,
  redirect_uri: CLAUDE,
  response_type: "code",
  code_challenge: challenge,
  code_challenge_method: "S256",
  state: "abc 123",
  scope: "read mine admin offline_access",
  resource: `${ORIGIN}/api/mcp/member`,
};

test("a good request is read with the scopes Asylon has, in its order", () => {
  const r = parseAuthorize(good, clientOf, ORIGIN);
  assert.ok(r.ok);
  assert.deepEqual(r.req.asked, ["read", "mine", "admin"]);
  assert.equal(r.req.redirectUri, CLAUDE);
  assert.equal(r.req.state, "abc 123");
  assert.equal(r.req.resource, `${ORIGIN}/api/mcp/member`);
});

test("an unknown app or an unregistered redirect is shown to the member, never sent on", () => {
  for (const q of [
    { ...good, client_id: "asyc_x.y" },
    {
      ...good,
      client_id: encodeClient({ name: "x", redirectUris: [CLAUDE], issuedAt: 1 }, otherMac),
    },
    { ...good, redirect_uri: "https://evil.example/cb" },
    // Two registered and none named: which one is not for Asylon to guess.
    { ...good, redirect_uri: undefined },
  ]) {
    const r = parseAuthorize(q, clientOf, ORIGIN);
    assert.ok(!r.ok && "show" in r, JSON.stringify(q).slice(0, 80));
  }
});

test("other faults go back to the app's own redirect URI, with the state and the issuer", () => {
  const back = (change: Record<string, string | undefined>) => {
    const r = parseAuthorize({ ...good, ...change }, clientOf, ORIGIN);
    assert.ok(!r.ok && "redirect" in r);
    const u = new URL(r.redirect);
    assert.equal(u.origin + u.pathname, CLAUDE);
    assert.equal(u.searchParams.get("iss"), ORIGIN);
    return [u.searchParams.get("error"), u.searchParams.get("state")];
  };
  assert.deepEqual(back({ response_type: "token" }), ["unsupported_response_type", "abc 123"]);
  assert.deepEqual(back({ code_challenge_method: "plain" }), ["invalid_request", "abc 123"]);
  assert.deepEqual(back({ code_challenge: undefined }), ["invalid_request", "abc 123"]);
  assert.deepEqual(back({ resource: "https://evil.example/api/mcp" }), [
    "invalid_target",
    "abc 123",
  ]);
  assert.deepEqual(back({ state: "x".repeat(1001) }), ["invalid_request", null]);
});

test("the resource is this site's MCP server, either endpoint or the site, and nothing near it", () => {
  for (const ok of ["", "/", "/api/mcp", "/api/mcp/", "/api/mcp/member"])
    assert.ok(isOurResource(`${ORIGIN}${ok}`, ORIGIN), ok);
  for (const bad of [
    `${ORIGIN}/api/mcpx`,
    `${ORIGIN}/api/ledger`,
    `${ORIGIN}/api/mcp?x=1`,
    "https://asylon.space.evil.example/api/mcp",
    "http://asylon.space/api/mcp",
  ])
    assert.ok(!isOurResource(bad, ORIGIN), bad);
});

test("steward and admin powers are never ticked for the member, whatever the app asks", () => {
  const all = ["read", "mine", "propose", "steward", "admin"] as const;
  assert.deepEqual(preticked([...all], [...all]), ["read", "mine", "propose"]);
  assert.deepEqual(preticked([], [...all]), ["read", "mine"]);
  assert.deepEqual(preticked(["admin"], [...all]), ["read", "mine"]);
  assert.deepEqual(preticked(["propose"], ["read", "mine", "propose"]), ["propose"]);
});

test("an answer keeps the redirect URI's own query and adds the issuer", () => {
  const u = new URL(answer("https://app.example/cb?x=1", { code: "c", state: null }, ORIGIN));
  assert.deepEqual(
    [...u.searchParams],
    [
      ["x", "1"],
      ["code", "c"],
      ["iss", ORIGIN],
    ],
  );
});

test("a token's first name is the app's and where it returns, within 60 characters", () => {
  const c = { name: "Claude", redirectUris: [CLAUDE], issuedAt: 1 };
  assert.equal(tokenNameFor(c, CLAUDE), "Claude (claude.ai)");
  const long = tokenNameFor({ ...c, name: "A".repeat(60) }, CLAUDE);
  assert.ok(long.length <= 60 && long.endsWith("(claude.ai)"));
});

test("a client may name itself as HTTP Basic's user, with any password, and nothing else", () => {
  const basic = (s: string) => `Basic ${Buffer.from(s).toString("base64")}`;
  assert.equal(basicClient(null), null);
  assert.equal(basicClient(basic("asyc_abc.def:")), "asyc_abc.def");
  assert.equal(basicClient(basic("asyc_abc.def:whatever")), "asyc_abc.def");
  assert.equal(basicClient(basic("a%3Ab+c:")), "a:b c", "the user name is form-encoded");
  for (const bad of [
    "Bearer asy_x",
    basic("no colon"),
    basic(":secret"),
    "Basic !!",
    basic("%E0:"),
  ])
    assert.equal(basicClient(bad), false, bad);
});
