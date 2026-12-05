// Drives the MCP server (/api/mcp) end to end over real JSON-RPC, against a running local server
// whose sign-in mail goes to MAIL_DIR (never a real inbox) and whose ADMIN_EMAIL is the test admin:
//
//   ADMIN_EMAIL=test-admin@example.com OWNER_EMAILS=test-steward@example.com pnpm dev
//   node --env-file=.env tools/site/mcp.ts             (ORIGIN=http://localhost:4610 by default)
//
// Signed out it offers the public read tools only, and models a point without scoring what a point
// cannot give. A browser page of another site is refused, and so is a token that is unknown,
// revoked or expired. A new member signs in and makes a token on the Account page, both over plain
// HTTP as a browser without JavaScript would (the sign-in API, then the page's own forms), so the
// run needs no browser until the shots. The member proposes a place and is
// offered no steward or admin tool; a token with the mine scope reads what waits for them, and one
// without it does not. The admin makes a token, reads every proposal, features one and
// finds it on /location without the proposer's name or address, takes it off again and reads the
// audit log, where no address is shown whole. A real MCP client (the SDK's) connects and lists the
// tools. The new pages are checked with axe and photographed at phone and desk widths, light and
// dark (SHOTS=0 skips them; they need a browser, so run the whole under heavy). Both test accounts
// are deleted through their Account pages' forms at the end,
// which removes their tokens and proposals; the run's proposals are removed whatever happens.
//
// Tokens are held in memory and never printed. The database is the production one until launch:
// only test addresses are used, and only this run's own rows are removed. Each run asks for two
// sign-in codes: a new member's and the test admin's.
import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { type Browser, type BrowserContext, chromium } from "playwright-core";
import { SUPABASE_ROOT_CA } from "../../site/server/supabase-ca.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, withoutHotReload } from "../lib/chromium.ts";
import { clearTestLimits } from "../lib/limits.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const siteRequire = createRequire(join(ROOT, "site/package.json"));
const pg = siteRequire("pg") as typeof import("pg");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4610";
const MCP = `${ORIGIN}/api/mcp`;
const MAIL_DIR = process.env.MAIL_DIR;
const DATABASE_URL = process.env.DATABASE_URL;
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-mcp-shots");
const LOOK = process.env.SHOTS !== "0";
if (!MAIL_DIR || !DATABASE_URL)
  throw new Error("MAIL_DIR and DATABASE_URL must be set (node --env-file=.env).");
if (LOOK) mkdirSync(SHOTS, { recursive: true });

const ADMIN = process.env.ADMIN ?? "test-admin@example.com";
const stamp = Date.now();
const MEMBER = `test-mcp-member-${stamp}@example.com`;
const PROPOSER_NAME = `Test proposer ${stamp}`;
const PLACE = `Test place ${stamp}`;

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

const db = new pg.Client({
  connectionString: DATABASE_URL,
  ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(DATABASE_URL)
    ? false
    : { ca: SUPABASE_ROOT_CA, rejectUnauthorized: true },
});
async function q<T = Record<string, unknown>>(text: string, values: unknown[] = []): Promise<T[]> {
  return (await db.query(text, values)).rows as T[];
}

// --- JSON-RPC over HTTP, as any MCP client sends it ---

interface Rpc {
  status: number;
  headers: Headers;
  text: string;
  // biome-ignore lint/suspicious/noExplicitAny: a JSON-RPC answer, read field by field below
  body: any;
}

let nextId = 1;
async function rpc(
  method: string,
  params: unknown = {},
  opts: { token?: string; origin?: string; httpMethod?: string; raw?: string } = {},
): Promise<Rpc> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  };
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  if (opts.origin) headers.origin = opts.origin;
  const httpMethod = opts.httpMethod ?? "POST";
  const res = await fetch(MCP, {
    method: httpMethod,
    headers,
    body:
      httpMethod === "POST"
        ? (opts.raw ?? JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }))
        : undefined,
  });
  const text = await res.text();
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {}
  return { status: res.status, headers: res.headers, text, body };
}

