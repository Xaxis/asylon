// Drives Messages between members and the stewards end to end in a real browser, against a
// throwaway local database only, then erases what it made. The dev server must run with the same
// database, its own MAIL_DIR, and the steward and admin addresses below in OWNER_EMAILS and
// ADMIN_EMAIL:
//
//   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54652/postgres MAIL_DIR=... \
//     STEWARD=test-steward-ux@example.com ADMIN=test-admin-ux@example.com \
//     ORIGIN=http://localhost:4652 node tools/site/messages.ts
//
// Before the privacy notice that names Messages is in force, nothing of it shows: no link, and
// every page and action is "not found". The admin publishes that notice; then a member writes, the
// stewards are emailed once for a run of messages and never what they say, a steward opening it
// marks it read for the member, a steward's answer reaches the member by email (with an address)
// or on the overview (without one), the member reads "the stewards", never which steward, another
// member reads none of it, the export holds it, and deleting the account deletes it.
import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import {
  type Browser,
  type BrowserContext,
  chromium,
  type Locator,
  type Page,
} from "playwright-core";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";
import { clearTestLimits } from "../lib/limits.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const pg = createRequire(join(ROOT, "site/package.json"))("pg") as typeof import("pg");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4652";
const MAIL_DIR = process.env.MAIL_DIR;
const DATABASE_URL = process.env.DATABASE_URL;
const STEWARD = process.env.STEWARD ?? "test-steward@example.com";
const ADMIN = process.env.ADMIN ?? "test-admin@example.com";
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-messages-shots");
if (!MAIL_DIR || !DATABASE_URL) throw new Error("MAIL_DIR and DATABASE_URL must be set.");
// Never production: this run deletes what it made.
if (!/@(localhost|127\.0\.0\.1):\d+\//.test(DATABASE_URL))
  throw new Error("DATABASE_URL must be a local database: this run never touches production.");
mkdirSync(SHOTS, { recursive: true });

const MEMBER = (n: string) => `test-${n}-messages@example.com`;
const EMAILS = ["ada", "bo"].map(MEMBER);
/** The privacy notice that first names Messages (lib/messages.ts). */
const NOTICE = 13;

/** Words only this run's messages hold: no email may carry them. */
const SECRET = ["heirloom quilt", "orchard fence", "second visit in March", "Bo alone"];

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

const RUN_START = Date.now();
/** Every mail in MAIL_DIR to `email` since this run began whose subject matches. */
function mailsTo(email: string, subject: RegExp): string[] {
  return readdirSync(MAIL_DIR as string)
    .filter((f) => f.endsWith(`-${email}.txt`))
    .map((f) => join(MAIL_DIR as string, f))
    .filter((f) => statSync(f).mtimeMs >= RUN_START)
    .map((f) => readFileSync(f, "utf8"))
    .filter((m) => subject.test(/^Subject: (.*)$/m.exec(m)?.[1] ?? ""));
}
const TO_STEWARDS = /^A member wrote to the stewards$/;
const TO_MEMBER = /^The stewards wrote to you$/;

/** Waits up to a minute: emails go out after the response that set them off. */
async function until(ready: () => boolean | Promise<boolean>, what: string) {
  for (let i = 0; i < 240; i++) {
    if (await ready()) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`FAILED: ${what} (waited a minute)`);
}
const settle = () => new Promise((r) => setTimeout(r, 4000));

interface Who {
  ctx: BrowserContext;
  page: Page;
  id: string;
  email: string;
}

async function signIn(browser: Browser, email: string, name?: string): Promise<Who> {
  const ctx = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  const page = await ctx.newPage();
  await page.goto("/signin");
  await hydrated(page.getByLabel("Email"));
  await page.getByLabel("Email").fill(email);
  const sent = Date.now() - 1000;
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("Code").waitFor();
  await page.getByLabel("Code").fill(latestCode(email, sent));
  await page.waitForURL(/\/members/, { timeout: 120_000 });
  const m = await one<{ id: string }>("select id from asylon.members where email = $1", [email]);
  if (!m) throw new Error(`${email} signed in but has no member row`);
  if (name)
    await db.query("update asylon.members set display_name = $2 where id = $1", [m.id, name]);
  return { ctx, page, id: m.id, email };
}

/** Clicks a button in a form; returns the message it produced there. */
async function send(form: Locator, button: string): Promise<string> {
  const messages = "[role=status], [role=alert]";
  await form.locator(messages).evaluateAll((els) => {
    for (const el of els) el.setAttribute("data-seen", "");
  });
  await form.getByRole("button", { name: button, exact: true }).click();
  const msg = form.locator(`:is(${messages}):not([data-seen])`).filter({ hasText: /\S/ }).first();
  await msg.waitFor({ timeout: 240_000 });
  return ((await msg.textContent()) ?? "").trim();
}

async function get(who: Who, path: string): Promise<{ status: number; body: string }> {
  const res = await who.ctx.request.get(path, { maxRedirects: 0 });
  return { status: res.status(), body: await res.text() };
}

/** What the overview lists as waiting on `who`, by kind (`data-waits`). */
async function waitsOn(who: Who): Promise<string[]> {
  const html = (await get(who, "/members")).body;
  return [...html.matchAll(/data-waits="([a-z]+)"/g)].map((m) => m[1] as string);
}
const navHasMessages = async (who: Who) =>
  (await get(who, "/members")).body.includes('href="/members/messages"');

/** Writes from the member's Messages page; returns the form's message. */
async function write(who: Who, body: string): Promise<string> {
  await who.page.goto("/members/messages");
  const form = who.page.locator("form").filter({ has: who.page.getByLabel("Your message") });
  await hydrated(form.getByRole("button", { name: "Send to the stewards" }));
  await form.getByLabel("Your message").fill(body);
  return send(form, "Send to the stewards");
}

/** A steward writes to a member from that member's conversation page. */
async function answer(steward: Who, memberId: string, body: string): Promise<string> {
  await steward.page.goto(`/members/stewards/messages/${memberId}`);
  const box = steward.page.getByLabel(/Your message, signed/);
  const form = steward.page.locator("form").filter({ has: box });
  await hydrated(form.getByRole("button", { name: "Send for the stewards" }));
  await box.fill(body);
  return send(form, "Send for the stewards");
}

const PART = 6000;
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
      const file = join(SHOTS, `${label}-${width}-${scheme}.png`);
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.screenshot({
        path: file,
        fullPage: true,
        clip: { x: 0, y: 0, width, height: Math.min(PART, height) },
        timeout: 240_000,
      });
      await page.close();
    }
  }
  ok(`${label}: photographed at 390 and 1440, light and dark, checked with axe`);
}

