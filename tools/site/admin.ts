// Drives the admin panel end to end in a real browser, against a running local server whose sign-in
// mail goes to MAIL_DIR (never a real inbox), whose OWNER_EMAILS is the test steward and whose
// ADMIN_EMAIL is the test admin:
//
//   OWNER_EMAILS=test-steward@example.com ADMIN_EMAIL=test-admin@example.com pnpm dev
//   node --env-file=.env tools/site/admin.ts
//
// Signs in the admin, a plain member, a member to act on and the steward. The admin sees every
// section and uses every action: seals and stamps the ledger, publishes a test document from a
// test-only folder, appoints and removes a steward, clears a member's sign-in limits, ends their
// sessions and erases them. Each action is read back from the database and found in the audit log.
// Everyone else gets the same 404 as a missing page, on the pages and on a direct POST of an admin
// action. Every admin page is checked with axe at phone and desk widths, light and dark. The test
// accounts, the test document's rows and its folder are removed at the end.
//
// The database is the production one until launch: only test addresses are used, and only this
// run's own rows are removed. Each run asks for about 7 sign-in codes; the steward's address is
// shared with tools/site/portal.ts and allowed 10 a day.
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core";
import { MESSAGES_NOTICE } from "../../site/lib/messages.ts";
import { SUPABASE_ROOT_CA } from "../../site/server/supabase-ca.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, withoutHotReload } from "../lib/chromium.ts";
import { clearTestLimits } from "../lib/limits.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const pg = createRequire(join(ROOT, "site/package.json"))("pg") as typeof import("pg");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4610";
const MAIL_DIR = process.env.MAIL_DIR;
const DATABASE_URL = process.env.DATABASE_URL;
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-admin-shots");
if (!MAIL_DIR || !DATABASE_URL)
  throw new Error("MAIL_DIR and DATABASE_URL must be set (node --env-file=.env).");
mkdirSync(SHOTS, { recursive: true });

// The admin, as ADMIN_EMAIL names it on the server under test. Another session's server may name
// another test address, so runs from two sessions do not sign each other out.
const ADMIN = process.env.ADMIN ?? "test-admin@example.com";
// The steward named in OWNER_EMAILS. Another test address may stand in while a change is being
// worked on, so the shared one keeps its daily codes for the final runs.
const STEWARD = process.env.STEWARD ?? "test-steward@example.com";
const stamp = Date.now();
const MEMBER = `test-admin-member-${stamp}@example.com`;
const PLAIN = `test-admin-plain-${stamp}@example.com`;
const DOC = `test-admin-doc-${stamp}`;
const DOC_DIR = join(ROOT, "agreements", DOC);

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

interface Who {
  ctx: BrowserContext;
  page: Page;
  id: string;
}

async function signIn(browser: Browser, email: string): Promise<Who> {
  const ctx = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  const page = await ctx.newPage();
  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  const sent = Date.now() - 1000;
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("Code").waitFor();
  await page.getByLabel("Code").fill(latestCode(email, sent));
  await page.waitForURL(/\/members/);
  const [m] = await q<{ id: string }>("select id from asylon.members where email = $1", [email]);
  if (!m) throw new Error(`${email} signed in but has no member row`);
  return { ctx, page, id: m.id };
}

/** A server action as the browser posted it, to post again from someone else's session. */
interface Posted {
  url: string;
  headers: Record<string, string>;
  body: Buffer | null;
}
const KEEP = ["next-action", "next-router-state-tree", "content-type", "accept", "origin"];

/**
 * Clicks a form's button and returns the message that click produced in that form, and the server
 * action request the click sent.
 */
async function send(
  form: ReturnType<Page["locator"]>,
  button: string,
): Promise<{ text: string; post: Posted }> {
  const messages = "[role=status], [role=alert]";
  await form.locator(messages).evaluateAll((els) => {
    for (const el of els) el.setAttribute("data-seen", "");
  });
  const [request] = await Promise.all([
    form.page().waitForRequest((r) => r.method() === "POST" && !!r.headers()["next-action"]),
    form.getByRole("button", { name: button, exact: true }).click(),
  ]);
  const all = await request.allHeaders();
  const post = {
    url: request.url(),
    headers: Object.fromEntries(Object.entries(all).filter(([k]) => KEEP.includes(k))),
    body: request.postDataBuffer(),
  };
  const msg = form.locator(`:is(${messages}):not([data-seen])`).filter({ hasText: /\S/ }).first();
  await msg.waitFor({ timeout: 240_000 });
  return { text: ((await msg.textContent()) ?? "").trim(), post };
}
const submit = async (form: ReturnType<Page["locator"]>, button: string) =>
  (await send(form, button)).text;
