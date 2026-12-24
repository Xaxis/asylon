// Walks the path to join end to end, against a running local server whose sign-in mail goes to
// MAIL_DIR (never a real inbox), whose OWNER_EMAILS names the test steward and whose ADMIN_EMAIL is
// the test admin:
//
//   OWNER_EMAILS=test-steward@example.com ADMIN_EMAIL=test-admin@example.com pnpm dev
//   node --env-file=.env tools/site/apply.ts
//
// Two applicants. The first signs up, takes the steps the portal can see (profile, letter of
// intent, code of conduct, skills, Phase 0) and one only a steward can record (the introductory
// call), applies to become a candidate, is asked for more by the admin, answers, and is accepted:
// the stage moves with a ledger entry that carries no address, every decision is in the audit log,
// and each is emailed. The second withdraws, applies again, is declined by a steward naming the
// criterion, asks the stewards to reconsider, is declined again by the admin, cannot ask twice, and
// is held to the cooling period the data file sets, counted from the first decline. The admin's
// question goes through the MCP server, with a token made on the Account page: list_applications
// shows the queue without addresses, decide_application refuses a decline on beliefs, and the
// question is audited under the token's name. On the way: applying before the
// steps are done, a second open application, a bad answer and a non-steward's decision are each
// refused on the server; the queue is closed to signed-out visitors, to members and (the admin's
// copy) to stewards; the member's export carries their applications without steward addresses.
//
// The walk posts the portal's own forms as a browser without JavaScript would, so it is light on
// the box. With LOOK=1 (the default) it also opens the member home, the application form, the
// queues (one with a request to reconsider) and the stewards' page in Chromium at 390 and 1440 px, light and dark, checks each with
// axe and for sideways scroll, saves shots, and checks the milestone shows once, still under
// reduced motion. Run it under bin/heavy when it looks. LOOK=0 skips the browser.
//
// The database is the production one until launch: only test addresses are used, and every account
// this run made is deleted through its own Account page at the end (ledger entries stay, erased).
// Each run asks for 4 sign-in codes; STEWARD may name a second test steward, so the shared one keeps
// its daily codes for tools/site/portal.ts and admin.ts. DEVICES may name a file where the run keeps
// each address's device cookie, as a browser keeps it: a later run then signs the admin and the
// steward in on their own device's budget, not the address's, which other runs share.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { type Browser, chromium } from "playwright-core";
import { SUPABASE_ROOT_CA } from "../../site/server/supabase-ca.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, withoutHotReload } from "../lib/chromium.ts";
import { clearTestLimits } from "../lib/limits.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const pg = createRequire(join(ROOT, "site/package.json"))("pg") as typeof import("pg");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4610";
const MAIL_DIR = process.env.MAIL_DIR;
const DATABASE_URL = process.env.DATABASE_URL;
const LOOK = process.env.LOOK !== "0";
const DEVICES = process.env.DEVICES;
const DEVICE_COOKIE = "__Host-asylon_device";
const devices: Record<string, string> =
  DEVICES && existsSync(DEVICES) ? JSON.parse(readFileSync(DEVICES, "utf8")) : {};
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-apply-shots");
if (!MAIL_DIR || !DATABASE_URL)
  throw new Error("MAIL_DIR and DATABASE_URL must be set (node --env-file=.env).");
if (LOOK) mkdirSync(SHOTS, { recursive: true });

const ADMIN = process.env.ADMIN ?? "test-admin@example.com";
const STEWARD = process.env.STEWARD ?? "test-steward@example.com";
const stamp = Date.now();
const A = `test-apply-a-${stamp}@example.com`;
const B = `test-apply-b-${stamp}@example.com`;
const COOLING_DAYS = (
  JSON.parse(readFileSync(join(ROOT, "data/pathway.json"), "utf8")) as { cooling_days: number }
).cooling_days;
// Dates as the pages write them, and as the mail does.
const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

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

// Pages and forms, read from the HTML the server sends ----------------------------------------------

const decode = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
/** The words of some HTML, as a reader sees them. */
const textOf = (html: string) =>
  decode(
    html
      .replace(/<script[\s\S]*?<\/script>/g, "")
      .replace(/<!-- -->/g, "")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .replace(/ ([.,:;)])/g, "$1")
    .trim();
const mainOf = (html: string) => /<main\b[\s\S]*<\/main>/.exec(html)?.[0] ?? "";
/** From an attribute to the end of the element it opens, for elements that do not nest. */
function part(html: string, marker: string, end: string): string {
  const found = html.indexOf(marker);
  if (found < 0) return "";
  const at = html.lastIndexOf("<", found);
  const stop = html.indexOf(end, at);
  return html.slice(at, stop < 0 ? undefined : stop);
}
const attr = (tag: string, name: string) => {
  const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag);
  return m ? decode(m[1] as string) : null;
};
const said = (html: string) =>
  [...html.matchAll(/<p\b[^>]*role="(?:status|alert)"[^>]*>([\s\S]*?)<\/p>/g)]
    .map((m) => textOf(m[1] as string))
    .filter(Boolean);

interface Form {
  inner: string;
  hidden: [string, string][];
}
/** The form whose submit button reads exactly so, with its hidden fields. */
function formWith(html: string, button: string): Form {
  for (const m of html.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/g)) {
    const inner = m[1] as string;
    const buttons = [...inner.matchAll(/<button\b[^>]*type="submit"[^>]*>([\s\S]*?)<\/button>/g)];
    if (!buttons.some((b) => textOf(b[1] as string) === button)) continue;
    const hidden = [...inner.matchAll(/<input\b[^>]*type="hidden"[^>]*>/g)].map(
      (t): [string, string] => [attr(t[0], "name") ?? "", attr(t[0], "value") ?? ""],
    );
    return { inner, hidden };
  }
  throw new Error(`No form with a "${button}" button`);
}

// People, kept as a browser keeps cookies -----------------------------------------------------------

