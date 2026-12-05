// Drives OAuth sign-in for the MCP server end to end, against a throwaway local database only, then
// erases everything it made. The dev server must run with the same database, its own MAIL_DIR, and
// ADMIN_EMAIL set to ADMIN:
//
//   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54651/postgres MAIL_DIR=... \
//     ADMIN=test-admin-exchange@example.com ORIGIN=http://localhost:4652 node tools/site/oauth.ts
//
// The MCP SDK's own client meets /api/mcp/member signed out, finds the metadata the 401 names,
// registers and sends the member to the consent page, as claude.ai or Claude Code would. A member,
// signed out, is sent to sign in and back; they untick a scope and approve; the client exchanges the
// code and lists exactly the tools that grant opens. Then the faults: a code used twice revokes its
// token; a wrong verifier, another client, another redirect URI or an expired code are refused; a
// forged client id, an unregistered redirect or a malformed request is shown to the member and
// never followed unasked; denying sends the app away with nothing. The admin is never pre-ticked an admin scope. Revoking on the
// Account page ends a signed-in token; the export lists approvals and never a code; deleting the
// account deletes them. The consent page is checked with axe and photographed (SHOTS=<dir>).
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import type { OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type {
  OAuthClientInformationMixed,
  OAuthClientMetadata,
  OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";
import { clearTestLimits } from "../lib/limits.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const siteRequire = createRequire(join(ROOT, "site/package.json"));
const pg = siteRequire("pg") as typeof import("pg");
// The SDK's own client, as the site's dependencies hold it.
const { Client } = siteRequire(
  "@modelcontextprotocol/sdk/client/index.js",
) as typeof import("@modelcontextprotocol/sdk/client/index.js");
// Its UnauthorizedError keeps the name "Error", so it is known by its class.
const { UnauthorizedError } = siteRequire(
  "@modelcontextprotocol/sdk/client/auth.js",
) as typeof import("@modelcontextprotocol/sdk/client/auth.js");
const { StreamableHTTPClientTransport } = siteRequire(
  "@modelcontextprotocol/sdk/client/streamableHttp.js",
) as typeof import("@modelcontextprotocol/sdk/client/streamableHttp.js");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4652";
const MAIL_DIR = process.env.MAIL_DIR;
const DATABASE_URL = process.env.DATABASE_URL;
const ADMIN = process.env.ADMIN ?? "test-admin@example.com";
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-oauth-shots");
if (!MAIL_DIR || !DATABASE_URL) throw new Error("MAIL_DIR and DATABASE_URL must be set.");
// Never production: this run deletes what it made.
if (!/@(localhost|127\.0\.0\.1):\d+\//.test(DATABASE_URL))
  throw new Error("DATABASE_URL must be a local database: this run never touches production.");
mkdirSync(SHOTS, { recursive: true });

const ADA = "test-ada-oauth@example.com";
const EMAILS = [ADA, ADMIN];
const APP = "Asylon OAuth drive";
// The app's loopback listener, as a native app such as Claude Code runs one: the drive's own.
const CB_PORT = 47811;
const CB_ORIGIN = `http://127.0.0.1:${CB_PORT}`;
const CALLBACK = `${CB_ORIGIN}/callback`;
const AUTHORIZE = "/members/account/connect/authorize";

const problems: string[] = [];
let step = 0;
function ok(what: string) {
  step++;
  console.log(`ok ${step} ${what}`);
}
function check(cond: unknown, what: string): asserts cond {
  if (!cond) throw new Error(`FAILED: ${what}`);
  ok(what);
}

const db = new pg.Client({ connectionString: DATABASE_URL, ssl: false });
async function q<T = Record<string, unknown>>(text: string, values: unknown[] = []): Promise<T[]> {
  return (await db.query(text, values)).rows as T[];
}
const one = async <T>(text: string, values: unknown[] = []) => (await q<T>(text, values))[0] as T;
const count = async (text: string, values: unknown[] = []) =>
  (await one<{ n: number }>(`select count(*)::int as n from (${text}) x`, values)).n;

function latestCode(email: string, after: number): string {
  for (let i = 0; i < 80; i++) {
    const files = readdirSync(MAIL_DIR as string)
      .filter((f) => f.endsWith(`-${email}.txt`))
      .map((f) => join(MAIL_DIR as string, f))
      .filter((f) => statSync(f).mtimeMs >= after)
      .sort();
    const last = files.at(-1);
    if (last) {
      const code = /^\s{4}(\d{6})$/m.exec(readFileSync(last, "utf8"))?.[1];
      if (code) return code;
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
  }
  throw new Error(`No sign-in mail for ${email}`);
}

interface Who {
  ctx: BrowserContext;
  page: Page;
  id: string;
  email: string;
}

async function context(browser: Browser): Promise<BrowserContext> {
  return withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
}

/** Signs in on the sign-in page `page` is on, and waits to leave it. */
async function signInHere(page: Page, email: string) {
  await hydrated(page.getByLabel("Email"));
  await page.getByLabel("Email").fill(email);
  const sent = Date.now() - 1000;
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("Code").waitFor();
  await page.getByLabel("Code").fill(latestCode(email, sent));
  await page.waitForURL((u) => u.pathname !== "/signin", { timeout: 120_000 });
}

async function memberRow(email: string, ctx: BrowserContext, page: Page, name: string) {
  const m = await one<{ id: string }>("select id from asylon.members where email = $1", [email]);
  if (!m) throw new Error(`${email} signed in but has no member row`);
  await db.query("update asylon.members set display_name = $2 where id = $1", [m.id, name]);
  return { ctx, page, id: m.id, email };
}

async function signIn(browser: Browser, email: string, name: string): Promise<Who> {
  const ctx = await context(browser);
  const page = await ctx.newPage();
  await page.goto("/signin");
  await signInHere(page, email);
  return memberRow(email, ctx, page, name);
}

function pkce() {
  const verifier = randomBytes(32).toString("base64url");
  return { verifier, challenge: createHash("sha256").update(verifier).digest("base64url") };
}

async function register(name: string, uris: string[] = [CALLBACK]): Promise<string> {
  const res = await fetch(`${ORIGIN}/api/oauth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_name: name, redirect_uris: uris }),
  });
  const body = (await res.json()) as { client_id?: string };
  if (res.status !== 201 || !body.client_id) throw new Error(`register: ${res.status}`);
  return body.client_id;
}

const authorizeUrl = (p: Record<string, string>) =>
  `${AUTHORIZE}?${new URLSearchParams({
    response_type: "code",
    code_challenge_method: "S256",
    redirect_uri: CALLBACK,
    ...p,
  })}`;

/** Opens a request on the consent page, approves it with these boxes ticked, and returns the answer. */
async function approve(
  who: Who,
  params: Record<string, string>,
  tick: Record<string, boolean> = {},
): Promise<URL> {
  await who.page.goto(authorizeUrl(params));
  const button = who.page.getByRole("button", { name: "Approve", exact: true });
  await hydrated(button);
  for (const [scope, on] of Object.entries(tick))
    await who.page.locator(`input[name=scope][value=${scope}]`).setChecked(on);
  await button.click();
  await who.page.waitForURL((u) => u.href.startsWith(CALLBACK), { timeout: 240_000 });
  return new URL(who.page.url());
}

async function token(
  fields: Record<string, string>,
  type = "application/x-www-form-urlencoded",
  extra: Record<string, string> = {},
) {
  const res = await fetch(`${ORIGIN}/api/oauth/token`, {
    method: "POST",
    headers: { "content-type": type, ...extra },
    body: type.includes("json") ? JSON.stringify(fields) : new URLSearchParams(fields),
  });
  // biome-ignore lint/suspicious/noExplicitAny: an OAuth answer, read field by field below
  return { status: res.status, body: (await res.json()) as any };
}

async function mcpStatus(tokenValue: string, path = "/api/mcp/member") {
  const res = await fetch(`${ORIGIN}${path}`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${tokenValue}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
  });
  const text = await res.text();
  return { status: res.status, auth: res.headers.get("www-authenticate") ?? "", text };
}

/** What the SDK's client keeps between its requests, as an app keeps it for its user. */
class Provider implements OAuthClientProvider {
  info?: OAuthClientInformationMixed;
  saved?: OAuthTokens;
  verifier = "";
  sentTo?: URL;
  readonly theState = randomBytes(16).toString("hex");
  get redirectUrl() {
    return CALLBACK;
  }
  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: APP,
      redirect_uris: [CALLBACK],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    };
  }
  state() {
    return this.theState;
  }
  clientInformation() {
    return this.info;
  }
  saveClientInformation(i: OAuthClientInformationMixed) {
    this.info = i;
  }
  tokens() {
    return this.saved;
  }
  saveTokens(t: OAuthTokens) {
    this.saved = t;
  }
  redirectToAuthorization(u: URL) {
    this.sentTo = u;
  }
  saveCodeVerifier(v: string) {
    this.verifier = v;
  }
  codeVerifier() {
    return this.verifier;
  }
}

async function look(ctx: BrowserContext, path: string, label: string) {
  for (const scheme of ["light", "dark"] as const) {
    for (const width of [390, 1440]) {
      const page = await ctx.newPage();
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path, { timeout: 240_000 });
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (sideways > 0)
        problems.push(`${label} at ${width} ${scheme}: scrolls sideways by ${sideways}px`);
      for (const v of (await axeViolations(page)).filter(fails))
        problems.push(`${label} ${width} ${scheme}: ${v.id} (${v.impact}) ${v.targets.join(", ")}`);
      await page.screenshot({
        path: join(SHOTS, `${label}-${width}-${scheme}.png`),
        fullPage: true,
        timeout: 240_000,
      });
      await page.close();
    }
  }
  ok(`${label}: photographed at 390 and 1440, light and dark, checked with axe`);
}

// Answers whatever the browser is sent to, as the app's callback page would. A real listener, since
// a redirect's next hop is never routed through Playwright.
const listener = createServer((_req, res) => {
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("The app has the answer.");
});
await new Promise<void>((ok, fail) => {
  listener.once("error", fail);
  listener.listen(CB_PORT, "127.0.0.1", ok);
});

await db.connect();
await clearTestLimits(db, EMAILS);
await db.query("delete from asylon.rate_limits where bucket like 'oauth-%'");
// The audit log keeps earlier runs' rows, named by address: this run reads only its own.
const started = (await q<{ t: Date }>("select now() as t"))[0]?.t;
const before = await count("select 1 from asylon.oauth_codes");
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
try {
  // Discovery, as a client finds it with nothing but the endpoint's address.
  const signedOut = await fetch(`${ORIGIN}/api/mcp/member`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
  });
  const named = /resource_metadata="([^"]+)"/.exec(signedOut.headers.get("www-authenticate") ?? "");
  const open = await fetch(`${ORIGIN}/api/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
  });
  check(
    signedOut.status === 401 &&
      named?.[1] === `${ORIGIN}/.well-known/oauth-protected-resource/api/mcp/member` &&
      /scope="read mine propose"/.test(signedOut.headers.get("www-authenticate") ?? "") &&
      open.status === 200,
    "the members endpoint answers 401 naming its metadata and the scopes to ask; /api/mcp stays open",
  );
  const prm = (await (await fetch(named[1])).json()) as Record<string, unknown>;
  const resourceAt = async (path: string) =>
    (
      (await (await fetch(`${ORIGIN}/.well-known/oauth-protected-resource${path}`)).json()) as {
        resource?: string;
      }
    ).resource;
  const asm = (await (
    await fetch(`${ORIGIN}/.well-known/oauth-authorization-server`)
  ).json()) as Record<string, unknown>;
  check(
    prm.resource === `${ORIGIN}/api/mcp/member` &&
      (await resourceAt("/api/mcp")) === `${ORIGIN}/api/mcp` &&
      (await resourceAt("")) === ORIGIN &&
      JSON.stringify(prm.authorization_servers) === JSON.stringify([ORIGIN]) &&
      asm.issuer === ORIGIN &&
      asm.authorization_endpoint === `${ORIGIN}${AUTHORIZE}` &&
      JSON.stringify(asm.code_challenge_methods_supported) === '["S256"]' &&
      JSON.stringify(asm.grant_types_supported) === '["authorization_code"]' &&
      (await fetch(`${ORIGIN}/.well-known/oauth-protected-resource/api/other`)).status === 404,
    "each endpoint's metadata names exactly that endpoint as its resource (RFC 9728 3.3), the root the site; this site is the issuer, PKCE S256 only",
  );

  // Registration stores nothing, and takes only redirects it may send someone to.
  const bad = await fetch(`${ORIGIN}/api/oauth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_name: "x", redirect_uris: ["http://evil.example/cb"] }),
  });
  const reg = await fetch(`${ORIGIN}/api/oauth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: APP,
      redirect_uris: [CALLBACK],
      grant_types: ["authorization_code"],
    }),
  });
  const regBody = (await reg.json()) as Record<string, unknown>;
  check(
    bad.status === 400 &&
      ((await bad.json()) as { error: string }).error === "invalid_redirect_uri" &&
      reg.status === 201 &&
      /^asyc_/.test(String(regBody.client_id)) &&
      regBody.token_endpoint_auth_method === "none" &&
      !("client_secret" in regBody) &&
      (await count("select 1 from asylon.oauth_codes")) === before,
    "registration refuses a plain-http redirect elsewhere, gives a public client id and no secret, and stores nothing",
  );

  // The SDK's client meets the endpoint and sends the member to approve.
  const provider = new Provider();
  const endpoint = new URL(`${ORIGIN}/api/mcp/member`);
  const client = new Client({ name: APP, version: "1.0.0" });
  let refused = false;
  try {
    await client.connect(new StreamableHTTPClientTransport(endpoint, { authProvider: provider }));
  } catch (e) {
    refused = e instanceof UnauthorizedError;
  }
  const sent = provider.sentTo;
  check(
    refused &&
      !!sent &&
      sent.origin === ORIGIN &&
      sent.pathname === AUTHORIZE &&
      sent.searchParams.get("code_challenge_method") === "S256" &&
      sent.searchParams.get("scope") === "read mine propose" &&
      sent.searchParams.get("resource") === `${ORIGIN}/api/mcp/member` &&
      sent.searchParams.get("state") === provider.theState,
    "the SDK's client discovers, registers and sends the member to the consent page with PKCE and the scopes asked",
  );

  // Signed out, the member is sent to sign in, then straight back to the request.
  const adaCtx = await context(browser);
  const adaPage = await adaCtx.newPage();
  await adaPage.goto(sent.toString());
  const atSignIn = new URL(adaPage.url());
  check(
    atSignIn.pathname === "/signin" &&
      (atSignIn.searchParams.get("next") ?? "").startsWith(`${AUTHORIZE}?`),
    "a signed-out member is sent to sign in, with the request kept as where to return",
  );
  await signInHere(adaPage, ADA);
  const ada = await memberRow(ADA, adaCtx, adaPage, "Ada Oauth");
  const back = new URL(ada.page.url());
  const approveButton = ada.page.getByRole("button", { name: "Approve", exact: true });
  await hydrated(approveButton);
  const boxes = await ada.page
    .locator("input[name=scope]")
    .evaluateAll((els) =>
      (els as HTMLInputElement[]).map(
        (e) => `${e.value}:${e.checked ? 1 : 0}${e.disabled ? "d" : ""}`,
      ),
    );
  check(
    back.pathname === AUTHORIZE &&
      back.searchParams.get("state") === provider.theState &&
      (await ada.page.locator("[data-oauth-app]").getAttribute("data-oauth-app")) === APP &&
      (await ada.page.locator("[data-oauth-returns]").getAttribute("data-oauth-returns")) ===
        "this computer (127.0.0.1:47811)" &&
      boxes.join() === "read:1d,mine:1,propose:1" &&
      (await ada.page.locator("input[name=name]").inputValue()) === `${APP} (127.0.0.1:47811)`,
    "after signing in they are back on the request: the app's name, where it returns, read, mine and propose ticked, and no steward or admin box",
  );
  const csp = (await ada.ctx.request.get(back.pathname + back.search)).headers()[
    "content-security-policy"
  ];
  check(
    / form-action 'self' http:\/\/127\.0\.0\.1:47811(;|$)/.test(csp ?? ""),
    "the consent page's policy lets its forms reach the app's own origin, and no other",
  );
  await look(ada.ctx, back.pathname + back.search, "oauth-consent");

  // The member unticks propose and approves; the client exchanges the code.
  await ada.page.locator("input[name=scope][value=propose]").setChecked(false);
  await approveButton.click();
  await ada.page.waitForURL((u) => u.href.startsWith(CALLBACK), { timeout: 240_000 });
  const answer = new URL(ada.page.url());
  const code = answer.searchParams.get("code") ?? "";
  const row = await one<{ code_hash: string; scopes: string[]; used_at: Date | null }>(
    "select code_hash, scopes, used_at from asylon.oauth_codes where member_id = $1",
    [ada.id],
  );
  check(
    /^asyo_[A-Za-z0-9_-]{43}$/.test(code) &&
      answer.searchParams.get("state") === provider.theState &&
      answer.searchParams.get("iss") === ORIGIN &&
      row.code_hash === createHash("sha256").update(code).digest("hex") &&
      row.scopes.join() === "read,mine" &&
      row.used_at === null,
    "approving sends the app a code with its state and the issuer; only the code's hash is stored, with the scopes chosen",
  );
  const transport = new StreamableHTTPClientTransport(endpoint, { authProvider: provider });
  await transport.finishAuth(code);
  const got = provider.saved;
  check(
    got?.token_type.toLowerCase() === "bearer" &&
      /^asy_/.test(got.access_token) &&
      got.scope === "read mine" &&
      !got.refresh_token &&
      Math.abs((got.expires_in ?? 0) - 90 * 86_400) < 120,
    "the SDK exchanges the code for a bearer token with read and mine, for 90 days, and no refresh token",
  );
  const signedIn = new Client({ name: APP, version: "1.0.0" });
  await signedIn.connect(new StreamableHTTPClientTransport(endpoint, { authProvider: provider }));
  const names = (await signedIn.listTools()).tools.map((t) => t.name);
  const conn = await signedIn.callTool({ name: "get_connection", arguments: {} });
  const waiting = await signedIn.callTool({ name: "waiting_for_me", arguments: {} });
  await signedIn.close();
  check(
    names.includes("waiting_for_me") &&
      !names.includes("propose_place") &&
      !names.includes("list_proposals") &&
      JSON.stringify(conn.structuredContent).includes(`${APP} (127.0.0.1:47811)`) &&
      !waiting.isError,
    "connected, the client sees exactly what read and mine open, and the token is named as approved",
  );
  check(
    (await mcpStatus(got.access_token, "/api/mcp")).text.includes("waiting_for_me"),
    "the same token answers at /api/mcp too",
  );
  const audit = await q<{ action: string; detail: Record<string, unknown> }>(
    "select action, detail from asylon.audit_log where actor = $1 and at >= $2 and action in ('oauth.approved', 'token.created') order by at",
    [ADA, started],
  );
  check(
    audit.map((a) => a.action).join() === "oauth.approved,token.created" &&
      audit[1]?.detail.via === "oauth" &&
      audit[1]?.detail.returns_to === "127.0.0.1:47811",
    "the audit log has the approval and the token, made through OAuth for the app at its address",
  );

  // A code presented again: refused, and the token it gave is revoked.
  const reused = await token({
    grant_type: "authorization_code",
    code,
    client_id: String((provider.info as { client_id: string }).client_id),
    code_verifier: provider.verifier,
    redirect_uri: CALLBACK,
  });
  const afterReuse = await mcpStatus(got.access_token);
  await ada.page.goto("/members/account");
  check(
    reused.status === 400 &&
      reused.body.error === "invalid_grant" &&
      afterReuse.status === 401 &&
      /resource_metadata="/.test(afterReuse.auth) &&
      (await count(
        "select 1 from asylon.access_tokens where member_id = $1 and revoked_why = 'code_reused'",
        [ada.id],
      )) === 1 &&
      (await count(
        "select 1 from asylon.audit_log where actor = $1 and at >= $2 and action = 'oauth.code_reused'",
        [ADA, started],
      )) === 1 &&
      ((await ada.page.locator("[data-token-row]").first().textContent()) ?? "").includes(
        "because its sign-in code was used twice",
      ),
    "a code used twice is refused and its token revoked: the endpoint answers 401 naming where to sign in again, the Account page says why, and the audit log names the member",
  );

  // Faults with a code: a wrong verifier does not burn it; another client, an expired code do not pass.
  const clientId = await register(APP);
  const k1 = pkce();
  const a1 = await approve(ada, { client_id: clientId, code_challenge: k1.challenge, state: "s1" });
  const c1 = a1.searchParams.get("code") ?? "";
  const wrongVerifier = await token({
    grant_type: "authorization_code",
    code: c1,
    client_id: clientId,
    code_verifier: pkce().verifier,
  });
  const otherClient = await token({
    grant_type: "authorization_code",
    code: c1,
    client_id: await register("Another app"),
    code_verifier: k1.verifier,
  });
  const otherRedirect = await token({
    grant_type: "authorization_code",
    code: c1,
    client_id: clientId,
    code_verifier: k1.verifier,
    redirect_uri: `${CB_ORIGIN}/other`,
  });
  // The right exchange names the client as HTTP Basic's user (RFC 6749 2.3.1), as some apps do.
  const asBasic = { authorization: `Basic ${Buffer.from(`${clientId}:`).toString("base64")}` };
  const clash = await token(
    {
      grant_type: "authorization_code",
      code: c1,
      client_id: await register("Another app"),
      code_verifier: k1.verifier,
    },
    undefined,
    asBasic,
  );
  const right = await token(
    {
      grant_type: "authorization_code",
      code: c1,
      code_verifier: k1.verifier,
      redirect_uri: CALLBACK,
    },
    undefined,
    asBasic,
  );
  check(
    [wrongVerifier, otherClient, otherRedirect].every(
      (r) => r.status === 400 && r.body.error === "invalid_grant",
    ) &&
      clash.status === 400 &&
      clash.body.error === "invalid_request" &&
      right.status === 200 &&
      /^asy_/.test(right.body.access_token) &&
      right.body.scope === "read mine",
    "a wrong verifier, another client, another redirect URI or two client ids are refused without spending the code, and the right one, named by HTTP Basic, then gets its token",
  );
  const k2 = pkce();
  const a2 = await approve(ada, { client_id: clientId, code_challenge: k2.challenge });
  const c2 = a2.searchParams.get("code") ?? "";
  await db.query(
    `update asylon.oauth_codes set created_at = now() - interval '6 minutes',
            expires_at = now() - interval '1 minute' where code_hash = $1`,
    [createHash("sha256").update(c2).digest("hex")],
  );
  const expired = await token({
    grant_type: "authorization_code",
    code: c2,
    client_id: clientId,
    code_verifier: k2.verifier,
  });
  const grants = await Promise.all([
    token({ grant_type: "refresh_token", refresh_token: "x", client_id: clientId }),
    token({
      grant_type: "authorization_code",
      code: c2,
      client_id: "asyc_x.y",
      code_verifier: k2.verifier,
    }),
    token({ grant_type: "authorization_code", code: c2, client_id: clientId }, "application/json"),
  ]);
  check(
    expired.status === 400 &&
      /expired/.test(expired.body.error_description) &&
      grants[0].body.error === "unsupported_grant_type" &&
      grants[1].status === 401 &&
      grants[1].body.error === "invalid_client" &&
      grants[2].body.error === "invalid_request" &&
      a2.searchParams.get("state") === null,
    "an expired code, a refresh grant, an unknown client and a JSON body are each refused; no state was sent, none comes back",
  );

  // What must never be followed is shown to the member instead.
  const shown = async (params: Record<string, string>) => {
    await ada.page.goto(authorizeUrl(params));
    return (
      new URL(ada.page.url()).origin === ORIGIN &&
      (await ada.page.locator("[data-oauth-refused]").count()) === 1 &&
      (await ada.page.getByRole("button", { name: "Approve" }).count()) === 0
    );
  };
  const [payload, sig] = clientId.slice(5).split(".") as [string, string];
  const forged = Buffer.from(
    JSON.stringify({ n: APP, r: ["https://evil.example/cb"], t: 1 }),
  ).toString("base64url");
  const k3 = pkce();
  check(
    (await shown({
      client_id: `asyc_${forged}.${sig}`,
      code_challenge: k3.challenge,
      redirect_uri: "https://evil.example/cb",
    })) &&
      (await shown({ client_id: `asyc_${payload}x.${sig}`, code_challenge: k3.challenge })) &&
      (await shown({
        client_id: clientId,
        code_challenge: k3.challenge,
        redirect_uri: "https://evil.example/cb",
      })),
    "a forged client id, an altered one, and a redirect the app never registered are shown to the member and never followed",
  );
  await ada.page.goto(
    authorizeUrl({
      client_id: clientId,
      code_challenge: k3.challenge,
      response_type: "token",
      state: "t",
    }),
  );
  // Never followed on its own (RFC 9700 4.11.2): the member sees it here and may take it back.
  const stayed = new URL(ada.page.url());
  const backLink = ada.page.locator("a[data-oauth-back]");
  const stayedOk =
    stayed.origin === ORIGIN &&
    stayed.pathname === AUTHORIZE &&
    (await ada.page.locator("[data-oauth-refused]").count()) === 1 &&
    ((await backLink.textContent()) ?? "").includes("this computer (127.0.0.1:47811)");
  await backLink.click();
  await ada.page.waitForURL((u) => u.href.startsWith(CALLBACK), { timeout: 240_000 });
  const wrongType = new URL(ada.page.url());
  const codesBefore = await count("select 1 from asylon.oauth_codes where member_id = $1", [
    ada.id,
  ]);
  await ada.page.goto(
    authorizeUrl({ client_id: clientId, code_challenge: k3.challenge, state: "d" }),
  );
  const denyButton = ada.page.getByRole("button", { name: "Deny", exact: true });
  await hydrated(denyButton);
  await denyButton.click();
  await ada.page.waitForURL((u) => u.href.startsWith(CALLBACK), { timeout: 240_000 });
  const denied = new URL(ada.page.url());
  check(
    stayedOk &&
      wrongType.searchParams.get("error") === "unsupported_response_type" &&
      wrongType.searchParams.get("state") === "t" &&
      wrongType.searchParams.get("iss") === ORIGIN &&
      denied.searchParams.get("error") === "access_denied" &&
      denied.searchParams.get("state") === "d" &&
      !denied.searchParams.has("code") &&
      (await count("select 1 from asylon.oauth_codes where member_id = $1", [ada.id])) ===
        codesBefore,
    "a flow Asylon does not offer is shown on Asylon, never followed unasked, and the member's link takes the error back to the app; denying sends it away with nothing made",
  );

  // The admin is offered steward and admin powers, never ticked, and gets one only by ticking it.
  const admin = await signIn(browser, ADMIN, "Admin Oauth");
  const k4 = pkce();
  await admin.page.goto(
    authorizeUrl({
      client_id: clientId,
      code_challenge: k4.challenge,
      scope: "read mine propose steward admin",
    }),
  );
  await hydrated(admin.page.getByRole("button", { name: "Approve", exact: true }));
  const adminBoxes = await admin.page
    .locator("input[name=scope]")
    .evaluateAll((els) =>
      (els as HTMLInputElement[]).map((e) => `${e.value}:${e.checked ? 1 : 0}`),
    );
  const a4 = await approve(
    admin,
    { client_id: clientId, code_challenge: k4.challenge, scope: "read mine propose steward admin" },
    { admin: true },
  );
  const t4 = await token({
    grant_type: "authorization_code",
    code: a4.searchParams.get("code") ?? "",
    client_id: clientId,
    code_verifier: k4.verifier,
  });
  check(
    adminBoxes.join() === "read:1,mine:1,propose:1,steward:0,admin:0" &&
      t4.body.scope === "read mine propose admin",
    "asked for every scope, the admin finds steward and admin unticked, and gets admin only by ticking it",
  );

  // Revoking on the Account page ends a signed-in token at once.
  // The row of exactly this token, by its id; once revoked, its form goes and its tag says so.
  const live = right.body.access_token as string;
  const { id: liveId } = await one<{ id: string }>(
    "select id from asylon.access_tokens where token_hash = $1",
    [createHash("sha256").update(live).digest("hex")],
  );
  await ada.page.goto("/members/account");
  const tokenRow = ada.page
    .locator("[data-token-row]")
    .filter({ has: ada.page.locator(`input[name=id][value="${liveId}"]`) });
  await hydrated(tokenRow.getByRole("button", { name: "Revoke" }));
  const usableBefore = (await mcpStatus(live)).status;
  await tokenRow.getByRole("button", { name: "Revoke" }).click();
  const revokedRow = ada.page
    .locator("[data-token-row]")
    .filter({ hasText: /revoked/ })
    .filter({ hasNot: ada.page.locator("form") });
  await ada.page.waitForFunction(
    (id) => !document.querySelector(`input[name=id][value="${id}"]`),
    liveId,
    { timeout: 240_000 },
  );
  check(
    usableBefore === 200 &&
      (await revokedRow.count()) >= 1 &&
      (await mcpStatus(live)).status === 401 &&
      (
        await one<{ why: string }>(
          "select revoked_why as why from asylon.access_tokens where id = $1",
          [liveId],
        )
      ).why === "member",
    "revoked on the Account page, the signed-in token is refused at once",
  );

  // The export lists approvals and never a code; deleting the account deletes them.
  const exported = (await (await ada.ctx.request.get("/members/account/export")).json()) as {
    app_approvals: Record<string, unknown>[];
  };
  const text = JSON.stringify(exported.app_approvals);
  check(
    exported.app_approvals.length >= 3 &&
      exported.app_approvals.every((a) => a.client_name && a.redirect_uri) &&
      !/asyo_|code_hash|code_challenge/.test(text),
    "the export lists each approval, its app and where it went, and never a code, its hash or its challenge",
  );
  await ada.page.goto("/members/account");
  await ada.page.getByLabel("Type your email address to confirm").fill(ADA);
  await ada.page.getByRole("button", { name: "Delete my account" }).click();
  await ada.page.waitForURL(/\/\?goodbye=1$/);
  check(
    (await count("select 1 from asylon.oauth_codes where member_id = $1", [ada.id])) === 0 &&
      (await count("select 1 from asylon.access_tokens where member_id = $1", [ada.id])) === 0,
    "deleting the account deletes its approvals and its tokens",
  );
} finally {
  await browser.close();
  listener.close();
  const left = await q<{ id: string }>("select id from asylon.members where email = any($1)", [
    EMAILS,
  ]);
  for (const { id } of left) {
    await db.query("delete from asylon.oauth_codes where member_id = $1", [id]);
    await db.query("delete from asylon.access_tokens where member_id = $1", [id]);
    await db.query("update asylon.ledger_entries set record = $2, salt = '' where member_id = $1", [
      id,
      JSON.stringify({ erased: true }),
    ]);
    await db.query("delete from asylon.sessions where member_id = $1", [id]);
    await db.query("delete from asylon.members where id = $1", [id]);
  }
  console.log(`removed ${left.length} test members with their codes and tokens`);
  await db.end();
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exit(1);
}
console.log(`\nall ${step} checks passed; shots in ${SHOTS}`);