/** Calls a tool; returns its structured answer, or its error text when it refused. */
async function call(name: string, args: Record<string, unknown>, token?: string) {
  const r = await rpc("tools/call", { name, arguments: args }, { token });
  if (r.status !== 200) throw new Error(`${name}: HTTP ${r.status} ${r.text.slice(0, 200)}`);
  const result = r.body?.result;
  return {
    error: result?.isError ? String(result.content?.[0]?.text ?? "") : null,
    data: result?.structuredContent as Record<string, unknown> | undefined,
    text: String(result?.content?.[0]?.text ?? ""),
  };
}
async function toolNames(token?: string): Promise<string[]> {
  const r = await rpc("tools/list", {}, { token });
  return (r.body?.result?.tools ?? []).map((t: { name: string }) => t.name);
}

/** An address of a test account, anywhere in a text. */
const ADDRESS = /test-[a-z0-9-]+@example\.com/;

// --- the browser ---

function latestCode(email: string, after: number): string {
  for (let i = 0; i < 40; i++) {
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

/** A signed-in member over HTTP: their cookies, as a browser would hold them. */
interface Who {
  jar: Map<string, string>;
  id: string;
  email: string;
}

function keep(jar: Map<string, string>, res: Response) {
  for (const c of res.headers.getSetCookie()) {
    const [pair = "", ...attrs] = c.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const gone = attrs.some((a) => /^\s*max-age=0\s*$/i.test(a));
    if (gone) jar.delete(name);
    else jar.set(name, pair.slice(at + 1).trim());
  }
}
const cookieHeader = (jar: Map<string, string>) => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");

async function http(jar: Map<string, string>, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("cookie", cookieHeader(jar));
  headers.set("origin", ORIGIN);
  const res = await fetch(`${ORIGIN}${path}`, { ...init, headers, redirect: "manual" });
  keep(jar, res);
  return res;
}

async function signIn(email: string): Promise<Who> {
  const jar = new Map<string, string>();
  const json = { "content-type": "application/json" };
  const sent = Date.now() - 1000;
  const asked = await http(jar, "/api/auth/code", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email }),
  });
  if (asked.status !== 200)
    throw new Error(`code for ${email}: ${asked.status} ${await asked.text()}`);
  const code = latestCode(email, sent);
  const verified = await http(jar, "/api/auth/verify", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email, code }),
  });
  if (verified.status !== 200) throw new Error(`verify ${email}: ${verified.status}`);
  const [m] = await q<{ id: string }>("select id from asylon.members where email = $1", [email]);
  if (!m) throw new Error(`${email} signed in but has no member row`);
  return { jar, id: m.id, email };
}

const htmlText = (v: string) =>
  v
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/**
 * Submits the form on a page that contains `marker`, as a browser without JavaScript does: its
 * hidden fields (React's action reference among them) and the given fields, posted to the page.
 */
async function submitForm(
  who: Who,
  path: string,
  marker: string,
  fields: [string, string][],
): Promise<{ status: number; html: string; location: string | null }> {
  const page = await (await http(who.jar, path)).text();
  const form = [...page.matchAll(/<form\b[\s\S]*?<\/form>/g)]
    .map((m) => m[0])
    .find((f) => f.includes(marker));
  if (!form) throw new Error(`no form with ${marker} on ${path}`);
  const body = new FormData();
  for (const tag of form.match(/<input\b[^>]*>/g) ?? []) {
    const attrs = Object.fromEntries(
      [...tag.matchAll(/([\w$:-]+)="([^"]*)"/g)].map((m) => [m[1], htmlText(m[2] ?? "")]),
    );
    if (attrs.type === "hidden" && attrs.name) body.append(attrs.name, attrs.value ?? "");
  }
  for (const [k, v] of fields) body.append(k, v);
  const res = await http(who.jar, path, { method: "POST", body });
  return { status: res.status, html: await res.text(), location: res.headers.get("location") };
}

/** Makes a token on the Account page with these scopes ticked; returns it, never printing it. */
async function makeToken(who: Who, name: string, scopes: string[]): Promise<string> {
  const res = await submitForm(who, "/members/account", "Make a token", [
    ["name", name],
    ["days", "90"],
    ...scopes.map((s): [string, string] => ["scope", s]),
  ]);
  const token = /data-token="[^"]*"[^>]*>(asy_[A-Za-z0-9_-]{43})</.exec(res.html)?.[1];
  if (!token) throw new Error(`no token shown after making ${name} (HTTP ${res.status})`);
  return token;
}

