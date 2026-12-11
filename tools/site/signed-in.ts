// Drives the site's two faces, a visitor's and a signed-in member's, in a real browser against a
// running local server whose sign-in mail goes to MAIL_DIR (never a real inbox):
//
//   pnpm dev      (in another terminal)
//   node --env-file=.env tools/site/signed-in.ts [--email test-signed-in@example.com]
//
// The public pages are prerendered for everyone, so they learn a member is signed in from a mark
// the portal sets (site/lib/signed-in.ts). This checks that a visitor is offered Join and Sign in;
// that once signed in the header, the phone menu, the footer, home, /join and the Phase 0 checklist
// offer the member's own portal and never Join; that Sign out is in the portal's first screen; and
// that signing out, a mark left by a session that ended elsewhere, and deleting the account each
// give the visitor's face back. It deletes its test account however it ends.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { type BrowserContext, chromium, type Page } from "playwright-core";
import { SUPABASE_ROOT_CA } from "../../site/server/supabase-ca.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";
import { clearTestLimits } from "../lib/limits.ts";

const pg = createRequire(resolve(import.meta.dirname, "../../site/package.json"))(
  "pg",
) as typeof import("pg");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4610";
const { MAIL_DIR, DATABASE_URL } = process.env;
if (!MAIL_DIR || !DATABASE_URL)
  throw new Error("MAIL_DIR and DATABASE_URL must be set (node --env-file=.env).");
const { values } = parseArgs({ options: { email: { type: "string" } } });
const EMAIL = values.email ?? "test-signed-in@example.com";
const MARK = "__Host-asylon_in";
const DESK = { width: 1440, height: 900 };

const problems: string[] = [];
function check(ok: boolean, what: string): void {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) problems.push(what);
}

function latestCode(after: number): string {
  for (let i = 0; i < 80; i++) {
    const last = readdirSync(MAIL_DIR as string)
      .filter((f) => f.endsWith(`-${EMAIL}.txt`))
      .map((f) => join(MAIL_DIR as string, f))
      .filter((f) => statSync(f).mtimeMs >= after)
      .sort()
      .at(-1);
    const code = last && /^\s{4}(\d{6})$/m.exec(readFileSync(last, "utf8"))?.[1];
    if (code) return code;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
  }
  throw new Error(`No sign-in mail for ${EMAIL}`);
}

/** The address each sign-in mistypes first, a test address of its own with its own limits. */
const TYPO = EMAIL.replace("@", "-typo@");

async function signIn(page: Page): Promise<void> {
  await page.goto("/signin", { timeout: 180_000 });
  await hydrated(page.getByRole("button", { name: "Email me a code" }));
  // A mistyped address first: going back to fix it must not leave the new one waiting out the
  // old one's resend countdown.
  await page.getByLabel("Email").fill(TYPO);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("Code").waitFor({ timeout: 90_000 });
  await page.getByRole("button", { name: "Different email" }).click();
  const send = page.getByRole("button", { name: "Email me a code" });
  check(
    (await send.isVisible()) && (await send.isEnabled()),
    "after Different email, a new address can be sent a code at once",
  );
  await page.getByLabel("Email").fill(EMAIL);
  const sent = Date.now() - 1000;
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("Code").waitFor({ timeout: 90_000 });
  await page.getByLabel("Code").fill(latestCode(sent));
  await page.waitForURL(/\/members/, { timeout: 120_000 });
}

const visible = (page: Page, where: string, name: string) =>
  page.locator(where).getByRole("link", { name, exact: true }).first().isVisible();

/** The header as a visitor or a member should find it, and the mark the head script left. */
async function face(page: Page, label: string, member: boolean): Promise<void> {
  const marked = await page.evaluate(() => document.documentElement.hasAttribute("data-signed-in"));
  check(marked === member, `${label}: the page is marked ${member ? "signed in" : "a visitor's"}`);
  const header = "header.site-header";
  check(
    (await visible(page, header, "Your portal")) === member,
    `${label}: the header ${member ? "offers" : "hides"} Your portal`,
  );
  check(
    (await visible(page, header, "Sign in")) === !member,
    `${label}: the header ${member ? "hides" : "offers"} Sign in`,
  );
  if (member) check(!(await visible(page, header, "Join")), `${label}: the header hides Join`);
}

