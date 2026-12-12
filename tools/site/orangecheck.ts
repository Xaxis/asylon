// Drives orangecheck end to end against the orangecheck test stack: a dev server with orangecheck
// on (the test stack's hosts and keys), a database of its own on localhost (never the production
// one: migration 0010 and the test accounts stay off it), and sign-in mail in MAIL_DIR.
//
//   node --env-file=.env tools/site/orangecheck.ts
//   (ORIGIN=http://localhost:4644, DATABASE_URL=postgres://...@127.0.0.1:.../..., OC_TEST_CONNECT_KEY,
//    OC_TEST_WALLET_KEY_1: a throwaway unfunded key the test stack's popup sign-in accepts.)
//
// It checks the sign-in page (the button, its words, the opener policy), then:
// - a member who joins by email gets an orangecheck identity through Connect after their sign-in,
//   by their member id alone; a second sign-in sends nothing; Connect answers the same did:oc;
// - a member who already has an account but no identity (an earlier try failed) gets one when
//   they next sign in, without waiting for the daily job;
// - erasing them deletes it on Connect, which then refuses to provision that id (410);
// - a member whose Connect account was deleted while they stayed is refused, kept refused, and
//   never sent again (the backfill script, as the owner would run it);
// - sign in with orangecheck, through the popup with a Bitcoin key: a new member with no email,
//   never provisioned, whose session keeps the token's handle; the same token is refused a second
//   time; a write works (the ended-sessions list reads the session as live); signing in again
//   reaches the same member; deleting the account leaves their own orangecheck alone.
// Pages are checked with axe at 390 and 1440 px, light and dark. It deletes everything it made
// and prints every did:oc it caused, for the orangecheck test stack's own cleanup.
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { addressFromPrivateKey, signMessage } from "@orangecheck/bip322";
import {
  type Browser,
  type BrowserContext,
  chromium,
  type Frame,
  type Page,
} from "playwright-core";
import { TEST_ORIGIN } from "../../site/server/oc/config.ts";
import { connectDelete, connectProvision } from "../../site/server/oc/connect.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";

const pg = createRequire(resolve(import.meta.dirname, "../../site/package.json"))(
  "pg",
) as typeof import("pg");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4644";
const {
  DATABASE_URL,
  MAIL_DIR,
  OC_TEST_CONNECT_KEY: KEY,
  OC_TEST_WALLET_KEY_1: WALLET,
  OC_TEST_WALLET_KEY_2: WALLET2,
} = process.env;
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-orangecheck-shots");
if (!DATABASE_URL || !MAIL_DIR || !KEY || !WALLET || !WALLET2)
  throw new Error(
    "DATABASE_URL, MAIL_DIR, OC_TEST_CONNECT_KEY and OC_TEST_WALLET_KEY_1 and _2 must be set.",
  );
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DATABASE_URL))
  throw new Error(
    "DATABASE_URL must be a database on localhost: this run never touches production.",
  );
mkdirSync(SHOTS, { recursive: true });

const stamp = Date.now();
const memberA = `test-oc-a-${stamp}@example.com`;
const memberB = `test-oc-b-${stamp}@example.com`;
const memberC = `test-oc-c-${stamp}@example.com`;
const memberD = `test-oc-d-${stamp}@example.com`;
const connect = { apiKey: KEY, origin: TEST_ORIGIN } as const;
/** Where the test stack's claim links point: its ochk.app. */
const CLAIM_HOST = "oc-app-test.vercel.app";
const made: { did: string; how: string; userId: string | null; deleted: boolean }[] = [];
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
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Polls `read` until it gives something, or fails after `ms`. */
async function until<T>(read: () => Promise<T | undefined | null>, what: string, ms = 30_000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await read();
    if (v !== undefined && v !== null) return v;
    if (Date.now() > end) throw new Error(`FAILED: ${what}: nothing after ${ms} ms`);
    await wait(500);
  }
}