await db.connect();
if (await count("select 1 from asylon.messages")) {
  console.error("the database has messages: use a fresh one.");
  process.exit(2);
}
// Start from before the notice: a run that published it earlier takes it back out, locally only.
await db.query("delete from asylon.documents where id = 'privacy' and version >= $1", [NOTICE]);
await db.query("delete from asylon.rate_limits where bucket like 'message-%'");
await clearTestLimits(db, [...EMAILS, STEWARD, ADMIN]);
const existed = new Set(
  (
    await q<{ email: string }>("select email from asylon.members where email = any($1)", [
      [STEWARD, ADMIN],
    ])
  ).map((r) => r.email),
);
let stewardWas: { id: string; display_name: string } | undefined;
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
try {
  const ada = await signIn(browser, MEMBER("ada"), "Ada Test");
  const bo = await signIn(browser, MEMBER("bo"), "Bo Test");
  const steward = await signIn(browser, STEWARD);
  // A name the member must never see: a member reads "the stewards", never which one.
  stewardWas = await one<{ id: string; display_name: string }>(
    "select id, display_name from asylon.members where id = $1",
    [steward.id],
  );
  const stewardName = "Sam Stewardson";
  await db.query("update asylon.members set display_name = $2 where id = $1", [
    steward.id,
    stewardName,
  ]);

  // Before the notice: nothing of Messages shows, and nothing of it answers.
  check(!(await navHasMessages(ada)), "before the notice, the side navigation has no Messages");
  check(
    (await get(ada, "/members/messages")).status === 404 &&
      (await get(steward, "/members/stewards/messages")).status === 404 &&
      (await get(steward, `/members/stewards/messages/${ada.id}`)).status === 404,
    "before the notice, the member's and the stewards' Messages pages are not found",
  );
  check(
    !(await get(steward, "/members/stewards")).body.includes("/members/stewards/messages"),
    "before the notice, the stewards page links to no conversation",
  );

  // The admin publishes the notice that names Messages.
  const admin = await signIn(browser, ADMIN);
  await admin.page.goto("/members/admin/documents");
  const row = admin.page.locator(`li[data-doc="privacy@${NOTICE}"]`);
  await hydrated(row.getByRole("button", { name: `Publish v${NOTICE}` }));
  await row.getByLabel("This text is final").check();
  const published = await send(row, `Publish v${NOTICE}`);
  check(
    /^Published Privacy notice, version 13\./.test(published),
    `the admin publishes privacy notice v${NOTICE}: "${published}"`,
  );
  await admin.ctx.close();

  check(await navHasMessages(ada), "once it is in force, the side navigation lists Messages");
  await ada.page.goto("/members/messages");
  check(
    (await ada.page.locator("[data-unread]").getAttribute("data-unread")) === "0" &&
      (await ada.page.getByText("Nothing yet.").count()) === 1,
    "a member with no messages is told what will show there",
  );

  // Ada writes twice: the stewards are emailed once, and never what she wrote.
  const first = await write(ada, `About the ${SECRET[0]}: may I bring it on the visit?`);
  check(/^Sent\. Every steward can read it/.test(first), `Ada writes: "${first}"`);
  await until(
    () => mailsTo(STEWARD, TO_STEWARDS).length === 1 && mailsTo(ADMIN, TO_STEWARDS).length === 1,
    "every steward, the admin among them, is emailed that a member wrote",
  );
  ok("every steward, the admin among them, is emailed that a member wrote");
  await write(ada, `And the ${SECRET[1]} on the plan: whose is it?`);
  await settle();
  check(
    mailsTo(STEWARD, TO_STEWARDS).length === 1,
    "a second message before any steward has read the first sends no second email",
  );
  const stewardMail = mailsTo(STEWARD, TO_STEWARDS)[0] ?? "";
  check(
    stewardMail.includes(`${ORIGIN}/members/stewards/messages`) &&
      !SECRET.some((s) => stewardMail.includes(s)) &&
      !stewardMail.includes("Ada") &&
      !stewardMail.includes(ada.email),
    "the stewards' email links to Messages and says neither who wrote nor what",
  );
  await ada.page.goto("/members/messages");
  check(
    (await ada.page.locator("[data-message]").count()) === 2 &&
      (await ada.page.getByText("not read yet").count()) === 2,
    "Ada sees her two messages, each not read yet",
  );

  // The stewards see who waits, open it, and that marks it read for Ada.
  check(
    (await waitsOn(steward)).includes("inbox"),
    "the steward's overview lists a waiting member",
  );
  const stewardsPage = (await get(steward, "/members/stewards")).body;
  check(stewardsPage.includes('data-asked="1"'), "the stewards page counts one member waiting");
  const inbox = (await get(steward, "/members/stewards/messages")).body;
  check(
    inbox.includes(`data-conversation="${ada.email}"`) &&
      /2 messages[^<]*no steward has opened/.test(inbox),
    "the stewards' Messages lists Ada waiting, with two messages no steward has opened",
  );
  await steward.page.goto(`/members/stewards/messages/${ada.id}`);
  check(
    (await steward.page.locator("[data-message]").count()) === 2 &&
      (await steward.page.getByText(SECRET[0], { exact: false }).count()) === 1,
    "a steward reads both of Ada's messages",
  );
  await ada.page.goto("/members/messages");
  check(
    (await ada.page.locator("[data-message][data-read]").count()) === 2,
    "Ada now sees both marked read",
  );

  // A steward answers: Ada is emailed that the stewards wrote, never what, and reads "the stewards".
  const answered = await answer(steward, ada.id, `Yes, bring the ${SECRET[2]} plan too.`);
  check(/^Sent\. They are emailed/.test(answered), `a steward answers: "${answered}"`);
  await until(() => mailsTo(ada.email, TO_MEMBER).length === 1, "Ada is emailed");
  const adaMail = mailsTo(ada.email, TO_MEMBER)[0] ?? "";
  check(
    adaMail.includes(`${ORIGIN}/members/messages`) &&
      !SECRET.some((s) => adaMail.includes(s)) &&
      adaMail.includes("The stewards have written to you") &&
      !/\bA steward\b/.test(adaMail) &&
      !adaMail.includes(stewardName),
    "Ada's email links to Messages, says the stewards wrote, and neither what nor which steward",
  );
  const audit = await one<{ detail: Record<string, unknown> }>(
    "select detail from asylon.audit_log where action = 'message.sent' order by at desc limit 1",
  );
  check(
    audit?.detail.memberId === ada.id && !JSON.stringify(audit.detail).includes(SECRET[2]),
    "the audit log records that a steward wrote to Ada, without the words",
  );
  check((await waitsOn(ada)).includes("messages"), "Ada's overview lists the stewards' message");
  check(!(await waitsOn(steward)).includes("inbox"), "the steward's overview no longer lists Ada");
  await ada.page.goto("/members/messages");
  const adaPage = (await ada.page.locator("main").textContent()) ?? "";
  check(
    (await ada.page.locator("[data-unread]").getAttribute("data-unread")) === "1" &&
      adaPage.includes("A new message from the stewards") &&
      adaPage.includes("The stewards,") &&
      !adaPage.includes(stewardName),
    'Ada reads one new message from "the stewards", never which steward',
  );
  check(!(await waitsOn(ada)).includes("messages"), "once Ada has opened it, it no longer waits");
  await steward.page.goto(`/members/stewards/messages/${ada.id}`);
  const last = (await steward.page.locator("[data-message]").last().textContent()) ?? "";
  check(
    last.includes(stewardName) && last.includes(" · read "),
    "the stewards see which of them answered, and that Ada has read it",
  );

  // Bo, with no address: the stewards can still reach them alone, and they can read none of Ada's.
  await db.query("update asylon.members set email = null where id = $1", [bo.id]);
  await db.query("update asylon.sessions set email = null where member_id = $1", [bo.id]);
  const toBo = await answer(steward, bo.id, `A word for ${SECRET[3]}.`);
  check(
    /gave no email address/.test(toBo),
    `a steward writes to Bo, who has no address: "${toBo}"`,
  );
  check((await waitsOn(bo)).includes("messages"), "Bo's overview lists it");
  check(
    (await get(bo, `/members/stewards/messages/${ada.id}`)).status === 307 &&
      !(await get(bo, "/members/messages")).body.includes(SECRET[0]),
    "Bo, not a steward, cannot open Ada's conversation, and their own holds none of it",
  );
  check(
    (await get(bo, "/members/messages")).body.includes("You gave no email address"),
    "Bo's Messages says the answers wait for them there",
  );

  // A steward's own conversation is theirs as a member: the stewards' page will not send it.
  await steward.page.goto(`/members/stewards/messages/${steward.id}`);
  check(
    (await steward.page.getByText("This is your own conversation with the stewards").count()) ===
      1 &&
      (await steward.page.getByRole("button", { name: "Send for the stewards" }).count()) === 0,
    "a steward cannot answer their own conversation for the stewards",
  );

  await look(ada.ctx, "/members/messages", "member-messages");
  await look(steward.ctx, "/members/stewards/messages", "steward-inbox");
  await look(steward.ctx, `/members/stewards/messages/${ada.id}`, "steward-conversation");

  // The export holds the conversation; deleting the account deletes it.
  const exported = JSON.parse((await get(ada, "/members/account/export")).body) as {
    messages: { from: string; body: string; read_at: string | null }[];
  };
  check(
    exported.messages.length === 3 &&
      exported.messages.filter((m) => m.from === "you").length === 2 &&
      exported.messages.at(-1)?.from === "the stewards" &&
      !JSON.stringify(exported.messages).includes(stewardName),
    "Ada's export holds her three messages, the stewards' named only as the stewards",
  );
  await ada.page.goto("/members/account");
  await ada.page.getByLabel("Type your email address to confirm").fill(ada.email);
  await ada.page.getByRole("button", { name: "Delete my account" }).click();
  await ada.page.waitForURL(/\/\?goodbye=1$/);
  check(
    (await count("select 1 from asylon.messages where member_id = $1", [ada.id])) === 0 &&
      (await count("select 1 from asylon.messages where member_id = $1", [bo.id])) === 1,
    "Ada deletes their account, and their conversation goes with it; Bo's stays",
  );
} finally {
  await browser.close();
  if (stewardWas)
    await db.query("update asylon.members set display_name = $2 where id = $1", [
      stewardWas.id,
      stewardWas.display_name,
    ]);
  const gone = await db.query("delete from asylon.messages");
  const mine = [...EMAILS, ...[STEWARD, ADMIN].filter((e) => !existed.has(e))];
  const left = await q<{ id: string }>(
    "select id from asylon.members where email = any($1) or (email is null and display_name = 'Bo Test')",
    [mine],
  );
  for (const { id } of left) {
    await db.query("update asylon.ledger_entries set record = $2, salt = '' where member_id = $1", [
      id,
      JSON.stringify({ erased: true }),
    ]);
    await db.query("delete from asylon.sessions where member_id = $1", [id]);
    await db.query("delete from asylon.members where id = $1", [id]);
  }
  console.log(`removed ${gone.rowCount} messages, ${left.length} test members`);
  await db.end();
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exit(1);
}
console.log(`\nall ${step} checks passed; shots in ${SHOTS}`);
