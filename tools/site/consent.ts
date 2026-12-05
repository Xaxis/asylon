// Drives decisions by consent end to end in a real browser, against a throwaway local database
// only, then erases everything it made. The dev server must run with the same database,
// ADMIN_EMAIL=$ADMIN, OWNER_EMAILS=$STEWARD and its own MAIL_DIR:
//
//   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54651/postgres MAIL_DIR=... \
//     ORIGIN=http://localhost:4652 ADMIN=test-admin-consent@example.com node tools/site/consent.ts
//
// A decision is objected to, revised, objected to again and put to a vote of 75 percent, which
// falls short; the founder brings a treasury resolution, a decision with spend terms, that the
// circle adopts by consent and a signer takes to the spend checker; a proposal is withdrawn; an
// amendment closes with too few consents. Throughout: only the roll answers, an objection needs a
// reason, the circle sees names and reasons but a vote shows only counts, the public pages never
// name anyone, each answer's receipt rebuilds the hash on the ledger, and a member who deletes their
// account leaves the decisions as they were. A round's closing is fixed when it opens, days ahead,
// so the run moves it into the past in this local database to stand in for the wait. Each roll is
// told by email when its round opens and reminded near the close, read here from MAIL_DIR.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core";
import { canonical } from "../../model/src/canonical.ts";
import { leafHash } from "../../model/src/merkle.ts";
import { proposalRecord, responseRecord } from "../../site/lib/consent.ts";
import { build, sampleSpend } from "../../site/lib/lab/contract.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";
import { clearTestLimits } from "../lib/limits.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const pg = createRequire(join(ROOT, "site/package.json"))("pg") as typeof import("pg");
const { Psbt, Transaction } = createRequire(join(ROOT, "site/package.json"))(
  "bitcoinjs-lib",
) as typeof import("bitcoinjs-lib");
const { createHash } = await import("node:crypto");
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4652";
const MAIL_DIR = process.env.MAIL_DIR;
const DATABASE_URL = process.env.DATABASE_URL;
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-consent-shots");
if (!MAIL_DIR || !DATABASE_URL) throw new Error("MAIL_DIR and DATABASE_URL must be set.");
// Never production: this run moves rounds' closing times and deletes what it made.
if (!/@(localhost|127\.0\.0\.1):\d+\//.test(DATABASE_URL))
  throw new Error("DATABASE_URL must be a local database: this run never touches production.");
mkdirSync(SHOTS, { recursive: true });

const ADMIN = process.env.ADMIN ?? "test-admin-consent@example.com";
const MEMBER = (n: string) => `test-${n}-consent@example.com`;
const EMAILS = [ADMIN, ...["ada", "bo", "cy", "di", "ed"].map(MEMBER)];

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

async function publicPage(path: string): Promise<{ status: number; text: string; html: string }> {
  const res = await fetch(`${ORIGIN}${path}`);
  const html = await res.text();
  return { status: res.status, text: textOf(html), html };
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

/** Stands in for the wait: the round's closing, fixed when it opened, moves into the past. */
async function pastClosing(id: number) {
  await db.query("alter table asylon.consent_rounds disable trigger consent_rounds_frozen");
  try {
    await db.query(
      "update asylon.consent_rounds set closes_at = greatest(opens_at + interval '1 second', now() - interval '1 second') where id = $1 and closed_at is null",
      [id],
    );
  } finally {
    await db.query("alter table asylon.consent_rounds enable trigger consent_rounds_frozen");
  }
}

/** Brings the round's closing to an hour from now, inside the reminders' window. */
async function closeSoon(id: number) {
  await db.query("alter table asylon.consent_rounds disable trigger consent_rounds_frozen");
  try {
    await db.query(
      "update asylon.consent_rounds set closes_at = now() + interval '1 hour' where id = $1 and closed_at is null",
      [id],
    );
  } finally {
    await db.query("alter table asylon.consent_rounds enable trigger consent_rounds_frozen");
  }
}

/** Opens a proposal from the form on /members/decisions (or a revision's form); returns its number. */
async function propose(
  who: Who,
  fields: {
    title: string;
    body: string;
    reasons: string;
    days?: string;
    kind?: string;
    terms?: string;
  },
  path = "/members/decisions",
): Promise<number> {
  await who.page.goto(`${path}#propose`);
  const form = who.page.locator("#propose form");
  await hydrated(form.getByRole("button", { name: "Open the proposal" }));
  if (fields.kind) await form.getByLabel("Kind").selectOption(fields.kind);
  await form.getByLabel("Title").fill(fields.title);
  await form.getByLabel("The proposal: what the circle decides").fill(fields.body);
  await form
    .getByLabel("The reasons: why, written in the Register with the decision")
    .fill(fields.reasons);
  if (fields.days) await form.getByLabel("Days it is open").fill(fields.days);
  if (fields.terms)
    await form
      .getByLabel("Spend terms, for a resolution of the treasury (optional)")
      .fill(fields.terms);
  await form.getByRole("button", { name: "Open the proposal" }).click();
  await who.page.waitForURL(/\/members\/decisions\/\d+$/, { timeout: 120_000 });
  return Number(/(\d+)$/.exec(who.page.url())?.[1]);
}

/** Answers the proposal on its page; returns the form's message. */
async function answer(who: Who, id: number, response: string, reason = ""): Promise<string> {
  await who.page.goto(`/members/decisions/${id}`);
  const form = who.page.locator("section[data-my-answer] form");
  const button = (await form.getByRole("button", { name: "Change my answer" }).count())
    ? "Change my answer"
    : "Answer";
  await hydrated(form.getByRole("button", { name: button }));
  await form.locator(`input[name=response][value=${response}]`).check();
  if (response === "consent" || response === "object")
    await form.getByLabel("If you object: how it would harm the village's purpose").fill(reason);
  return send(form, button);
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

await db.connect();
const roundsBefore = await count("select 1 from asylon.consent_rounds");
const votesBefore = await count("select 1 from asylon.vote_rounds");
const circleBefore = await count(
  "select 1 from asylon.members where stage in ('founding', 'resident')",
);
if (roundsBefore || votesBefore || circleBefore) {
  console.error(
    `the database has ${roundsBefore} proposal(s), ${votesBefore} round(s) of the vote and ${circleBefore} member(s) on a roll stage: use a fresh one.`,
  );
  process.exit(2);
}
const startSeq = (
  await one<{ seq: number }>("select coalesce(max(seq), 0)::int as seq from asylon.ledger_entries")
).seq;
await clearTestLimits(db, EMAILS);
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
try {
  const before = await publicPage("/ledger/decisions");
  check(
    before.status === 200 && before.text.includes("No proposal has closed yet."),
    "/ledger/decisions answers 200 and says no proposal has closed",
  );
  check((await publicPage("/ledger/decisions/1")).status === 404, "/ledger/decisions/1 is a 404");

  const founder = await signIn(browser, ADMIN, "Founder Test");
  const ada = await signIn(browser, MEMBER("ada"), "Ada Test");
  const bo = await signIn(browser, MEMBER("bo"), "Bo Test");
  const cy = await signIn(browser, MEMBER("cy"), "Cy Test");
  const di = await signIn(browser, MEMBER("di"), "Di Test");
  const ed = await signIn(browser, MEMBER("ed"), "Ed Test");

  // Before anyone is on a roll stage, nothing can open.
  await ada.page.goto("/members/decisions");
  check(
    (await ada.page.locator("#propose").count()) === 0 &&
      ((await ada.page.locator("[data-standing]").textContent()) ?? "").includes(
        "you will answer them once you are at founding member or resident",
      ),
    "an interested member reads the rules, is told when they will answer, and gets no form",
  );
  await founder.page.goto("/members/decisions");
  await hydrated(
    founder.page.locator("#propose form").getByRole("button", { name: "Open the proposal" }),
  );
  const empty = founder.page.locator("#propose form");
  await empty.getByLabel("Title").fill("A proposal with no roll");
  await empty
    .getByLabel("The proposal: what the circle decides")
    .fill("Nothing, since no one could answer it.");
  await empty
    .getByLabel("The reasons: why, written in the Register with the decision")
    .fill("To see that the portal refuses it.");
  check(
    (await send(empty, "Open the proposal")).includes("No one is at founding or resident yet") &&
      (await count("select 1 from asylon.consent_rounds")) === 0,
    "with no one at founding or resident, the founder's proposal is refused and nothing opens",
  );

  for (const [who, stage] of [
    [ada, "founding"],
    [bo, "founding"],
    [cy, "founding"],
    [di, "resident"],
    [ed, "candidate"],
  ] as [Who, string][])
    await db.query("update asylon.members set stage = $2 where id = $1", [who.id, stage]);
  ok("six test members signed in; three set to founding, one to resident, one to candidate");

  await ed.page.goto("/members/decisions");
  check(
    (await ed.page.locator("#propose").count()) === 0 &&
      ((await ed.page.locator("[data-standing]").textContent()) ?? "").includes(
        "You are at candidate",
      ),
    "a candidate reads the decisions page but gets no proposal form",
  );

  // Proposal 1: a decision, refused while too short, then opened.
  await ada.page.goto("/members/decisions");
  check(
    ((await ada.page.locator("[data-standing]").textContent()) ?? "").includes(
      "You are in the founding circle",
    ),
    "a founding member is told they are on the roll of every proposal and may bring them",
  );
  const form1 = ada.page.locator("#propose form");
  await hydrated(form1.getByRole("button", { name: "Open the proposal" }));
  await form1.getByLabel("Title").fill("Adopt the charter, version 3");
  await form1.getByLabel("The proposal: what the circle decides").fill("We adopt it.");
  await form1
    .getByLabel("The reasons: why, written in the Register with the decision")
    .fill("Phase 1 asks for it before anyone pledges capital.");
  await form1
    .getByLabel("The proposal: what the circle decides")
    .evaluate((e) => e.removeAttribute("minlength"));
  check(
    (await send(form1, "Open the proposal")).includes(
      "The proposal needs at least 20 characters",
    ) && (await count("select 1 from asylon.consent_rounds")) === 0,
    "a proposal shorter than 20 characters is refused by the server and nothing opens",
  );
  const body1 =
    "The founding circle adopts the charter as published in the Register, version 3, as its rules.\n\nIt binds every member from the day this proposal is adopted.";
  const reasons1 =
    "Phase 1 asks the circle to adopt the charter before anyone pledges capital, so every household knows the rules it joins under.";
  const p1 = await propose(ada, {
    title: "Adopt the charter, version 3",
    body: body1,
    reasons: reasons1,
  });
  const r1 = await one<{
    kind: string;
    proposal_sha256: string;
    opened_by: string;
    closes_at: Date;
    opens_at: Date;
  }>(
    "select kind, proposal_sha256, opened_by, closes_at, opens_at from asylon.consent_rounds where id = $1",
    [p1],
  );
  const days = (r1.closes_at.getTime() - r1.opens_at.getTime()) / 86_400_000;
  check(
    p1 === 1 && r1.kind === "decision" && r1.opened_by === ada.id && Math.abs(days - 7) < 0.01,
    "proposal 1 opens as a decision brought by Ada, closing in seven days, and the page goes to it",
  );
  const hash1 = sha256(
    canonical(
      proposalRecord(1, {
        kind: "decision",
        title: "Adopt the charter, version 3",
        body: body1,
        reasons: reasons1,
        protected: false,
        follows: null,
        terms: null,
      }),
    ),
  );
  check(
    r1.proposal_sha256 === hash1,
    "its hash is SHA-256 of the canonical proposal record, rebuilt here",
  );
  const roll1 = await q<{ member_id: string }>(
    "select member_id from asylon.consent_electors where round_id = 1 order by member_id",
  );
  check(
    roll1.length === 4 && ![ed.id, founder.id].some((id) => roll1.some((r) => r.member_id === id)),
    "its roll is the three founding members and the resident, not the candidate or the founder",
  );
  const opened = await one<{ record: Record<string, unknown>; member_id: string | null }>(
    "select record, member_id from asylon.ledger_entries where kind = 'consent' and ref_id = 'consent-1'",
  );
  check(
    opened.record.type === "consent_opened" &&
      opened.record.proposal_sha256 === hash1 &&
      opened.record.roll === 4 &&
      opened.record.terms_sha256 === null &&
      opened.member_id === null,
    "a consent ledger entry records the opening with the proposal's hash and the roll, under no member",
  );
  check(
    (await count("select 1 from asylon.audit_log where action = 'consent.opened' and actor = $1", [
      ada.email,
    ])) === 1,
    "an audit row records Ada opening it",
  );
  // The roll is told by email once the response has gone; no one else is.
  const opening = /^Proposal 1 is open for your answer$/;
  await until(
    () => [ada, bo, cy, di].every((w) => mailsTo(w.email, opening).length === 1),
    "a notice to each of the four on the roll",
  );
  const notice = mailsTo(di.email, opening)[0] ?? "";
  check(
    [ed, founder].every((w) => mailsTo(w.email, opening).length === 0) &&
      notice.includes(`${ORIGIN}/members/decisions/1`) &&
      notice.includes("Silence is not consent") &&
      !notice.includes("Adopt the charter") &&
      !notice.includes("binds every member"),
    "each of the four on the roll gets one notice with the link and the rule and none of the proposal's words; the candidate and the founder get none",
  );
  check(
    (await count(
      "select 1 from asylon.consent_electors where round_id = 1 and told_at is not null",
    )) === 4,
    "the roll records each member as told",
  );

  // Answers: only the roll, an objection with a reason, a changed answer.
  await ed.page.goto(`/members/decisions/${p1}`);
  check(
    ((await ed.page.locator("[data-standing]").textContent()) ?? "").includes(
      "You are not on this proposal's roll",
    ) && (await ed.page.locator("section[data-my-answer] form").count()) === 0,
    "the candidate is told they are not on the roll and has no answer form",
  );
  const adaHome = (await asMember(ada, "/members")).body;
  check(
    (await waitsOn(ada)).join() === "proposal" &&
      adaHome.includes(`href="/members/decisions/${p1}"`) &&
      !adaHome.includes("Adopt the charter") &&
      (await waitsOn(ed)).length === 0,
    "Ada's overview says the proposal waits for their answer, with its link and not its words; the candidate's says none",
  );
  check((await answer(ada, p1, "consent")).startsWith("Your consent is recorded."), "Ada consents");
  check((await waitsOn(ada)).length === 0, "once Ada answers, it leaves their overview");
  const bobNoReason = await answer(bo, p1, "object", "");
  check(
    bobNoReason.includes("in at least 20 characters") &&
      (await count("select 1 from asylon.consent_responses where member_id = $1", [bo.id])) === 0,
    "an objection with no reason is refused and nothing is recorded",
  );
  const bosReason =
    "It binds us before the lawyer has reviewed the charter, which Phase 1 also requires first.";
  check(
    (await answer(bo, p1, "object", bosReason)).startsWith("Your objection is recorded"),
    "Bo objects with a reason",
  );
  await answer(cy, p1, "consent");
  await answer(cy, p1, "object", "I want to read it once more before it binds anyone at all.");
  check(
    (await answer(cy, p1, "consent")).startsWith("Your consent is recorded."),
    "Cy consents, objects, then consents again",
  );
  const cyRow = await one<{
    changes: number;
    reason: string | null;
    salt: string;
    response_sha256: string;
    ledger_seq: number;
  }>(
    "select changes, reason, salt, response_sha256, ledger_seq from asylon.consent_responses where round_id = 1 and member_id = $1",
    [cy.id],
  );
  const cyEntries = await q<{ seq: number; record: Record<string, unknown> }>(
    "select seq, record from asylon.ledger_entries where kind = 'response' and member_id = $1 order by seq",
    [cy.id],
  );
  check(
    cyRow.changes === 2 &&
      cyRow.reason === null &&
      cyEntries.length === 3 &&
      Number(cyEntries.at(-1)?.seq) === Number(cyRow.ledger_seq),
    "one answer row for Cy, changed twice, its reason cleared, three ledger entries, the last one its own",
  );
  check(
    cyRow.response_sha256 === sha256(canonical(responseRecord(1, "consent", null, cyRow.salt))) &&
      cyEntries.every(
        (e) => !("response" in e.record) && !("member" in e.record) && !("reason" in e.record),
      ),
    "the answer's hash rebuilds from its fields and salt; no entry holds the answer, the reason or the member",
  );
  const receipt = (await (
    await cy.ctx.request.get(`/members/receipts/${cyRow.ledger_seq}`)
  ).json()) as {
    record: Record<string, unknown>;
    salt: string;
    leaf: string;
    answer: { round: number; response: string; reason: string | null; salt: string } | null;
  };
  check(
    receipt.answer?.response === "consent" &&
      sha256(
        canonical(
          responseRecord(
            receipt.answer.round,
            "consent",
            receipt.answer.reason,
            receipt.answer.salt,
          ),
        ),
      ) === receipt.record.response_sha256 &&
      leafHash(receipt.record as Record<string, string | number | boolean | null>, receipt.salt) ===
        receipt.leaf,
    "Cy's receipt carries the answer and salt that give the record's hash, and the record and salt give the leaf",
  );
  const old = (await (
    await cy.ctx.request.get(`/members/receipts/${cyEntries[0]?.seq}`)
  ).json()) as {
    answer: unknown;
    how_to_check_the_answer: string;
  };
  check(
    old.answer === null && old.how_to_check_the_answer.includes("changed later"),
    "the receipt of Cy's first answer says it was replaced",
  );

  // Who sees what while it is open.
  const adaView = (await asMember(ada, `/members/decisions/${p1}`)).body;
  check(
    adaView.includes("data-circle") &&
      adaView.includes(bosReason) &&
      adaView.includes("Bo Test") &&
      adaView.includes("Di Test"),
    "a member on the roll sees the circle's answers: Bo's objection with their name and reason, and Di not yet answered",
  );
  const founderView = (await asMember(founder, `/members/decisions/${p1}`)).body;
  check(
    founderView.includes(bosReason) &&
      founderView.includes("You are not on this proposal&#x27;s roll"),
    "the founder sees the circle's answers but is not on the roll",
  );
  const edView = (await asMember(ed, `/members/decisions/${p1}`)).body;
  check(
    !edView.includes("data-circle") && !edView.includes(bosReason) && !edView.includes("Bo Test"),
    "the candidate sees neither who answered nor the objection's reason",
  );
  await ada.page.goto(`/members/decisions/${p1}`);
  const counts1 = await ada.page.locator("[data-counts] dd").allTextContents();
  check(
    counts1.join(",") === "4,3,2,1",
    "the counts read 4 on the roll, 3 answered, 2 consent, 1 object",
  );
  check(
    (await publicPage(`/ledger/decisions/${p1}`)).text.includes("is open in the portal until") &&
      !(await publicPage(`/ledger/decisions/${p1}`)).text.includes("Adopt the charter"),
    "the public page of an open proposal says only that it is open, not its words",
  );
  await look(ada.ctx, `/members/decisions/${p1}`, "consent-open");

  // A day after their notice and within two days of the close, whoever has not answered is
  // reminded, once.
  await db.query(
    "update asylon.consent_electors set told_at = now() - interval '2 days' where round_id = $1",
    [p1],
  );
  await closeSoon(p1);
  await asMember(ada, "/members/decisions");
  const reminder = /^Proposal 1 closes /;
  await until(() => mailsTo(di.email, reminder).length === 1, "a reminder to Di");
  await asMember(bo, "/members/decisions");
  await new Promise((r) => setTimeout(r, 3000));
  check(
    mailsTo(di.email, reminder).length === 1 &&
      (mailsTo(di.email, reminder)[0] ?? "").includes("you have not answered yet") &&
      [ada, bo, cy, ed, founder].every((w) => mailsTo(w.email, reminder).length === 0) &&
      [ada, bo, cy, di].every((w) => mailsTo(w.email, opening).length === 1),
    "only Di, who has not answered, is reminded, and once; after many page visits no one was told twice",
  );

  // The close: several requests at once count it once.
  await pastClosing(p1);
  await Promise.all([
    asMember(ada, `/members/decisions/${p1}`),
    asMember(bo, `/members/decisions/${p1}`),
    publicPage(`/ledger/decisions/${p1}`),
    publicPage("/ledger/decisions"),
  ]);
  const closed1 = await one<{ outcome: string; result: Record<string, number | string> }>(
    "select outcome, result from asylon.consent_rounds where id = $1",
    [p1],
  );
  check(
    closed1.outcome === "objected" &&
      closed1.result.answered === 3 &&
      closed1.result.objections === 1 &&
      (await count(
        "select 1 from asylon.ledger_entries where kind = 'consent' and record->>'type' = 'consent_closed' and ref_id = 'consent-1'",
      )) === 1 &&
      (await count("select 1 from asylon.audit_log where action = 'consent.closed'")) === 1,
    "four requests at the closing count it once: objected, 3 answered, 1 objection, one closing entry and audit row",
  );
  const pub1 = await publicPage(`/ledger/decisions/${p1}`);
  check(
    pub1.status === 200 &&
      pub1.text.includes(
        "Not adopted: 3 of the 4 members on the roll answered, and one member objected.",
      ) &&
      pub1.text.includes("It binds every member from the day") &&
      pub1.text.includes(reasons1) &&
      pub1.html.includes(hash1),
    "the public page gives the outcome in words, the proposal, its reasons and its hash",
  );
  check(
    !["Ada Test", "Bo Test", "Cy Test", "Di Test", bosReason, ada.email].some((s) =>
      pub1.html.includes(s),
    ),
    "and names no one: no member's name, address or objection",
  );
  const list = await publicPage("/ledger/decisions");
  check(
    list.text.includes("Proposal 1: Adopt the charter, version 3") &&
      list.text.includes("Not adopted: objected"),
    "/ledger/decisions lists it with its outcome",
  );
  const ledgerPage = await publicPage("/ledger");
  check(
    ledgerPage.html.includes('href="/ledger/decisions"'),
    "the public ledger page links the decisions",
  );

  // Proposal 2 revises 1; another revision of 1 is refused.
  await ada.page.goto(`/members/decisions/${p1}`);
  check(
    (await ada.page.getByRole("link", { name: "Bring a revised proposal" }).count()) === 1 &&
      (await ada.page.getByRole("link", { name: "Put it to a vote of 75 percent" }).count()) === 0,
    "after one objected round, a revision is offered and a vote is not",
  );
  await ada.page.goto(`/members/decisions?follows=${p1}#propose`);
  check(
    (await ada.page.locator("#propose-h").textContent()) === `Revise proposal ${p1}` &&
      (await ada.page.getByLabel("Title").inputValue()) === "Adopt the charter, version 3",
    "the revision's form starts from proposal 1's words",
  );
  const p2 = await propose(
    ada,
    {
      title: "Adopt the charter, version 3, once the lawyer has reviewed it",
      body: "The founding circle adopts the charter, version 3, on the day the lawyer's written review is filed in the Register.",
      reasons: "Bo objected that it would bind us before the lawyer's review; this waits for it.",
    },
    `/members/decisions?follows=${p1}`,
  );
  check(
    (
      await one<{ follows: number }>("select follows from asylon.consent_rounds where id = $1", [
        p2,
      ])
    ).follows === p1,
    "proposal 2 follows proposal 1",
  );
  await bo.page.goto(`/members/decisions?follows=${p1}`);
  check(
    ((await bo.page.locator("#propose [role=alert]").textContent()) ?? "").includes(
      "Proposal 2 follows it already",
    ),
    "a second revision of proposal 1 is refused: proposal 2 follows it already",
  );
  await answer(ada, p2, "consent");
  await answer(
    bo,
    p2,
    "object",
    "The review alone is not enough: the circle should read the lawyer's notes before it binds.",
  );
  await pastClosing(p2);
  await asMember(ada, `/members/decisions/${p2}`);
  check(
    (
      await one<{ outcome: string }>("select outcome from asylon.consent_rounds where id = $1", [
        p2,
      ])
    ).outcome === "objected",
    "proposal 2 closes objected too",
  );
  await ada.page.goto(`/members/decisions/${p2}`);
  check(
    (await ada.page.getByRole("link", { name: "Put it to a vote of 75 percent" }).count()) === 1,
    "after two objected rounds, a vote of 75 percent is offered",
  );

  // Proposal 3: the vote, secret while open, adopted at 75 percent of the whole roll.
  await ada.page.goto(`/members/decisions?follows=${p2}&kind=vote#propose`);
  check(
    (await ada.page.locator("#propose-h").textContent()) === `Put proposal ${p2} to a vote`,
    "the vote's form names the proposal it decides",
  );
  const p3 = await propose(
    ada,
    {
      title: "Adopt the charter, version 3, once the lawyer has reviewed it",
      body: "The founding circle adopts the charter, version 3, on the day the lawyer's written review is filed in the Register.",
      reasons:
        "Two rounds could not reach consent, and the charter lets a vote of 75 percent decide.",
    },
    `/members/decisions?follows=${p2}&kind=vote`,
  );
  check(
    (
      await one<{ kind: string; follows: number }>(
        "select kind, follows from asylon.consent_rounds where id = $1",
        [p3],
      )
    ).kind === "vote",
    "proposal 3 opens as a vote following proposal 2",
  );
  check((await answer(ada, p3, "yes")).startsWith("Your vote is recorded."), "Ada votes yes");
  await answer(bo, p3, "no");
  await answer(cy, p3, "yes");
  const adaVote = (await asMember(ada, `/members/decisions/${p3}`)).body;
  const founderVote = (await asMember(founder, `/members/decisions/${p3}`)).body;
  check(
    !adaVote.includes("data-circle") &&
      !founderVote.includes("data-circle") &&
      !founderVote.includes("Bo Test"),
    "while the vote is open, no one sees who voted how: not the roll, not the founder",
  );
  await ada.page.goto(`/members/decisions/${p3}`);
  check(
    (await ada.page.locator("[data-counts] dd").allTextContents()).join(",") === "4,3",
    "the open vote shows only the roll and how many voted",
  );
  await pastClosing(p3);
  await asMember(ada, `/members/decisions/${p3}`);
  const closed3 = await one<{ outcome: string; result: Record<string, number> }>(
    "select outcome, result from asylon.consent_rounds where id = $1",
    [p3],
  );
  check(
    closed3.outcome === "rejected" && closed3.result.yes === 2 && closed3.result.needed === 3,
    "two yes of a roll of four is short of 75 percent: the vote is rejected, however many voted",
  );
  const pub3 = await publicPage(`/ledger/decisions/${p3}`);
  check(
    pub3.text.includes(
      "Not adopted: 2 of 4 said yes, and 75 percent of the roll (3) was needed.",
    ) &&
      pub3.html.includes(`href="/ledger/decisions/${p1}"`) &&
      pub3.html.includes(`href="/ledger/decisions/${p2}"`),
    "its public page says so and lists the rounds before it",
  );
  await ada.page.goto(`/members/decisions/${p3}`);
  check(
    (await ada.page.getByRole("link", { name: "Bring a revised proposal" }).count()) === 0,
    "a vote ends its chain: nothing is offered to follow it",
  );
  await look(ada.ctx, `/members/decisions/${p3}`, "consent-vote");

  // Proposal 4: the founder brings a treasury resolution, a decision with spend terms; the circle
  // adopts it by consent, and a signer takes its terms to the spend checker.
  const title4 = "Retain a lawyer in Lavalleja to review the charter";
  const body4 =
    "The circle asks the founder to retain a lawyer in Lavalleja to review the charter in writing, and pays the retainer from the practice treasury on signet.";
  const reasons4 =
    "Proposals 1 to 3 showed the circle wants the lawyer's review before the charter binds.";
  // A Taproot payee (BIP 341, the generator as its internal key) and a BIP 173 test vector.
  const taproot = "tb1pmfr3p9j00pfxjh0zmgp99y8zftmd3s5pmedqhyptwy6lm87hf5ssk79hv2";
  const wpkh = "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx";
  const terms4 = `Pay 250000 sats to ${taproot}\nPay 1200 sats to ${wpkh}\nFee at most 2000 sats`;
  await founder.page.goto("/members/decisions#propose");
  const form4 = founder.page.locator("#propose form");
  await hydrated(form4.getByRole("button", { name: "Open the proposal" }));
  await form4.getByLabel("Title").fill(title4);
  await form4.getByLabel("The proposal: what the circle decides").fill(body4);
  await form4
    .getByLabel("The reasons: why, written in the Register with the decision")
    .fill(reasons4);
  await form4
    .getByLabel("Spend terms, for a resolution of the treasury (optional)")
    .fill(`Pay 250,000 sats to ${taproot}`);
  const roundsNow = await count("select 1 from asylon.consent_rounds");
  check(
    (await send(form4, "Open the proposal")).includes(
      "The spend terms: The terms need a fee cap",
    ) && (await count("select 1 from asylon.consent_rounds")) === roundsNow,
    "spend terms with no fee cap are refused, as the checker refuses them, and nothing opens",
  );
  const p4 = await propose(founder, {
    title: title4,
    body: body4,
    reasons: reasons4,
    terms: `pay 250,000 sats to ${taproot.toUpperCase()}.\n\n  Pay 1_200 sat to ${wpkh}\nFEE AT MOST 2,000 SATS`,
  });
  const r4 = await one<{ terms: string; proposal_sha256: string }>(
    "select terms, proposal_sha256 from asylon.consent_rounds where id = $1",
    [p4],
  );
  const record4 = proposalRecord(p4, {
    kind: "decision",
    title: title4,
    body: body4,
    reasons: reasons4,
    protected: false,
    follows: null,
    terms: terms4,
  });
  const opened4 = await one<{ record: Record<string, unknown> }>(
    "select record from asylon.ledger_entries where kind = 'consent' and ref_id = $1",
    [`consent-${p4}`],
  );
  check(
    r4.terms === terms4 &&
      record4.terms_sha256 === sha256(terms4) &&
      r4.proposal_sha256 === sha256(canonical(record4)) &&
      opened4.record.terms_sha256 === sha256(terms4),
    "the terms are kept as the checker writes them, and their hash is in the proposal's hash and on the ledger",
  );
  await ada.page.goto(`/members/decisions/${p4}`);
  check(
    (await ada.page.locator("[data-terms]").textContent()) === terms4 &&
      (await ada.page.locator("[data-check-terms]").count()) === 0,
    "a member on the roll reads the terms in the portal; the checker link waits for adoption",
  );
  const edTerms = (await asMember(ed, `/members/decisions/${p4}`)).body;
  check(
    !edTerms.includes(taproot) && edTerms.includes(sha256(terms4)),
    "a candidate sees the terms' hash but not their addresses",
  );
  const founderAnswer = (await asMember(founder, `/members/decisions/${p4}`)).body;
  check(
    founderAnswer.includes("You are not on this proposal&#x27;s roll") &&
      founderAnswer.includes(taproot),
    "the founder brings proposal 4 and sees its terms, but is not on its roll",
  );
  for (const who of [ada, bo, cy]) await answer(who, p4, "consent");
  await pastClosing(p4);
  await asMember(ada, `/members/decisions/${p4}`);
  check(
    (
      await one<{ outcome: string }>("select outcome from asylon.consent_rounds where id = $1", [
        p4,
      ])
    ).outcome === "adopted",
    "three of four consent and no one objects: proposal 4 is adopted by consent",
  );
  const public4 = await publicPage(`/ledger/decisions/${p4}`);
  check(
    public4.text.includes(
      "Adopted by consent: 3 of the 4 members on the roll answered, 3 consented and no one objected.",
    ),
    "its public page says it was adopted by consent",
  );
  check(
    public4.text.includes(sha256(terms4)) &&
      !public4.text.includes(taproot) &&
      !public4.text.includes(wpkh),
    "the public record names the terms' hash and none of their addresses",
  );
  await ada.page.goto(`/members/decisions/${p4}`);
  await look(ada.ctx, `/members/decisions/${p4}`, "consent-terms");
  await ada.page.locator("[data-check-terms]").click();
  await ada.page.waitForURL(/\/treasury\/check#/, { timeout: 120_000 });
  const termsBox = ada.page.locator("textarea[name=terms]");
  await hydrated(termsBox);
  await ada.page.locator(`[data-from-proposal="${p4}"]`).waitFor({ timeout: 60_000 });
  check(
    (await termsBox.inputValue()) === terms4,
    "the checker link opens the spend checker with the adopted terms filled in and names the proposal",
  );
  await termsBox.fill(`${terms4}\n`);
  check(
    (await ada.page.locator("[data-from-proposal]").count()) === 0,
    "once the terms are edited, the checker no longer says they came from the proposal",
  );

  // The spend dossier: a founding member records the spend that carries out proposal 4, from its
  // signed PSBT, and the register keeps it under the resolution.
  const lab = build(
    "treasury",
    (
      JSON.parse(readFileSync(join(ROOT, "data/contracts.json"), "utf8")) as {
        id: string;
        onchain: { miniscript: string };
      }[]
    ).find((c) => c.id === "treasury")?.onchain.miniscript ?? "",
    1000,
    "signet",
  );
  const spendOf = (sign: string[]) =>
    sampleSpend({
      contract: lab,
      path: { signers: ["C1", "C2", "C3"] },
      value: 300_000,
      pays: [
        { address: taproot, sats: 250_000 },
        { address: wpkh, sats: 1_200 },
      ],
      fee: 1_500,
      sign,
    });
  const signedPsbt = spendOf(["C1", "C2", "C3"]);
  const psbtFile = join(SHOTS, "proposal-4-spend.psbt");
  writeFileSync(psbtFile, Buffer.from(signedPsbt, "base64"));
  const spendsNow = () => count("select 1 from asylon.treasury_spends");
  await ada.page.goto(`/members/decisions/${p4}`);
  const recordForm = ada.page.locator("#record-spend form");
  await hydrated(recordForm.getByRole("button", { name: "Record the spend" }));
  check(
    (await ada.page.locator("[data-spends]").getAttribute("data-spends")) === "0",
    "an adopted resolution offers the founding circle a form to record its spend, and lists none yet",
  );
  await recordForm.getByLabel("The signed PSBT, in base64 or hex").fill(spendOf([]));
  await recordForm.getByRole("checkbox").check();
  check(
    (await send(recordForm, "Record the spend")).includes("Input 1 is not signed yet.") &&
      (await spendsNow()) === 0,
    "an unsigned spend is refused by the register, and nothing is recorded",
  );
  await recordForm.getByLabel("The signed PSBT, in base64 or hex").fill("");
  await recordForm.getByLabel("Or its file").setInputFiles(psbtFile);
  await recordForm.getByRole("checkbox").uncheck();
  check(
    (await send(recordForm, "Record the spend")).includes("Tick the box") &&
      (await spendsNow()) === 0,
    "a spend is recorded only once the recorder attests the checker read it",
  );
  await recordForm.getByLabel("Or its file").setInputFiles(psbtFile);
  await recordForm.getByRole("checkbox").check();
  const recorded = await send(recordForm, "Record the spend");
  const spend = await one<{
    txid: string;
    psbt_sha256: string;
    fee_sats: string;
    signers: string[];
    recorded_by: string;
    network: string;
    ledger_seq: string;
  }>(
    "select txid, psbt_sha256, fee_sats, signers, recorded_by, network, ledger_seq from asylon.treasury_spends",
  );
  const unsignedTx = Transaction.fromBuffer(
    (
      Psbt.fromBase64(signedPsbt).data.globalMap.unsignedTx as unknown as {
        toBuffer(): Uint8Array;
      }
    ).toBuffer(),
  );
  check(
    recorded.startsWith(`Recorded ${unsignedTx.getId().slice(0, 12)}`) &&
      spend.txid === unsignedTx.getId() &&
      spend.psbt_sha256 === createHash("sha256").update(readFileSync(psbtFile)).digest("hex") &&
      Number(spend.fee_sats) === 1_500 &&
      spend.signers.length === 3 &&
      spend.recorded_by === ada.id &&
      spend.network === "signet",
    "the signed PSBT, opened as a file, is recorded: its id, its hash, the fee and three signers, by Ada",
  );
  const spendEntry = await one<{ record: Record<string, unknown>; member_id: string | null }>(
    "select record, member_id from asylon.ledger_entries where seq = $1",
    [Number(spend.ledger_seq)],
  );
  check(
    spendEntry.record.type === "spend_recorded" &&
      spendEntry.record.round === p4 &&
      spendEntry.record.txid === spend.txid &&
      spendEntry.record.terms_sha256 === sha256(terms4) &&
      spendEntry.record.psbt_sha256 === spend.psbt_sha256 &&
      spendEntry.member_id === null &&
      (await count(
        "select 1 from asylon.audit_log where action = 'spend.recorded' and actor = $1",
        [ada.email],
      )) === 1,
    "a spend ledger entry, under no member, ties the transaction to the terms' hash, and an audit row names Ada",
  );
  await ada.page.reload();
  const listed = ada.page.locator(`[data-spend="${spend.txid}"]`);
  await listed.waitFor({ timeout: 60_000 });
  check(
    (await listed.locator(`a[href="https://mempool.space/signet/tx/${spend.txid}"]`).count()) ===
      1 && ((await listed.textContent()) ?? "").includes("by Ada Test"),
    "the portal lists the spend with its explorer link and, for the circle, who recorded it",
  );
  await hydrated(recordForm.getByRole("button", { name: "Record the spend" }));
  await recordForm.getByLabel("The signed PSBT, in base64 or hex").fill(signedPsbt);
  await recordForm.getByRole("checkbox").check();
  check(
    (await send(recordForm, "Record the spend")).includes(
      `That spend is recorded already, under proposal ${p4}.`,
    ) && (await spendsNow()) === 1,
    "the same transaction is never recorded twice",
  );
  const edSpend = (await asMember(ed, `/members/decisions/${p4}`)).body;
  check(
    textOf(edSpend).includes("One spend is recorded under it.") &&
      !edSpend.includes(spend.txid) &&
      !edSpend.includes("Ada Test") &&
      !edSpend.includes("record-spend"),
    "a candidate learns only that one spend is recorded: not its transaction, who recorded it or the form",
  );
  const publicSpend = await publicPage(`/ledger/decisions/${p4}`);
  check(
    publicSpend.text.includes("One spend is recorded under it") &&
      !publicSpend.html.includes(spend.txid) &&
      !publicSpend.html.includes(spend.psbt_sha256) &&
      !spend.signers.some((x) => publicSpend.html.includes(x)) &&
      !publicSpend.html.includes("Ada"),
    "the public record gives only that one spend is recorded and when, never its transaction, PSBT or signers",
  );
  await look(ada.ctx, `/members/decisions/${p4}`, "consent-spend");

  // Proposal 5: brought by Di and withdrawn.
  const p5 = await propose(di, {
    title: "Meet every second Sunday",
    body: "The founding circle meets by video every second Sunday at 18:00 UTC.",
    reasons: "Two rounds of objections showed that some things are better talked through.",
  });
  await bo.page.goto(`/members/decisions/${p5}`);
  check(
    (await bo.page.getByRole("button", { name: "Withdraw the proposal" }).count()) === 0,
    "only the proposer or the founder is offered the withdrawal",
  );
  await di.page.goto(`/members/decisions/${p5}`);
  const wform = di.page.locator("form", {
    has: di.page.getByRole("button", { name: "Withdraw the proposal" }),
  });
  await hydrated(wform.getByRole("button", { name: "Withdraw the proposal" }));
  await wform.getByLabel(`I am withdrawing proposal ${p5}.`).check();
  await wform.getByRole("button", { name: "Withdraw the proposal" }).click();
  await di.page.locator("[data-state=closed]").waitFor({ timeout: 120_000 });
  check(
    ((await di.page.locator("[data-state=closed]").textContent()) ?? "").startsWith(
      "Withdrawn by its proposer on",
    ) &&
      (await di.page.getByRole("button", { name: "Withdraw the proposal" }).count()) === 0 &&
      (
        await one<{ outcome: string }>("select outcome from asylon.consent_rounds where id = $1", [
          p5,
        ])
      ).outcome === "withdrawn",
    "Di withdraws proposal 5: the page says it was withdrawn by its proposer, and it closes as withdrawn",
  );
  check(
    (await publicPage(`/ledger/decisions/${p5}`)).text.includes(
      "Withdrawn before it closed, so nothing was counted.",
    ),
    "its public page says it was withdrawn and nothing was counted",
  );

  // Proposal 6: an amendment, 30 days at least, too few consents.
  await cy.page.goto("/members/decisions");
  const aform = cy.page.locator("#propose form");
  await hydrated(aform.getByRole("button", { name: "Open the proposal" }));
  await aform.getByLabel("Kind").selectOption("amendment");
  await aform.getByLabel("Title").fill("Amend section 6 on dues");
  await aform
    .getByLabel("The proposal: what the circle decides")
    .fill("Section 6 says dues are reviewed every year by the general circle.");
  await aform
    .getByLabel("The reasons: why, written in the Register with the decision")
    .fill("Costs change, and a yearly review keeps dues at cost.");
  await aform.getByLabel("Days it is open").fill("14");
  check(
    (await send(aform, "Open the proposal")).includes("at least 30 days (charter section 15)") &&
      (await count("select 1 from asylon.consent_rounds where kind = 'amendment'")) === 0,
    "an amendment open for 14 days is refused: section 15 asks for 30",
  );
  await aform.getByLabel("Days it is open").fill("30");
  await aform.getByRole("button", { name: "Open the proposal" }).click();
  await cy.page.waitForURL(/\/members\/decisions\/\d+$/, { timeout: 120_000 });
  const p6 = Number(/(\d+)$/.exec(cy.page.url())?.[1]);
  for (const who of [ada, cy]) await answer(who, p6, "consent");
  await pastClosing(p6);
  await asMember(cy, `/members/decisions/${p6}`);
  check(
    (
      await one<{ outcome: string; result: Record<string, number> }>(
        "select outcome, result from asylon.consent_rounds where id = $1",
        [p6],
      )
    ).outcome === "too-few",
    "two consents of a roll of four, with no objection, is too few for an amendment: 75 percent is three",
  );

  // A round of the vote on the location tells its roll the same way (made here in the database;
  // tools/site/vote.ts drives the vote itself).
  await db.query(
    "insert into asylon.vote_rounds (id, shortlist, opens_at, closes_at, opened_by) values (1, $1, now() - interval '1 minute', now() + interval '1 hour', $2)",
    [JSON.stringify(["a", "b", "c"]), founder.id],
  );
  await db.query(
    "insert into asylon.vote_electors (round_id, member_id, stage) values (1, $1, 'founding'), (1, $2, 'candidate')",
    [ada.id, ed.id],
  );
  await asMember(cy, "/members/decisions");
  const voteOpen = /^Round 1 of the vote on the location is open$/;
  await until(
    () => [ada, ed].every((w) => mailsTo(w.email, voteOpen).length === 1),
    "the vote's notices",
  );
  check(
    [bo, cy, di, founder].every((w) => mailsTo(w.email, voteOpen).length === 0) &&
      (mailsTo(ed.email, voteOpen)[0] ?? "").includes(`${ORIGIN}/members/vote`),
    "a round of the vote tells its roll, the candidate included, with a link to the ballot, and no one else",
  );
  await db.query(
    "insert into asylon.vote_ballots (round_id, member_id, ranking, salt, ballot_sha256, ledger_seq) values (1, $1, $2, $3, $3, 0)",
    [ada.id, JSON.stringify([["a"]]), "0".repeat(64)],
  );
  await db.query(
    "update asylon.vote_electors set told_at = now() - interval '2 days' where round_id = 1",
  );
  await asMember(cy, "/members/decisions");
  const voteRemind = /^Round 1 of the vote on the location closes /;
  await until(() => mailsTo(ed.email, voteRemind).length === 1, "a reminder to Ed");
  check(
    mailsTo(ada.email, voteRemind).length === 0 &&
      (mailsTo(ed.email, voteRemind)[0] ?? "").includes("you have not voted yet"),
    "a day on, only the member who has not voted is reminded",
  );
  await db.query("delete from asylon.vote_rounds where id = 1");

  await look(ada.ctx, "/members/decisions", "consent-list");
  await look(
    await withoutHotReload(await browser.newContext({ baseURL: ORIGIN })),
    "/ledger/decisions",
    "consent-public-list",
  );
  await look(
    await withoutHotReload(await browser.newContext({ baseURL: ORIGIN })),
    `/ledger/decisions/${p1}`,
    "consent-public-one",
  );

  // The member's export holds their own proposals and answers.
  const exported = (await (await ada.ctx.request.get("/members/account/export")).json()) as {
    decision_proposals: { id: number }[];
    decision_answers: { round_id: number; response: string }[];
    treasury_spends: { txid: string }[];
  };
  check(
    exported.decision_proposals.map((p) => p.id).join(",") === `${p1},${p2},${p3}` &&
      exported.decision_answers.length === 5 &&
      exported.treasury_spends.map((x) => x.txid).join(",") === spend.txid,
    "Ada's export holds the three proposals they brought, their five answers and the spend they recorded",
  );
  const founderExport = (await (
    await founder.ctx.request.get("/members/account/export")
  ).json()) as {
    decision_proposals: { id: number; terms: string | null }[];
  };
  check(
    founderExport.decision_proposals.find((p) => p.id === p4)?.terms === terms4,
    "the founder's export holds proposal 4 with its spend terms",
  );

  // A member who leaves: their answers go, the decisions stay as counted, their proposals stay unlinked.
  const counted3 = JSON.stringify(closed3.result);
  await di.page.goto("/members/account");
  await di.page.getByLabel("Type your email address to confirm").fill(di.email);
  await di.page.getByRole("button", { name: "Delete my account" }).click();
  await di.page.waitForURL(/\/\?goodbye=1$/);
  const after5 = await one<{ opened_by: string | null; outcome: string }>(
    "select opened_by, outcome from asylon.consent_rounds where id = $1",
    [p5],
  );
  check(
    after5.opened_by === null &&
      after5.outcome === "withdrawn" &&
      (await count("select 1 from asylon.consent_responses where member_id = $1", [di.id])) === 0 &&
      JSON.stringify(
        (
          await one<{ result: unknown }>("select result from asylon.consent_rounds where id = $1", [
            p3,
          ])
        ).result,
      ) === counted3,
    "Di deletes their account: their proposal stays with no link to them, and every count is unchanged",
  );
} finally {
  await browser.close();
  // Everything this run made: the proposals (their rolls and answers go with them), the ledger
  // entries not yet sealed, the audit rows, and the test members. The run starts only on a database
  // with no proposal, so every proposal is its own.
  await db.query("delete from asylon.treasury_spends");
  const gone = await db.query("delete from asylon.consent_rounds");
  await db.query("delete from asylon.vote_rounds");
  const entries = await db.query(
    "delete from asylon.ledger_entries where seq > $1 and batch_id is null and kind in ('consent', 'response', 'spend')",
    [startSeq],
  );
  await db.query(
    "delete from asylon.audit_log where action like 'consent.%' or action = 'spend.recorded'",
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
  console.log(
    `removed ${gone.rowCount} proposals, ${entries.rowCount} ledger entries, ${left.length} test members; ${await count("select 1 from asylon.consent_rounds")} proposals left`,
  );
  await db.end();
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exit(1);
}
console.log(`\nall ${step} checks passed; shots in ${SHOTS}`);