let browser: Browser | undefined;
async function contextOf(who: Who): Promise<BrowserContext> {
  browser ??= await chromium.launch({ args: CHROMIUM_ARGS });
  const ctx = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  // The session's cookies go as a header: Chrome will not take a __Host- cookie for plain http
  // through the protocol, though it keeps the one the server sets.
  await ctx.setExtraHTTPHeaders({ cookie: cookieHeader(who.jar) });
  return ctx;
}

async function look(who: Who, path: string, name: string, part?: string) {
  if (!LOOK) return;
  const ctx = await contextOf(who);
  for (const scheme of ["light", "dark"] as const) {
    for (const width of [390, 1440]) {
      const page = await ctx.newPage();
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (sideways > 0)
        problems.push(`${name} at ${width} ${scheme}: scrolls sideways by ${sideways}px`);
      for (const v of (await axeViolations(page)).filter(fails))
        problems.push(`${name} ${width} ${scheme}: ${v.id} (${v.impact}) ${v.targets.join(", ")}`);
      const file = join(SHOTS, `${name}-${width}-${scheme}.png`);
      if (part) await page.locator(part).screenshot({ path: file });
      else await page.screenshot({ path: file, fullPage: true });
      await page.close();
    }
  }
  await ctx.close();
}

// --- the run ---