const db = new pg.Client({ connectionString: DATABASE_URL, ssl: false });
await db.connect();
function latestCode(email: string, after: number): string {
  for (let i = 0; i < 40; i++) {
    const last = readdirSync(MAIL_DIR as string)
      .filter((f) => f.endsWith(`-${email}.txt`))
      .map((f) => join(MAIL_DIR as string, f))
      .filter((f) => statSync(f).mtimeMs >= after)
      .sort()
      .at(-1);
    const code = last && /^\s{4}(\d{6})$/m.exec(readFileSync(last, "utf8"))?.[1];
    if (code) return code;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
  }
  throw new Error(`No sign-in mail for ${email}`);
}

const one = async <T>(sql: string, values: unknown[] = []) =>
  (await db.query(sql, values)).rows[0] as T | undefined;

async function context(browser: Browser): Promise<BrowserContext> {
  return withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
}

/** Signs in by email; in `ctx` when given (a browser this address signed in on before). */
async function emailSignIn(browser: Browser, email: string, given?: BrowserContext) {
  const ctx = given ?? (await context(browser));
  const page = await ctx.newPage();
  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  const sent = Date.now() - 1000;
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("Code").waitFor();
  const answered = page.waitForResponse((r) => r.url().endsWith("/api/auth/verify"));
  const started = Date.now();
  await page.getByLabel("Code").fill(latestCode(email, sent));
  const res = await answered;
  const ms = Date.now() - started;
  await page.waitForURL(/\/members/);
  return { ctx, page, status: res.status(), ms };
}

/** Signs in with orangecheck through the popup, with the wallet path and a key of our own. */
async function walletSignIn(page: Page, key: string): Promise<{ token: string; body: string }> {
  let token = "";
  let body = "";
  await page.route("**/api/auth/oc", async (route) => {
    const sent = /^Bearer (\S+)$/.exec((await route.request().allHeaders()).authorization ?? "");
    token = sent?.[1] ?? "";
    body = route.request().postData() ?? "";
    await route.continue();
  });
  await page.goto("/signin");
  await popupSign(page, page.locator("[data-oc-sign-in]:not([disabled])"), key);
  await page.waitForURL(/\/members/);
  return { token, body };
}

/** Clicks `button`, which opens orangecheck's window, and signs its message with `key` there. */
async function popupSign(page: Page, button: ReturnType<Page["locator"]>, key: string) {
  await button.waitFor();
  const [popup] = await Promise.all([page.waitForEvent("popup"), button.click()]);
  check(
    new URL(popup.url()).origin === "https://oc-me-test.vercel.app" &&
      new URL(popup.url()).searchParams.get("opener_origin") === ORIGIN,
    `the popup opens orangecheck's sign-in for ${ORIGIN}`,
  );
  // A click on the tab before orangecheck's page has hydrated does nothing, and on a busy machine
  // the wallet form then never shows.
  const tab = popup.getByRole("tab", { name: "Bitcoin wallet" });
  await hydrated(tab);
  await tab.click();
  const address = addressFromPrivateKey(key, "p2wpkh", "mainnet");
  await popup.getByLabel("Bitcoin address").fill(address, { timeout: 60_000 });
  await popup.getByRole("button", { name: /Get the message to sign/ }).click();
  const manual = popup.locator("[data-oc-signin-wallet-manual]");
  await manual.waitFor();
  const message = await manual.getByLabel("Message to sign").inputValue();
  check(message.length > 0, "with no wallet in the browser, the popup shows the message to sign");
  await manual.getByLabel("Signature").fill(signMessage(address, message, key));
  await manual.getByRole("button", { name: /Sign me in/ }).click();
}

/** The page at both widths and both themes: axe, no sideways scroll, a shot each. */
async function look(ctx: BrowserContext, path: string, name: string) {
  for (const scheme of ["light", "dark"] as const) {
    for (const width of [390, 1440]) {
      const page = await ctx.newPage();
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      if (path === "/signin") await page.locator("[data-oc-sign-in]:not([disabled])").waitFor();
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (sideways > 0)
        problems.push(`${name} ${width} ${scheme}: scrolls sideways by ${sideways}px`);
      for (const v of (await axeViolations(page)).filter(fails))
        problems.push(`${name} ${width} ${scheme}: ${v.id} (${v.impact}) ${v.targets.join(", ")}`);
      await page.screenshot({
        path: join(SHOTS, `${name}-${width}-${scheme}.png`),
        fullPage: true,
      });
      await page.close();
    }
  }
  ok(`${path} as ${name}: checked at 390 and 1440, light and dark, with shots`);
}