class Person {
  jar = new Map<string, string>();
  id = "";
  /** Whether this run made the account, and so deletes it at the end. */
  made = false;
  readonly email: string;
  constructor(email: string) {
    this.email = email;
  }
  get cookie() {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  keep(res: Response) {
    for (const c of res.headers.getSetCookie()) {
      const pair = c.split(";")[0] as string;
      const i = pair.indexOf("=");
      const [k, v] = [pair.slice(0, i), pair.slice(i + 1)];
      if (!v || /max-age=0\b/i.test(c)) this.jar.delete(k);
      else this.jar.set(k, v);
    }
  }
}
const made: Person[] = [];

interface Seen {
  status: number;
  location: string | null;
  html: string;
  said: string[];
}
async function seen(res: Response, who: Person | null): Promise<Seen> {
  who?.keep(res);
  const html = await res.text();
  return { status: res.status, location: res.headers.get("location"), html, said: said(html) };
}
const open = async (who: Person | null, path: string) =>
  seen(
    await fetch(ORIGIN + path, { headers: who ? { cookie: who.cookie } : {}, redirect: "manual" }),
    who,
  );
/** Posts a form as its page would without JavaScript: its hidden fields, then these. */
async function post(
  who: Person,
  path: string,
  form: Form,
  fields: Record<string, string | string[]>,
): Promise<Seen> {
  const body = new FormData();
  for (const [k, v] of form.hidden) if (!(k in fields)) body.append(k, v);
  for (const [k, v] of Object.entries(fields)) for (const x of [v].flat()) body.append(k, x);
  return seen(
    await fetch(ORIGIN + path, {
      method: "POST",
      body,
      headers: { cookie: who.cookie, origin: ORIGIN },
      redirect: "manual",
    }),
    who,
  );
}

function mailFor(email: string, after: number): { name: string; text: string }[] {
  return readdirSync(MAIL_DIR as string)
    .filter((f) => f.endsWith(`-${email}.txt`))
    .map((f) => join(MAIL_DIR as string, f))
    .filter((f) => statSync(f).mtimeMs >= after)
    .sort()
    .map((f) => ({ name: f, text: readFileSync(f, "utf8") }));
}
function latestCode(email: string, after: number): string {
  for (let i = 0; i < 40; i++) {
    const code = mailFor(email, after)
      .map((m) => /^\s{4}(\d{6})$/m.exec(m.text)?.[1])
      .filter(Boolean)
      .at(-1);
    if (code) return code;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
  }
  throw new Error(`No sign-in mail for ${email}`);
}
/** The latest mail to someone since a moment whose subject reads so: the window reaches a second
 * back, so an earlier mail with the same subject can fall inside it when steps come quickly. */
const mailed = (email: string, after: number, subject: string) =>
  mailFor(email, after).findLast((m) => m.text.includes(`\nSubject: ${subject}\n`));

async function signIn(email: string): Promise<Person> {
  const who = new Person(email);
  const device = devices[email];
  if (device) who.jar.set(DEVICE_COOKIE, device);
  let sent = 0;
  for (let tries = 0; ; tries++) {
    sent = Date.now() - 1000;
    const res = await fetch(`${ORIGIN}/api/auth/code`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, cookie: who.cookie },
      body: JSON.stringify({ email }),
    });
    who.keep(res);
    if (res.status === 200) break;
    const b = (await res.json()) as { retry_after?: number; message?: string };
    // A code asked for this address in the last 30 seconds (an earlier run): wait it out once.
    if (res.status !== 429 || !b.retry_after || b.retry_after > 60 || tries > 1)
      throw new Error(`${email}: ${res.status} ${b.message ?? ""}`);
    await new Promise((f) => setTimeout(f, (b.retry_after as number) * 1000 + 1000));
  }
  const res = await fetch(`${ORIGIN}/api/auth/verify`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN, cookie: who.cookie },
    body: JSON.stringify({ email, code: latestCode(email, sent) }),
  });
  who.keep(res);
  const b = (await res.json()) as { ok?: boolean; new_member?: boolean; message?: string };
  if (res.status !== 200) throw new Error(`${email}: ${res.status} ${b.message ?? ""}`);
  const kept = who.jar.get(DEVICE_COOKIE);
  if (DEVICES && kept && kept !== device && [ADMIN, STEWARD].includes(email)) {
    devices[email] = kept;
    writeFileSync(DEVICES, JSON.stringify(devices), { mode: 0o600 });
  }
  who.made = b.new_member === true;
  if (who.made) made.push(who);
  const [m] = await q<{ id: string }>("select id from asylon.members where email = $1", [email]);
  if (!m) throw new Error(`${email} signed in but has no member row`);
  who.id = m.id;
  return who;
}

// Looking, in a real browser, when LOOK is on ---------------------------------------------------------

let browser: Browser | null = null;
async function context(who: Person, reducedMotion: "reduce" | "no-preference" = "no-preference") {
  browser ??= await chromium.launch({ args: CHROMIUM_ARGS });
  // next dev reloads open pages whenever any worktree changes: the look keeps the page's hot-reload
  // socket, so it hydrates, but never hears a reload.
  const ctx = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN, reducedMotion }));
  await ctx.addCookies(
    [...who.jar].map(([name, value]) => ({
      name,
      value,
      domain: new URL(ORIGIN).hostname,
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Lax" as const,
    })),
  );
  return ctx;
}
/**
 * Each width and scheme: no sideways scroll, axe clean, a shot. The milestone option forgets the
 * milestone was seen, then waits for it and for its drawing to end before axe and the shot: it is
 * shown only once the page hydrates, which on a busy box comes late. A page that lists every member
 * of the shared database is checked but not photographed, so no real member's details land in a
 * shot.
 */
