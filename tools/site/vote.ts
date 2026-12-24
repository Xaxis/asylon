// Drives the founding circle's vote end to end in a real browser, against a throwaway local
// database only, then erases everything it made. The dev server must run with the same database,
// ADMIN_EMAIL=$ADMIN, OWNER_EMAILS=$STEWARD and its own MAIL_DIR:
//
//   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54647/postgres MAIL_DIR=... \
//     ORIGIN=http://localhost:4647 ADMIN=test-admin-vote@example.com \
//     STEWARD=test-steward-vote@example.com node tools/site/vote.ts
//
// Round 1 is advisory: one of three members on the roll votes, a correspondent's ballot is counted
// apart, and the close leaves the choice alone. Round 2 binds: it is announced before it opens, a
// member made a candidate after it opened stays off its roll, a ballot is cast and changed (one
// ballot, two receipts), every member on the roll votes, and the close, reached by several requests
// at once, counts once and saves the result as the location.pin setting credited to the founding
// circle, with its ledger and audit rows. The count on the page is checked against a recount of the
// ballots this run cast. Then the founder changes the choice with a reason and /location shows both
// side by side. Throughout, no page the founder or a steward can open shows anyone's ballot.
//
// The run takes about 20 minutes: a round's dates are whole minutes and cannot be moved once open.
import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { addressFromPrivateKey, signMessage, verifySignature } from "@orangecheck/bip322";
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core";
import { canonical } from "../../model/src/canonical.ts";
import { leafHash } from "../../model/src/merkle.ts";
import { countRound, eligibleRegions, pinReason, SHORTLIST } from "../../site/lib/vote.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";
import { clearTestLimits } from "../lib/limits.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const pg = createRequire(join(ROOT, "site/package.json"))("pg") as typeof import("pg");
const { createHash, randomBytes } = await import("node:crypto");
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4647";
const MAIL_DIR = process.env.MAIL_DIR;
const DATABASE_URL = process.env.DATABASE_URL;
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-vote-shots");
if (!MAIL_DIR || !DATABASE_URL) throw new Error("MAIL_DIR and DATABASE_URL must be set.");
// Never production: this run opens rounds that bind and saves the choice.
if (!/@(localhost|127\.0\.0\.1):\d+\//.test(DATABASE_URL))
  throw new Error("DATABASE_URL must be a local database: this run never touches production.");
mkdirSync(SHOTS, { recursive: true });

const ADMIN = process.env.ADMIN ?? "test-admin-vote@example.com";
const STEWARD = process.env.STEWARD ?? "test-steward-vote@example.com";
const VOTER = (n: number) => `test-voter-vote-${n}@example.com`;
const EMAILS = [ADMIN, STEWARD, ...[1, 2, 3, 4, 5].map(VOTER)];
const VOTER_STAGES = ["candidate", "founding", "resident"];

const sites = JSON.parse(readFileSync(join(ROOT, "data/derived/sites.json"), "utf8")) as {
  choice: { primary: string; backups: string[] };
  regions: { id: string; name: string; country: string }[];
};
const name = (id: string) => sites.regions.find((r) => r.id === id)?.name ?? id;
const countryOf = (id: string) => sites.regions.find((r) => r.id === id)?.country ?? "";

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

async function signIn(browser: Browser, email: string): Promise<Who> {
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
  return { ctx, page, id: m.id, email };
}

/** Clicks a button in a form; returns the message it produced there. */
async function send(form: ReturnType<Page["locator"]>, button: string): Promise<string> {
  const messages = "[role=status], [role=alert]";
  await form.locator(messages).evaluateAll((els) => {
    for (const el of els) el.setAttribute("data-seen", "");
  });
  await form.getByRole("button", { name: button, exact: true }).click();
  const msg = form.locator(`:is(${messages}):not([data-seen])`).filter({ hasText: /\S/ }).first();
  await msg.waitFor({ timeout: 240_000 });
  return ((await msg.textContent()) ?? "").trim();
}

/** The visible text of an HTML page. */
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

async function publicHtml(path: string): Promise<{ status: number; html: string }> {
  const res = await fetch(`${ORIGIN}${path}`);
  return { status: res.status, html: await res.text() };
}

/** A members page as `who` sees it: status and the whole response, scripts and all. */
async function asMember(who: Who, path: string): Promise<{ status: number; body: string }> {
  const res = await who.ctx.request.get(path, { maxRedirects: 0 });
  return { status: res.status(), body: await res.text() };
}

/** What the overview lists as waiting on `who`, by kind (`data-waits`). */
async function waitsOn(who: Who): Promise<string[]> {
  const html = (await asMember(who, "/members")).body;
  return [...html.matchAll(/data-waits="([a-z]+)"/g)].map((m) => m[1] as string);
}

/** A UTC minute as a datetime-local input takes it, at or after `ms`. */
const minute = (ms: number) => new Date(Math.ceil(ms / 60_000) * 60_000);
const field = (d: Date) => d.toISOString().slice(0, 16);

async function sleepUntil(at: Date, what: string) {
  const wait = at.getTime() - Date.now() + 2000;
  if (wait > 0) {
    console.log(`   waiting ${Math.round(wait / 1000)}s until ${what}`);
    await new Promise((r) => setTimeout(r, wait));
  }
}

const PART = 6000;
async function look(ctx: BrowserContext, path: string, label: string, selector?: string) {
  for (const scheme of ["light", "dark"] as const) {
    for (const width of [390, 1440]) {
      const page = await ctx.newPage();
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path, { timeout: 240_000 });
      for (const d of await page.locator("details").all())
        await d.evaluate((e) => e.setAttribute("open", ""));
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (sideways > 0)
        problems.push(`${label} at ${width} ${scheme}: scrolls sideways by ${sideways}px`);
      if (!selector)
        for (const v of (await axeViolations(page)).filter(fails))
          problems.push(
            `${label} ${width} ${scheme}: ${v.id} (${v.impact}) ${v.targets.join(", ")}`,
          );
      const file = join(SHOTS, `${label}-${width}-${scheme}.png`);
      // SwiftShader draws at most 8192 px in one capture and repeats the top below that, so a
      // longer page is taken in parts.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      if (selector) await page.locator(selector).screenshot({ path: file, timeout: 240_000 });
      else if (height <= PART)
        await page.screenshot({ path: file, fullPage: true, timeout: 240_000 });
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
  ok(
    `${label}: photographed at 390 and 1440, light and dark${selector ? "" : ", checked with axe"}`,
  );
}

async function mcp(name: string, args: Record<string, unknown>) {
  const res = await fetch(`${ORIGIN}/api/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });
  const text = await res.text();
  const body = JSON.parse(text) as {
    result?: {
      isError?: boolean;
      structuredContent?: Record<string, unknown>;
      content?: { text: string }[];
    };
  };
  return { status: res.status, text, body };
}

const ballotForm = (who: Who) => who.page.locator('form[data-form="ballot"]');

/** Sets the member's ranks on the open ballot (blank for any region not named) and casts it. */
async function cast(who: Who, ranks: Record<string, number>, shortlist: string[], button: string) {
  await who.page.goto("/members/vote");
  const form = ballotForm(who);
  await hydrated(form.locator("select").first());
  for (const id of shortlist)
    await form
      .locator(`select[name="rank:${id}"]`)
      .selectOption(ranks[id] === undefined ? "" : String(ranks[id]));
  return send(form, button);
}

/** The member's ballot as stored, with its ledger entry. */
const stored = (round: number, member: string) =>
  one<{
    ranking: string[][];
    salt: string;
    ballot_sha256: string;
    ledger_seq: number;
    changes: number;
  }>(
    `select ranking, salt, ballot_sha256, ledger_seq::int, changes from asylon.vote_ballots
      where round_id = $1 and member_id = $2`,
    [round, member],
  );

await db.connect();
const [{ max: startVersion }] = await q<{ max: number }>(
  "select coalesce(max(id), 0)::int as max from asylon.settings_versions",
);
const [{ max: startSeq }] = await q<{ max: number }>(
  "select coalesce(max(seq), 0)::int as max from asylon.ledger_entries",
);
const [{ max: startAudit }] = await q<{ max: number }>(
  "select coalesce(max(id), 0)::int as max from asylon.audit_log",
);
const inForce = await q<{ key: string }>(
  `select key from (select distinct on (key) key, value from asylon.settings_versions
                     order by key, id desc) v where value is not null`,
);
if (inForce.length) {
  console.error(`settings in force (${inForce.map((r) => r.key).join(", ")}): not running.`);
  process.exit(2);
}
const [{ n: roundsBefore }] = await q<{ n: number }>(
  "select count(*)::int as n from asylon.vote_rounds",
);
const [{ n: votersBefore }] = await q<{ n: number }>(
  "select count(*)::int as n from asylon.members where stage = any($1)",
  [VOTER_STAGES],
);
if (roundsBefore || votersBefore) {
  console.error(
    `the database has ${roundsBefore} round(s) and ${votersBefore} member(s) who would vote: use a fresh one.`,
  );
  process.exit(2);
}
await clearTestLimits(db, EMAILS);
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
try {
  // Before any round.
  const loc0 = textOf((await publicHtml("/location")).html);
  check(
    loc0.includes("The founding circle's vote") && loc0.includes("No round has been held yet."),
    "/location explains the vote and says no round has been held",
  );
  check((await publicHtml("/location/vote/1")).status === 404, "/location/vote/1 is a 404");

  const admin = await signIn(browser, ADMIN);
  const steward = await signIn(browser, STEWARD);
  const v: Who[] = [];
  for (const n of [1, 2, 3, 4, 5]) v.push(await signIn(browser, VOTER(n)));
  const [v1, v2, v3, v4, v5] = v as [Who, Who, Who, Who, Who];
  const stages: [Who, string][] = [
    [v1, "candidate"],
    [v2, "founding"],
    [v3, "resident"],
    [v4, "correspondent"],
    [v5, "correspondent"],
  ];
  for (const [who, stage] of stages)
    await db.query("update asylon.members set stage = $2 where id = $1", [who.id, stage]);
  ok(
    "seven test members signed in; three set to candidate, founding and resident, two to correspondent",
  );

  // The admin's page, and the open form refusing what it must.
  await admin.page.goto("/members/admin/votes");
  check(
    (
      await admin.page
        .getByRole("navigation", { name: "Admin" })
        .getByRole("link")
        .allTextContents()
    ).includes("Votes"),
    "the admin's navigation lists Votes",
  );
  const openForm = admin.page.locator('form[data-form="open-round"]');
  await hydrated(openForm.locator('input[name="shortlist"]').first());
  const offered = await openForm
    .locator('input[name="shortlist"]')
    .evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  const chosen = await openForm
    .locator('input[name="shortlist"]:checked')
    .evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  // Three countries when the regions passing the floors span three; fewer only when they do not
  // (two on 2026-12-05: Uruguay and the United States), which the form warns of and never refuses.
  const passing = new Set(eligibleRegions(sites.regions as never).map((r) => r.country)).size;
  check(
    chosen.length >= SHORTLIST.default &&
      new Set(chosen.map(countryOf)).size === Math.min(SHORTLIST.countries, passing),
    `the default shortlist is ${chosen.length} regions in ${new Set(chosen.map(countryOf)).size} countries, of ${passing} with a region passing the floors`,
  );
  check(
    sites.regions.filter((r) => !offered.includes(r.id)).length > 0 &&
      !offered.includes("nz-west-coast"),
    `only regions passing the floors are offered (${offered.length} of ${sites.regions.length}; not nz-west-coast)`,
  );
  await look(admin.ctx, "/members/admin/votes", "admin-votes-form");

  for (const id of chosen.slice(2))
    await openForm.locator(`input[name="shortlist"][value="${id}"]`).uncheck();
  check(
    (await openForm.getByText("Put at least 3 regions on the ballot.").count()) === 1,
    "two regions: the form says at least three before sending",
  );
  await openForm.getByLabel("Closes (UTC)").fill(field(minute(Date.now() + 300_000)));
  // Opening asks for a tick first: a round cannot be changed or called off once open.
  const tick = openForm.getByRole("checkbox", { name: /Open it as set/ });
  check(
    (await tick.count()) === 1 && (await tick.getAttribute("required")) !== null,
    "opening a round asks for a tick that it cannot be called off",
  );
  await tick.check();
  const two = await send(openForm, "Open the round");
  check(
    two.startsWith("Put at least three regions on the ballot") &&
      (await one<{ n: number }>("select count(*)::int as n from asylon.vote_rounds")).n === 0,
    `the server refuses two regions and opens nothing: "${two}"`,
  );
  for (const id of chosen.slice(2))
    await openForm.locator(`input[name="shortlist"][value="${id}"]`).check();
  await openForm.getByLabel("Closes (UTC)").fill(field(new Date(Date.now() - 3_600_000)));
  check(
    (await send(openForm, "Open the round")) === "The closing must be in the future.",
    "a closing in the past is refused",
  );

  // Round 1: advisory, under quorum.
  const close1 = minute(Date.now() + 150_000);
  await openForm.getByLabel("Opens (UTC; blank or past is now)").fill("");
  await openForm.getByLabel("Closes (UTC)").fill(field(close1));
  const opened1 = await send(openForm, "Open the round");
  check(opened1.startsWith("Round 1 is open until"), `round 1 opens: "${opened1}"`);
  const r1 = await one<{ shortlist: string[] }>(
    "select shortlist from asylon.vote_rounds where id = 1",
  );
  check(
    JSON.stringify(r1.shortlist) === JSON.stringify(chosen),
    "round 1 holds the default shortlist, in the research's order",
  );
  const roll1 = await q<{ member_id: string }>(
    "select member_id from asylon.vote_electors where round_id = 1",
  );
  check(
    JSON.stringify(roll1.map((r) => r.member_id).sort()) ===
      JSON.stringify([v1.id, v2.id, v3.id].sort()),
    "round 1's roll is the candidate, the founding member and the resident",
  );
  const opening = await one<{ record: Record<string, unknown>; member_id: string | null }>(
    "select record, member_id from asylon.ledger_entries where kind = 'vote' and seq > $1 order by seq limit 1",
    [startSeq],
  );
  check(
    opening.record.type === "vote_opened" &&
      opening.record.roll === 3 &&
      opening.record.shortlist === chosen.join(",") &&
      opening.member_id === null,
    "the opening is on the ledger: the shortlist, the dates and the roll of 3",
  );
  check(
    (
      await one<{ n: number }>(
        "select count(*)::int as n from asylon.audit_log where action = 'vote.opened' and id > $1",
        [startAudit],
      )
    ).n === 1,
    "the opening is in the audit log",
  );
  const [s0, s1, s2, s3, s4] = chosen as [string, string, string, string, string];

  // A candidate's ballot counts; a correspondent's is advisory.
  await v1.page.goto("/members/vote");
  check(
    (await v1.page.locator("[data-standing]").textContent())?.includes(
      "You are on this round's roll",
    ),
    "the candidate is told their ballot counts",
  );
  check(
    (await waitsOn(v1)).join() === "vote" &&
      (await asMember(v1, "/members")).body.includes('href="/members/vote"'),
    "the candidate's overview says round 1 waits for their ballot, with the link",
  );
  const c1 = await cast(v1, { [s1]: 1, [s0]: 2 }, chosen, "Cast my ballot");
  check(c1.startsWith("Your ballot is cast."), `the candidate casts: "${c1}"`);
  check((await waitsOn(v1)).length === 0, "once cast, the round leaves the candidate's overview");
  const b1 = await stored(1, v1.id);
  check(
    JSON.stringify(b1.ranking) === JSON.stringify([[s1], [s0]]) && b1.changes === 0,
    "the ballot is stored as ranked: the rest left out, tied last",
  );
  const entry1 = await one<{
    kind: string;
    record: Record<string, unknown>;
    member_id: string;
    salt: string;
    leaf: string;
  }>("select kind, record, member_id, salt, leaf from asylon.ledger_entries where seq = $1", [
    b1.ledger_seq,
  ]);
  check(
    entry1.kind === "ballot" &&
      entry1.member_id === v1.id &&
      JSON.stringify(Object.keys(entry1.record).sort()) ===
        JSON.stringify(["at", "ballot_sha256", "change", "round", "type"]) &&
      !JSON.stringify(entry1.record).includes(v1.id) &&
      !JSON.stringify(entry1.record).includes(v1.email) &&
      entry1.record.ballot_sha256 === b1.ballot_sha256,
    "its ledger entry holds the round and the ballot's salted hash, and no member",
  );
  const receipt1 = JSON.parse((await asMember(v1, `/members/receipts/${b1.ledger_seq}`)).body) as {
    record: Record<string, unknown>;
    salt: string;
    leaf: string;
    ballot: { round: number; ranking: string[][]; salt: string };
  };
  check(
    receipt1.ballot.round === 1 &&
      JSON.stringify(receipt1.ballot.ranking) === JSON.stringify([[s1], [s0]]) &&
      sha256(
        canonical({ ranking: receipt1.ballot.ranking, round: 1, salt: receipt1.ballot.salt }),
      ) === receipt1.record.ballot_sha256 &&
      leafHash(receipt1.record as never, receipt1.salt) === receipt1.leaf,
    "the receipt holds the ballot and its salt, which give the hash in the record, and the record gives the leaf",
  );
  await v1.page.goto("/members/receipts");
  check(
    (await v1.page.getByText("Cast a ballot in round 1").count()) === 1,
    "the receipts page lists the ballot",
  );

  await v4.page.goto("/members/vote");
  check(
    (await v4.page.locator("[data-standing]").textContent())?.includes("your ballot is advisory"),
    "the correspondent is told their ballot is advisory",
  );
  const c4 = await cast(v4, { [s4]: 1 }, chosen, "Cast my ballot");
  check(c4.startsWith("Your ballot is cast."), "the correspondent casts an advisory ballot");
  await v1.page.goto("/members/vote");
  const counts1 = (await v1.page.locator("[data-turnout]").textContent()) ?? "";
  check(
    /On the roll\s*3/.test(counts1) &&
      /Ballots that count\s*1/.test(counts1) &&
      /Advisory ballots\s*1/.test(counts1),
    `turnout so far, counts only: ${counts1.replace(/\s+/g, " ")}`,
  );

  // The close, on the first request after it: advisory, so the choice stays as it was.
  await sleepUntil(close1, "round 1 closes");
  await admin.page.goto("/members/admin/votes");
  const closed1 = await one<{
    binding: boolean;
    result: {
      turnout: number;
      roll: number;
      counted: { ballots: number; leaves: string[] };
      advisory: { ballots: number; leaves: string[] };
    };
    pin_version: number | null;
  }>(
    "select binding, result, pin_version from asylon.vote_rounds where id = 1 and closed_at is not null",
  );
  check(
    closed1 &&
      closed1.binding === false &&
      closed1.result.turnout === 1 &&
      closed1.result.roll === 3 &&
      closed1.result.counted.ballots === 1 &&
      closed1.result.advisory.ballots === 1 &&
      closed1.pin_version === null,
    "round 1 closes advisory: 1 of 3 on the roll voted; the correspondent's ballot counted apart",
  );
  check(
    (
      await one<{ n: number }>(
        "select count(*)::int as n from asylon.settings_versions where id > $1",
        [startVersion],
      )
    ).n === 0,
    "an advisory close saves no setting",
  );
  check(
    (await admin.page.locator('[data-past-round="1"]').textContent())?.includes("Advisory only"),
    "the admin's past rounds list round 1 as advisory",
  );
  const p1 = textOf((await publicHtml("/location/vote/1")).html);
  check(
    p1.includes("Advisory only: 1 of 3 members on the roll (33%) voted, not more than half") &&
      p1.includes(closed1.result.counted.leaves[0] as string) &&
      p1.includes(closed1.result.advisory.leaves[0] as string) &&
      p1.includes("Advisory ballots, counted apart") &&
      p1.includes("Schulze method"),
    "the public page of round 1 says plainly it is advisory, and lists both ballots' leaves apart",
  );
  check(
    closed1.result.counted.leaves[0] === entry1.leaf,
    "the candidate's leaf is the one counted",
  );

  // Round 2: announced before it opens, binding.
  await admin.page.goto("/members/admin/votes");
  await hydrated(openForm.locator('input[name="shortlist"]').first());
  const open2 = minute(Date.now() + 60_000);
  const close2 = new Date(open2.getTime() + 12 * 60_000);
  await openForm.getByLabel("Opens (UTC; blank or past is now)").fill(field(open2));
  await openForm.getByLabel("Closes (UTC)").fill(field(close2));
  await tick.check();
  const opened2 = await send(openForm, "Open the round");
  check(
    opened2.startsWith("Round 2 is announced: ballots open at"),
    `round 2 is announced: "${opened2}"`,
  );
  await db.query("update asylon.members set stage = 'candidate' where id = $1", [v5.id]);
  ok("a correspondent is made a candidate after round 2 was opened");
  const roll2 = await q<{ member_id: string }>(
    "select member_id from asylon.vote_electors where round_id = 2",
  );
  check(
    JSON.stringify(roll2.map((r) => r.member_id).sort()) ===
      JSON.stringify([v1.id, v2.id, v3.id].sort()),
    "round 2's roll was fixed when it opened: the new candidate is not on it",
  );
  await v1.page.goto("/members/vote");
  check(
    (await v1.page.getByRole("heading", { name: "Round 2: opens soon" }).count()) === 1 &&
      (await ballotForm(v1).locator("select:disabled").count()) === chosen.length &&
      (await ballotForm(v1).getByRole("button").count()) === 0,
    "before it opens, the ballot shows its regions with no way to cast",
  );
  await sleepUntil(open2, "round 2 opens");

  // Cast, then change: one ballot, two receipts.
  const first = await cast(v1, { [s3]: 1 }, chosen, "Cast my ballot");
  check(first.startsWith("Your ballot is cast."), "the candidate casts in round 2");
  const firstBallot = await stored(2, v1.id);
  const changed = await cast(v1, { [s2]: 1, [s3]: 2 }, chosen, "Change my ballot");
  check(changed.startsWith("Your ballot is changed."), `the candidate changes it: "${changed}"`);
  const v1Ballot = await stored(2, v1.id);
  check(
    v1Ballot.changes === 1 &&
      JSON.stringify(v1Ballot.ranking) === JSON.stringify([[s2], [s3]]) &&
      (
        await one<{ n: number }>(
          "select count(*)::int as n from asylon.vote_ballots where round_id = 2 and member_id = $1",
          [v1.id],
        )
      ).n === 1 &&
      (
        await one<{ n: number }>(
          "select count(*)::int as n from asylon.ledger_entries where kind = 'ballot' and member_id = $1 and record->>'round' = '2'",
          [v1.id],
        )
      ).n === 2,
    "one ballot a member: the change replaced it, and both versions are on the ledger",
  );
  const old = JSON.parse(
    (await asMember(v1, `/members/receipts/${firstBallot.ledger_seq}`)).body,
  ) as { ballot: unknown; record: { change: number } };
  const now2 = JSON.parse(
    (await asMember(v1, `/members/receipts/${v1Ballot.ledger_seq}`)).body,
  ) as { ballot: { ranking: string[][] }; record: { change: number } };
  check(
    old.ballot === null &&
      old.record.change === 0 &&
      now2.record.change === 1 &&
      JSON.stringify(now2.ballot.ranking) === JSON.stringify([[s2], [s3]]),
    "the first receipt says it was replaced; the second holds the ballot counted",
  );
  await v1.page.goto("/members/receipts");
  check(
    (await v1.page.getByText("Changed your ballot in round 2").count()) === 1 &&
      (await v1.page.getByText("Cast a ballot in round 2").count()) === 1,
    "the receipts page lists the cast and the change",
  );
  await v1.page.goto("/members/vote");
  const mine = (await v1.page.locator("[data-my-ballot]").textContent()) ?? "";
  check(
    mine.includes(name(s2)) && mine.includes("changed 1 time"),
    "the member sees their own ballot as cast, with the change",
  );

  const c2 = await cast(v2, { [s2]: 1, [s4]: 1, [s0]: 2 }, chosen, "Cast my ballot");
  // The resident signs theirs with a proven key (written here directly; portal.ts proves keys): the
  // text follows the ranks, a signature over other ranks and an address not theirs are refused with
  // nothing cast, and the signed ballot keeps its text and signature, with the same ranking as ever.
  const voteKey = randomBytes(32);
  const voteAddress = addressFromPrivateKey(voteKey, "p2wpkh");
  await db.query(
    `insert into asylon.keys (id, member_id, address, network, label, challenge, signature)
     values ($1, $2, $3, 'mainnet', 'vote drive', 'vote drive', 'vote drive')`,
    [`k_vote_${randomBytes(6).toString("hex")}`, v3.id, voteAddress],
  );
  const v3Ballots = async () =>
    (
      await one<{ n: number }>(
        "select count(*)::int as n from asylon.vote_ballots where round_id = 2 and member_id = $1",
        [v3.id],
      )
    ).n;
  await v3.page.goto("/members/vote");
  const f3 = ballotForm(v3);
  await hydrated(f3.locator("select").first());
  for (const id of chosen)
    await f3.locator(`select[name="rank:${id}"]`).selectOption(id === s3 ? "1" : "");
  await f3.locator("summary", { hasText: "Also sign it with a Bitcoin key" }).click();
  const shown3 = async () => (await f3.locator("pre.statement").textContent()) ?? "";
  const text3 = await shown3();
  check(
    text3.startsWith(`Asylon ballot: round 2 at ${ORIGIN}\n`) &&
      text3.includes(`\n1. ${name(s3)} [${s3}]\n`) &&
      chosen
        .filter((id) => id !== s3)
        .every((id) => text3.includes(`\nTied last: ${name(id)} [${id}]\n`)) &&
      /\nSalt: [0-9a-f]{64}$/.test(text3),
    "the text to sign says what it is first, then follows the ranks: the region ranked, the rest tied last, and a salt",
  );
  const sig3 = signMessage(voteAddress, text3, voteKey);
  await f3.locator(`select[name="rank:${s0}"]`).selectOption("2");
  check((await shown3()) !== text3, "changing a rank changes the text");
  await f3.locator('select[name="key_address"]').selectOption(voteAddress);
  await f3.locator('textarea[name="key_signature"]').fill(sig3);
  const wrong3 = await send(f3, "Cast my ballot, signed");
  check(
    wrong3.startsWith("That signature doesn't match this ballot and address.") &&
      (await v3Ballots()) === 0,
    `a signature over other ranks is refused and nothing is cast: "${wrong3}"`,
  );
  await f3.locator(`select[name="rank:${s0}"]`).selectOption("");
  const strangerKey = randomBytes(32);
  const stranger = addressFromPrivateKey(strangerKey, "p2wpkh");
  await f3.locator('select[name="key_address"]').evaluate((el, a) => {
    const o = document.createElement("option");
    o.value = a;
    o.textContent = a;
    el.appendChild(o);
  }, stranger);
  await f3.locator('select[name="key_address"]').selectOption(stranger);
  await f3
    .locator('textarea[name="key_signature"]')
    .fill(signMessage(stranger, text3, strangerKey));
  const notTheirs = await send(f3, "Cast my ballot, signed");
  check(
    notTheirs === "That address isn't one of your proven keys." && (await v3Ballots()) === 0,
    `an address that is not one of the member's keys is refused, even with its own signature: "${notTheirs}"`,
  );
  await f3.locator('select[name="key_address"]').selectOption(voteAddress);
  await f3.locator('textarea[name="key_signature"]').fill(sig3);
  check((await shown3()) === text3, "the ranks set back give back the same text, salt and all");
  const c3 = await send(f3, "Cast my ballot, signed");
  check(
    c3.startsWith("Your ballot is cast.") &&
      c3.endsWith(`It is signed with your key ${voteAddress}.`),
    `the resident casts a signed ballot: "${c3}"`,
  );
  const b3 = await one<{
    ranking: string[][];
    salt: string;
    ballot_sha256: string;
    ledger_seq: number;
    key_address: string | null;
    key_signature: string | null;
    statement: string | null;
  }>(
    `select ranking, salt, ballot_sha256, ledger_seq::int, key_address, key_signature, statement
       from asylon.vote_ballots where round_id = 2 and member_id = $1`,
    [v3.id],
  );
  check(
    JSON.stringify(b3.ranking) === JSON.stringify([[s3]]) &&
      b3.key_address === voteAddress &&
      b3.key_signature === sig3 &&
      b3.statement === text3 &&
      text3.endsWith(`\nSalt: ${b3.salt}`) &&
      sha256(canonical({ ranking: b3.ranking, round: 2, salt: b3.salt })) === b3.ballot_sha256,
    "the signed ballot is stored with its key, signature and text, and the text's salt is the ballot's own",
  );
  const e3 = await one<{ record: Record<string, unknown> }>(
    "select record from asylon.ledger_entries where seq = $1",
    [b3.ledger_seq],
  );
  check(
    JSON.stringify(Object.keys(e3.record).sort()) ===
      JSON.stringify([
        "at",
        "ballot_sha256",
        "change",
        "key_address",
        "key_signature",
        "round",
        "signature_format",
        "statement_sha256",
        "type",
        "verifier",
      ]) &&
      e3.record.key_address === voteAddress &&
      e3.record.key_signature === sig3 &&
      e3.record.statement_sha256 === sha256(text3) &&
      /^@orangecheck\/bip322 \d+\.\d+\.\d+$/.test(String(e3.record.verifier)) &&
      !JSON.stringify(e3.record).includes(v3.id) &&
      !JSON.stringify(e3.record).includes(s3) &&
      !JSON.stringify(e3.record).includes(b3.salt),
    "its ledger record adds the key, the signature and the text's hash, and still holds no member, ranking or salt",
  );
  const r3 = JSON.parse((await asMember(v3, `/members/receipts/${b3.ledger_seq}`)).body) as {
    record: Record<string, unknown>;
    ballot: { statement: string | null };
    how_to_check_the_ballot: string;
  };
  check(
    r3.ballot.statement === text3 &&
      verifySignature(voteAddress, String(r3.ballot.statement), String(r3.record.key_signature)) &&
      r3.how_to_check_the_ballot.includes("BIP-322"),
    "the receipt carries the signed text, and its signature checks with a BIP-322 verifier",
  );
  await v3.page.goto("/members/vote");
  check(
    (await v3.page.locator(`[data-signed-with="${voteAddress}"]`).count()) === 1,
    "the member's own page says the ballot is also signed with their key",
  );
  // The key part, opened (look opens every details), with the text for the ballot as cast.
  await look(v3.ctx, "/members/vote", "vote-ballot-key");
  const c5 = await cast(v5, { [s0]: 1 }, chosen, "Cast my ballot");
  const c4b = await cast(v4, { [s1]: 1, [s0]: 2 }, chosen, "Cast my ballot");
  check(
    [c2, c3, c5, c4b].every((m) => m.startsWith("Your ballot is cast.")),
    "the founding member ranks two level, the resident ranks one, and two advisory ballots are cast",
  );
  check(
    (await v5.page.locator("[data-standing]").textContent())?.includes("your ballot is advisory"),
    "the member made a candidate after the opening is told their ballot is advisory",
  );

  // No one's ballot is shown to the founder or a steward.
  const secrets = [
    v1Ballot.salt,
    v1Ballot.ballot_sha256,
    JSON.stringify(v1Ballot.ranking),
    b3.salt,
    sig3,
  ];
  const v1Leaf = (
    await one<{ leaf: string }>("select leaf from asylon.ledger_entries where seq = $1", [
      v1Ballot.ledger_seq,
    ])
  ).leaf;
  const seen: string[] = [];
  for (const [who, pages] of [
    [
      admin,
      [
        "/members/admin",
        "/members/admin/votes",
        "/members/admin/members",
        `/members/admin/members/${v1.id}`,
        "/members/admin/audit",
        "/members/stewards",
        "/members/directory",
        "/members/vote",
        "/members/receipts",
        "/members/account/export",
      ],
    ],
    [
      steward,
      ["/members/stewards", "/members/directory", "/members/vote", "/members/account/export"],
    ],
  ] as const) {
    for (const path of pages) {
      const r = await asMember(who, path);
      if (r.status !== 200) problems.push(`${who.email} ${path}: ${r.status}`);
      for (const s of [...secrets, v1Leaf])
        if (r.body.includes(s)) seen.push(`${who.email} ${path}`);
    }
  }
  check(
    !seen.length,
    `no page the founder or a steward opens shows the member's ballot, its salt, hash or leaf${seen.length ? `: ${seen.join(", ")}` : ""}`,
  );
  const adminExport = JSON.parse((await asMember(admin, "/members/account/export")).body) as {
    ballots: unknown[];
  };
  const v1Export = JSON.parse((await asMember(v1, "/members/account/export")).body) as {
    ballots: { round_id: number }[];
  };
  check(
    adminExport.ballots.length === 0 && v1Export.ballots.map((b) => b.round_id).join() === "1,2",
    "the founder's export holds no ballot; the member's holds their own two",
  );
  check(
    (
      await one<{ n: number }>(
        "select count(*)::int as n from asylon.audit_log where detail::text like '%' || $1 || '%' or detail::text like '%' || $2 || '%'",
        [v1Ballot.salt, v1Ballot.ballot_sha256],
      )
    ).n === 0,
    "the audit log holds no ballot, salt or hash",
  );
  await admin.page.goto("/members/admin/votes");
  const facts = (await admin.page.locator("[data-round]").textContent()) ?? "";
  check(
    /On the roll\s*3/.test(facts) &&
      /Ballots that count\s*3/.test(facts) &&
      /Advisory ballots\s*2/.test(facts) &&
      /Binds if it closes now\s*Yes/.test(facts),
    "the admin sees counts only: 3 on the roll, 3 counted, 2 advisory, binding if it closed now",
  );
  check(
    (await admin.page.locator("[data-my-ballot]").count()) === 0,
    "the founder's own ballot page shows no ballot: they cast none",
  );
  const during = textOf((await publicHtml("/location/vote/2")).html);
  check(
    during.includes("The count is published here when it closes.") &&
      !during.includes("Head to head"),
    "while open, the public page shows the ballot and the dates, not the count",
  );
  await look(v1.ctx, "/members/vote", "vote-ballot");
  await look(admin.ctx, "/members/admin/votes", "admin-votes-round");

  // The close, reached by several requests at once: counted once, binding.
  await sleepUntil(close2, "round 2 closes");
  const racers = await Promise.all([
    publicHtml("/location/vote/2"),
    publicHtml("/location/vote/2"),
    mcp("get_votes", { round: 2 }),
    publicHtml("/location/vote/2"),
  ]);
  check(
    racers.every((r) => r.status === 200),
    "four requests at the closing all answer 200",
  );
  check(
    (
      await one<{ n: number }>(
        "select count(*)::int as n from asylon.ledger_entries where kind = 'vote' and record->>'type' = 'vote_closed' and record->>'round' = '2' and seq > $1",
        [startSeq],
      )
    ).n === 1 &&
      (
        await one<{ n: number }>(
          "select count(*)::int as n from asylon.settings_versions where id > $1",
          [startVersion],
        )
      ).n === 1,
    "the round was counted once: one closing on the ledger, one setting saved",
  );
  const closed2 = await one<{
    binding: boolean;
    pin_version: number;
    result: {
      turnout: number;
      roll: number;
      counted: { order: string[]; leaves: string[]; pairwise: number[][]; ballots: number };
      advisory: { leaves: string[]; ballots: number };
      pick: { primary: string; backups: string[] };
    };
  }>("select binding, pin_version::int, result from asylon.vote_rounds where id = 2");
  const recount = countRound(
    chosen,
    [
      { ranking: [[s2], [s3]], leaf: "", onRoll: true },
      { ranking: [[s2, s4].sort(), [s0]], leaf: "", onRoll: true },
      { ranking: [[s3]], leaf: "", onRoll: true },
      { ranking: [[s0]], leaf: "", onRoll: false },
      { ranking: [[s1], [s0]], leaf: "", onRoll: false },
    ],
    3,
    countryOf,
  );
  // jsonb keeps no key order, so the stored count is compared as values, not as text.
  check(closed2.binding && closed2.result.turnout === 3, "round 2 binds: 3 of 3 on the roll voted");
  check(
    isDeepStrictEqual(closed2.result.counted.order, recount.counted.order) &&
      isDeepStrictEqual(closed2.result.counted.pairwise, recount.counted.pairwise),
    `its order and head to head counts match a recount of the ballots cast: ${closed2.result.counted.order.map(name).join(", ")}`,
  );
  check(
    isDeepStrictEqual(closed2.result.pick, recount.pick) && closed2.result.pick.primary === s2,
    `its pick matches the recount: ${name(s2)} first, backups ${closed2.result.pick.backups.map(name).join(" and ")}`,
  );
  check(
    closed2.result.counted.leaves.includes(v1Leaf) &&
      !closed2.result.counted.leaves.includes(
        (
          await one<{ leaf: string }>("select leaf from asylon.ledger_entries where seq = $1", [
            firstBallot.ledger_seq,
          ])
        ).leaf,
      ) &&
      closed2.result.advisory.ballots === 2,
    "the changed ballot's leaf is counted and the replaced one is not; two advisory ballots apart",
  );
  const version = await one<{
    id: number;
    key: string;
    value: { primary: string; backups: string[]; reason: string };
    reason: string;
    set_by: string;
    set_by_role: string;
  }>(
    "select id::int, key, value, reason, set_by, set_by_role from asylon.settings_versions where id > $1",
    [startVersion],
  );
  check(
    version.key === "location.pin" &&
      version.set_by_role === "circle" &&
      version.set_by === "vote:2" &&
      version.value.primary === closed2.result.pick.primary &&
      JSON.stringify(version.value.backups) === JSON.stringify(closed2.result.pick.backups) &&
      version.reason === pinReason(2, 3, 3) &&
      closed2.pin_version === version.id,
    `the result is saved as the choice, credited to the founding circle: "${version.reason}"`,
  );
  const settingAudit = await one<{ actor: string; detail: Record<string, unknown> }>(
    "select actor, detail from asylon.audit_log where action = 'admin.setting_saved' and id > $1 order by id desc limit 1",
    [startAudit],
  );
  const settingEntry = await one<{ record: Record<string, unknown>; member_id: string | null }>(
    "select record, member_id from asylon.ledger_entries where kind = 'setting' and record->>'version' = $1",
    [String(version.id)],
  );
  check(
    settingAudit.actor === "the founding circle" &&
      settingAudit.detail.via === "vote" &&
      settingAudit.detail.round === 2 &&
      settingEntry?.record.key === "location.pin" &&
      settingEntry.member_id === null,
    "the setting has its audit row (by the founding circle, via the vote) and its ledger entry, as saveSetting writes them",
  );
  check(
    (
      await one<{ n: number }>(
        "select count(*)::int as n from asylon.audit_log where action = 'vote.closed' and id > $1",
        [startAudit],
      )
    ).n === 2,
    "each close is in the audit log",
  );

  const page2 = textOf(racers[0]?.html ?? "");
  check(
    page2.includes("Binding: 3 of 3 members on the roll (100%) voted, more than half") &&
      page2.includes(`${name(s2)}, with backups`) &&
      page2.includes(
        "This became the choice when the round closed, credited to the founding circle.",
      ) &&
      page2.includes("Head to head") &&
      page2.includes("Strongest paths") &&
      page2.includes(v1Leaf) &&
      page2.includes("Advisory ballots, counted apart"),
    "the public page of round 2: binding, the pick, both matrices, the counted leaves and the advisory count apart",
  );
  const crumbs =
    /<nav class="crumbs" aria-label="Breadcrumb">([\s\S]*?)<\/nav>/.exec(
      racers[0]?.html ?? "",
    )?.[1] ?? "";
  check(
    textOf(crumbs).includes("Location") &&
      textOf(crumbs).includes("The founding circle's vote") &&
      crumbs.includes('href="/location#vote"') &&
      /<li aria-current="page">Round 2<\/li>/.test(crumbs),
    "the round's page sits under Location, then the vote, in its breadcrumbs",
  );
  const m2 = racers[2] as Awaited<ReturnType<typeof mcp>>;
  const mr = m2.body.result?.structuredContent as
    | { result: { binding: boolean; counted: { ledger_leaves: string[] } } }
    | undefined;
  check(
    mr?.result.binding === true &&
      mr.result.counted.ledger_leaves.length === 3 &&
      !EMAILS.some((e) => m2.text.includes(e)) &&
      ![v1.id, v2.id, v3.id, v4.id, v5.id].some((id) => m2.text.includes(id)) &&
      !m2.text.includes(v1Ballot.salt),
    "get_votes over MCP gives the count and the leaves, and no member, address or salt",
  );
  const loc2 = textOf((await publicHtml("/location")).html);
  check(
    loc2.includes("Chosen by the founding circle") &&
      loc2.includes("The circle's result, round 2") &&
      loc2.includes("The circle's result is the choice in force."),
    "/location shows the circle's choice in force",
  );
  check(
    textOf((await publicHtml("/")).html).includes("Chosen by the founding circle"),
    "the home page credits the choice to the founding circle",
  );
  await look(
    await withoutHotReload(await browser.newContext({ baseURL: ORIGIN })),
    "/location/vote/2",
    "round-2",
  );

  // The founder changes the choice afterwards, with a reason: both are shown.
  await admin.page.goto("/members/admin/settings");
  const pin = admin.page.locator('form[data-setting="location.pin"]');
  await hydrated(pin.getByLabel("First choice"));
  const primary =
    sites.choice.primary === s2 ? (chosen.find((id) => id !== s2) as string) : sites.choice.primary;
  const backups = sites.regions
    .filter((r) => r.id !== primary && r.country !== countryOf(primary))
    .slice(0, 2)
    .map((r) => r.id);
  await pin.getByLabel("First choice").selectOption(primary);
  await pin.getByLabel("First backup").selectOption(backups[0] as string);
  await pin.getByLabel("Second backup").selectOption(backups[1] as string);
  const REASON = "A test of the founder's choice after the circle's vote";
  await pin.getByLabel(/^Reason|^Why/).fill(REASON);
  const saved = await send(pin, "Choose these regions");
  check(/^Saved as version \d+\./.test(saved), `the founder saves another choice: "${saved}"`);
  const loc3 = (await publicHtml("/location")).html;
  const both = textOf(
    /<div[^>]*data-sides[^>]*>[\s\S]*?<\/article>\s*<article[\s\S]*?<\/article>/.exec(loc3)?.[0] ??
      "",
  );
  check(
    both.includes("The circle's result, round 2") &&
      both.includes(`${name(s2)}, with backups`) &&
      both.includes("The founder's choice") &&
      both.includes(`${name(primary)}, with backups`) &&
      both.includes(`Why: ${REASON}.`),
    "/location shows the circle's result and the founder's choice side by side, with the founder's reason",
  );
  check(
    textOf(loc3).includes(`Chosen by the founder: ${REASON}.`),
    "the choice in force is the founder's, with the reason",
  );
  check(
    textOf((await publicHtml("/location/vote/2")).html).includes(
      "The founder changed the choice afterwards",
    ),
    "the round's page says the founder changed the choice afterwards",
  );
  await look(
    await withoutHotReload(await browser.newContext({ baseURL: ORIGIN })),
    "/location",
    "location-vote",
    "[data-vote-section]",
  );

  // A member who leaves: their ballots go with their account; counted rounds keep their count.
  await v1.page.goto("/members/account");
  await v1.page.getByLabel("Type your email address to confirm").fill(v1.email);
  await v1.page.getByRole("button", { name: "Delete my account" }).click();
  await v1.page.waitForURL(/\/\?goodbye=1$/);
  check(
    (
      await one<{ n: number }>(
        "select count(*)::int as n from asylon.vote_ballots where member_id = $1",
        [v1.id],
      )
    ).n === 0 &&
      (
        await one<{ n: number }>(
          "select (result->'counted'->>'ballots')::int as n from asylon.vote_rounds where id = 2",
        )
      ).n === 3,
    "a member who deletes their account takes their ballots; the counted round is unchanged",
  );
} finally {
  await browser.close();
  // Everything this run made, so the database is as it was: rounds (their rolls and ballots go
  // with them), settings versions, ledger entries not yet sealed, and the test members.
  // The run starts only on a database with no round, so every round is its own.
  const gone = await db.query("delete from asylon.vote_rounds");
  const versions = await db.query("delete from asylon.settings_versions where id > $1", [
    startVersion,
  ]);
  const entries = await db.query(
    "delete from asylon.ledger_entries where seq > $1 and batch_id is null and kind in ('ballot', 'vote', 'setting')",
    [startSeq],
  );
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
  const pinLeft = await q("select 1 from asylon.settings_versions where key = 'location.pin'");
  const roundsLeft = await q("select 1 from asylon.vote_rounds");
  console.log(
    `removed ${gone.rowCount} rounds, ${versions.rowCount} settings versions, ${entries.rowCount} ledger entries, ${left.length} test members; ${roundsLeft.length} rounds and ${pinLeft.length} pin versions left`,
  );
  await db.end();
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nall ${step} checks passed; shots in ${SHOTS}`);
}