async function deleteAccount(page: Page, confirm: string, label: RegExp) {
  await page.goto("/members/account");
  await page.getByLabel(label).fill(confirm);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.waitForURL(/\/\?goodbye=1$/);
}

const memberRow = (where: string, value: string) =>
  one<{
    id: string;
    email: string | null;
    did_oc: string | null;
    did_oc_from: string | null;
    oc_tried_at: Date | null;
    oc_refused_at: Date | null;
    did_oc_linked: string | null;
  }>(
    `select id, email, did_oc, did_oc_from, oc_tried_at, oc_refused_at, did_oc_linked from asylon.members where ${where} = $1`,
    [value],
  );
const queued = async (id: string) =>
  (await db.query("select 1 from asylon.oc_deletions where user_id = $1", [id])).rowCount ?? 0;

const browser = await chromium.launch({ args: CHROMIUM_ARGS });
try {
  // The sign-in page, signed out.
  const head = await fetch(`${ORIGIN}/signin`);
  const html = await head.text();
  check(
    head.headers.get("cross-origin-opener-policy") === "same-origin-allow-popups",
    "/signin sends Cross-Origin-Opener-Policy: same-origin-allow-popups",
  );
  check(
    html.includes("Sign in with orangecheck") &&
      html.includes(
        "Sign-in tokens are issued by ochk.io and checked here against its public keys",
      ),
    "/signin offers orangecheck and names the trust anchor",
  );
  {
    const ctx = await context(browser);
    await look(ctx, "/signin", "signin");
    await ctx.close();
  }

  // A member joins by email: their identity follows the sign-in, by their member id alone.
  const a = await emailSignIn(browser, memberA);
  check(a.status === 200 && a.page.url().endsWith("/members/welcome"), "member A joined by email");
  const rowA = await until(async () => {
    const r = await memberRow("email", memberA);
    return r?.did_oc ? r : undefined;
  }, "member A's did:oc");
  check(
    rowA.did_oc_from === "connect" && /^did:oc:[0-9a-f]{32}$/.test(rowA.did_oc ?? ""),
    `member A was provisioned after signing in (sign-in answered in ${a.ms} ms): ${rowA.did_oc}`,
  );
  made.push({
    did: rowA.did_oc as string,
    how: "connect (member A)",
    userId: rowA.id,
    deleted: false,
  });
  const again = await connectProvision({ ...connect, userId: rowA.id });
  check(
    again.ok && again.did_oc === rowA.did_oc && !again.is_new,
    "Connect answers the same did:oc for the same member id, and makes nothing new",
  );
  const tried = rowA.oc_tried_at?.getTime();
  // Again from the same browser, signed out first: a fresh browser would wait out the 30 s
  // between two codes for one address.
  await a.page.locator("form[action='/api/auth/signout'] button").click();
  await a.page.waitForURL((u) => u.pathname === "/");
  const a2 = await emailSignIn(browser, memberA, a.ctx);
  await wait(3000);
  const rowA2 = await memberRow("email", memberA);
  check(
    rowA2?.did_oc === rowA.did_oc && rowA2?.oc_tried_at?.getTime() === tried,
    "signing in again sends nothing to Connect",
  );

  // Member A can claim that account: the button sends them to orangecheck's own claim page, once.
  await a2.page.goto("/members/account");
  const claim = a2.page.locator("section[aria-labelledby='orangecheck']");
  check(
    (await claim.textContent())?.includes(rowA.did_oc as string) === true,
    "the Account page shows member A the orangecheck account made for them",
  );
  await look(a.ctx, "/members/account", "account-connect");
  const button = claim.getByRole("button", { name: "Claim it on ochk.app" });
  await hydrated(button);
  // The address as the claim page arrives: the page may take its one-time link out of the address
  // bar as soon as it runs, so reading the URL afterwards can miss it.
  const arrived = new Promise<URL>((done) => {
    const seen = (f: Frame) => {
      const u = new URL(f.url());
      if (f === a2.page.mainFrame() && u.host === CLAIM_HOST) {
        a2.page.off("framenavigated", seen);
        done(u);
      }
    };
    a2.page.on("framenavigated", seen);
  });
  await button.click();
  const landed = await Promise.race([arrived, wait(30_000).then(() => new URL(a2.page.url()))]);
  // Its shape only, never the link itself.
  const shape = `${landed.origin}${landed.pathname}${landed.search ? ` ?${[...landed.searchParams.keys()].join("&")}` : ""}${landed.hash ? ` ${landed.hash.slice(0, 3)}...` : " (no fragment)"}`;
  check(
    landed.pathname === "/connect/claim" && /^#t=.+/.test(landed.hash),
    `the claim button lands on ${shape}, with its one-time link`,
  );
  const claimed = await one<{ n: string }>(
    "select count(*) as n from asylon.audit_log where actor = $1 and action = 'oc.claim_link'",
    [memberA],
  );
  check(claimed?.n === "1", "the audit log records that a claim link was made, never the link");

  // Erasing member A deletes their Connect account; Connect then refuses that id.
  await deleteAccount(a2.page, memberA, /Type your email address to confirm/);
  check(!(await memberRow("id", rowA.id)), "member A's account is deleted");
  await until(async () => ((await queued(rowA.id)) === 0 ? true : undefined), "A's deletion sent");
  const refused = await connectProvision({ ...connect, userId: rowA.id });
  check(
    !refused.ok && refused.reason === "account_deleted" && refused.status === 410,
    "after the erasure Connect refuses to provision that id again (410 account_deleted)",
  );
  await a.ctx.close();

  // Member D already has an account, but its first try at an identity failed a day ago: signing in
  // gives them one, without waiting for the daily job.
  await db.query(
    "insert into asylon.members (id, email, oc_tried_at) values ($1, $2, now() - interval '1 day')",
    [`m_d_${stamp}`, memberD],
  );
  const d = await emailSignIn(browser, memberD);
  const rowD = await until(async () => {
    const r = await memberRow("email", memberD);
    return r?.did_oc ? r : undefined;
  }, "member D's did:oc");
  made.push({
    did: rowD.did_oc as string,
    how: "connect (member D)",
    userId: rowD.id,
    deleted: false,
  });
  check(
    rowD.did_oc_from === "connect" &&
      (rowD.oc_tried_at?.getTime() ?? 0) > Date.now() - 10 * 60_000 &&
      /^did:oc:[0-9a-f]{32}$/.test(rowD.did_oc ?? ""),
    `member D, who had no identity, was provisioned at their next sign-in (answered in ${d.ms} ms): ${rowD.did_oc}`,
  );
  await deleteAccount(d.page, memberD, /Type your email address to confirm/);
  await until(async () => ((await queued(rowD.id)) === 0 ? true : undefined), "D's deletion sent");
  for (const m of made) if (m.userId === rowD.id) m.deleted = true;
  await d.ctx.close();

  // Member B's Connect account is deleted while they stay: refused, kept refused, never sent again.
  const b = await emailSignIn(browser, memberB);
  const rowB = await until(async () => {
    const r = await memberRow("email", memberB);
    return r?.did_oc ? r : undefined;
  }, "member B's did:oc");
  made.push({
    did: rowB.did_oc as string,
    how: "connect (member B)",
    userId: rowB.id,
    deleted: false,
  });
  const gone = await connectDelete({ ...connect, userId: rowB.id });
  check(gone.ok && gone.result === "deleted", "member B's Connect account is deleted on Connect");
  for (const m of made) if (m.userId === rowB.id) m.deleted = true;
  await db.query("update asylon.members set did_oc = null, did_oc_from = null where id = $1", [
    rowB.id,
  ]);
  const backfill = (send: boolean) =>
    spawnSync(
      "node",
      [
        "--experimental-transform-types",
        "--disable-warning=ExperimentalWarning",
        "scripts/oc-backfill.ts",
        ...(send ? ["--send"] : []),
      ],
      {
        cwd: resolve(import.meta.dirname, "../../site"),
        encoding: "utf8",
        env: { ...process.env, OC_ORIGIN: TEST_ORIGIN, OC_CONNECT_KEY: KEY },
      },
    );
  const sent = backfill(true);
  check(
    sent.status === 0 && /"refused":1/.test(sent.stdout),
    `the backfill is refused for member B, and says so: ${sent.stdout.trim().split("\n").at(-2)}`,
  );
  check((await memberRow("id", rowB.id))?.oc_refused_at, "the refusal is kept on member B");
  const dry = backfill(false);
  check(
    dry.status === 0 && /: 0 member\(s\) without an identity/.test(dry.stdout),
    "a second backfill has no one left to send",
  );
  await deleteAccount(b.page, memberB, /Type your email address to confirm/);
  await until(async () => ((await queued(rowB.id)) === 0 ? true : undefined), "B's deletion sent");
  ok("erasing member B sends their deletion too, and Connect is done with it");
  await b.ctx.close();

  // Sign in with orangecheck, through the popup.
  const spentBefore = await one<{ n: number }>("select count(*)::int as n from asylon.oc_spent");
  const w = await context(browser);
  const wp = await w.newPage();
  const { token, body } = await walletSignIn(wp, WALLET);
  check(
    wp.url().endsWith("/members/welcome"),
    "a new orangecheck sign-in lands on the welcome page",
  );
  check(
    token.length > 0 && body === "",
    "the page sends the sign-in token in Authorization: Bearer and nowhere else",
  );
  const own = await until(
    () =>
      one<{ id: string; email: string | null; did_oc: string; oc_tried_at: Date | null }>(
        `select id, email, did_oc, oc_tried_at from asylon.members
          where did_oc_from = 'signin' order by created_at desc limit 1`,
      ),
    "the orangecheck member",
  );
  made.push({ did: own.did_oc, how: "popup sign-in (wallet key 1)", userId: null, deleted: false });
  check(own.email === null, `the new member has their did:oc (${own.did_oc}) and no email`);
  const handle = await one<{ oc_rh: string | null; oc_aud: string | null; oc_iat: number | null }>(
    "select oc_rh, oc_aud, oc_iat from asylon.sessions where member_id = $1",
    [own.id],
  );
  check(
    handle?.oc_rh && handle.oc_aud === ORIGIN && handle.oc_iat,
    "their session keeps the token's revocation handle, audience and issue time",
  );
  const replay = await fetch(`${ORIGIN}/api/auth/oc`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, origin: ORIGIN },
  });
  check(
    replay.status === 409 && ((await replay.json()) as { error?: string }).error === "token_spent",
    "the same token is refused a second time (409 token_spent)",
  );
  const inBody = await fetch(`${ORIGIN}/api/auth/oc`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN },
    body: JSON.stringify({ token }),
  });
  check(
    inBody.status === 400 && ((await inBody.json()) as { error?: string }).error === "bad_request",
    "a token in the request's body is never read, only one in Authorization: Bearer (400)",
  );
  await wp.goto("/members/profile");
  await wp.getByLabel("Name you go by").fill("Orangecheck Test");
  await wp.getByLabel("Where you live, roughly").fill("Test Valley");
  await wp.getByRole("button", { name: "Save profile", exact: true }).click();
  await wp.getByText(/^Saved\.$/).waitFor({ timeout: 20_000 });
  check(
    (
      await one<{ display_name: string }>("select display_name from asylon.members where id = $1", [
        own.id,
      ])
    )?.display_name === "Orangecheck Test",
    "a write is accepted: the ended-sessions list reads the session as live",
  );
  await wp.goto("/members/account");
  check(
    (await wp.locator("main").textContent())?.includes(
      `Signed in with orangecheck, as ${own.did_oc}`,
    ),
    "the Account page says they signed in with orangecheck, as their did:oc",
  );
  await look(w, "/members/account", "account-orangecheck");
  await wait(3000);
  check(
    (await memberRow("id", own.id))?.oc_tried_at === null,
    "a member who signed in with orangecheck is never provisioned",
  );
  await wp.locator("form[action='/api/auth/signout'] button").click();
  await wp.waitForURL((u) => u.pathname === "/");
  const out = await one<{ sessions: number; audited: number }>(
    `select (select count(*)::int from asylon.sessions where member_id = $1) as sessions,
      (select count(*)::int from asylon.audit_log where actor = $1 and action = 'auth.signed_out') as audited`,
    [own.id],
  );
  check(
    out?.sessions === 0 &&
      out.audited === 1 &&
      !(await w.cookies(ORIGIN)).some((k) => k.name.includes("asylon_session")),
    "signing out ends the orangecheck session and clears its cookie, the audit naming the member id",
  );
  const again2 = await walletSignIn(wp, WALLET);
  check(
    wp.url().endsWith("/members") && again2.token !== token,
    "signing in again with the same key reaches the same member",
  );
  const spent = await one<{ n: number }>("select count(*)::int as n from asylon.oc_spent");
  check(spent?.n === (spentBefore?.n ?? 0) + 2, "each sign-in token was spent once");
  await deleteAccount(wp, "delete", /Type the word delete to confirm/);
  check(!(await memberRow("id", own.id)), "the orangecheck member deleted their account");
  check((await queued(own.id)) === 0, "their own orangecheck account is left alone");
  await w.close();

  // Member C joins by email and links the orangecheck account they sign in with (wallet key 2):
  // a sign-in with it then reaches member C, and unlinking ends those sessions.
  const c = await emailSignIn(browser, memberC);
  const rowC = await until(async () => {
    const r = await memberRow("email", memberC);
    return r?.did_oc ? r : undefined;
  }, "member C's did:oc");
  made.push({
    did: rowC.did_oc as string,
    how: "connect (member C)",
    userId: rowC.id,
    deleted: false,
  });
  const linkStatus = () =>
    c.page.evaluate(
      async () =>
        (
          await fetch("/api/auth/oc/link", {
            method: "POST",
            headers: { authorization: "Bearer not-a-token" },
          })
        ).status,
    );
  // Activity never makes a session fresh: only the email code's own time counts.
  await db.query(
    "update asylon.sessions set created_at = now() - interval '11 minutes', seen_at = now() where member_id = $1",
    [rowC.id],
  );
  await c.page.goto("/members/account");
  check(
    (await c.page.getByRole("button", { name: "Sign in again to link" }).count()) === 1 &&
      (await c.page.locator("[data-oc-link]").count()) === 0 &&
      (await linkStatus()) === 403,
    "an email sign-in older than 10 minutes cannot link, however recently it was used (403)",
  );
  await db.query("update asylon.sessions set created_at = now() where member_id = $1", [rowC.id]);
  await c.page.goto("/members/account");
  await popupSign(c.page, c.page.locator("[data-oc-link]:not([disabled])"), WALLET2);
  await c.page.getByText("Linked:").waitFor({ timeout: 60_000 });
  const linkedC = await memberRow("id", rowC.id);
  const P = linkedC?.did_oc_linked ?? "";
  check(
    /^did:oc:[0-9a-f]{32}$/.test(P) && P !== rowC.did_oc && linkedC?.did_oc === rowC.did_oc,
    `member C linked their own orangecheck account (${P}) beside the one Connect made`,
  );
  made.push({ did: P, how: "popup link (wallet key 2)", userId: null, deleted: false });
  const linkedAudit = await one<{ n: number }>(
    "select count(*)::int as n from asylon.audit_log where actor = $1 and action = 'oc.linked'",
    [memberC],
  );
  check(linkedAudit?.n === 1, "the audit log records the link");
  await look(c.ctx, "/members/account", "account-linked");

  // The database keeps one did:oc to one member, whichever column holds it.
  const refusedBy = async (sql: string, values: unknown[]) => {
    try {
      await db.query(sql, values);
      return "accepted";
    } catch (e) {
      return (e as { code?: string }).code ?? "error";
    }
  };
  const asOwn = await refusedBy(
    "insert into asylon.members (id, did_oc, did_oc_from) values ($1, $2, 'signin')",
    [`m_t1_${stamp}`, P],
  );
  await db.query("insert into asylon.members (id, email) values ($1, $2)", [
    `m_t2_${stamp}`,
    `test-oc-t-${stamp}@example.com`,
  ]);
  const asLinked = await refusedBy("update asylon.members set did_oc_linked = $1 where id = $2", [
    P,
    `m_t2_${stamp}`,
  ]);
  const anOwn = await refusedBy("update asylon.members set did_oc_linked = $1 where id = $2", [
    rowC.did_oc,
    `m_t2_${stamp}`,
  ]);
  await db.query("delete from asylon.members where id = any($1)", [
    [`m_t1_${stamp}`, `m_t2_${stamp}`],
  ]);
  check(
    asOwn === "23505" && asLinked === "23505" && anOwn === "23505",
    `a linked did:oc is refused as another member's own or linked, and an own one as linked (${asOwn}, ${asLinked}, ${anOwn})`,
  );

  // Signing in with the linked account reaches member C, with their email.
  await c.page.locator("form[action='/api/auth/signout'] button").click();
  await c.page.waitForURL((u) => u.pathname === "/");
  await walletSignIn(c.page, WALLET2);
  await c.page.goto("/members/account");
  const ocSessions = () =>
    one<{ n: number }>(
      "select count(*)::int as n from asylon.sessions where member_id = $1 and oc_rh is not null",
      [rowC.id],
    );
  check(
    (await c.page.locator("main").textContent())?.includes(`Signed in as ${memberC}`) === true &&
      (await ocSessions())?.n === 1,
    "signing in with the linked orangecheck account reaches member C, in a session that keeps its handle",
  );

  // Unlinking ends every session orangecheck started, this one included.
  const unlink = c.page.getByRole("button", { name: "Unlink" });
  await hydrated(unlink);
  await unlink.click();
  await until(
    async () => ((await memberRow("id", rowC.id))?.did_oc_linked === null ? true : undefined),
    "the unlink",
  );
  await c.page.goto("/members/account");
  check(
    (await ocSessions())?.n === 0 && new URL(c.page.url()).pathname === "/signin",
    "unlinking removes the link and ends the orangecheck sessions, so this browser signs in again",
  );
  await c.ctx.close();
} finally {
  await browser.close();
  // A run that stopped early: delete its members here. The trigger queues any Connect account,
  // and the queue is sent now.
  await db.query("delete from asylon.members where email = any($1) or did_oc_from = 'signin'", [
    [memberA, memberB, memberC, memberD],
  ]);
  for (const { user_id } of (await db.query("select user_id from asylon.oc_deletions")).rows as {
    user_id: string;
  }[]) {
    const r = await connectDelete({ ...connect, userId: user_id });
    console.log(`connectDelete ${user_id}: ${r.ok ? r.result : r.reason}`);
    if (r.ok || r.reason === "unknown_user")
      await db.query("delete from asylon.oc_deletions where user_id = $1", [user_id]);
    else problems.push(`left on Connect: ${user_id} (${r.reason})`);
  }
  // Whatever deleted it (the erasure's own send, or the loop above), Connect has no account left
  // for an id that now answers 410.
  for (const m of made)
    if (m.userId && !m.deleted) {
      const r = await connectProvision({ ...connect, userId: m.userId });
      m.deleted = !r.ok && r.reason === "account_deleted";
    }
  await db.end();
  console.log("\ndid:oc this run caused on the orangecheck test stack:");
  for (const m of made)
    console.log(
      `  ${m.did}  ${m.how}${m.userId ? (m.deleted ? ", deleted with connectDelete" : ", NOT deleted") : ", for the test stack to purge"}`,
    );
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nall ${step} checks passed; shots in ${SHOTS}`);
}