async function look(
  who: Person,
  path: string,
  name: string,
  { milestone = false, shot = true }: { milestone?: boolean; shot?: boolean } = {},
) {
  if (!LOOK) return;
  const ctx = await context(who);
  if (milestone)
    await ctx.addInitScript(() => {
      try {
        window.localStorage.removeItem("asylon.milestone");
      } catch {}
    });
  for (const scheme of ["light", "dark"] as const) {
    for (const width of [390, 1440]) {
      const page = await ctx.newPage();
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      if (milestone) {
        await page.locator("section[data-milestone]").waitFor({ timeout: 120_000 });
        await page.waitForFunction(() =>
          document.getAnimations().every((a) => a.playState !== "running"),
        );
      }
      if (new URL(page.url()).pathname !== new URL(path, ORIGIN).pathname)
        problems.push(`${name}: opened ${page.url()}, not ${path}`);
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (sideways > 0)
        problems.push(`${name} at ${width} ${scheme}: scrolls sideways by ${sideways}px`);
      for (const v of (await axeViolations(page)).filter(fails))
        problems.push(`${name} ${width} ${scheme}: ${v.id} (${v.impact}) ${v.targets.join(", ")}`);
      if (shot)
        await page.screenshot({
          path: join(SHOTS, `${name}-${width}-${scheme}.png`),
          fullPage: true,
        });
      await page.close();
    }
  }
  await ctx.close();
  ok(`${path} as ${name}: checked at 390 and 1440, light and dark${shot ? ", with shots" : ""}`);
}

// The MCP server, as an assistant holding a steward's token reaches it ---------------------------------

