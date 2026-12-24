// Drives the members portal end to end in a real browser, against a running local server whose
// sign-in mail goes to MAIL_DIR (never a real inbox) and whose OWNER_EMAILS is the test steward:
//
//   OWNER_EMAILS=test-steward@example.com pnpm dev      (in another terminal)
//   node --env-file=.env tools/site/portal.ts
//
// Signs in a fresh member, completes every first step, signs one agreement by name and one with a
// Bitcoin key it generates, pledges and withdraws, is moved along by the steward, seals and stamps
// a ledger batch through the cron route, checks a receipt independently, and deletes both test
// accounts. Every page visited is checked with axe and photographed at phone and desk widths.
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { addressFromPrivateKey, signMessage, verifySignature } from "@orangecheck/bip322";
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core";
import { verifyReceipt } from "../../model/src/merkle.ts";
import { parseDetachedFile } from "../../model/src/ots.ts";
import { SUPABASE_ROOT_CA } from "../../site/server/supabase-ca.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";
import { clearTestLimits } from "../lib/limits.ts";

const pg = createRequire(resolve(import.meta.dirname, "../../site/package.json"))(
  "pg",
) as typeof import("pg");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4610";
const MAIL_DIR = process.env.MAIL_DIR;
const CRON_SECRET = process.env.CRON_SECRET;
const DATABASE_URL = process.env.DATABASE_URL;
const STEWARD = process.env.STEWARD ?? "test-steward@example.com";
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-portal-shots");
if (!MAIL_DIR || !CRON_SECRET || !DATABASE_URL)
  throw new Error("MAIL_DIR, CRON_SECRET and DATABASE_URL must be set (node --env-file=.env).");
mkdirSync(SHOTS, { recursive: true });

const member = `portal-test-${Date.now()}@example.com`;
const NOTICE_TITLE = "Test notice";
const NOTICE_BODY = "This notice exists only during the portal test.";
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

async function audit(page: Page, name: string) {
  for (const v of (await axeViolations(page)).filter(fails))
    problems.push(`${name}: ${v.id} (${v.impact}) ${v.targets.join(", ")}`);
  await page.screenshot({
    path: join(SHOTS, `${name}-${page.viewportSize()?.width}.png`),
    fullPage: true,
  });
}