await db.connect();
await clearTestLimits(db, [ADMIN]);
const made: string[] = [];
let settingsTouched = false;
try {
  // Signed out.
  const init = await rpc("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "asylon-mcp-proof", version: "1" },
  });
  check(
    init.status === 200 && init.body?.result?.serverInfo?.name === "asylon",
    "initialize answers as asylon",
  );
  check(/signed out/.test(init.body.result.instructions), "its instructions say it is signed out");
  const anon = await toolNames();
  check(
    anon.includes("model_point") &&
      anon.includes("get_choice") &&
      !anon.some((n) => /propose|feature|audit|list_proposals/.test(n)),
    `signed out, only the ${anon.length} public read tools are offered`,
  );
  const choice = await call("get_choice", {});
  check(!choice.error && typeof choice.data?.rule === "string", "get_choice gives the rule");
  check(choice.text === JSON.stringify(choice.data), "the text content is the same JSON");
  // In Uruguay the homes share one planted filter, so no septic home-site rule applies there.
  const standing = (r: string) =>
    call("plan_village", { region: r, people: 30 }).then(
      (x) => (x.data?.regional_inputs_standing_in ?? []) as string[],
    );
  const uy = await standing("uy-sierras");
  check(
    !uy.some((b) => b.startsWith("septic_site_")) && uy.includes("well_casing_ft"),
    `plan_village names no septic rule as standing in for Uruguay: ${uy.join(", ")}`,
  );
  const point = await call("model_point", { lat: -34.4, lon: -55.2, country: "UY" });
  const computed = (point.data?.computed ?? []) as { id: string; score: number }[];
  const missing = (point.data?.missing ?? []) as { id: string }[];
  check(
    computed.some((c) => c.id === "nuclear_distance") &&
      missing.some((m) => m.id === "water") &&
      !computed.some((c) => missing.some((m) => m.id === c.id)),
    `model_point scores ${computed.length} criteria and leaves ${missing.length} to research`,
  );
  check(
    !("overall" in (point.data ?? {})) && !("rank" in (point.data ?? {})),
    "a point gets no overall score and no rank",
  );
  const bad = await call("model_point", { lat: 95, lon: 0, country: "UY" });
  check(bad.error && /lat/.test(bad.error), "a latitude of 95 is refused");
  const notMine = await call("propose_place", {
    name: PLACE,
    lat: 1,
    lon: 1,
    country: "GH",
    why: "x".repeat(30),
  });
  check(notMine.error && /not found/.test(notMine.error), "signed out, proposing is not offered");

  // Refusals before any tool runs.
  const foreign = await rpc("tools/list", {}, { origin: "https://elsewhere.example" });
  check(foreign.status === 403, "a page of another site is refused (403)");
  const own = await rpc("tools/list", {}, { origin: ORIGIN });
  check(own.status === 200, "a page of this site is answered");
  const get = await rpc("", undefined, { httpMethod: "GET" });
  check(get.status === 405 && get.headers.get("allow") === "POST", "GET is 405, POST only");
  const unknown = await rpc("tools/list", {}, { token: `asy_${"A".repeat(43)}` });
  check(
    unknown.status === 401 && /invalid_token/.test(unknown.headers.get("www-authenticate") ?? ""),
    "an unknown token is refused (401, WWW-Authenticate)",
  );
  const malformed = await rpc("tools/list", {}, { token: "not-a-token" });
  check(malformed.status === 401, "a malformed token is refused (401)");

  // A member.
  const member = await signIn(MEMBER);
  await q("update asylon.members set display_name = $1 where id = $2", [PROPOSER_NAME, member.id]);
  const account = await (await http(member.jar, "/members/account")).text();
  const scopeBoxes = (account.match(/<input\b[^>]*name="scope"[^>]*>/g) ?? []).map(
    (tag) => /value="([a-z]+)"/.exec(tag)?.[1],
  );
  check(
    scopeBoxes.join() === "read,mine,propose",
    `a member may give a token read, mine and propose, nothing more (offered: ${scopeBoxes.join() || "none"})`,
  );
  const memberToken = await makeToken(member, `proof ${stamp}`, ["propose"]);
  check(/^asy_[A-Za-z0-9_-]{43}$/.test(memberToken), "the Account page shows the new token once");
  const [stored] = await q<{ token_hash: string; scopes: string[] }>(
    "select token_hash, scopes from asylon.access_tokens where member_id = $1",
    [member.id],
  );
  check(
    stored &&
      stored.token_hash !== memberToken &&
      !stored.token_hash.includes(memberToken.slice(4)),
    "only the token's hash is stored",
  );
  const mine = await toolNames(memberToken);
  check(
    mine.includes("propose_place") &&
      mine.includes("withdraw_proposal") &&
      !mine.includes("list_proposals") &&
      !mine.includes("feature_proposal") &&
      !mine.includes("read_audit_log"),
    "a member's token is offered proposing, and no steward or admin tool",
  );
  const who = await call("get_connection", {}, memberToken);
  check(
    who.data?.role === "member" && ((who.data?.scopes ?? []) as string[]).join() === "read,propose",
    "get_connection says who it reads as, a member with read and propose",
  );
  const proposed = await call(
    "propose_place",
    {
      name: PLACE,
      lat: -33.987654,
      lon: -54.912345,
      country: "uy",
      why: "A test proposal from the MCP proof: wet hills, cheap land, far from targets.",
      sources: [{ url: "https://example.org/test", says: "A test source for the proof." }],
    },
    memberToken,
  );
  const pid = (proposed.data?.proposal as { id: string } | undefined)?.id;
  check(!proposed.error && pid, "a member proposes a place through propose_place");
  made.push(pid);
  const mineNow = await call("my_proposals", {}, memberToken);
  check(
    ((mineNow.data?.proposals ?? []) as { id: string }[]).some((p) => p.id === pid),
    "my_proposals lists it",
  );
  const sneak = await call(
    "feature_proposal",
    { id: pid, reason: "Featuring my own place." },
    memberToken,
  );
  check(
    sneak.error && /not found/.test(sneak.error),
    "a member's feature_proposal call is refused",
  );
  const sneakLog = await call("read_audit_log", {}, memberToken);
  check(sneakLog.error, "a member's read_audit_log call is refused");

  // What waits for the member, through a token that holds the mine scope. The propose token above
  // was made without it, so it reads none of the member's own records.
  check(
    !mine.includes("waiting_for_me"),
    "a token without the mine scope is not offered waiting_for_me",
  );
  const blind = await call("waiting_for_me", {}, memberToken);
  check(blind.error, "and its waiting_for_me call is refused");
  // A wallet past its planned refresh. No next_due_at, so no email is sent for it.
  const moved = new Date(Date.now() - 300 * 86_400_000).toISOString().slice(0, 10);
  const [rem] = await q<{ id: number }>(
    `insert into asylon.refresh_reminders (member_id, label, lock_blocks, moved_on)
     values ($1, $2, 52560, $3::date) returning id::int as id`,
    [member.id, `MCP proof wallet ${stamp}`, moved],
  );
  const mineToken = await makeToken(member, `proof mine ${stamp}`, ["mine"]);
  const mineTools = await toolNames(mineToken);
  check(
    mineTools.includes("waiting_for_me") && !mineTools.includes("propose_place"),
    "a token with only the mine scope is offered waiting_for_me and not proposing",
  );
  const waits = await call("waiting_for_me", {}, mineToken);
  const due = (
    (waits.data?.refresh ?? []) as { reminder: number; name: string; state: string; link: string }[]
  ).find((r) => r.reminder === rem?.id);
  check(
    !waits.error &&
      due?.name === `MCP proof wallet ${stamp}` &&
      due.state === "due a refresh" &&
      due.link === `${ORIGIN}/members/reminders#reminder-${rem?.id}` &&
      Array.isArray(waits.data?.proposals) &&
      (waits.data?.exchange as { waiting: number } | undefined)?.waiting === 0,
    "waiting_for_me lists the member's wallet due a refresh, with its link, and nothing else waiting",
  );
  const [created] = await q<{ detail: Record<string, string> }>(
    "select detail from asylon.audit_log where action = 'proposal.created' and detail->>'proposal' = $1",
    [pid],
  );
  check(
    created?.detail.via === "mcp" && created.detail.token === `proof ${stamp}`,
    "the proposal is audited under the member and the token's name",
  );

  // The founder.
  const admin = await signIn(ADMIN);
  const adminToken = await makeToken(admin, `proof admin ${stamp}`, [
    "mine",
    "propose",
    "steward",
    "admin",
  ]);
  const all = await toolNames(adminToken);
  check(
    all.includes("feature_proposal") &&
      all.includes("read_audit_log") &&
      all.includes("list_proposals"),
    `the admin's token is offered every tool (${all.length})`,
  );
  const adminWaits = await call("waiting_for_me", {}, adminToken);
  check(
    !adminWaits.error && !adminWaits.text.includes("MCP proof wallet"),
    "the admin's waiting_for_me reads only the admin's own records, never the member's",
  );
  const listed = await call("list_proposals", { status: "proposed" }, adminToken);
  const seen = (
    (listed.data?.proposals ?? []) as { id: string; proposer: { display_name: string } }[]
  ).find((p) => p.id === pid);
  check(seen?.proposer.display_name === PROPOSER_NAME, "list_proposals names the proposer");
  check(!ADDRESS.test(listed.text), "list_proposals shows no address");
  const reason = `A proof run featured this test place on ${new Date(stamp).toISOString().slice(0, 10)}.`;
  const featured = await call("feature_proposal", { id: pid, reason }, adminToken);
  check(
    (featured.data?.proposal as { status: string } | undefined)?.status === "featured",
    "the admin features it",
  );
  const again = await call(
    "hand_to_research",
    { id: pid, note: "Not yet, this is a proof." },
    adminToken,
  );
  check(!again.error, "and may hand it to research");
  const twice = await call("mark_scored", { id: pid, region_id: "zz-no-such-region" }, adminToken);
  check(
    twice.error && /not a scored region/.test(twice.error),
    "marking it scored as an unknown region is refused",
  );

  const location = await fetch(`${ORIGIN}/location`).then((r) => r.text());
  check(location.includes(`data-place="${pid}"`), "it appears on /location");
  check(location.includes(reason.replace(/'/g, "&#x27;")), "with the founder's reason");
  check(location.includes("about 34.0°S, 54.9°W"), "at its point to one decimal");
  check(
    !location.includes("33.98") && !location.includes(PROPOSER_NAME) && !ADDRESS.test(location),
    "without the precise point, the proposer's name or any address",
  );
  await look(admin, "/location#considering", "location-considering", "section:has(#considering)");
  await look(admin, "/members/admin/candidates", "admin-candidates");

  const back = await call(
    "decline_proposal",
    { id: pid, reason: "Only a proof run's test place." },
    adminToken,
  );
  check(
    (back.data?.proposal as { status: string } | undefined)?.status === "declined",
    "the admin declines it",
  );
  const gone = await fetch(`${ORIGIN}/location`).then((r) => r.text());
  check(!gone.includes(`data-place="${pid}"`), "and it leaves /location");
  const wrong = await call("withdraw_proposal", { id: pid }, memberToken);
  check(
    wrong.error && /cannot be withdrawn/.test(wrong.error),
    "a declined place cannot be withdrawn",
  );

  const log = await call("read_audit_log", { limit: 50, action: "admin.proposal_" }, adminToken);
  const entries = (log.data?.entries ?? []) as { action: string; detail: { proposal?: string } }[];
  check(
    ["admin.proposal_feature", "admin.proposal_research", "admin.proposal_decline"].every((a) =>
      entries.some((e) => e.action === a && e.detail.proposal === pid),
    ),
    "read_audit_log shows each decision",
  );
  check(!ADDRESS.test(log.text), "the audit log tool shows no address whole");
  const auditPage = await (await http(admin.jar, "/members/admin/audit")).text();
  check(
    auditPage.includes(`Featured the proposed place ${PLACE}, through the token`),
    "the admin's audit page says what was featured and through which token",
  );
  const exported = await (await http(member.jar, "/members/account/export")).text();
  check(
    exported.includes(`proof ${stamp}`) && exported.includes(pid) && !/token_hash/.test(exported),
    "the member's export holds their token and proposal, never the token's hash",
  );

  // The founder's settings, under the admin page's own rules. A save is made and undone only while
  // nothing is set: a setting in force is the founder's.
  const versions = async () =>
    (await q<{ n: number }>("select count(*)::int as n from asylon.settings_versions"))[0]?.n ?? 0;
  const v0 = await versions();
  const before = await call("get_settings", {});
  const inForce = (before.data?.in_force ?? []) as { key: string }[];
  check(
    !before.error && Array.isArray(before.data?.in_force) && Array.isArray(before.data?.at_default),
    "signed out, get_settings says what is set and what is at the default",
  );
  check(
    !(await toolNames(memberToken)).includes("save_setting"),
    "a member's token is not offered save_setting",
  );
  const memberSave = await call(
    "save_setting",
    { key: "plan.people", value: 40, reason: "A member tries to set it." },
    memberToken,
  );
  check(memberSave.error, "a member's save_setting call is refused");
  const tiny = await call(
    "save_setting",
    { key: "plan.people", value: 5, reason: "Too small to be a village." },
    adminToken,
  );
  check(tiny.error && /planned for/.test(tiny.error), `a village of 5 is refused: "${tiny.error}"`);
  const bare = await call(
    "save_setting",
    { key: "plan.people", value: 40, reason: "" },
    adminToken,
  );
  check(bare.error, "a save with no reason is refused");
  check((await versions()) === v0, "nothing was written by the refused saves");
  if (inForce.length === 0) {
    const published = (await call("get_choice", {})).data?.published_people as number;
    const size = published === 40 ? 50 : 40;
    const saved = await call(
      "save_setting",
      { key: "plan.people", value: size, reason: `Proof run ${stamp}.` },
      adminToken,
    );
    settingsTouched = true;
    check(
      !saved.error && typeof saved.data?.version === "number",
      "the admin saves a village size",
    );
    const after = await call("get_choice", {});
    check(after.data?.people === size, `get_choice now plans for ${size} people`);
    const shown = await call("get_settings", {});
    const people = (
      (shown.data?.in_force ?? []) as { key: string; reason: string; set_by: string }[]
    ).find((x) => x.key === "plan.people");
    check(
      people?.reason === `Proof run ${stamp}.` && people.set_by === "the founder",
      "get_settings shows the reason and says the founder set it",
    );
    const [audited] = await q<{ detail: { via?: string; token?: string } }>(
      "select detail from asylon.audit_log where action = 'admin.setting_saved' order by id desc limit 1",
    );
    check(
      audited?.detail.via === "mcp" && audited.detail.token === `proof admin ${stamp}`,
      "the save is audited under the token's name",
    );
    const reset = await call(
      "save_setting",
      { key: "plan.people", value: null, reason: `Proof run ${stamp} ends.` },
      adminToken,
    );
    check(!reset.error, "the admin puts it back to the published default");
    check(
      (await call("get_choice", {})).data?.people === published,
      "and get_choice plans for the published size again",
    );
  } else {
    console.log(
      `  (a setting is in force, so no save is made: ${inForce.map((x) => x.key).join(", ")})`,
    );
  }

  // A real MCP client: the SDK's own, over Streamable HTTP.
  const { Client } = siteRequire("@modelcontextprotocol/sdk/client/index.js");
  const { StreamableHTTPClientTransport } = siteRequire(
    "@modelcontextprotocol/sdk/client/streamableHttp.js",
  );
  const client = new Client({ name: "asylon-mcp-proof", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(MCP), {
      requestInit: { headers: { authorization: `Bearer ${memberToken}` } },
    }),
  );
  const listedBySdk = (await client.listTools()).tools as { name: string }[];
  const roadmap = await client.callTool({ name: "get_roadmap", arguments: {} });
  await client.close();
  check(
    listedBySdk.length === mine.length && !roadmap.isError,
    `the SDK client lists the member's ${listedBySdk.length} tools and calls one`,
  );

  // The pages.
  await look(member, "/members/places", "member-places");
  await look(member, "/members/account/connect", "account-connect");
  await look(member, "/members/account", "account");
  if (LOOK) ok("the new pages photographed and checked with axe at 390 and 1440, light and dark");

  // Ending tokens.
  const [row] = await q<{ id: string }>(
    "select id from asylon.access_tokens where member_id = $1 and name = $2",
    [member.id, `proof ${stamp}`],
  );
  const revoking = await submitForm(member, "/members/account", `value="${row?.id}"`, []);
  check(/Revoked/.test(revoking.html), "the member revokes the token on the Account page");
  const revoked = await rpc("tools/list", {}, { token: memberToken });
  check(revoked.status === 401, "a revoked token is refused at once");
  await q(
    `update asylon.access_tokens set created_at = now() - interval '2 days', expires_at = now() - interval '1 day'
      where member_id = $1 and name = $2`,
    [admin.id, `proof admin ${stamp}`],
  );
  const expired = await rpc("tools/list", {}, { token: adminToken });
  check(expired.status === 401, "an expired token is refused");

  // Leaving: both test accounts deleted through their own Account pages.
  for (const w of [member, admin]) {
    const gone = await submitForm(w, "/members/account", "Delete my account", [
      ["confirm", w.email],
    ]);
    if (!(gone.status === 303 && /goodbye=1/.test(gone.location ?? "")))
      throw new Error(`deleting ${w.id}: HTTP ${gone.status}`);
  }
  const left = await q<{ n: string }>(
    `select (select count(*) from asylon.access_tokens where member_id in ($1, $2))
          + (select count(*) from asylon.proposals where id = $3) as n`,
    [member.id, admin.id, pid],
  );
  check(
    Number(left[0]?.n) === 0,
    "deleting the accounts removed their tokens and the declined proposal",
  );
} finally {
  await browser?.close();
  if (made.length) await db.query("delete from asylon.proposals where id = any($1)", [made]);
  // The versions this run saved, and their ledger entries while no batch holds them.
  if (settingsTouched) {
    await db.query(
      "delete from asylon.ledger_entries where kind = 'setting' and batch_id is null and ref_id in (select 'plan.people#' || id from asylon.settings_versions where reason like $1)",
      [`Proof run ${stamp}%`],
    );
    await db.query("delete from asylon.settings_versions where reason like $1", [
      `Proof run ${stamp}%`,
    ]);
  }
  // This run's tokens, if it stopped before the accounts were deleted.
  await db.query("delete from asylon.access_tokens where name = any($1)", [
    [`proof ${stamp}`, `proof admin ${stamp}`],
  ]);
  await db.query("delete from asylon.members where email = $1", [MEMBER]);
  await db.end();
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nall ${step} checks passed${LOOK ? `; shots in ${SHOTS}` : ""}`);
}