const db = new pg.Client({
  connectionString: DATABASE_URL,
  ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(DATABASE_URL)
    ? false
    : { ca: SUPABASE_ROOT_CA, rejectUnauthorized: true },
});
await db.connect();
await clearTestLimits(db, [EMAIL, TYPO]);
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
const context = (): Promise<BrowserContext> =>
  browser
    .newContext({ baseURL: ORIGIN, viewport: DESK, reducedMotion: "reduce" })
    .then(withoutHotReload);

try {
  const ctx = await context();
  const page = await ctx.newPage();
  await page.goto("/", { timeout: 180_000 });
  await face(page, "a visitor on /", false);
  check(
    await visible(page, "header.site-header", "Join"),
    "a visitor on /: the header offers Join",
  );

  await signIn(page);
  await page.waitForLoadState("networkidle");
  await face(page, `a new member on ${new URL(page.url()).pathname}`, true);
  const out = await page
    .getByRole("button", { name: "Sign out", exact: true })
    .first()
    .boundingBox();
  check(!!out && out.y + out.height <= DESK.height, "Sign out is in the portal's first screen");

  // The way on from a step's own page: nothing while the step waits, then the next one once saved,
  // and from a page that is no step of the stage, the next step as it stands.
  const after = page.locator('aside[aria-labelledby="path-next"]');
  await page.goto("/members/profile");
  check((await after.count()) === 0, "an empty profile points nowhere else: it is the step");
  await hydrated(page.getByRole("button", { name: "Save profile" }));
  await page.getByLabel("Name you go by").fill("Signed In Test");
  await page.getByLabel("Where you live, roughly").fill("Test Valley");
  await page
    .getByLabel("Why you are here")
    .fill("Checking the way on from each step, as a member.");
  await page.getByRole("button", { name: "Save profile" }).click();
  await after.waitFor({ timeout: 30_000 });
  const letter = after.getByRole("link", { name: "Sign the letter of intent" });
  check(
    /^Done here\. Next on your path · 1 of 2 done/.test(
      (await after.textContent())?.trim() ?? "",
    ) && (await letter.getAttribute("href")) === "/members/agreements/letter-of-intent",
    `a saved profile points on to the letter of intent ("${((await after.textContent()) ?? "").replace(/\s+/g, " ")}")`,
  );
  for (const other of ["/members/skills", "/members/phase-0", "/members/keys"]) {
    await page.goto(other);
    check(
      /^Next on your path/.test((await after.textContent())?.trim() ?? "") &&
        (await letter.count()) === 1,
      `${other}, no step of the stage yet, points to the next step`,
    );
  }
  await page.goto("/members/agreements/letter-of-intent");
  check((await after.count()) === 0, "the letter's own page points nowhere else while unsigned");
  // The letter runs in the page, whole, with the signature after it; nothing scrolls on its own.
  const text = page.locator("section.document");
  check(
    await text.evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
    "the letter's whole text is in the page, not cut off in a box that scrolls",
  );
  await page.getByRole("link", { name: "Go to signing" }).click();
  await page
    .waitForFunction(
      () => {
        const r = document.getElementById("sign")?.getBoundingClientRect();
        return !!r && r.top >= 0 && r.top < window.innerHeight;
      },
      undefined,
      { timeout: 10_000 },
    )
    .catch(() => {});
  const form = await page.locator("#sign").boundingBox();
  check(
    !!form && form.y >= 0 && form.y < DESK.height,
    "Go to signing brings the signature form into view",
  );

  await page.goto("/");
  await face(page, "a member on /", true);
  check(await visible(page, "main", "Your portal"), "a member on /: home offers Your portal");
  check(!(await visible(page, "main", "Join")), "a member on /: home hides Join");
  await page.goto("/join");
  check(await visible(page, "main", "Your next step"), "a member on /join: Your next step");
  check(
    !(await visible(page, "main", "Create an account")),
    "a member on /join: no Create an account",
  );
  await page.goto("/roadmap/phase-0");
  check(
    await visible(page, "main", "Track it in your portal"),
    "a member on the Phase 0 checklist: Track it in your portal",
  );
  check(await visible(page, "footer", "Your portal"), "a member's footer: Your portal");
  check(!(await visible(page, "footer", "Sign in")), "a member's footer: no Sign in");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  check(
    await visible(page, "header.site-header", "Your portal"),
    "a member at 390 px: the header offers Your portal",
  );
  const menu = page.locator("summary[aria-label=Menu]");
  await hydrated(menu);
  await menu.click();
  check(await visible(page, ".menu-panel", "Your portal"), "a member's phone menu: Your portal");
  check(!(await visible(page, ".menu-panel", "Join")), "a member's phone menu: no Join");
  // A long form keeps its button on screen: skills runs ten phone screens.
  await page.goto("/members/skills");
  const save = page.getByRole("button", { name: "Save skills" });
  await hydrated(save);
  const inView = async () => {
    const b = await save.boundingBox();
    return !!b && b.y >= 0 && b.y + b.height <= 844;
  };
  check(await inView(), "a member at 390 px on Skills: Save skills is on screen without scrolling");
  await page.getByLabel("Market gardening").selectOption("2");
  await save.click();
  const said = page.locator(".form-foot-sticky .form-ok");
  await said.waitFor({ timeout: 30_000 });
  const saidBox = await said.boundingBox();
  check(
    /Saved 1 skill/.test((await said.textContent()) ?? "") &&
      !!saidBox &&
      saidBox.y + saidBox.height <= 844 &&
      (await inView()),
    "saving from the top of Skills shows what was saved on screen",
  );
  // The portal's links are one sideways row on a phone: a page far along it shows its own link.
  for (const tab of ["/members/receipts", "/members/places"]) {
    await page.goto(tab);
    const here = page.locator('.portal-nav a[aria-current="page"]');
    await hydrated(here);
    await page
      .waitForFunction(
        () => {
          const a = document.querySelector('.portal-nav a[aria-current="page"]');
          const r = a?.getBoundingClientRect();
          return !!r && r.left >= 0 && r.right <= window.innerWidth;
        },
        undefined,
        { timeout: 10_000 },
      )
      .catch(() => {});
    const box = await here.boundingBox();
    check(
      !!box && box.x >= 0 && box.x + box.width <= 390,
      `a member at 390 px on ${tab}: its own link is in sight (${box ? Math.round(box.x) : "none"})`,
    );
  }
  await page.setViewportSize(DESK);

  await page.goto("/members");
  await page.getByRole("button", { name: "Sign out", exact: true }).first().click();
  await page.waitForURL(`${ORIGIN}/`);
  await face(page, "after signing out", false);
  check(!(await ctx.cookies()).some((c) => c.name === MARK), "signing out clears the mark");

  // A mark outliving its session (signed out elsewhere, or idle too long): the public pages trust
  // it until the portal finds no session, asks for a sign-in and clears it.
  const staleCtx = await context();
  await staleCtx.addCookies([
    { name: MARK, value: "1", domain: new URL(ORIGIN).hostname, path: "/", secure: true },
  ]);
  const stale = await staleCtx.newPage();
  await stale.goto("/");
  await face(stale, "a stale mark on /", true);
  await stale.goto("/members");
  check(new URL(stale.url()).pathname === "/signin", "a stale mark: the portal asks for a sign-in");
  await stale.goto("/");
  await face(stale, "a stale mark once the portal has seen it", false);
  await staleCtx.close();

  await clearTestLimits(db, [EMAIL, TYPO]);
  await signIn(page);
  await page.goto("/members/account");
  await hydrated(page.getByRole("button", { name: "Delete my account" }));
  await page.getByLabel("Type your email address to confirm").fill(EMAIL);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.waitForURL(/\/\?goodbye=1$/, { timeout: 60_000 });
  await face(page, "after deleting the account", false);
  check(
    !(await ctx.cookies()).some((c) => c.name === MARK),
    "deleting the account clears the mark",
  );
  await ctx.close();
} finally {
  await browser.close();
  // A run that stopped early has not deleted its member: erase it here, as eraseMember does.
  const left = await db.query<{ id: string }>("select id from asylon.members where email = $1", [
    EMAIL,
  ]);
  for (const { id } of left.rows) {
    await db.query("update asylon.ledger_entries set record = $2, salt = '' where member_id = $1", [
      id,
      JSON.stringify({ erased: true }),
    ]);
    await db.query("delete from asylon.sessions where member_id = $1", [id]);
    await db.query("delete from asylon.members where id = $1", [id]);
  }
  await db.end();
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exitCode = 1;
} else {
  console.log("\nall checks passed");
}