const formWith = (page: Page, heading: string) =>
  page.locator("form", { has: page.getByRole("heading", { name: heading }) });

async function replay(who: Who, post: Posted): Promise<number> {
  const res = await who.ctx.request.post(post.url, {
    headers: post.headers,
    data: post.body ?? undefined,
  });
  return res.status();
}

/** Status and whether the page reads as the site's ordinary 404. */
async function looksMissing(who: Who, path: string): Promise<boolean> {
  const res = await who.page.goto(path);
  if (res?.status() !== 404) return false;
  // A notFound() thrown in a layout reaches the page as React's error template, and the 404 page
  // is drawn once the browser hydrates: on a busy machine that is after the load event.
  const heading = who.page.getByRole("heading", { name: "Nothing here" });
  await heading.waitFor({ timeout: 60_000 }).catch(() => undefined);
  return (await heading.count()) === 1;
}

async function look(ctx: BrowserContext, path: string, name: string) {
  for (const scheme of ["light", "dark"] as const) {
    for (const width of [390, 1440]) {
      const page = await ctx.newPage();
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      // Every page here has one main heading. The 404 is drawn only once the browser hydrates
      // (looksMissing), and before that the page is React's error template, with no lang: on
      // 2026-12-24 axe read that template once at 1440 light.
      await page.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 60_000 });
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (sideways > 0)
        problems.push(`${name} at ${width} ${scheme}: scrolls sideways by ${sideways}px`);
      // Each label and value pair: the text as drawn (a range, so overflow counts) never overlaps
      // its partner on a line or runs out of its row. A squeezed label column once ran into the
      // values on the overview's Ledger card.
      const clashes = await page.evaluate(() => {
        const drawn = (el: Element) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          return r.getBoundingClientRect();
        };
        return [...document.querySelectorAll("main dl > div")].flatMap((row) => {
          const [dt, dd] = [row.querySelector(":scope > dt"), row.querySelector(":scope > dd")];
          if (!dt || !dd) return [];
          const [a, b, box] = [drawn(dt), drawn(dd), row.getBoundingClientRect()];
          const sameLine = b.top < a.bottom - 1 && a.top < b.bottom - 1;
          const overlap = sameLine && a.right > b.left + 0.5;
          const spills = Math.max(a.right, b.right) > box.right + 0.5 || a.left < box.left - 0.5;
          return overlap || spills ? [`"${dt.textContent?.trim()}"`] : [];
        });
      });
      if (clashes.length)
        problems.push(
          `${name} at ${width} ${scheme}: label and value collide in ${clashes.join(", ")}`,
        );
      for (const v of (await axeViolations(page)).filter(fails))
        problems.push(`${name} ${width} ${scheme}: ${v.id} (${v.impact}) ${v.targets.join(", ")}`);
      await page.screenshot({
        path: join(SHOTS, `${name}-${width}-${scheme}.png`),
        fullPage: true,
      });
      await page.close();
    }
  }
}

async function askCode(email: string): Promise<number> {
  const res = await fetch(`${ORIGIN}/api/auth/code`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN },
    body: JSON.stringify({ email }),
  });
  return res.status;
}