/** Makes a token on the Account page with these scopes ticked; returns it, never printing it. */
async function makeToken(who: Person, name: string, scopes: string[]): Promise<string> {
  const page = await open(who, "/members/account");
  const r = await post(who, "/members/account", formWith(page.html, "Make a token"), {
    name,
    days: "90",
    scope: scopes,
  });
  const token = /data-token="[^"]*"[^>]*>(asy_[A-Za-z0-9_-]{43})</.exec(r.html)?.[1];
  if (!token) throw new Error(`no token shown after making ${name} (HTTP ${r.status})`);
  return token;
}
let rpcId = 1;
/** Calls a tool; its structured answer, or its error text when it refused. */
async function tool(token: string, name: string, args: Record<string, unknown>) {
  const res = await fetch(`${ORIGIN}/api/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: rpcId++,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });
  const text = await res.text();
  if (res.status !== 200) throw new Error(`${name}: HTTP ${res.status} ${text.slice(0, 200)}`);
  const result = (JSON.parse(text) as { result?: Record<string, unknown> }).result as
    | {
        isError?: boolean;
        content?: { text?: string }[];
        structuredContent?: Record<string, unknown>;
      }
    | undefined;
  return {
    error: result?.isError ? String(result.content?.[0]?.text ?? "") : null,
    data: result?.structuredContent,
    text: String(result?.content?.[0]?.text ?? ""),
  };
}
const TOKEN_NAME = `apply proof ${stamp}`;

// The walk ------------------------------------------------------------------------------------------

const good = {
  charter_accept: "on",
  charter_questions: "How are disagreements about the common land settled in the first year?",
  hours_per_month: "12",
  availability: "some",
  taking_part:
    "I joined the last introductory call and I can help write up the water plan this winter.",
  skills_note: "Mostly hands on: I have kept a vegetable garden and fixed small engines for years.",
  means: "mix",
  relocate_window: "within_5y",
  anything_else: "",
};
/** What a post came to, for a check's words: status, where it went, what the page said. */
const came = (r: Seen) => `${r.status} ${r.location ?? ""} ${r.said.join(" ")}`.trim();
/** The stage someone's journey marks as theirs, from the member home. */
const hereOn = (html: string) => /data-state="now" data-stage="(\w+)"/.exec(html)?.[1];
const nextStep = (html: string) =>
  textOf(part(mainOf(html), 'aria-labelledby="next-step"', "</section>"));

/** Signs a document as the member, through its page's own form. */
async function sign(who: Person, doc: string, name: string) {
  const page = await open(who, `/members/agreements/${doc}`);
  const r = await post(who, `/members/agreements/${doc}`, formWith(page.html, "Sign"), {
    name,
    agree: "on",
  });
  check(
    r.status === 303 && r.location?.includes(`/members/agreements/${doc}?signed=`),
    `${who.email.split("-")[2]} signs ${doc}`,
  );
}
/** The portal's steps for a correspondent, short of the call: conduct, 3 skills, 3 Phase 0 items. */
async function correspondentSteps(who: Person, name: string) {
  await sign(who, "code-of-conduct", name);
  const skills = await open(who, "/members/skills");
  const ids = [...skills.html.matchAll(/name="skill:([\w-]+)"/g)].map((m) => m[1] as string);
  const firstThree = [...new Set(ids)].slice(0, 3);
  const s = await post(who, "/members/skills", formWith(skills.html, "Save skills"), {
    ...Object.fromEntries(firstThree.map((id) => [`skill:${id}`, "2"])),
  });
  check(s.said.includes("Saved 3 skills."), "rates three skills");
  const p0 = await open(who, "/members/phase-0");
  const items = [...p0.html.matchAll(/name="done" value="([^"]+)"/g)].map((m) => m[1] as string);
  const r = await post(who, "/members/phase-0", formWith(p0.html, "Save progress"), {
    done: items.slice(0, 3),
  });
  check(r.status === 200 && r.said.length > 0, `ticks three Phase 0 items: "${r.said.join(" ")}"`);
}
async function introduce(who: Person, name: string) {
  const page = await open(who, "/members/profile");
  const r = await post(who, "/members/profile", formWith(page.html, "Save profile"), {
    display_name: name,
    home_region: "Test Valley",
    about: "A test applicant for the path to join, made and removed by tools/site/apply.ts.",
  });
  check(r.said.includes("Saved."), "saves a profile");
}
/** A steward records the introductory call for a member, from the stewards' page. */
async function recordCall(steward: Person, member: Person) {
  const page = await open(steward, "/members/stewards");
  // "Calls and visits" lists them with the call their stage asks for, and records it in place.
  check(
    page.html.includes(`data-due="intro-call" data-member="${member.email}"`),
    "the stewards' calls and visits list the member's introductory call",
  );
  const forms = [...page.html.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/g)]
    .map((m) => m[0])
    .filter((f) => f.includes(`value="${member.id}"`) && />Record it</.test(f));
  check(forms.length === 1, "the stewards' page offers to record the call for the member");
  const r = await post(steward, "/members/stewards", formWith(forms[0] as string, "Record it"), {
    note: "Test call",
  });
  check(
    r.said.includes("Recorded: Join an introductory call."),
    `the steward records the call: "${r.said.join(" ")}"`,
  );
  // The roll's filter finds the member by their address, and a stage they are not at finds no one.
  const addr = encodeURIComponent(member.email);
  const found = await open(steward, `/members/stewards?q=${addr}`);
  const rows = [...found.html.matchAll(/data-member-row="([^"]*)"/g)].map((m) => m[1]);
  check(
    rows.length === 1 && rows[0] === member.email && found.html.includes('data-shown="1"'),
    "the stewards' roll filter finds the member by their address, and only them",
  );
  const none = await open(steward, `/members/stewards?q=${addr}&stage=alumni`);
  check(
    none.html.includes("data-none") && !none.html.includes("data-member-row="),
    "with a stage the member is not at, the filter says no member matches",
  );
}
const applications = (who: Person) =>
  q<{
    id: string;
    status: string;
    from_stage: string;
    stage: string;
    answers: { skills: unknown[]; anything_else: string };
    decided_at: Date | null;
    decided_by: string | null;
    criterion: string | null;
    reconsiders: string | null;
  }>("select * from asylon.applications where member_id = $1 order by created_at", [who.id]);
const events = async (id: string) =>
  (
    await q<{ kind: string }>(
      "select kind from asylon.application_events where application_id = $1 order by at, id",
      [id],
    )
  ).map((e) => e.kind);
/** Audit rows by this actor for this action since the run began, naming this application or member. */
const audited = async (actor: string, action: string, since: Date, ref: string) =>
  (
    await q<{ n: number }>(
      `select count(*)::int as n from asylon.audit_log
        where actor = $1 and action = $2 and at >= $3 and detail::text like $4`,
      [actor, action, since, `%${ref}%`],
    )
  )[0]?.n ?? 0;

/** A decision from a queue page, posted as that page's form, and what the queue then says. */
async function decide(
  who: Person,
  queue: string,
  id: string,
  button: "Accept" | "Ask" | "Decline",
  fields: Record<string, string>,
): Promise<Seen & { then: string[] }> {
  const page = await open(who, queue);
  const item = part(page.html, `data-application="${id}"`, "</article>");
  const r = await post(who, queue, formWith(item, button), fields);
  const then =
    r.status === 303 && r.location
      ? (await open(who, new URL(r.location, ORIGIN).pathname + new URL(r.location, ORIGIN).search))
          .said
      : [];
  return { ...r, then };
}

/** Deletes an account through its own Account page: true, or what went wrong. */
async function deleteAccount(who: Person): Promise<true | string> {
  try {
    const page = await open(who, "/members/account");
    const r = await post(who, "/members/account", formWith(page.html, "Delete my account"), {
      confirm: who.email,
    });
    return r.status === 303 ? true : `status ${r.status}`;
  } catch (e) {
    return (e as Error).message;
  }
}

await db.connect();
const since = new Date();
await clearTestLimits(db, [ADMIN, STEWARD]);
try {
  // Who may open the queue at all.
  for (const path of [
    "/members/admin/applications",
    "/members/stewards/applications",
    "/members/apply",
  ]) {
    const r = await open(null, path);
    check(
      [303, 307].includes(r.status) && r.location?.includes("/signin"),
      `signed out, ${path} sends you to sign in`,
    );
  }
  const admin = await signIn(ADMIN);
  const steward = await signIn(STEWARD);
  const a = await signIn(A);
  // The ordinary 404 (its heading comes in the streamed payload, so it is matched in the raw page).
  const nothing = (r: Seen) => r.status === 404 && r.html.includes("Nothing here");
  check(
    nothing(await open(a, "/members/admin/applications")),
    "a member gets 404 at the admin queue",
  );
  const asMember = await open(a, "/members/stewards/applications");
  check(
    asMember.status === 307 && asMember.location?.endsWith("/members"),
    "a member is sent home from the stewards' queue",
  );
  check(
    nothing(await open(steward, "/members/admin/applications")),
    "a steward who is not the admin gets 404 at the admin's copy",
  );
  check(
    (await open(steward, "/members/stewards/applications")).status === 200,
    "a steward opens the stewards' queue",
  );

  // The first applicant: interested, then a correspondent by the portal's own steps.
  let home = await open(a, "/members");
  check(
    hereOn(home.html) === "interested" && nextStep(home.html).includes("Introduce yourself"),
    `a new member is marked interested, and the next step says so: "${nextStep(home.html).slice(0, 80)}"`,
  );
  await introduce(a, "Test Applicant A");
  home = await open(a, "/members");
  check(
    nextStep(home.html).includes("Sign the letter of intent") &&
      nextStep(home.html).includes("1 of 2 done for this stage"),
    "after the profile, the next step is the letter of intent, 1 of 2 done",
  );
  await sign(a, "letter-of-intent", "Test Applicant A");
  const [auto] = await q<{ from_stage: string; to_stage: string; by_email: string | null }>(
    "select from_stage, to_stage, by_email from asylon.stage_history where member_id = $1",
    [a.id],
  );
  check(
    auto?.from_stage === "interested" &&
      auto.to_stage === "correspondent" &&
      auto.by_email === "system",
    "the portal makes them a correspondent on its own once both steps are done",
  );
  let page = await open(a, "/members/apply");
  const applyButton = /<button\b[^>]*type="submit"[^>]*>Apply to/;
  check(
    textOf(mainOf(page.html)).includes("First, the steps for your stage") &&
      !applyButton.test(page.html),
    "the application page lists the steps still to take, and offers no form",
  );

  await correspondentSteps(a, "Test Applicant A");
  home = await open(a, "/members");
  check(
    nextStep(home.html).includes("Join an introductory call") &&
      nextStep(home.html).includes("3 of 4 done for this stage") &&
      !nextStep(home.html).includes("Do this now"),
    "3 of 4 done; the call is next, with nothing to click: a steward records it",
  );
  await recordCall(steward, a);
  const marks = await q<{ by_email: string }>(
    "select by_email from asylon.member_marks where member_id = $1 and mark = 'intro-call'",
    [a.id],
  );
  check(
    marks[0]?.by_email === STEWARD &&
      (await audited(STEWARD, "member.mark_recorded", since, a.id)) === 1,
    "the call is stored with who recorded it, and audited",
  );
  home = await open(a, "/members");
  check(
    nextStep(home.html).includes("You can apply to become a candidate") &&
      /data-done="" data-quest="intro-call"/.test(home.html),
    "every step is ticked and the home offers the application",
  );
  await look(a, "/members", "apply-home");
  await look(a, "/members/apply", "apply-form");

  // Applying: a bad answer, then a good one, then a second one.
  page = await open(a, "/members/apply");
  const form = formWith(page.html, "Apply to become a candidate");
  let r = await post(a, "/members/apply", form, { ...good, taking_part: "Soon." });
  check(
    r.status === 200 && r.said.length === 1 && (await applications(a)).length === 0,
    `a too short answer is refused and nothing is stored: "${r.said.join(" ")}"`,
  );
  const { charter_accept: _, ...noCharter } = good;
  r = await post(a, "/members/apply", form, noCharter);
  check(
    r.said.some((s) => /charter/i.test(s)) && (await applications(a)).length === 0,
    `not accepting the charter is refused: "${r.said.join(" ")}"`,
  );
  r = await post(a, "/members/apply", form, good);
  check(
    r.status === 303 && r.location?.endsWith("/members/apply?sent=1"),
    `a good application is sent: ${came(r)}`,
  );
  const [appA] = await applications(a);
  check(
    appA?.status === "pending" &&
      appA.from_stage === "correspondent" &&
      appA.stage === "candidate" &&
      appA.answers.skills.length === 3 &&
      (await events(appA.id)).join() === "submitted" &&
      (await audited(A, "application.submitted", since, appA.id)) === 1,
    "it is stored pending, with their three rated skills, one event and an audit row",
  );
  page = await open(a, "/members/apply?sent=1");
  check(
    page.said.some((s) => s.startsWith("Sent.")) && textOf(page.html).includes("With the stewards"),
    "the applicant reads that it is with the stewards",
  );
  // A refusal shows in the form that was posted; where that member's page has no such form, the
  // proof is that nothing redirected and nothing was stored.
  const inPlace = (r: Seen) => r.status === 200 && !r.location;
  r = await post(a, "/members/apply", form, good);
  check(inPlace(r) && (await applications(a)).length === 1, "a second open application is refused");

  // The second applicant, who has not taken the steps, posts the same form and is refused.
  const b = await signIn(B);
  r = await post(b, "/members/apply", form, good);
  check(
    inPlace(r) && (await applications(b)).length === 0,
    "an interested member cannot apply: the next move is the portal's",
  );
  await introduce(b, "Test Applicant B");
  await sign(b, "letter-of-intent", "Test Applicant B");
  r = await post(b, "/members/apply", form, good);
  check(
    inPlace(r) && (await applications(b)).length === 0,
    "a correspondent whose steps are not done cannot apply",
  );

  // The queue.
  const overview = await open(admin, "/members/admin");
  check(
    Number(/data-pending="(\d+)"/.exec(overview.html)?.[1]) >= 1 &&
      overview.html.includes('href="/members/admin/applications"'),
    "the admin overview counts what is waiting and links the queue",
  );
  const queue = await open(admin, "/members/admin/applications");
  const item = textOf(part(queue.html, `data-application="${appA.id}"`, "</article>"));
  check(
    [
      A,
      "Test Applicant A",
      "Done: Join an introductory call",
      "Done: Rate yourself on at least 3 skills",
      good.taking_part,
      good.charter_questions,
      "Accept",
      "Ask for more",
      "Decline",
    ].every((w) => item.includes(w)),
    "the admin's queue shows the application with its steps and answers by criterion, and the three decisions",
  );
  const rules = textOf(part(queue.html, 'aria-labelledby="rules"', "</section>"));
  check(
    rules.includes("What a decision rests on") &&
      rules.includes("Accepts the charter's rules and the co-operative's statutes") &&
      rules.includes("including what someone thinks of AI or Bitcoin, are never a test") &&
      rules.includes("it is not membership of the co-operative") &&
      !rules.includes("[@"),
    "the queue opens with the lawful criteria, what never counts, and who decides",
  );
  check(
    /<a [^>]*href="\/members\/admin\/applications"[^>]*>Applications<\/a>/.test(queue.html),
    "the admin's own navigation lists Applications",
  );
  await look(admin, "/members/admin/applications", "apply-queue-admin");
  await look(steward, "/members/stewards/applications", "apply-queue-stewards");

  // Ask for more. First, a member posting the stewards' form is turned away.
  const asked = part(queue.html, `data-application="${appA.id}"`, "</article>");
  r = await post(a, "/members/admin/applications", formWith(asked, "Ask"), {
    note: "A member should not be able to ask this.",
  });
  check(
    (await applications(a))[0]?.status === "pending" && (await events(appA.id)).length === 1,
    "a member posting a decision changes nothing",
  );
  // The same queue through the MCP server, with a token the admin makes on the Account page.
  const adminToken = await makeToken(admin, TOKEN_NAME, ["steward"]);
  const listed = await tool(adminToken, "list_applications", {});
  const inList = (
    (listed.data?.applications ?? []) as { id: string; applicant: { display_name: string } }[]
  ).find((x) => x.id === appA.id);
  check(
    !listed.error &&
      inList?.applicant.display_name === "Test Applicant A" &&
      (listed.data?.rests_on as unknown[] | undefined)?.length === 6 &&
      String(listed.data?.never_counts).includes("AI or Bitcoin") &&
      !/@example\.com/.test(listed.text),
    "list_applications gives the open application, the six criteria and what never counts, and no address",
  );
  const belief = await tool(adminToken, "decide_application", {
    id: appA.id,
    move: "decline",
    criterion: "beliefs",
    note: "Their views on AI do not fit.",
  });
  const named = await tool(adminToken, "decide_application", {
    id: appA.id,
    move: "ask",
    criterion: "skills",
    note: "Which part of the water plan would you take on?",
  });
  check(
    belief.error &&
      named.error &&
      (await applications(a))[0]?.status === "pending" &&
      (await events(appA.id)).length === 1,
    "decide_application refuses a decline on beliefs and a question naming a criterion, changing nothing",
  );
  let t = Date.now() - 1000;
  const question = "Which part of the water plan would you take on first, and with whom?";
  const askedVia = await tool(adminToken, "decide_application", {
    id: appA.id,
    move: "ask",
    note: question,
  });
  check(
    !askedVia.error &&
      String(askedVia.data?.said).includes(
        "Asked. The application waits for their answer. They have been emailed.",
      ),
    `the admin asks through the MCP server: "${askedVia.data?.said ?? askedVia.error}"`,
  );
  const [askAudit] = await q<{ detail: { via?: string; token?: string } }>(
    `select detail from asylon.audit_log
      where action = 'application.asked' and detail->>'applicationId' = $1 order by id desc limit 1`,
    [appA.id],
  );
  check(
    askAudit?.detail.via === "mcp" && askAudit.detail.token === TOKEN_NAME,
    "the question is audited as coming through the token, by its name",
  );
  let d: Awaited<ReturnType<typeof decide>>;
  check(
    (await applications(a))[0]?.status === "more_info" &&
      (await events(appA.id)).join() === "submitted,asked" &&
      (await audited(ADMIN, "application.asked", since, appA.id)) === 1 &&
      mailed(A, t, "A question about your application")?.text.includes(question),
    "the application waits on them; the question is an event, audited, and mailed",
  );
  home = await open(a, "/members");
  check(
    nextStep(home.html).includes("The stewards asked you something") &&
      nextStep(home.html).includes(question),
    "the applicant's home puts the question first",
  );
  await look(a, "/members/apply", "apply-asked");
  page = await open(a, "/members/apply");
  r = await post(a, "/members/apply", formWith(page.html, "Send my answer"), {
    ...good,
    reply: "The rain catchment first, with the two people from the last call.",
    anything_else: "Added after the stewards asked.",
  });
  check(
    r.status === 303 && r.location?.endsWith("/members/apply?answered=1"),
    `the applicant answers: ${came(r)}`,
  );
  check(
    (await applications(a))[0]?.status === "pending" &&
      (await applications(a))[0]?.answers.anything_else === "Added after the stewards asked." &&
      (await events(appA.id)).join() === "submitted,asked,answered",
    "it is back with the stewards, with the answers as they now stand",
  );

  // Accept.
  d = await decide(admin, "/members/admin/applications", appA.id, "Accept", {
    note: "No criterion named.",
  });
  check(
    d.status === 200 &&
      d.said.some((s) => /criterion/i.test(s)) &&
      (await applications(a))[0]?.status === "pending",
    `an acceptance without a criterion is refused: "${d.said.join(" ")}"`,
  );
  t = Date.now() - 1000;
  d = await decide(admin, "/members/admin/applications", appA.id, "Accept", {
    criterion: "participation",
    note: "Steps done; took part in the call and answered the question well.",
  });
  check(
    d.then.includes(
      "Accepted. Test Applicant A is now accepted as a candidate. They have been emailed.",
    ),
    `the admin accepts: "${d.then.join(" ")}"`,
  );
  const [moved] = await q<{ stage: string }>("select stage from asylon.members where id = $1", [
    a.id,
  ]);
  const hist = await q<{
    from_stage: string;
    to_stage: string;
    by_email: string;
    criterion: string;
  }>(
    "select from_stage, to_stage, by_email, criterion from asylon.stage_history where member_id = $1 order by at",
    [a.id],
  );
  const ledger = await q<{ record: unknown }>(
    "select record from asylon.ledger_entries where member_id = $1 and kind = 'stage' order by seq",
    [a.id],
  );
  const lastEntry = JSON.stringify(ledger.at(-1)?.record ?? {});
  check(
    moved?.stage === "candidate" &&
      hist.at(-1)?.to_stage === "candidate" &&
      hist.at(-1)?.by_email === ADMIN &&
      hist.at(-1)?.criterion === "participation",
    "they are a candidate, with a history row naming the admin and the criterion",
  );
  check(
    ledger.length === 2 &&
      lastEntry.includes('"to":"candidate"') &&
      !lastEntry.includes("@") &&
      !lastEntry.includes("Test Applicant"),
    `the move has its ledger entry, with no address or name in it: ${lastEntry}`,
  );
  const decidedA = (await applications(a))[0];
  check(
    decidedA?.status === "approved" &&
      decidedA.decided_by === ADMIN &&
      decidedA.criterion === "participation" &&
      (await events(appA.id)).join() === "submitted,asked,answered,approved" &&
      (await audited(ADMIN, "application.approved", since, appA.id)) === 1 &&
      (await audited(ADMIN, "member.stage", since, appA.id)) === 1 &&
      !!mailed(A, t, "You are accepted as a candidate")?.text.includes(
        "not membership of the co-operative",
      ),
    "the application is accepted by the admin on the criterion, audited twice, and mailed as a place in the founding group",
  );
  home = await open(a, "/members");
  check(
    hereOn(home.html) === "candidate" &&
      nextStep(home.html).includes("Sign the charter draft") &&
      /data-state="past" data-stage="correspondent"/.test(home.html),
    "the journey marks them a candidate, correspondent reached, and the next step is the charter",
  );
  page = await open(a, "/members/apply");
  check(page.html.includes('data-past="approved"'), "their application page keeps the acceptance");

  if (LOOK) {
    // The milestone: once, with the seal drawn, and still there (without the drawing) for anyone
    // who prefers less motion.
    for (const motion of ["no-preference", "reduce"] as const) {
      const ctx = await context(a, motion);
      const p = await ctx.newPage();
      await p.goto("/members");
      const m = p.locator("section[data-milestone]");
      await m.waitFor({ timeout: 60_000 });
      const title = await m.getByRole("heading").textContent();
      const drawn = await m
        .locator("svg path")
        .evaluate((el) => getComputedStyle(el).animationName);
      check(
        title === "You are now a candidate" &&
          (motion === "reduce" ? drawn === "none" : drawn !== "none"),
        `the milestone shows (${motion}: animation ${drawn})`,
      );
      await m.getByRole("button", { name: "Continue" }).click();
      await p.reload();
      await p.getByRole("heading", { name: "Your path" }).waitFor();
      check(
        (await p.locator("section[data-milestone]").count()) === 0,
        "and not again in the same browser",
      );
      await ctx.close();
    }
  }
  await look(a, "/members", "apply-milestone", { milestone: true });

  // The second applicant: withdraws, applies again, is declined, and waits.
  await correspondentSteps(b, "Test Applicant B");
  await recordCall(steward, b);
  page = await open(b, "/members/apply");
  r = await post(b, "/members/apply", formWith(page.html, "Apply to become a candidate"), good);
  check(r.status === 303, `the second applicant applies: ${came(r)}`);
  page = await open(b, "/members/apply");
  r = await post(b, "/members/apply", formWith(page.html, "Withdraw"), { confirm: "on" });
  check(
    r.status === 303 && (await applications(b))[0]?.status === "withdrawn",
    `and withdraws: ${came(r)}`,
  );
  page = await open(b, "/members/apply");
  r = await post(b, "/members/apply", formWith(page.html, "Apply to become a candidate"), good);
  const appB = (await applications(b)).at(-1);
  check(
    r.status === 303 && appB?.status === "pending" && (await applications(b)).length === 2,
    `and may apply again at once, a withdrawal starts no wait: ${came(r)}`,
  );
  t = Date.now() - 1000;
  d = await decide(steward, "/members/stewards/applications", appB.id, "Decline", {
    criterion: "request",
    note: "Declining on their own request is not a reason.",
  });
  check(
    d.status === 200 && d.said.length > 0 && (await applications(b)).at(-1)?.status === "pending",
    `a decline on "own request" is refused: "${d.said.join(" ")}"`,
  );
  const reason = "We would like to see more of the Phase 0 work first; the call was short.";
  d = await decide(steward, "/members/stewards/applications", appB.id, "Decline", {
    criterion: "participation",
    note: reason,
  });
  check(
    d.then.includes("Declined. They have been emailed."),
    `a steward declines from their own queue: "${d.then.join(" ")}"`,
  );
  const declined = (await applications(b)).at(-1);
  const decidedAt = declined?.decided_at;
  check(decidedAt instanceof Date, "the decline is dated");
  const again = new Date(decidedAt.getTime() + COOLING_DAYS * 86_400_000);
  const until = day.format(again);
  const declineMail = mailed(B, t, "About your application to become a candidate");
  check(
    declined?.status === "declined" &&
      declined.decided_by === STEWARD &&
      declined.criterion === "participation" &&
      (await audited(STEWARD, "application.declined", since, appB.id)) === 1 &&
      declineMail?.text.includes(reason) &&
      declineMail.text.includes(longDay.format(again)) &&
      declineMail.text.includes(
        `ask the stewards to reconsider it, once, until ${longDay.format(again)}`,
      ),
    `declined by the steward on the criterion, audited, and mailed with the reason, ${until}, and a reconsideration offered`,
  );
  const [stillB] = await q<{ stage: string }>("select stage from asylon.members where id = $1", [
    b.id,
  ]);
  check(stillB?.stage === "correspondent", "the decline leaves their stage as it was");
  home = await open(b, "/members");
  check(
    nextStep(home.html).includes(`You can apply again from ${until}`) &&
      nextStep(home.html).includes(`ask the stewards to reconsider, once, until ${until}`),
    `their home says when they can apply again (${COOLING_DAYS} days on), and that they can ask once to reconsider`,
  );
  r = await post(b, "/members/apply", form, good);
  check(
    inPlace(r) && (await applications(b)).length === 2,
    "applying before then is refused on the server",
  );

  // Asking the stewards to reconsider: once, with reasons, decided afresh.
  page = await open(b, "/members/apply");
  check(page.html.includes('id="reconsider"'), "their application page offers a reconsideration");
  const askAgain = formWith(page.html, "Ask them to reconsider");
  r = await post(b, "/members/apply", askAgain, { why: "Too short." });
  check(
    inPlace(r) && (await applications(b)).length === 2,
    `a request to reconsider without reasons is refused: ${came(r)}`,
  );
  const why =
    "The call was short because the line dropped; I have since done the water and first aid items of my Phase 0.";
  r = await post(b, "/members/apply", askAgain, { why });
  const appB2 = (await applications(b)).at(-1);
  check(
    r.status === 303 &&
      appB2?.status === "pending" &&
      appB2.reconsiders === appB.id &&
      (await applications(b)).at(-2)?.status === "declined" &&
      (await events(appB2.id)).join() === "submitted" &&
      (await audited(B, "application.reconsider", since, appB2.id)) === 1,
    `they ask the stewards to reconsider, with reasons, and the decline stays on record: ${came(r)}`,
  );
  page = await open(admin, "/members/admin/applications");
  const recItem = textOf(part(page.html, `data-application="${appB2.id}"`, "</article>"));
  check(
    recItem.includes("They ask the stewards to reconsider") &&
      recItem.includes(reason) &&
      recItem.includes(why) &&
      recItem.includes("asked the stewards to reconsider"),
    "the queue shows the decline they ask about, its reason, and their reasons",
  );
  await look(admin, "/members/admin/applications", "apply-reconsider");
  t = Date.now() - 1000;
  d = await decide(admin, "/members/admin/applications", appB2.id, "Decline", {
    criterion: "participation",
    note: "We would still like to meet you on a second call first; please join the next one.",
  });
  const secondMail = mailed(B, t, "About your application to become a candidate");
  check(
    d.then.includes("Declined. They have been emailed.") &&
      (await applications(b)).at(-1)?.status === "declined" &&
      (await audited(ADMIN, "application.declined", since, appB2.id)) === 1 &&
      !!secondMail?.text.includes("looked again") &&
      secondMail.text.includes(`You can apply again from ${longDay.format(again)}`) &&
      !secondMail.text.includes("reconsider it, once"),
    `the admin declines it again, and the mail keeps the first wait and offers nothing more: "${d.then.join(" ")}"`,
  );
  r = await post(b, "/members/apply", askAgain, { why });
  check(
    inPlace(r) && (await applications(b)).length === 3,
    `a second request to reconsider is refused on the server: ${came(r)}`,
  );
  home = await open(b, "/members");
  check(
    nextStep(home.html).includes(`You can apply again from ${until}`) &&
      !nextStep(home.html).includes("reconsider"),
    "the wait still ends when the first decline's does, with no second reconsideration",
  );
  await look(b, "/members/apply", "apply-declined");

  // The stewards' page: the recorded steps, and taking one back.
  page = await open(steward, "/members/stewards");
  check(
    page.html.includes('data-mark="intro-call"') &&
      page.html.includes('href="/members/stewards/applications"'),
    "the stewards' page shows recorded steps and links the queue",
  );
  await look(steward, "/members/stewards", "apply-stewards", { shot: false });
  const rowB = [...page.html.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/g)]
    .map((m) => m[0])
    .find((f) => f.includes(`value="${b.id}"`) && />Clear it</.test(f));
  // Clearing asks for a tick, on the server too.
  r = await post(steward, "/members/stewards", formWith(rowB ?? "", "Clear it"), {});
  check(
    r.said.includes("Tick the box to clear it.") &&
      (await q("select 1 from asylon.member_marks where member_id = $1", [b.id])).length === 1,
    `clearing without the tick is refused and keeps the step: ${came(r)}`,
  );
  r = await post(steward, "/members/stewards", formWith(rowB ?? "", "Clear it"), {
    confirm: "on",
  });
  // The cleared step takes its form, and so its message, off the page: the proof is the database.
  check(
    inPlace(r) &&
      (await q("select 1 from asylon.member_marks where member_id = $1", [b.id])).length === 0 &&
      (await audited(STEWARD, "member.mark_cleared", since, b.id)) === 1,
    "a steward takes back a recorded step, audited",
  );

  // The member's own export carries their applications, never which steward acted.
  const exp = await fetch(`${ORIGIN}/members/account/export`, { headers: { cookie: a.cookie } });
  const data = (await exp.json()) as {
    applications: Record<string, unknown>[];
    application_events: Record<string, unknown>[];
    steps_recorded: Record<string, unknown>[];
  };
  check(
    data.applications.length === 1 &&
      data.application_events.length === 4 &&
      data.steps_recorded.length === 1 &&
      !JSON.stringify(data.applications).includes(ADMIN) &&
      !JSON.stringify(data.application_events).includes(ADMIN) &&
      !JSON.stringify(data.steps_recorded).includes(STEWARD),
    "the export has the application, its four events and the recorded call, without steward addresses",
  );
} finally {
  await browser?.close();
  await db.query("delete from asylon.access_tokens where name = $1", [TOKEN_NAME]);
  // Every account this run made, deleted through its own Account page; directly if that fails.
  for (const who of made) {
    const gone = await deleteAccount(who);
    if (gone !== true) {
      console.log(`deleting ${who.email} through the page failed (${gone}); erasing`);
      await db.query(
        "update asylon.ledger_entries set record = '{\"erased\":true}'::jsonb, salt = '' where member_id = $1",
        [who.id],
      );
      await db.query("delete from asylon.members where id = $1", [who.id]);
    }
  }
  const left = await q<{ n: number }>(
    `select (select count(*) from asylon.members where id = any($1::text[]))
          + (select count(*) from asylon.applications where member_id = any($1::text[]))
          + (select count(*) from asylon.member_marks where member_id = any($1::text[]))
          + (select count(*) from asylon.signatures where member_id = any($1::text[]))
          + (select count(*) from asylon.stage_history where member_id = any($1::text[]))
          + (select count(*) from asylon.ledger_entries where record::text like any($2::text[])) as n`,
    [made.map((w) => w.id), made.flatMap((w) => [`%${w.email}%`, `%${w.id}%`])],
  );
  if (Number(left[0]?.n) === 0)
    ok(`the ${made.length} accounts this run made are gone, with everything that named them`);
  else problems.push(`${left[0]?.n} rows of this run's accounts are still there`);
  await db.end();
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nall ${step} checks passed${LOOK ? `; shots in ${SHOTS}` : ""}`);
}
