// Drives the exchange (research/bitcoin-contracts.md 2.8) end to end in a real browser, against a
// throwaway local database only, then erases everything it made. The dev server must run with the
// same database, ADMIN_EMAIL=$ADMIN and its own MAIL_DIR:
//
//   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54651/postgres MAIL_DIR=... \
//     ORIGIN=http://localhost:4652 ADMIN=test-admin-exchange@example.com node tools/site/exchange.ts
//
// A correspondent is told who trades; two members join, one records hours given and the other
// confirms them, and the balances move together and sum to zero. The limits refuse an entry that
// would carry a balance past them when it is recorded and again when it is confirmed. An entry is
// declined, one withdrawn, one lapses. Throughout: only the two sides see what an entry says, the
// public ledger holds only its salted hash, a member cannot leave owing hours, the export holds the
// member's entries, and a member who deletes their account leaves the entries, unlinked, under a
// former member, with the sum still zero.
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
import { canonical } from "../../model/src/canonical.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";
import { clearTestLimits } from "../lib/limits.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const pg = createRequire(join(ROOT, "site/package.json"))("pg") as typeof import("pg");
const { createHash } = await import("node:crypto");
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4652";
const MAIL_DIR = process.env.MAIL_DIR;
const DATABASE_URL = process.env.DATABASE_URL;
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-exchange-shots");
if (!MAIL_DIR || !DATABASE_URL) throw new Error("MAIL_DIR and DATABASE_URL must be set.");
// Never production: this run deletes what it made, and turns a trigger off for a moment.
if (!/@(localhost|127\.0\.0\.1):\d+\//.test(DATABASE_URL))
  throw new Error("DATABASE_URL must be a local database: this run never touches production.");
mkdirSync(SHOTS, { recursive: true });

const ADMIN = process.env.ADMIN ?? "test-admin-exchange@example.com";
const MEMBER = (n: string) => `test-${n}-exchange@example.com`;
const EMAILS = [ADMIN, ...["ada", "bo", "cy", "ed"].map(MEMBER)];

// The limits as the site reads them.
const economy = JSON.parse(readFileSync(join(ROOT, "data/inputs/economy.json"), "utf8")) as {
  id: string;
  value: number;
}[];
const limitOf = (id: string) => {
  const v = economy.find((e) => e.id === id)?.value;
  if (typeof v !== "number") throw new Error(`economy.json has no ${id}`);
  return v;
};
const DEBIT = limitOf("exchange_debit_limit_hours");
const CREDIT = limitOf("exchange_credit_limit_hours");
if (DEBIT < 6 || CREDIT < DEBIT) throw new Error("this drive assumes a debit limit of 6 h or more");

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

/** What the overview lists as waiting on `who`, by kind (`data-waits`). */
async function waitsOn(who: Who): Promise<string[]> {
  const html = (await asMember(who, "/members")).body;
  return [...html.matchAll(/data-waits="([a-z]+)"/g)].map((m) => m[1] as string);
}

/** Every mail in MAIL_DIR to `email` whose subject matches. */
function mailsTo(email: string, subject: RegExp): string[] {
  return readdirSync(MAIL_DIR as string)
    .filter((f) => f.endsWith(`-${email}.txt`))
    .map((f) => readFileSync(join(MAIL_DIR as string, f), "utf8"))
    .filter((m) => subject.test(/^Subject: (.*)$/m.exec(m)?.[1] ?? ""));
}

/** Waits up to a minute for `ready`: notices go out after the response that set them off. */
async function until(ready: () => boolean, what: string) {
  for (let i = 0; i < 240; i++) {
    if (ready()) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`FAILED: ${what} (waited a minute)`);
}

interface Who {
  ctx: BrowserContext;
  page: Page;
  id: string;
  email: string;
  name: string;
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
  return { ctx, page, id: m.id, email, name };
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

const textOf = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");

async function asMember(who: Who, path: string): Promise<{ status: number; body: string }> {
  const res = await who.ctx.request.get(path, { maxRedirects: 0 });
  return { status: res.status(), body: await res.text() };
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

const today = new Date().toISOString().slice(0, 10);
/** Phrases only the run's entries hold: no page outside an entry's two sides may show one. */
const WORDS = [
  "north fence",
  "Plastering lessons",
  "stacked firewood",
  "sharpen a saw",
  "gate latch",
];
const balanceOf = async (who: Who) => {
  await who.page.goto("/members/exchange");
  return Number(await who.page.locator("[data-balance]").getAttribute("data-balance"));
};

/** Fills the record form and sends it; returns its message. */
async function recordEntry(
  who: Who,
  e: { side: "gave" | "received"; other: string; hours: string; what: string; on?: string },
): Promise<string> {
  await who.page.goto("/members/exchange");
  const form = who.page.locator("#record form");
  await hydrated(form.getByRole("button", { name: "Record it" }));
  await form.getByLabel(e.side === "gave" ? "I gave the work" : "I received the work").check();
  await form.getByLabel("The other member").selectOption({ label: e.other });
  await form.getByLabel("Hours").fill(e.hours);
  await form.getByLabel("The day it was done").fill(e.on ?? today);
  await form.getByLabel("What was done").fill(e.what);
  return send(form, "Record it");
}

const latestEntry = () =>
  one<{
    id: number;
    payer: string | null;
    payee: string | null;
    minutes: number;
    done_on: string;
    what: string;
    status: string;
    salt: string;
    entry_sha256: string;
    ledger_seq: number | null;
  }>(
    `select id::int as id, payer, payee, minutes, to_char(done_on, 'YYYY-MM-DD') as done_on, what,
            status, salt, entry_sha256, ledger_seq
       from asylon.exchange_entries order by id desc limit 1`,
  );

/** Answers the entry from the page, then waits for it to show how it was answered. */
async function answerEntry(who: Who, id: number, button: string, status: string) {
  await who.page.goto("/members/exchange");
  const item = who.page.locator(`li[data-entry="${id}"]`).first();
  // Withdrawing sits behind a disclosure and a tick; confirming and declining do not.
  if (button === "Withdraw it") await item.locator("summary", { hasText: "Withdraw" }).click();
  await hydrated(item.getByRole("button", { name: button, exact: true }));
  if (button === "Withdraw it") await item.getByRole("checkbox").check();
  await item.getByRole("button", { name: button, exact: true }).click();
  await who.page.locator(`li#entry-${id}[data-status="${status}"]`).waitFor({ timeout: 240_000 });
}

await db.connect();
const before =
  (await count("select 1 from asylon.exchange_entries")) +
  (await count("select 1 from asylon.exchange_accounts"));
if (before) {
  console.error(`the database has ${before} exchange row(s): use a fresh one.`);
  process.exit(2);
}
const startSeq = (
  await one<{ seq: number }>("select coalesce(max(seq), 0)::int as seq from asylon.ledger_entries")
).seq;
await clearTestLimits(db, EMAILS);
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
try {
  const founder = await signIn(browser, ADMIN, "Founder Test");
  const ada = await signIn(browser, MEMBER("ada"), "Ada Test");
  const bo = await signIn(browser, MEMBER("bo"), "Bo Test");
  const cy = await signIn(browser, MEMBER("cy"), "Cy Test");
  const ed = await signIn(browser, MEMBER("ed"), "Ed Test");
  for (const [who, stage] of [
    [ada, "founding"],
    [bo, "candidate"],
    [cy, "correspondent"],
    [ed, "candidate"],
  ] as const)
    await db.query("update asylon.members set stage = $2 where id = $1", [who.id, stage]);

  // A correspondent reads who trades here, and gets no form.
  const cyPage = (await asMember(cy, "/members/exchange")).body;
  check(
    cyPage.includes("data-standing") && !cyPage.includes("join-form"),
    "a correspondent is told the exchange opens at candidate, and gets no form to join",
  );
  const nav = textOf((await asMember(ada, "/members")).body);
  check(nav.includes("Exchange"), "the portal's side navigation lists the Exchange");

  // Ada joins and is alone; Bo joins.
  await ada.page.goto("/members/exchange");
  const join = ada.page.locator("#join-form form");
  await hydrated(join.getByRole("button", { name: "Join the exchange" }));
  check(
    textOf(await ada.page.content()).includes(`down to -${DEBIT} h and up to ${CREDIT} h`),
    "the rules name the limits in force before anyone joins",
  );
  await join.getByLabel(/hours are not money/).check();
  await join.getByRole("button", { name: "Join the exchange" }).click();
  await ada.page.locator("[data-balance]").waitFor({ timeout: 240_000 });
  check(
    (await ada.page.locator("[data-balance]").getAttribute("data-balance")) === "0" &&
      (await ada.page.locator("[data-alone]").count()) === 1 &&
      (await count("select 1 from asylon.exchange_accounts where member_id = $1", [ada.id])) === 1,
    "Ada joins at a balance of zero, and is told no one else is in it yet",
  );
  await bo.page.goto("/members/exchange");
  const boJoin = bo.page.locator("#join-form form");
  await hydrated(boJoin.getByRole("button", { name: "Join the exchange" }));
  await boJoin.getByLabel(/hours are not money/).check();
  await boJoin.getByRole("button", { name: "Join the exchange" }).click();
  await bo.page.locator("[data-balance]").waitFor({ timeout: 240_000 });
  ok("Bo, a candidate, joins too");

  // Only members in the exchange are offered: Ed, a candidate who has not joined, is not.
  await ada.page.goto("/members/exchange");
  const offered = await ada.page
    .locator("#record select[name=other] option:not([disabled])")
    .allTextContents();
  check(
    offered.join() === "Bo Test",
    "Ada can record hours only with Bo, the one other member in the exchange",
  );

  // A bad entry is refused and leaves nothing; a good one waits for Bo.
  check(
    (
      await recordEntry(ada, {
        side: "gave",
        other: "Bo Test",
        hours: "1.1",
        what: "Mended the north fence",
      })
    ).includes("quarter hours") && (await count("select 1 from asylon.exchange_entries")) === 0,
    "hours not in quarter hours are refused, and nothing is recorded",
  );
  const first = await recordEntry(ada, {
    side: "gave",
    other: "Bo Test",
    hours: "2",
    what: "Mended the north fence with Bo",
  });
  const e1 = await latestEntry();
  check(
    first.includes("Recorded 2 h with Bo Test") &&
      e1.status === "pending" &&
      e1.payer === bo.id &&
      e1.payee === ada.id &&
      e1.minutes === 120 &&
      e1.ledger_seq === null &&
      (await balanceOf(ada)) === 0,
    "Ada records 2 h given to Bo: it waits for Bo, and no balance moves yet",
  );
  const told = new RegExp(`^Entry ${e1.id} in the exchange waits for you$`);
  await until(() => mailsTo(bo.email, told).length > 0, "Bo is told of the entry by email");
  const notice = mailsTo(bo.email, told)[0] ?? "";
  check(
    mailsTo(bo.email, told).length === 1 &&
      mailsTo(ada.email, /in the exchange/).length === 0 &&
      notice.includes("/members/exchange") &&
      !WORDS.some((w) => notice.includes(w)) &&
      !notice.includes("Ada") &&
      !/\b2 h\b/.test(notice),
    "Bo, who answers it, is emailed once that an entry waits, by number, never who or what; Ada is not",
  );
  check(
    (await ada.page
      .locator(`li#entry-${e1.id}`)
      .locator("summary", { hasText: "Withdraw" })
      .count()) === 1 && (await ada.page.getByRole("button", { name: "Confirm it" }).count()) === 0,
    "Ada may withdraw what they recorded, and cannot confirm it themselves",
  );

  const boHome = (await asMember(bo, "/members")).body;
  check(
    (await waitsOn(bo)).join() === "exchange" &&
      boHome.includes('href="/members/exchange"') &&
      !WORDS.some((w) => boHome.includes(w)) &&
      (await waitsOn(ada)).length === 0,
    "Bo's overview says an entry waits for them, with the link and without its words; Ada's says none",
  );
  await look(bo.ctx, "/members", "overview-waiting");

  // Bo confirms: both balances move, they sum to zero, and the ledger holds only the salted hash.
  await bo.page.goto("/members/exchange");
  check(
    (await bo.page.locator("[data-waiting]").getAttribute("data-waiting")) === "1",
    "Bo sees one entry waiting for them",
  );
  await answerEntry(bo, e1.id, "Confirm it", "confirmed");
  const c1 = await latestEntry();
  const leaf = await one<{
    kind: string;
    member_id: string | null;
    record: Record<string, unknown>;
  }>("select kind, member_id, record from asylon.ledger_entries where seq = $1", [c1.ledger_seq]);
  const expected = sha256(
    canonical({
      done_on: c1.done_on,
      id: c1.id,
      minutes: c1.minutes,
      payee: c1.payee,
      payer: c1.payer,
      salt: c1.salt,
      what: c1.what,
    }),
  );
  check(
    c1.status === "confirmed" &&
      leaf.kind === "exchange" &&
      leaf.member_id === null &&
      leaf.record.type === "exchange_confirmed" &&
      leaf.record.entry_sha256 === expected &&
      c1.entry_sha256 === expected &&
      !JSON.stringify(leaf.record).includes("north fence") &&
      !JSON.stringify(leaf.record).includes(ada.id),
    "Bo confirms: the ledger holds the entry's salted hash under no member, never who or what",
  );
  check((await waitsOn(bo)).length === 0, "once answered, it leaves Bo's overview");
  check(
    (await balanceOf(bo)) === -120 && (await balanceOf(ada)) === 120,
    "Bo's balance goes to -2 h and Ada's to 2 h",
  );
  check(
    (await ada.page.locator("[data-sum]").getAttribute("data-sum")) === "0" &&
      (await ada.page.locator("[data-balances]").getAttribute("data-balances")) === "2",
    "every balance is listed for every member in the exchange, and they sum to zero",
  );

  // A limit refuses at once an entry that would pass it as the balances stand.
  const over = String(DEBIT - 1);
  check(
    (
      await recordEntry(bo, {
        side: "received",
        other: "Ada Test",
        hours: over,
        what: "Plastering lessons, a long week",
      })
    ).includes(`below the limit of -${DEBIT} h`),
    `Bo cannot record ${over} h received, which would take them past -${DEBIT} h`,
  );
  // Two entries each within the limit, which together pass it: the second is refused on confirming.
  const near = String(DEBIT - 4);
  await recordEntry(bo, {
    side: "received",
    other: "Ada Test",
    hours: near,
    what: "Plastering lessons over two weeks",
  });
  const e2 = await latestEntry();
  await recordEntry(ada, {
    side: "gave",
    other: "Bo Test",
    hours: "3",
    what: "Cut and stacked firewood",
  });
  const e3 = await latestEntry();
  await answerEntry(ada, e2.id, "Confirm it", "confirmed");
  check(
    (await balanceOf(bo)) === -(DEBIT - 2) * 60,
    `Ada confirms Bo's ${near} h: Bo is at -${DEBIT - 2} h`,
  );
  await bo.page.goto("/members/exchange");
  const third = bo.page.locator(`li[data-entry="${e3.id}"]`).first();
  await hydrated(third.getByRole("button", { name: "Confirm it" }));
  const refused = await send(third.locator("form").first(), "Confirm it");
  check(
    refused.includes(`below the limit of -${DEBIT} h`) &&
      (
        await one<{ status: string }>("select status from asylon.exchange_entries where id = $1", [
          e3.id,
        ])
      ).status === "pending",
    "confirming 3 more would take Bo past the limit: it is refused, and the entry still waits",
  );
  await answerEntry(bo, e3.id, "Decline it", "declined");
  check((await balanceOf(bo)) === -(DEBIT - 2) * 60, "Bo declines it instead: it does not count");

  // A withdrawn entry and a lapsed one count for nothing and can no longer be answered.
  await recordEntry(ada, {
    side: "received",
    other: "Bo Test",
    hours: "1",
    what: "Bo taught me to sharpen a saw",
  });
  const e4 = await latestEntry();
  await answerEntry(ada, e4.id, "Withdraw it", "cancelled");
  ok("Ada withdraws an entry they recorded");
  await recordEntry(bo, {
    side: "gave",
    other: "Ada Test",
    hours: "1.5",
    what: "Fixed the gate latch and hinge",
  });
  const e5 = await latestEntry();
  const toldAda = new RegExp(`^Entry ${e5.id} in the exchange waits for you$`);
  await until(() => mailsTo(ada.email, toldAda).length > 0, "Ada is told of Bo's entry");
  // Aged to 13 days, told a day and more ago: a visit to the page sends the one reminder.
  const age = async (recorded: string, toldAgo: string) => {
    await db.query("alter table asylon.exchange_entries disable trigger exchange_entries_guard");
    await db.query(
      `update asylon.exchange_entries set recorded_at = now() - interval '${recorded}',
              told_at = now() - interval '${toldAgo}' where id = $1`,
      [e5.id],
    );
    await db.query("alter table asylon.exchange_entries enable trigger exchange_entries_guard");
  };
  await age("13 days", "25 hours");
  const lapses = new RegExp(`^Entry ${e5.id} in the exchange lapses `);
  await ada.page.goto("/members/exchange");
  await until(() => mailsTo(ada.email, lapses).length > 0, "Ada is reminded before it lapses");
  await ada.page.goto("/members/exchange");
  await new Promise((r) => setTimeout(r, 3000));
  check(
    mailsTo(ada.email, lapses).length === 1 &&
      (mailsTo(ada.email, lapses)[0] ?? "").includes("This is the only reminder"),
    "two days before it lapses Ada is reminded once, and a second visit sends no other",
  );
  await age("15 days", "2 days");
  await ada.page.goto("/members/exchange");
  check(
    (await ada.page.locator(`li#entry-${e5.id}`).getAttribute("data-status")) === "lapsed" &&
      (await ada.page.locator("[data-waiting]").count()) === 0,
    "an entry left unanswered for 14 days lapses, and is no longer offered to confirm",
  );

  // Who sees what an entry says: its two sides, and no one else.
  const edPage = textOf((await asMember(ed, "/members/exchange")).body);
  const founderPage = textOf((await asMember(founder, "/members/exchange")).body);
  check(
    !WORDS.some((w) => edPage.includes(w) || founderPage.includes(w)) &&
      !founderPage.includes("Bo Test"),
    "a member outside the exchange, and the founder who has not joined, see none of it",
  );
  for (const path of ["/", "/ledger", "/treasury"]) {
    const res = await fetch(new URL(path, ORIGIN));
    const body = textOf(await res.text());
    if (WORDS.some((w) => body.includes(w))) problems.push(`${path} shows an entry's words`);
  }
  ok("the public pages show no entry's words");

  // Ada cannot leave owing or owed hours.
  await ada.page.goto("/members/exchange");
  const leave = ada.page.locator("#leave form");
  await hydrated(leave.getByRole("button", { name: "Leave the exchange" }));
  await leave.getByLabel(/I am leaving the exchange/).check();
  check(
    (await send(leave, "Leave the exchange")).includes(`Your balance is ${DEBIT - 2} h`) &&
      (await count("select 1 from asylon.exchange_accounts where member_id = $1", [ada.id])) === 1,
    "Ada cannot leave while their balance is not zero",
  );

  // The export holds Ada's entries, with their salts, so Ada can check each hash.
  const exported = (await (await ada.ctx.request.get("/members/account/export")).json()) as {
    exchange: {
      account: { joined_at: string } | null;
      entries: { id: number; status: string; salt: string }[];
    };
  };
  check(
    exported.exchange.account !== null &&
      exported.exchange.entries.map((e) => `${e.id}:${e.status}`).join() ===
        [e1, e2, e3, e4, e5]
          .map(
            (e, i) =>
              `${e.id}:${["confirmed", "confirmed", "declined", "cancelled", "pending"][i]}`,
          )
          .join() &&
      exported.exchange.entries.every((e) => /^[0-9a-f]{64}$/.test(e.salt)),
    "Ada's export holds their account and every entry they are a side of, salts included",
  );

  await look(ada.ctx, "/members/exchange", "exchange-account");
  await look(cy.ctx, "/members/exchange", "exchange-standing");

  // Bo deletes their account: the entries stay, unlinked, under a former member; the sum stays zero.
  await bo.page.goto("/members/account");
  await bo.page.getByLabel("Type your email address to confirm").fill(bo.email);
  await bo.page.getByRole("button", { name: "Delete my account" }).click();
  await bo.page.waitForURL(/\/\?goodbye=1$/);
  const kept = await one<{ n: number; linked: number }>(
    "select count(*)::int as n, count(*) filter (where payer = $1 or payee = $1)::int as linked from asylon.exchange_entries",
    [bo.id],
  );
  await ada.page.goto("/members/exchange");
  const after = textOf(await ada.page.content());
  check(
    kept.n === 5 &&
      kept.linked === 0 &&
      !after.includes("Bo Test") &&
      after.includes("A former member gave you") &&
      (await ada.page.locator("[data-former]").count()) === 1 &&
      (await ada.page.locator("[data-sum]").getAttribute("data-sum")) === "0",
    "Bo deletes their account: the entries stay, unlinked, shown as a former member's, and the sum stays zero",
  );
} finally {
  await browser.close();
  // Everything this run made (it starts only on a database with no exchange rows).
  const gone = await db.query("delete from asylon.exchange_entries");
  await db.query("delete from asylon.exchange_accounts");
  const entries = await db.query(
    "delete from asylon.ledger_entries where seq > $1 and batch_id is null and kind = 'exchange'",
    [startSeq],
  );
  await db.query("delete from asylon.audit_log where action like 'exchange.%'");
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
  console.log(
    `removed ${gone.rowCount} entries, ${entries.rowCount} ledger entries, ${left.length} test members`,
  );
  await db.end();
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exit(1);
}
console.log(`\nall ${step} checks passed; shots in ${SHOTS}`);