await db.connect();
await clearTestLimits(db, [ADMIN, STEWARD]);
const since = new Date();
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
try {
  // The admin, and what only the admin sees.
  const admin = await signIn(browser, ADMIN);
  const nav = admin.page.getByRole("navigation", { name: "Members" });
  check(
    (await nav.getByRole("link", { name: "Admin" }).count()) === 1 &&
      (await nav.getByRole("link", { name: "Stewards" }).count()) === 1,
    "the admin's navigation shows Admin, and Stewards: the admin is a steward too",
  );
  await nav.getByRole("link", { name: "Admin" }).click();
  await admin.page.getByRole("heading", { name: "The portal at a glance" }).waitFor();
  for (const h of ["Members", "Agreements and keys", "Pledges", "Ledger", "Running"])
    check(
      (await admin.page.getByRole("heading", { name: h, exact: true }).count()) === 1,
      `the overview shows ${h}`,
    );
  // A privacy notice that names messages, while unpublished, is named with what it opens.
  const [noticeHeld] = await q<{ n: number }>(
    "select count(*)::int n from asylon.documents where id = 'privacy' and version = $1",
    [MESSAGES_NOTICE],
  );
  if (noticeHeld?.n === 0)
    check(
      ((await admin.page.locator("[data-unpublished]").textContent()) ?? "").includes(
        `(privacy v${MESSAGES_NOTICE}), which opens Messages between members and the stewards`,
      ),
      `the overview names privacy v${MESSAGES_NOTICE} as not yet published, and what it opens`,
    );
  // The founder's own overview lists it among what waits on them, with a way to it.
  const founderHome = await (await admin.ctx.request.get("/members")).text();
  if (noticeHeld?.n === 0)
    check(
      founderHome.includes('data-waits="publish"') &&
        founderHome.includes("waits for you to publish it: publishing opens Messages"),
      `the founder's overview says privacy v${MESSAGES_NOTICE} waits for them to publish it`,
    );
  const sub = admin.page.getByRole("navigation", { name: "Admin" });
  check(
    (await sub.getByRole("link").allTextContents()).join(",") ===
      "Overview,Applications,Documents,Appoint stewards,Members,Settings,Proposed places,Votes,Tokens,Audit",
    "the admin's own navigation lists every section",
  );

  // The ledger, now.
  const ledger = admin.page.locator("section[aria-labelledby=ledger]");
  const { text: sealed, post: sealPost } = await send(
    ledger.locator("form").nth(0),
    "Seal a batch now",
  );
  check(/^Sealed batch |^Nothing was waiting/.test(sealed), `seal: "${sealed}"`);
  const stampedMsg = await submit(ledger.locator("form").nth(1), "Stamp and upgrade proofs now");
  check(/pending|Stamped/.test(stampedMsg), `stamp: "${stampedMsg}"`);

  // Members to act on: a plain one, and one who will be appointed, then erased.
  const plain = await signIn(browser, PLAIN);
  const member = await signIn(browser, MEMBER);
  check(
    (await plain.page.getByRole("link", { name: "Admin" }).count()) === 0 &&
      (await plain.page.getByRole("link", { name: "Stewards" }).count()) === 0,
    "a plain member sees neither Admin nor Stewards",
  );
  for (const path of [
    "/members/admin",
    "/members/admin/documents",
    "/members/admin/audit",
    "/members/admin/settings",
    `/members/admin/members/${member.id}`,
  ])
    check(await looksMissing(plain, path), `a plain member gets the ordinary 404 at ${path}`);
  await member.page.goto("/members/agreements/letter-of-intent");
  await member.page.getByLabel("Your full name").fill("Admin Test Member");
  await member.page.getByLabel(/I have read/).check();
  await member.page.getByRole("button", { name: "Sign", exact: true }).click();
  await member.page.getByText(/^Signed\./).waitFor();
  await member.page.goto("/members/pledges");
  await member.page.getByLabel("What").selectOption("capital_usd");
  await member.page.getByLabel("Amount").fill("1000");
  await member.page.getByRole("button", { name: "Record pledge" }).click();
  await member.page.getByText(/^Recorded\./).waitFor();
  ok("the member signs the letter of intent and pledges");

  // Documents: a test document in a test-only folder, published through the panel.
  mkdirSync(DOC_DIR);
  const docFile = join(DOC_DIR, "v1.md");
  writeFileSync(
    docFile,
    "---\ntitle: Admin test document\nkind: privacy\nbinding: false\nsummary: Exists only while tools/site/admin.ts runs.\n---\n\n# Admin test document\n\nThis exists only while the admin test runs.\n",
  );
  await admin.page.goto("/members/admin/documents");
  // The newest charter: while the founder has not published it, it is offered with a button this
  // run never presses; once published, it is never offered for publishing again.
  const draft = Math.max(
    ...readdirSync(join(ROOT, "agreements/charter")).map((f) =>
      Number(/^v(\d+)\.md$/.exec(f)?.[1] ?? 0),
    ),
  );
  const charter = admin.page.locator(`li[data-doc="charter@${draft}"]`);
  const publishCharter = charter.getByRole("button", { name: `Publish v${draft}` });
  if ((await charter.locator(".tag", { hasText: "Not published" }).count()) === 1)
    check(
      (await publishCharter.count()) === 1,
      `charter v${draft} is listed as not published, with a Publish button (not pressed)`,
    );
  else
    check(
      (await charter.locator(".tag", { hasText: /^Published / }).count()) === 1 &&
        (await publishCharter.count()) === 0,
      `charter v${draft} is listed as published, with no button to publish it again`,
    );
  const docRow = admin.page.locator(`li[data-doc="${DOC}@1"]`);
  // What waits on the founder comes first, each with what publishing it would change: the test
  // document (kind privacy, another id) changes no page; a privacy notice that names messages,
  // while unpublished, says it opens them.
  const order = await admin.page.locator("li[data-doc]").evaluateAll((els) =>
    els.map((el) => ({
      doc: el.getAttribute("data-doc"),
      waiting: !!el.querySelector("[data-effect]"),
    })),
  );
  const firstPublished = order.findIndex((r) => !r.waiting);
  check(
    firstPublished > 0 && order.slice(firstPublished).every((r) => !r.waiting),
    `every version not yet published is listed before the published ones (${order
      .filter((r) => r.waiting)
      .map((r) => r.doc)
      .join(", ")})`,
  );
  check(
    (await docRow.locator("[data-effect]").textContent()) ===
      "Adds it to the record. No page shows it and no member signs it.",
    "the test document says publishing it changes no page",
  );
  const notice = admin.page.locator(`li[data-doc="privacy@${MESSAGES_NOTICE}"]`);
  if ((await notice.locator("[data-effect]").count()) === 1)
    check(
      /, and opens Messages between members and the stewards\.$/.test(
        (await notice.locator("[data-effect]").textContent()) ?? "",
      ),
      `privacy v${MESSAGES_NOTICE}, not yet published, says it opens Messages`,
    );
  await docRow.getByRole("checkbox").evaluate((el) => el.removeAttribute("required"));
  check(
    (await submit(docRow.locator("form"), "Publish v1")).startsWith(
      "Confirm that this text is final",
    ),
    "publishing without confirming is refused",
  );
  await docRow.getByLabel("This text is final").check();
  const published = await submit(docRow.locator("form"), "Publish v1");
  check(
    published.startsWith("Published Admin test document, version 1."),
    `publish: "${published}"`,
  );
  const [docRowDb] = await q<{ sha256: string }>(
    "select sha256 from asylon.documents where id = $1",
    [DOC],
  );
  const [docEntry] = await q<{ record: { sha256: string } }>(
    "select record from asylon.ledger_entries where kind = 'document' and ref_id = $1",
    [`${DOC}@1`],
  );
  const fileHash = (await import("node:crypto"))
    .createHash("sha256")
    .update(readFileSync(docFile, "utf8"))
    .digest("hex");
  check(
    docRowDb?.sha256 === fileHash && docEntry?.record.sha256 === fileHash,
    "the database holds the document and its ledger entry under the file's hash",
  );
  writeFileSync(docFile, `${readFileSync(docFile, "utf8")}\nChanged after publishing.\n`);
  await admin.page.reload();
  check(
    (await docRow.locator(".tag", { hasText: "Changed after publishing" }).count()) === 1,
    "a published file that changes is flagged, not republished",
  );

  // Stewards: appointed by the admin, refused where the rule says so.
  await admin.page.goto("/members/admin/stewards");
  const appoint = formWith(admin.page, "Appoint a steward");
  const tryAppoint = async (email: string) => {
    await appoint.getByLabel("Member's email").fill(email);
    await appoint.getByLabel("Note, for the record").fill("Appointed in the admin test.");
    return send(appoint, "Appoint");
  };
  check(
    (await tryAppoint(`test-admin-nobody-${stamp}@example.com`)).text.startsWith(
      "No member has that address",
    ),
    "an address that is not a member cannot be appointed",
  );
  check(
    (await tryAppoint(STEWARD)).text.includes("already a steward by the site's settings"),
    "a steward by the settings cannot be appointed again",
  );
  const { text: appointed, post: appointPost } = await tryAppoint(MEMBER);
  check(appointed === `Appointed ${MEMBER} a steward.`, "the admin appoints a member a steward");

  // An appointed steward who is not the admin.
  await member.page.goto("/members");
  check(
    (await member.page.getByRole("link", { name: "Stewards" }).count()) === 1 &&
      (await member.page.getByRole("link", { name: "Admin" }).count()) === 0,
    "the appointed steward sees Stewards and not Admin",
  );
  check(
    (await member.page.goto("/members/stewards"))?.status() === 200,
    "the appointed steward opens the stewards page",
  );
  for (const path of ["/members/admin", `/members/admin/members/${plain.id}`])
    check(
      await looksMissing(member, path),
      `the appointed steward gets the ordinary 404 at ${path}`,
    );
  check(
    (await replay(member, sealPost)) === 404,
    "the appointed steward's direct POST of the seal action is a 404",
  );

  const row = admin.page.locator(`li[data-steward="${MEMBER}"]`);
  await admin.page.reload();
  await row.getByLabel("Why, for the record").fill("The admin test ends.");
  await row.getByRole("checkbox").evaluate((el) => el.removeAttribute("required"));
  check(
    (await submit(row.locator("form"), "Remove")) === "Confirm that you are ending their role.",
    "removing a steward without confirming is refused",
  );
  await row.getByLabel("End their steward's role").check();
  check(
    (await submit(row.locator("form"), "Remove")).startsWith("Removed."),
    "the admin removes the steward",
  );
  const stewardEntries = await q<{ record: { change: string } }>(
    "select record from asylon.ledger_entries where kind = 'steward' and member_id = $1 order by seq",
    [member.id],
  );
  check(
    stewardEntries.map((e) => e.record.change).join(",") === "appointed,removed",
    "the appointment and the removal are both on the ledger",
  );

  // A member's record, and what the admin can do for them.
  await admin.page.goto("/members/admin/members");
  await admin.page.locator(`a[href="/members/admin/members/${member.id}"]`).click();
  await admin.page.waitForURL(new RegExp(`/members/admin/members/${member.id}$`));
  const record = (await admin.page.locator("#main, main, body").first().textContent()) ?? "";
  check(
    record.includes(MEMBER) &&
      record.includes("letter-of-intent v1") &&
      record.includes("Admin Test Member") &&
      record.includes("$1,000") &&
      record.includes("Signed in on 1 browser") &&
      record.includes("Appointed") === false,
    "the member's record shows their signature, their pledge, their session, and no steward's role",
  );
  await askCode(MEMBER);
  const refused = await askCode(MEMBER);
  check(refused === 429, "the member's address is waiting on a sign-in limit");
  const limits = formWith(admin.page, "Sign-in limits");
  const cleared = await submit(limits, "Clear sign-in limits");
  check(/^Cleared \d+ sign-in limits? on /.test(cleared), `clear limits: "${cleared}"`);
  check((await askCode(MEMBER)) === 200, "after clearing, the address can ask for a code at once");

  const sessions = formWith(admin.page, "Sessions");
  await sessions.getByRole("checkbox").evaluate((el) => el.removeAttribute("required"));
  check(
    (await submit(sessions, "End all sessions")) === "Confirm that you are signing them out.",
    "ending sessions without confirming is refused",
  );
  await sessions.getByLabel("Sign them out everywhere").check();
  check(
    /^Ended 1 session\./.test(await submit(sessions, "End all sessions")),
    "the admin ends the member's session",
  );
  await member.page.goto("/members");
  check(member.page.url().includes("/signin"), "the member is signed out");

  // The steward by the settings, and a plain member, posting the appoint action directly.
  const steward = await signIn(browser, STEWARD);
  check(
    (await steward.page.getByRole("link", { name: "Stewards" }).count()) === 1 &&
      (await steward.page.getByRole("link", { name: "Admin" }).count()) === 0,
    "the steward by the settings sees Stewards and not Admin",
  );
  for (const path of ["/members/admin", `/members/admin/members/${member.id}`])
    check(await looksMissing(steward, path), `the steward gets the ordinary 404 at ${path}`);

  check(
    !(await (await steward.ctx.request.get("/members")).text()).includes('data-waits="publish"'),
    "the steward by the settings is not asked to publish anything",
  );
  // No steward moves themselves or records their own steps, as no one decides their own
  // application; the founder may, and is told the move goes on the ledger like any other.
  await steward.page.goto("/members/stewards");
  const ownRow = steward.page.locator(`tr[data-member-row="${STEWARD}"]`);
  check(
    ((await ownRow.textContent()) ?? "").includes(
      "This is you: another steward moves you and records your steps.",
    ) &&
      (await ownRow.locator("summary", { hasText: "Change stage" }).count()) === 0 &&
      (await ownRow.locator("summary", { hasText: "Record a step" }).count()) === 0,
    "the steward's own row offers no move and no step to record",
  );
  const plainRow = steward.page.locator(`tr[data-member-row="${PLAIN}"]`);
  await plainRow.locator("summary", { hasText: "Change stage" }).click();
  await plainRow.getByLabel("New stage").selectOption("correspondent");
  await plainRow.getByLabel("Criterion").selectOption({ index: 1 });
  const moved = await send(plainRow.locator("form").first(), "Move");
  check(
    moved.text === "Moved to correspondent.",
    `the steward moves another member: "${moved.text}"`,
  );
  const [stewardRow] = await q<{ id: string; stage: string }>(
    "select id, stage from asylon.members where email = $1",
    [STEWARD],
  );
  const selfPost = {
    ...moved.post,
    body: moved.post.body
      ? Buffer.from(
          moved.post.body.toString("latin1").replaceAll(plain.id, stewardRow?.id ?? ""),
          "latin1",
        )
      : null,
  };
  const selfRes = await steward.ctx.request.post(selfPost.url, {
    headers: selfPost.headers,
    data: selfPost.body ?? undefined,
  });
  const [stewardAfter] = await q<{ stage: string }>(
    "select stage from asylon.members where email = $1",
    [STEWARD],
  );
  check(
    (await selfRes.text()).includes("Another steward moves you") &&
      stewardAfter?.stage === stewardRow?.stage,
    "the same move posted for the steward themselves is refused, and their stage is unchanged",
  );
  await admin.page.goto("/members/stewards");
  check(
    ((await admin.page.locator(`tr[data-member-row="${ADMIN}"]`).textContent()) ?? "").includes(
      "As the founder you may move yourself",
    ),
    "the founder's own row offers the move, saying it goes on the ledger like any other",
  );
  await admin.page.goto(`/members/admin/members/${member.id}`);
  const asSteward = await replay(steward, appointPost);
  const asPlain = await replay(plain, appointPost);
  const reopened = await q<{ n: number }>(
    "select count(*)::int as n from asylon.steward_appointments where member_id = $1 and removed_at is null",
    [member.id],
  );
  check(
    asSteward === 404 && asPlain === 404 && reopened[0]?.n === 0,
    "a direct POST of the appoint action by the steward and by a plain member is a 404 and changes nothing",
  );
  const foreign = await q<{ n: number }>(
    "select count(*)::int as n from asylon.audit_log where at >= $1 and action like 'admin.%' and actor <> $2",
    [since, ADMIN],
  );
  check(foreign[0]?.n === 0, "no admin action was recorded for anyone but the admin");

  const before = await q<{ seq: string; leaf: string }>(
    "select seq, leaf from asylon.ledger_entries where member_id = $1 order by seq",
    [member.id],
  );
  const eraseForm = formWith(admin.page, "Erase this member");
  await eraseForm.getByLabel("Type their email address to confirm").fill(PLAIN);
  check(
    (await submit(eraseForm, "Erase this member")) ===
      "Type the member's email address exactly to confirm.",
    "erasing with the wrong address typed is refused",
  );
  await eraseForm.getByLabel("Type their email address to confirm").fill(MEMBER);
  await eraseForm.getByRole("button", { name: "Erase this member" }).click();
  await admin.page.waitForURL(/\/members\/admin\/members\?erased=1$/);
  const after = await q<{
    seq: string;
    leaf: string;
    record: unknown;
    salt: string;
    member_id: string | null;
  }>(
    "select seq, leaf, record, salt, member_id from asylon.ledger_entries where seq = any($1::bigint[]) order by seq",
    [before.map((b) => b.seq)],
  );
  const gone = await q<{ n: number }>(
    "select count(*)::int as n from asylon.members where id = $1",
    [member.id],
  );
  check(
    gone[0]?.n === 0 &&
      before.length >= 3 &&
      after.length === before.length &&
      after.every(
        (a, i) =>
          a.leaf === before[i]?.leaf &&
          JSON.stringify(a.record) === '{"erased":true}' &&
          a.salt === "" &&
          a.member_id === null,
      ),
    `the member is erased; their ${before.length} ledger entries keep only their leaves`,
  );

  // The audit log, as the admin reads it.
  await admin.page.goto("/members/admin/audit");
  const want = [
    "admin.ledger_sealed",
    "admin.ledger_stamped",
    "admin.document_published",
    "admin.steward_appointed",
    "admin.steward_removed",
    "admin.limits_cleared",
    "admin.sessions_ended",
    "admin.member_erased",
  ];
  const recorded = (
    await q<{ action: string }>(
      "select distinct action from asylon.audit_log where at >= $1 and actor = $2",
      [since, ADMIN],
    )
  ).map((r) => r.action);
  const unrecorded = want.filter((a) => !recorded.includes(a));
  check(
    unrecorded.length === 0,
    `every action this run took is in the audit log under the admin (${unrecorded.join(", ") || "all eight"})`,
  );
  const shown = await admin.page
    .locator("li[data-action]")
    .evaluateAll((els) => els.map((e) => e.getAttribute("data-action")));
  const missing = want.filter((a) => !shown.includes(a));
  check(
    missing.length === 0,
    `the audit page shows each of them (${missing.join(", ") || "all eight"})`,
  );

  // Every admin page, both widths, both themes; and the 404 others see.
  for (const [path, name] of [
    ["/members/admin", "admin"],
    ["/members/admin/documents", "admin-documents"],
    ["/members/admin/stewards", "admin-stewards"],
    ["/members/admin/members", "admin-members"],
    ["/members/admin/settings", "admin-settings"],
    [`/members/admin/members/${plain.id}`, "admin-member"],
    ["/members/admin/audit", "admin-audit"],
  ] as const)
    await look(admin.ctx, path, name);
  await look(plain.ctx, "/members/admin", "admin-404");
  ok("every admin page photographed and checked with axe at 390 and 1440, light and dark");

  // Leaving: the test accounts deleted through their own Account pages.
  for (const [who, email] of [
    [plain, PLAIN],
    [steward, STEWARD],
    [admin, ADMIN],
  ] as const) {
    await who.page.goto("/members/account");
    await who.page.getByLabel("Type your email address to confirm").fill(email);
    await who.page.getByRole("button", { name: "Delete my account" }).click();
    await who.page.waitForURL(/\/\?goodbye=1$/);
  }
  ok("the plain member, the steward and the admin test accounts deleted");
} finally {
  await browser.close();
  rmSync(DOC_DIR, { recursive: true, force: true });
  // A run that stopped early has not reached the Account pages: erase its test members here, as
  // eraseMember does, so none is left in the database.
  const left = await q<{ id: string }>("select id from asylon.members where email = any($1)", [
    [ADMIN, STEWARD, PLAIN, MEMBER],
  ]);
  for (const { id } of left) {
    await db.query("update asylon.ledger_entries set record = $2, salt = '' where member_id = $1", [
      id,
      JSON.stringify({ erased: true }),
    ]);
    await db.query("delete from asylon.sessions where member_id = $1", [id]);
    await db.query("delete from asylon.members where id = $1", [id]);
  }
  // This run's test document: its row, and its ledger entry while no batch holds it yet.
  await db.query("delete from asylon.documents where id = $1", [DOC]);
  await db.query(
    "delete from asylon.ledger_entries where kind = 'document' and ref_id = $1 and batch_id is null",
    [`${DOC}@1`],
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
