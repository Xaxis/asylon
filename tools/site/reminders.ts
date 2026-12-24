// Drives refresh reminders (research/bitcoin-contracts.md 2.11) end to end in a real browser,
// against a throwaway local database only, then erases everything it made. The dev server must run
// with the same database and its own MAIL_DIR:
//
//   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54651/postgres MAIL_DIR=... \
//     ORIGIN=http://localhost:4652 node tools/site/reminders.ts
//
// A member sets reminders for three wallets: one that moved today (nothing is due), one past its
// planned refresh (one email), one long past its lock (only the email that it may be open, never a
// backlog). An alert escalates; marking a wallet refreshed starts its dates again; a refresh before
// the coins last moved is refused. Throughout: no email names a wallet, the overview lists what is
// due, each wallet's dates download as a calendar file no one else can fetch, another member can
// neither see nor touch them, the most a member may set is held even against a stale form, the
// export holds them, and deleting the account deletes them.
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
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-reminders-shots");
if (!MAIL_DIR || !DATABASE_URL) throw new Error("MAIL_DIR and DATABASE_URL must be set.");
// Never production: this run deletes what it made.
if (!/@(localhost|127\.0\.0\.1):\d+\//.test(DATABASE_URL))
  throw new Error("DATABASE_URL must be a local database: this run never touches production.");
mkdirSync(SHOTS, { recursive: true });

const MEMBER = (n: string) => `test-${n}-reminders@example.com`;
const EMAILS = ["ada", "bo"].map(MEMBER);

// The lock the inheritance template's heirs wait, as the site offers it.
const contracts = JSON.parse(readFileSync(join(ROOT, "data/contracts.json"), "utf8")) as {
  id: string;
  onchain: { paths?: { timelock: string | null }[] };
}[];
const HEIRS = Number(
  contracts
    .find((c) => c.id === "inheritance")
    ?.onchain.paths?.map((p) => p.timelock?.match(/^older (\d+) blocks/)?.[1])
    .filter(Boolean)
    .sort((a, b) => Number(a) - Number(b))[0],
);
if (!HEIRS) throw new Error("data/contracts.json: the inheritance template has no relative lock");
const LOCK_DAYS = HEIRS / 144;

/** Names only the run's reminders hold: no email may carry one. */
const LABELS = ["Family heirloom wallet", "Old cold wallet", "Forgotten wallet", "Bo's own wallet"];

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

/** When this run began: mail an earlier run left for the same address is not this run's. */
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
const PLANNED = /^Time to refresh a timelocked wallet$/;
const ALERT = /^Refresh a timelocked wallet: its lock opens about /;
const OPEN = /^A timelocked wallet's lock may now be open$/;
const ANY = /timelocked wallet/;

/** Waits up to a minute for `ready`: reminders go out after the response that set them off. */
async function until(ready: () => boolean, what: string) {
  for (let i = 0; i < 240; i++) {
    if (ready()) return;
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

async function signIn(browser: Browser, email: string, name: string): Promise<Who> {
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

async function asMember(who: Who, path: string): Promise<{ status: number; body: string }> {
  const res = await who.ctx.request.get(path, { maxRedirects: 0 });
  return { status: res.status(), body: await res.text() };
}

/** What the overview lists as waiting on `who`, by kind (`data-waits`). */
async function waitsOn(who: Who): Promise<string[]> {
  const html = (await asMember(who, "/members")).body;
  return [...html.matchAll(/data-waits="([a-z]+)"/g)].map((m) => m[1] as string);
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
      if (height <= PART) await page.screenshot({ path: file, fullPage: true, timeout: 240_000 });
      else
        for (let y = 0, n = 1; y < height; y += PART, n++)
          await page.screenshot({
            path: file.replace(/\.png$/, `-part${n}.png`),
            fullPage: true,
            clip: { x: 0, y, width, height: Math.min(PART, height - y) },
            timeout: 240_000,
          });
      await page.close();
    }
  }
  ok(`${label}: photographed at 390 and 1440, light and dark, checked with axe`);
}

const dayAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
const today = dayAgo(0);

/** Fills the form that sets reminders and sends it; returns its message. */
async function addReminder(
  who: Who,
  r: { label: string; moved: string; lock?: string; blocks?: string; raw?: boolean },
): Promise<string> {
  await who.page.goto("/members/reminders");
  const form = who.page.locator("#add form");
  await hydrated(form.getByRole("button", { name: "Set the reminders" }));
  // The browser's own checks stop some of these first; `raw` skips them to reach the server's.
  if (r.raw)
    await form.evaluate((f) => {
      (f as HTMLFormElement).noValidate = true;
    });
  await form.getByLabel("Your name for the wallet").fill(r.label);
  if (r.lock) await form.locator("select[name=lock]").selectOption(r.lock);
  if (r.blocks) await form.getByLabel("Another lock, in blocks").fill(r.blocks);
  await form.getByLabel("The day its coins last moved").fill(r.moved);
  return send(form, "Set the reminders");
}

interface Row {
  id: number;
  label: string;
  lock_blocks: number;
  moved_on: string;
  sent: number;
  next_due_at: Date | null;
  refreshed_at: Date | null;
}
const rowOf = (label: string) =>
  one<Row>(
    `select id::int as id, label, lock_blocks, to_char(moved_on, 'YYYY-MM-DD') as moved_on, sent,
            next_due_at, refreshed_at from asylon.refresh_reminders where label = $1`,
    [label],
  );

await db.connect();
if (await count("select 1 from asylon.refresh_reminders")) {
  console.error("the database has refresh reminders: use a fresh one.");
  process.exit(2);
}
await clearTestLimits(db, EMAILS);
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
try {
  const ada = await signIn(browser, MEMBER("ada"), "Ada Test");
  const bo = await signIn(browser, MEMBER("bo"), "Bo Test");
  await db.query("update asylon.members set stage = 'founding' where id = $1", [ada.id]);

  await ada.page.goto("/members/reminders");
  check(
    (await ada.page.locator("nav").getByRole("link", { name: "Reminders" }).count()) > 0 &&
      (await ada.page.locator("[data-reminders]").getAttribute("data-reminders")) === "0",
    "the side navigation lists Reminders, and a member with none is told so",
  );
  const lockField = ada.page.locator("#add select[name=lock]");
  check(
    (await lockField.inputValue()) === String(HEIRS) &&
      ((await lockField.locator("option:checked").textContent()) ?? "").startsWith(
        "Inheritance template:",
      ),
    `the form offers the inheritance template's locks, the heirs' ${HEIRS} blocks first`,
  );
  // The length box shows only for another lock, so a length is never typed beside a lock that
  // ignores it; a saved form puts it away again with the select.
  await hydrated(ada.page.locator("#add").getByRole("button", { name: "Set the reminders" }));
  const lengthBox = ada.page.locator("#add input[name=blocks]");
  const hiddenAtFirst = (await lengthBox.count()) === 0;
  await lockField.selectOption("other");
  const shownForOther = await lengthBox.isVisible();
  await lockField.selectOption(String(HEIRS));
  check(
    hiddenAtFirst && shownForOther && (await lengthBox.count()) === 0,
    "the lock's length box shows only while another lock is chosen",
  );

  // Refused at the edge, nothing stored.
  const refusals = [
    [await addReminder(ada, { label: "ab", moved: today, raw: true }), /at least 3 characters/],
    [
      await addReminder(ada, {
        label: "Test lock",
        moved: today,
        lock: "other",
        blocks: "100",
        raw: true,
      }),
      /a week to about 455 days/,
    ],
    [
      await addReminder(ada, { label: "Future wallet", moved: dayAgo(-3), raw: true }),
      /cannot have moved yet/,
    ],
  ] as const;
  check(
    refusals.every(([msg, says]) => says.test(msg)) &&
      (await count("select 1 from asylon.refresh_reminders")) === 0,
    "a short name, a lock under a week and a day still to come are each refused, and nothing is stored",
  );

  // A wallet that moved today: its dates are set, and nothing is due.
  const fresh = await addReminder(ada, { label: "Family heirloom wallet", moved: today });
  const r1 = await rowOf("Family heirloom wallet");
  await settle();
  check(
    fresh === 'Reminders are set for "Family heirloom wallet".' &&
      r1.lock_blocks === HEIRS &&
      r1.sent === 0 &&
      r1.next_due_at !== null &&
      Math.abs(
        (r1.next_due_at.getTime() - Date.parse(`${today}T00:00:00Z`)) / 86_400_000 - LOCK_DAYS / 2,
      ) < 1 &&
      mailsTo(ada.email, ANY).length === 0,
    "a wallet that moved today is stored with its first reminder at half the lock, and no email goes",
  );
  await ada.page.goto("/members/reminders");
  const item1 = ada.page.locator(`li#reminder-${r1.id}`);
  check(
    (await item1.getAttribute("data-state")) === "fine" &&
      (await item1.locator("[data-dates] > li").count()) === 5 &&
      ((await item1.locator("[data-dates] > li").last().textContent()) ?? "").startsWith(
        "May open:",
      ) &&
      (await waitsOn(ada)).length === 0,
    "it shows as not yet due with its five dates, the last when it may open, and the overview lists nothing",
  );

  // Its dates as a calendar file: one all-day event a date, named for the date, never the wallet.
  const calPath = await item1.locator("a[data-calendar]").getAttribute("href");
  const cal = await ada.ctx.request.get(calPath ?? "/", { maxRedirects: 0 });
  const ics = (await cal.text()).replace(/\r\n /g, "");
  const firstDay = new Date(Date.parse(`${today}T00:00:00Z`) + (LOCK_DAYS / 2) * 86_400_000);
  check(
    calPath === `/members/reminders/${r1.id}/calendar` &&
      cal.status() === 200 &&
      (cal.headers()["content-type"] ?? "").startsWith("text/calendar") &&
      /attachment; filename="asylon-reminder-\d+\.ics"/.test(
        cal.headers()["content-disposition"] ?? "",
      ) &&
      (ics.match(/BEGIN:VEVENT/g) ?? []).length === 5 &&
      Math.abs(
        Date.parse(
          (ics.match(/DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})/) ?? [])
            .slice(1)
            .join("-")
            .concat("T00:00:00Z"),
        ) - firstDay.getTime(),
      ) <= 86_400_000 &&
      ics.includes(`URL:${ORIGIN}/members/reminders#reminder-${r1.id}`) &&
      !LABELS.some((l) => ics.includes(l)),
    "its dates download as a calendar file of five all-day events, the first at half the lock, never naming the wallet",
  );
  const theirs = await asMember(bo, `/members/reminders/${r1.id}/calendar`);
  const signedOut = await fetch(`${ORIGIN}/members/reminders/${r1.id}/calendar`, {
    redirect: "manual",
  });
  check(
    theirs.status === 404 && !theirs.body.includes("BEGIN:VCALENDAR") && signedOut.status !== 200,
    "another member gets 404 for that calendar file, and a signed-out request is not served it",
  );

  // Past its planned refresh: one email, the planned one.
  const pastPlan = Math.ceil(LOCK_DAYS / 2) + 5;
  await addReminder(ada, { label: "Old cold wallet", moved: dayAgo(pastPlan) });
  const r2 = await rowOf("Old cold wallet");
  await until(() => mailsTo(ada.email, PLANNED).length > 0, "the planned reminder is emailed");
  const planned = mailsTo(ada.email, PLANNED)[0] ?? "";
  check(
    mailsTo(ada.email, ANY).length === 1 &&
      planned.includes(`/members/reminders#reminder-${r2.id}`) &&
      planned.includes("This is the planned time to refresh it") &&
      planned.includes("in the portal only, never in email") &&
      !LABELS.some((l) => planned.includes(l)),
    "a wallet past its planned refresh gets that one email, with its link, never the wallet's name",
  );
  const r2After = await rowOf("Old cold wallet");
  await ada.page.goto("/members/reminders");
  const item2 = ada.page.locator(`li#reminder-${r2.id}`);
  check(
    r2After.sent === 1 &&
      (await item2.getAttribute("data-state")) === "planned" &&
      ((await item2.locator("[data-dates] > li").first().textContent()) ?? "").endsWith(
        ", emailed",
      ),
    "it is counted sent, and the page shows the refresh due and the planned date emailed",
  );
  await ada.page.goto("/members/reminders");
  await settle();
  check(mailsTo(ada.email, ANY).length === 1, "visiting again sends nothing more");
  const home = (await asMember(ada, "/members")).body;
  check(
    (await waitsOn(ada)).join() === "refresh" &&
      home.includes(`href="/members/reminders#reminder-${r2.id}"`) &&
      home.includes("Old cold wallet") &&
      !home.includes("Family heirloom wallet"),
    "the overview lists the wallet due a refresh by its name, and not the one that is fine",
  );

  // Long past its lock: only the email that it may be open, never the ones it missed.
  await addReminder(ada, { label: "Forgotten wallet", moved: dayAgo(Math.ceil(LOCK_DAYS) + 30) });
  const r3 = await rowOf("Forgotten wallet");
  await until(() => mailsTo(ada.email, OPEN).length > 0, "the lock-open reminder is emailed");
  await settle();
  const r3After = await rowOf("Forgotten wallet");
  check(
    mailsTo(ada.email, OPEN).length === 1 &&
      mailsTo(ada.email, PLANNED).length === 1 &&
      mailsTo(ada.email, ALERT).length === 0 &&
      r3After.sent === 5 &&
      r3After.next_due_at === null &&
      (mailsTo(ada.email, OPEN)[0] ?? "").includes(`#reminder-${r3.id}`) &&
      !LABELS.some((l) => (mailsTo(ada.email, OPEN)[0] ?? "").includes(l)),
    "a wallet long past its lock gets only the email that it may be open, never a backlog, and no more after",
  );
  check(
    (await waitsOn(ada)).sort().join() === "refresh,refresh" &&
      (await asMember(ada, "/members")).body
        .replace(/&quot;/g, '"')
        .includes('"Forgotten wallet" may be open'),
    "the overview lists both, the forgotten one as maybe open",
  );

  // Time passes on the old wallet: its first alert comes due, and escalates.
  await db.query(
    `update asylon.refresh_reminders set moved_on = current_date - $2::int,
            next_due_at = now() - interval '1 minute' where id = $1`,
    [r2.id, Math.ceil((LOCK_DAYS * 2) / 3) + 2],
  );
  await ada.page.goto("/members/reminders");
  await until(() => mailsTo(ada.email, ALERT).length > 0, "the first alert is emailed");
  const alert = mailsTo(ada.email, ALERT)[0] ?? "";
  check(
    /in about \d+ days\. It is not yet marked refreshed\./.test(alert) &&
      alert.includes("two of your heirs and your executor together") &&
      !LABELS.some((l) => alert.includes(l)) &&
      (await rowOf("Old cold wallet")).sent === 2,
    "as time passes its first alert goes, saying how many days are left, and still no name",
  );

  // Marking it refreshed: a day before the coins last moved is refused; today starts it again.
  await ada.page.goto("/members/reminders");
  const refreshForm = ada.page.locator(`li#reminder-${r2.id} form`).first();
  await hydrated(refreshForm.getByRole("button", { name: "Mark it refreshed" }));
  await refreshForm.getByLabel("The day of the refresh").fill(dayAgo(LOCK_DAYS + 100));
  const early = await send(refreshForm, "Mark it refreshed");
  check(
    /on or after/.test(early) && (await rowOf("Old cold wallet")).sent === 2,
    "a refresh dated before the coins last moved is refused",
  );
  await refreshForm.getByLabel("The day of the refresh").fill(today);
  await refreshForm.getByRole("button", { name: "Mark it refreshed" }).click();
  await ada.page.waitForURL(new RegExp(`refreshed=${r2.id}`), { timeout: 240_000 });
  const r2Refreshed = await rowOf("Old cold wallet");
  check(
    r2Refreshed.moved_on === today &&
      r2Refreshed.sent === 0 &&
      r2Refreshed.refreshed_at !== null &&
      (await ada.page.locator(`li#reminder-${r2.id}`).getAttribute("data-state")) === "fine" &&
      ((await ada.page.locator(`li#reminder-${r2.id}`).textContent()) ?? "").includes(
        "marked refreshed on",
      ) &&
      (await waitsOn(ada)).join() === "refresh",
    "marked refreshed today, its dates start again, it is not due, and only the forgotten one stays on the overview",
  );

  await look(ada.ctx, "/members/reminders", "reminders-list");
  await look(ada.ctx, "/members", "overview-refresh");

  // Another member sees none of them and cannot touch one through a doctored form.
  await addReminder(bo, { label: "Bo's own wallet", moved: today });
  const boPage = (await asMember(bo, "/members/reminders")).body;
  check(
    !LABELS.filter((l) => l !== "Bo's own wallet").some((l) => boPage.includes(l)) &&
      (await waitsOn(bo)).length === 0,
    "another member's page shows only their own wallet, and none of Ada's",
  );
  await bo.page.goto("/members/reminders");
  // Delete sits behind a disclosure and a tick, so one tap never deletes.
  await bo.page.locator("li[id^=reminder-] summary", { hasText: "Delete" }).first().click();
  const boDelete = bo.page.locator("li[id^=reminder-] form").nth(1);
  await hydrated(boDelete.getByRole("button", { name: "Delete it" }));
  await boDelete.evaluate((f) => {
    (f as HTMLFormElement).noValidate = true;
  });
  check(
    (await send(boDelete, "Delete it")) === "Tick the box to delete them.",
    "a delete sent without its tick is refused by the server too",
  );
  await boDelete.getByRole("checkbox").check();
  await boDelete
    .locator("input[name=reminder]")
    .evaluate((el, id) => ((el as HTMLInputElement).value = String(id)), r1.id);
  const forged = await send(boDelete, "Delete it");
  check(
    forged === "That reminder is not yours." &&
      (await count("select 1 from asylon.refresh_reminders where member_id = $1", [ada.id])) === 3,
    "a delete form doctored to name Ada's reminder is refused, and Ada's stay",
  );

  // The most a member may set, held even against a form opened before the last one.
  for (let i = 0; i < 6; i++)
    await db.query(
      `insert into asylon.refresh_reminders (member_id, label, lock_blocks, moved_on, next_due_at)
       values ($1, $2, $3, current_date, now() + interval '100 days')`,
      [ada.id, `Spare wallet ${i + 1}`, HEIRS],
    );
  await ada.page.goto("/members/reminders");
  const stale = ada.page.locator("#add form");
  await hydrated(stale.getByRole("button", { name: "Set the reminders" }));
  await db.query(
    `insert into asylon.refresh_reminders (member_id, label, lock_blocks, moved_on, next_due_at)
     values ($1, 'Spare wallet 7', $2, current_date, now() + interval '100 days')`,
    [ada.id, HEIRS],
  );
  await stale.getByLabel("Your name for the wallet").fill("One too many");
  await stale.getByLabel("The day its coins last moved").fill(today);
  const full = await send(stale, "Set the reminders");
  await ada.page.goto("/members/reminders");
  check(
    /the most there can be/.test(full) &&
      (await count("select 1 from asylon.refresh_reminders where member_id = $1", [ada.id])) ===
        10 &&
      (await ada.page.locator("[data-full]").count()) === 1,
    "at ten, a form opened before the tenth is refused, and the page offers no form",
  );

  // Delete one, export the rest.
  const spare = await rowOf("Spare wallet 7");
  await ada.page.locator(`li#reminder-${spare.id} summary`, { hasText: "Delete" }).click();
  const delForm = ada.page.locator(`li#reminder-${spare.id} form`).nth(1);
  await hydrated(delForm.getByRole("button", { name: "Delete it" }));
  check(
    await delForm
      .getByRole("checkbox")
      .evaluate((el) => (el as HTMLInputElement).validity.valueMissing),
    "the browser holds a delete until its box is ticked",
  );
  await delForm.getByRole("checkbox").check();
  await delForm.getByRole("button", { name: "Delete it" }).click();
  await ada.page.waitForURL(/\/members\/reminders\?deleted=1$/, { timeout: 240_000 });
  check(
    /Deleted\. No more reminders go out for that wallet\./.test(
      (await ada.page.getByRole("status").first().textContent()) ?? "",
    ),
    "after a delete the page says it is done",
  );
  const exported = (await (await ada.ctx.request.get("/members/account/export")).json()) as {
    refresh_reminders: { label: string; lock_blocks: number; moved_on: string }[];
  };
  check(
    (await count("select 1 from asylon.refresh_reminders where id = $1", [spare.id])) === 0 &&
      exported.refresh_reminders.length === 9 &&
      exported.refresh_reminders.some((r) => r.label === "Forgotten wallet") &&
      !exported.refresh_reminders.some((r) => r.label === "Bo's own wallet"),
    "Ada deletes one, and the export holds the other nine and none of Bo's",
  );
  check(
    !mailsTo(ada.email, ANY).some(
      (m) => LABELS.some((l) => m.includes(l)) || /Spare wallet/.test(m),
    ),
    "no reminder email, of any kind, named a wallet",
  );

  // Deleting the account deletes the reminders.
  await ada.page.goto("/members/account");
  await ada.page.getByLabel("Type your email address to confirm").fill(ada.email);
  await ada.page.getByRole("button", { name: "Delete my account" }).click();
  await ada.page.waitForURL(/\/\?goodbye=1$/);
  check(
    (await count("select 1 from asylon.refresh_reminders where member_id = $1", [ada.id])) === 0 &&
      (await count("select 1 from asylon.refresh_reminders")) === 1,
    "Ada deletes their account, and their reminders go with it; Bo's stays",
  );
} finally {
  await browser.close();
  const gone = await db.query("delete from asylon.refresh_reminders");
  const left = await q<{ id: string }>("select id from asylon.members where email = any($1)", [
    EMAILS,
  ]);
  for (const { id } of left) {
    await db.query("update asylon.ledger_entries set record = $2, salt = '' where member_id = $1", [
      id,
      JSON.stringify({ erased: true }),
    ]);
    await db.query("delete from asylon.sessions where member_id = $1", [id]);
    await db.query("delete from asylon.members where id = $1", [id]);
  }
  console.log(`removed ${gone.rowCount} reminders, ${left.length} test members`);
  await db.end();
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exit(1);
}
console.log(`\nall ${step} checks passed; shots in ${SHOTS}`);