/** Both widths, both themes for the key pages. */
async function look(ctx: BrowserContext, path: string, name: string) {
  for (const width of [390, 1440]) {
    const page = await ctx.newPage();
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${ORIGIN}${path}`);
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (sideways > 0) problems.push(`${name} at ${width}: scrolls sideways by ${sideways}px`);
    await audit(page, name);
    await page.close();
  }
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

async function signIn(
  browser: Browser,
  email: string,
): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await withoutHotReload(
    await browser.newContext({ baseURL: ORIGIN, acceptDownloads: true }),
  );
  const page = await ctx.newPage();
  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  const sent = Date.now() - 1000;
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("Code").waitFor();
  await page.getByLabel("Code").fill(latestCode(email, sent));
  await page.waitForURL(/\/members/);
  return { ctx, page };
}

async function submit(page: Page, button: string, expect: RegExp) {
  const messages = ".form-ok, .form-error, [role=status], [role=alert]";
  // Mark what is already on the page, so only a message this click produces counts.
  await page.locator(messages).evaluateAll((els) => {
    for (const el of els) el.setAttribute("data-seen", "");
  });
  await page.getByRole("button", { name: button, exact: true }).click();
  // Some actions answer in place, some (signing) redirect to a page that says what happened.
  const msg = page.locator(`:is(${messages}):not([data-seen])`).filter({ hasText: /\S/ }).first();
  await msg.waitFor({ timeout: 20_000 });
  const text = (await msg.textContent()) ?? "";
  check(expect.test(text), `${button}: "${text.trim()}"`);
}

const db = new pg.Client({
  connectionString: DATABASE_URL,
  ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(DATABASE_URL)
    ? false
    : { ca: SUPABASE_ROOT_CA, rejectUnauthorized: true },
});
await db.connect();
await clearTestLimits(db, [STEWARD]);
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
try {
  // A new member.
  const { ctx, page } = await signIn(browser, member);
  check(page.url().endsWith("/members/welcome"), "a new member lands on the welcome page");
  await audit(page, "welcome");
  // The side navigation groups its pages by what they are for, and a member sees no role's group.
  const groups = await page
    .locator(".portal-nav .portal-group-label")
    .allTextContents()
    .then((t) => t.map((x) => x.trim()));
  check(
    groups.join() === "You,Commitments,The circle",
    `the side navigation's groups: ${groups.join(", ")}`,
  );

  await page.goto("/members/profile");
  await page.getByLabel("Name you go by").fill("Portal Test");
  await page.getByLabel("Where you live, roughly").fill("Test Valley");
  await page.getByLabel("Country").fill("Testland");
  await page
    .getByLabel("Why you are here")
    .fill("Testing the portal end to end, as a member would use it, every step.");
  await page.getByLabel(/Show my name, region/).check();
  await page.getByLabel(/^Capital you might put/).selectOption("none");
  await submit(page, "Save profile", /^Saved\.$/);
  // A saved select must show what was saved, not the default it first rendered with: a form reset
  // to that stale default would store it again on the next save.
  check(
    (await page.getByLabel(/^Capital you might put/).inputValue()) === "none",
    "the saved capital band stays chosen after the save",
  );

  await page.goto("/members/skills");
  await page.getByLabel("Market gardening").selectOption("2");
  await page.getByLabel("Amateur radio").selectOption("3");
  await submit(page, "Save skills", /Saved 2 skills/);
  check(
    (await page.getByLabel("Market gardening", { exact: true }).inputValue()) === "2" &&
      (await page.getByLabel("Amateur radio", { exact: true }).inputValue()) === "3",
    "the saved skill levels stay chosen after the save",
  );

  await page.goto("/members/agreements/letter-of-intent");
  await page.getByLabel(/I have read/).check();
  await submit(page, "Sign", /now a correspondent/);

  // A Bitcoin key, generated here, proven as an OC Attest attestation the server writes and keeps.
  const key = randomBytes(32);
  const address = addressFromPrivateKey(key, "p2wpkh");
  const memberRow = await db.query("select id from asylon.members where email = $1", [member]);
  const memberId: string = memberRow.rows[0].id;
  const pending = async () =>
    Number(
      (
        await db.query(
          "select count(*)::int as n from asylon.key_attestations where member_id = $1",
          [memberId],
        )
      ).rows[0].n,
    );
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") pageErrors.push(m.text());
  });
  await page.goto("/members/keys");
  check(
    !(await page.getByRole("button", { name: "Prove this key", exact: true }).isEnabled()),
    "nothing can be proven before the server writes a message",
  );
  // Only a single-key native segwit address can be an identity key.
  const taproot = addressFromPrivateKey(key, "p2tr");
  await page.getByLabel("A Bitcoin address you control").fill(taproot);
  await submit(page, "Get the message", /native segwit/);
  check((await pending()) === 0, "a refused address leaves no message behind");
  const shown = page.locator("pre.statement");
  const getMessage = async () => {
    const before = (await shown.count()) ? await shown.textContent() : null;
    const input = page.getByLabel("A Bitcoin address you control");
    await input.fill(address);
    await page.getByRole("button", { name: "Get the message", exact: true }).click();
    for (let i = 0; i < 80; i++) {
      const now = (await shown.count()) ? await shown.textContent() : null;
      if (now && now !== before) return now;
      await page.waitForTimeout(250);
    }
    const alerts = await page.locator("[role=alert]").allTextContents();
    await page.screenshot({ path: join(SHOTS, "keys-no-message.png"), fullPage: true });
    console.log(await page.locator("ol.steps").evaluate((el) => el.outerHTML));
    console.log(`page errors: ${JSON.stringify(pageErrors)}`);
    throw new Error(
      `no message appeared (alerts ${JSON.stringify(alerts)}, address field "${await input.inputValue()}")`,
    );
  };
  const first = await getMessage();
  const challenge = await getMessage();
  check(first !== challenge && (await pending()) === 1, "asking again replaces the message");
  check(
    challenge.startsWith("orangecheck\nidentities: \n") &&
      challenge.includes(`\naddress: ${address}\n`) &&
      challenge.includes(`\naud: ${ORIGIN}\n`) &&
      /\nscope: asylon key proof [0-9a-f]{24}\n$/.test(challenge),
    "the message is an OC Attest attestation naming the address, this site and a random reference",
  );
  check(!challenge.includes(memberId), "the attestation names no member number");
  // The stored row is the only tie between the text and the member, so another member can neither
  // displace this member's message by asking for the same address nor use it from their session.
  const steward = await signIn(browser, STEWARD);
  await steward.page.goto("/members/keys");
  await steward.page.getByLabel("A Bitcoin address you control").fill(address);
  await steward.page.getByRole("button", { name: "Get the message", exact: true }).click();
  await steward.page.locator("pre.statement").waitFor({ timeout: 20_000 });
  check(
    (await pending()) === 1,
    "another member asking for the same address leaves this member's message in place",
  );
  const mine = (
    await db.query("select id from asylon.key_attestations where member_id = $1", [memberId])
  ).rows[0].id as string;
  await steward.page.locator('input[name="attestation"]').evaluate((el, id) => {
    (el as HTMLInputElement).value = id;
  }, mine);
  await steward.page
    .getByLabel("The signature it gives you")
    .fill(signMessage(address, challenge, key));
  await submit(steward.page, "Prove this key", /expired or was already used/);
  check((await pending()) === 1, "another member's session cannot use this member's message");
  await page
    .getByLabel("The signature it gives you")
    .fill(signMessage(address, `${challenge}x`, key));
  await submit(page, "Prove this key", /doesn't match/);
  await page.getByLabel("The signature it gives you").fill(signMessage(address, first, key));
  await submit(page, "Prove this key", /doesn't match/);
  check((await pending()) === 1, "a refused signature leaves the message signable");
  await page.getByLabel("The signature it gives you").fill(signMessage(address, challenge, key));
  await submit(page, "Prove this key", /^Proven\./);
  check((await pending()) === 0, "a proof uses its message up, so it cannot be replayed");
  check((await shown.count()) === 0, "the form starts over after a proof");
  const attested = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download its attestation" }).click();
  const envelope = JSON.parse(readFileSync((await (await attested).path()) as string, "utf8"));
  check(
    envelope.message === challenge &&
      envelope.address === address &&
      envelope.attestation_id === createHash("sha256").update(challenge).digest("hex") &&
      verifySignature(address, envelope.message, envelope.signature) &&
      !("verification_url" in envelope),
    "the downloaded envelope carries the attestation and a signature that verifies",
  );
  const elsewhere = await fetch(`${ORIGIN}/members/keys/${envelope.attestation_id}.json`, {
    redirect: "manual",
  });
  check(
    elsewhere.status !== 200 && !(await elsewhere.text()).includes(address),
    `the attestation is not served to anyone signed out (${elsewhere.status})`,
  );

  // The code of conduct, signed with that key.
  await page.goto("/members/agreements/code-of-conduct");
  await page.getByText("Also sign with a Bitcoin key").click();
  const statement = (await page.locator("pre.statement").first().textContent()) ?? "";
  check(
    statement.startsWith("Asylon signature") && statement.includes("Name: Portal Test"),
    "the statement names the signer",
  );
  await page.getByLabel("Address").selectOption(address);
  await page.getByLabel("Signature (base64)").fill(signMessage(address, statement, key));
  await page.getByLabel(/I have read/).check();
  await submit(page, "Sign", /^Signed\./);

  await page.goto("/members/pledges");
  await page.getByLabel("What").selectOption("capital_usd");
  await page.getByLabel("Amount").fill("50000");
  await page.getByLabel("Conditions (optional)").fill("If twenty households commit.");
  await submit(
    page,
    "Record pledge",
    /^Recorded\. It binds no one and you can withdraw it at any time\.$/,
  );
  const lastPledge = async () =>
    (
      await db.query(
        "select seq, ref_id, record from asylon.ledger_entries where member_id = $1 and kind = 'pledge' order by seq desc limit 1",
        [memberId],
      )
    ).rows[0] as { seq: number; ref_id: string; record: Record<string, unknown> };
  const unsigned = await lastPledge();
  check(
    Object.keys(unsigned.record).length === 9 && !("key_address" in unsigned.record),
    "an unsigned pledge's record keeps the shape it always had",
  );

  // A pledge signed with that key. The text follows the form; a signature over another text, or by
  // an address that is not one of the member's keys, is refused with nothing recorded; one signed
  // text backs one pledge.
  const pledgeCount = async () =>
    Number(
      (await db.query("select count(*) from asylon.pledges where member_id = $1", [memberId]))
        .rows[0].count,
    );
  const pledgeText = async () =>
    (await page.locator("[data-key-sign] pre.statement").textContent()) ?? "";
  await page.getByLabel("What").selectOption("labor");
  await page.getByLabel("Amount").fill("20");
  await page.getByLabel("Conditions (optional)").fill("Weekends\nonly");
  await page.getByText("Also sign it with a Bitcoin key").click();
  const t1 = await pledgeText();
  const nonce1 = /\nNonce: ([0-9a-f]{64})$/.exec(t1)?.[1] ?? "";
  check(
    t1 ===
      [
        `Asylon pledge at ${ORIGIN}`,
        "Work before the village exists: 20 hours a month",
        "Condition: Weekends only",
        "This pledge binds no one and moves no money. I can withdraw it at any time.",
        `Nonce: ${nonce1}`,
      ].join("\n") && nonce1.length === 64,
    "the text to sign names the site, the amount, the conditions on one line, that it binds no one, and a nonce",
  );
  await page.getByLabel("Amount").fill("25");
  check(
    (await pledgeText()).includes("\nWork before the village exists: 25 hours a month\n"),
    "changing the amount changes the text",
  );
  const sig1 = signMessage(address, t1, key);
  await page.locator('select[name="key_address"]').selectOption(address);
  await page.getByLabel("Signature (base64)").fill(sig1);
  const before = await pledgeCount();
  await submit(
    page,
    "Record pledge, signed",
    /^That signature doesn't match this pledge and address\./,
  );
  check(
    (await pledgeCount()) === before,
    "a signature made before the amount changed is refused, with nothing recorded",
  );
  await page.getByLabel("Amount").fill("20");
  const strangerKey = randomBytes(32);
  const stranger = addressFromPrivateKey(strangerKey, "p2wpkh");
  await page.locator('select[name="key_address"]').evaluate((el, a) => {
    const o = document.createElement("option");
    o.value = a;
    o.textContent = a;
    el.appendChild(o);
  }, stranger);
  await page.locator('select[name="key_address"]').selectOption(stranger);
  await page.getByLabel("Signature (base64)").fill(signMessage(stranger, t1, strangerKey));
  await submit(page, "Record pledge, signed", /^That address isn't one of your proven keys\.$/);
  check(
    (await pledgeCount()) === before,
    "an address that is not one of the member's keys is refused, even with its own signature",
  );
  check((await pledgeText()) === t1, "the amount set back gives back the same text, nonce and all");
  await page.locator('select[name="key_address"]').selectOption(address);
  await page.getByLabel("Signature (base64)").fill(sig1);
  await submit(
    page,
    "Record pledge, signed",
    new RegExp(`^Recorded\\. .* It is signed with your key ${address}\\.$`),
  );
  const signedEntry = await lastPledge();
  const signedRow = (
    await db.query(
      "select key_address, key_signature, statement, condition, amount from asylon.pledges where id = $1",
      [signedEntry.ref_id],
    )
  ).rows[0];
  check(
    signedRow.key_address === address &&
      signedRow.statement === t1 &&
      signedRow.condition === "Weekends only" &&
      Number(signedRow.amount) === 20 &&
      verifySignature(address, signedRow.statement, signedRow.key_signature),
    "the pledge holds the key, the signature and the text it signed",
  );
  const sha = (t: string) => createHash("sha256").update(t, "utf8").digest("hex");
  const rec = signedEntry.record;
  check(
    Object.keys(rec).length === 14 &&
      rec.key_address === address &&
      rec.key_signature === sig1 &&
      rec.statement_sha256 === sha(t1) &&
      rec.verifier === "@orangecheck/bip322 1.3.0" &&
      typeof rec.signature_format === "string" &&
      rec.binding === false &&
      rec.condition === "Weekends only",
    "its ledger record adds the key, the signature, its form, the verifier and the text's hash",
  );
  const signedReceipt = await (
    await page.request.get(`/members/receipts/${signedEntry.seq}`)
  ).json();
  check(
    signedReceipt.pledge?.statement === t1 &&
      sha(signedReceipt.pledge.statement) === signedReceipt.record.statement_sha256 &&
      verifySignature(
        signedReceipt.record.key_address,
        signedReceipt.pledge.statement,
        signedReceipt.record.key_signature,
      ) &&
      typeof signedReceipt.how_to_check_the_pledge === "string",
    "its receipt carries the text, which hashes to the record and verifies under BIP-322",
  );
  const plainReceipt = await (await page.request.get(`/members/receipts/${unsigned.seq}`)).json();
  check(
    plainReceipt.kind === "pledge" && !("pledge" in plainReceipt),
    "an unsigned pledge's receipt is as it was",
  );
  // The page has a new nonce now; sending the old one with its signature is a replay.
  await page.getByLabel("What").selectOption("labor");
  await page.getByLabel("Amount").fill("20");
  await page.getByLabel("Conditions (optional)").fill("Weekends only");
  await page.getByText("Also sign it with a Bitcoin key").click();
  check((await pledgeText()) !== t1, "a recorded pledge gives the page a new nonce");
  await page.locator('select[name="key_address"]').selectOption(address);
  await page.getByLabel("Signature (base64)").fill(sig1);
  await page.locator('input[name="nonce"]').evaluate((el, n) => {
    (el as HTMLInputElement).value = n;
  }, nonce1);
  const recorded = await pledgeCount();
  await submit(page, "Record pledge, signed", /^That signed pledge is recorded already\./);
  check((await pledgeCount()) === recorded, "the same signed text cannot back a second pledge");
  await page.reload();
  check(
    (await page.locator(`[data-signed-with="${address}"]`).count()) === 1,
    "the member's list marks the signed pledge",
  );
  for (const width of [390, 1440]) {
    const open = await ctx.newPage();
    await open.setViewportSize({ width, height: 900 });
    await open.goto(`${ORIGIN}/members/pledges`);
    await open.getByLabel("Amount").fill("1000");
    await open.getByText("Also sign it with a Bitcoin key").click();
    await open.locator("[data-key-sign] pre.statement").waitFor();
    const sideways = await open.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (sideways > 0) problems.push(`pledges-key at ${width}: scrolls sideways by ${sideways}px`);
    await audit(open, "pledges-key");
    await open.close();
  }
  ok("the pledge's key part, open, photographed and checked with axe at 390 and 1440");
  // Withdrawing sits behind a disclosure and a tick, so one tap never withdraws.
  const work = page.getByRole("row", { name: /Work/ });
  await work.locator("summary", { hasText: "Withdraw" }).click();
  await hydrated(work.getByRole("button", { name: "Withdraw it" }));
  await work.getByRole("checkbox").check();
  await work.getByRole("button", { name: "Withdraw it" }).click();
  await work.locator(".tag", { hasText: /^Withdrawn/ }).waitFor();
  check(
    (await page
      .getByRole("row", { name: /Capital/ })
      .locator("summary", { hasText: "Withdraw" })
      .count()) === 1,
    "a pledge is withdrawn after its tick, and the other stays active",
  );

  await page.goto("/members/phase-0");
  // By role: each item's More link names the item too (its aria-label), so a label match finds two.
  await page.getByRole("checkbox", { name: /Know your neighbours/ }).check();
  await page
    .getByRole("checkbox", { name: /Take Stop the Bleed and a first aid and CPR course/ })
    .check();
  await submit(page, "Save progress", /^Saved\. 2 of \d+ done\.$/);

  await page.goto("/members");
  const now = page.locator("li[aria-current=step]");
  check(
    (await now.getAttribute("data-stage")) === "correspondent" &&
      (await now.locator("li[data-quest=code-of-conduct][data-done]").count()) === 1 &&
      ((await now.locator("li[data-quest=skills]:not([data-done])").textContent()) ?? "").includes(
        "2 of 3",
      ),
    "the path marks a correspondent, the code of conduct done and skills at 2 of 3",
  );

  // The steward moves the member along and posts a notice.
  await steward.page.goto("/members/stewards");
  const row = steward.page.getByRole("row", { name: new RegExp(member.replace(/[.+]/g, "\\$&")) });
  // The stage reads as text; the form to change it opens under "Change stage".
  await row.locator("summary", { hasText: "Change stage" }).click();
  await row.getByLabel("New stage").selectOption("candidate");
  await row.getByLabel("Why, which they can read").fill("Visited and invited, in the test.");
  // A move must name the written criterion it rests on: the server refuses one that does not,
  // even when the browser's own required check is taken away.
  await row.getByLabel("Criterion").evaluate((el) => el.removeAttribute("required"));
  await row.getByRole("button", { name: "Move" }).click();
  await row.getByText("Name the written criterion this rests on.").waitFor();
  ok("a move that names no criterion is refused");
  await row.getByLabel("Criterion").selectOption("participation");
  await row.getByRole("button", { name: "Move" }).click();
  await row.getByText("Moved to candidate.").waitFor();
  await row
    .locator("td > p")
    .filter({ hasText: /^Candidate$/ })
    .waitFor();
  check(
    (await row.getByLabel("New stage").inputValue()) === "candidate",
    "the steward moves the member to candidate, and the stage form shows candidate",
  );
  // Moving them where they already are says so, and writes nothing.
  await row.getByLabel("Criterion").selectOption("participation");
  await row.getByLabel("Why, which they can read").fill("Again, in the test.");
  await row.getByRole("button", { name: "Move" }).click();
  await row.getByText("They are already at candidate; nothing changed.").waitFor();
  ok("a move to the stage they are at changes nothing, and says so");
  await steward.page.getByLabel("Title").fill(NOTICE_TITLE);
  await steward.page.getByLabel("Notice", { exact: true }).fill(NOTICE_BODY);
  await submit(steward.page, "Post notice", /^Posted\.$/);
  await audit(steward.page, "stewards");

  await page.goto("/members");
  check((await page.getByText(NOTICE_TITLE).count()) > 0, "the member sees the steward's notice");
  check(
    (await page.locator("li[aria-current=step]").textContent())?.includes("Candidate"),
    "the member's path shows candidate",
  );
  const exported = (await (await page.request.get("/members/account/export")).json()) as {
    stage_history: { to_stage: string; criterion: string | null }[];
  };
  check(
    exported.stage_history.at(-1)?.to_stage === "candidate" &&
      exported.stage_history.at(-1)?.criterion === "participation",
    "the member's own export records the move with its criterion",
  );

  // The nightly run: seal and stamp.
  const cron = await fetch(`${ORIGIN}/api/cron/daily`, {
    headers: { authorization: `Bearer ${CRON_SECRET}` },
  });
  const ran = (await cron.json()) as {
    sealed?: { id: string; root: string; leafCount: number };
    stamped?: { calendars: string[] };
  };
  check(
    cron.status === 200 && ran.sealed && ran.sealed.leafCount >= 7,
    `cron sealed a batch of ${ran.sealed?.leafCount} entries`,
  );
  check(
    (ran.stamped?.calendars.length ?? 0) >= 2,
    `at least two calendars stamped it (${ran.stamped?.calendars.join(", ")})`,
  );
  const unauth = await fetch(`${ORIGIN}/api/cron/daily`, {
    headers: { authorization: "Bearer wrong" },
  });
  check(unauth.status === 401, "the cron route refuses a wrong secret");

  // A receipt, checked without the server.
  await page.goto("/members/receipts");
  check((await page.locator("tbody tr").count()) >= 7, "the receipts page lists every record");
  const download = page.waitForEvent("download");
  await page
    .getByRole("row", { name: /Signed Code of conduct/ })
    .getByRole("link", { name: "Receipt" })
    .click();
  const receipt = JSON.parse(readFileSync((await (await download).path()) as string, "utf8"));
  check(
    verifyReceipt(receipt).ok,
    "the receipt verifies: record and salt give the leaf, the path gives the root",
  );
  check(receipt.root === ran.sealed?.root, "the receipt's root is the sealed batch's root");
  check(
    parseDetachedFile(Buffer.from(receipt.ots, "base64")).digest.toString("hex") === receipt.root,
    "the receipt's OpenTimestamps proof commits to that root",
  );
  check(
    receipt.record.signature_format === "simple" &&
      /^@orangecheck\/bip322 \d+\.\d+\.\d+$/.test(receipt.record.verifier),
    "the key signature's record names its form and the verifier that read it",
  );
  const forged = { ...receipt, record: { ...receipt.record, name: "Someone Else" } };
  check(!verifyReceipt(forged).ok, "a receipt with an altered record fails");
  const ots = await fetch(`${ORIGIN}/api/ledger/${receipt.batch}.ots`);
  check(
    ots.status === 200 && ots.headers.get("content-type") === "application/vnd.opentimestamps.v1",
    "the batch proof downloads publicly",
  );

  // The same receipt, checked by the command-line verifier and by the page, with no server help.
  const saved = join(SHOTS, "receipt.json");
  const forgedFile = join(SHOTS, "receipt-forged.json");
  writeFileSync(saved, JSON.stringify(receipt));
  writeFileSync(forgedFile, JSON.stringify(forged));
  const cli = (file: string) =>
    spawnSync(process.execPath, ["scripts/verify-receipt.ts", file], { encoding: "utf8" });
  const good = cli(saved);
  check(
    good.status === 0 && good.stdout.includes("The receipt checks out."),
    "scripts/verify-receipt.ts accepts the receipt",
  );
  check(cli(forgedFile).status === 1, "scripts/verify-receipt.ts rejects the altered one");
  await page.goto("/ledger");
  check(
    (await page.locator("code", { hasText: receipt.root.slice(0, 12) }).count()) === 1,
    "the public ledger lists the batch's root",
  );
  const rootCell = page.locator("details.ledger-root", { hasText: receipt.root.slice(0, 12) });
  await rootCell.locator("summary").click();
  check(
    (await rootCell.locator("[data-root]").textContent())?.trim() === receipt.root,
    "a tap on the short root shows the whole of it",
  );
  await page.goto("/ledger/verify");
  await page.getByLabel("Receipt file").setInputFiles(saved);
  await page.getByText("The receipt holds together:").waitFor();
  check(
    (await page.locator('.check-steps li[data-ok="yes"]').count()) === 4,
    "the receipt checker passes all four steps in the browser",
  );
  const proofFile = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save the OpenTimestamps proof" }).click();
  check(
    readFileSync((await (await proofFile).path()) as string).equals(
      Buffer.from(receipt.ots, "base64"),
    ),
    "the checker saves the receipt's OpenTimestamps proof, byte for byte",
  );
  await page.getByLabel("Or paste it").fill(JSON.stringify(forged));
  check(
    (await page.locator(".receipt-result").count()) === 0 &&
      (await page.locator("[data-stale]").count()) === 1,
    "an edit to the receipt takes the verdict away until it is checked again",
  );
  await page.getByRole("button", { name: "Check receipt" }).click();
  await page.getByText("The receipt does not hold together.").waitFor();
  ok("the receipt checker rejects the altered receipt");

  // Pages, both widths.
  for (const [path, name] of [
    ["/members", "overview"],
    ["/members/profile", "profile"],
    ["/members/skills", "skills"],
    ["/members/phase-0", "phase-0"],
    ["/members/agreements", "agreements"],
    ["/members/agreements/charter", "charter-sign"],
    ["/members/pledges", "pledges"],
    ["/members/keys", "keys"],
    ["/members/receipts", "receipts"],
    ["/members/directory", "directory"],
    ["/members/account", "account"],
  ] as const) {
    await look(ctx, path, name);
  }
  ok("every portal page photographed and checked with axe at 390 and 1440");

  // Another member cannot reach the steward page or someone else's receipt.
  await page.goto("/members/stewards");
  check(page.url().endsWith("/members"), "a member is sent away from the stewards page");
  const other = await page.request.get(`/members/receipts/1`);
  check(other.status() === 404, "a member can't download a receipt that isn't theirs");

  // Leaving: both test accounts deleted through the page.
  for (const [p, email] of [
    [page, member],
    [steward.page, STEWARD],
  ] as const) {
    await p.goto("/members/account");
    await p.getByLabel("Type your email address to confirm").fill(email);
    await p.getByRole("button", { name: "Delete my account" }).click();
    await p.waitForURL(/\/\?goodbye=1$/);
  }
  ok("both test accounts deleted");
  await page.goto("/members");
  check(page.url().includes("/signin"), "a deleted member is signed out");
} finally {
  await browser.close();
  // A run that stopped early has not reached the Account pages: erase its test members here, as
  // eraseMember does. The test notice goes too, run or no run: members would see it otherwise.
  const left = await db.query<{ id: string }>(
    "select id from asylon.members where email = any($1)",
    [[member, STEWARD]],
  );
  for (const { id } of left.rows) {
    await db.query("update asylon.ledger_entries set record = $2, salt = '' where member_id = $1", [
      id,
      JSON.stringify({ erased: true }),
    ]);
    await db.query("delete from asylon.sessions where member_id = $1", [id]);
    await db.query("delete from asylon.members where id = $1", [id]);
  }
  await db.query("delete from asylon.notices where title = $1 and body = $2", [
    NOTICE_TITLE,
    NOTICE_BODY,
  ]);
  await db.end();
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nall ${step} checks passed; shots in ${SHOTS}`);
}
