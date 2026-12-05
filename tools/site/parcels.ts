// Drives the founding circle's parcel checks end to end in a real browser, against a throwaway
// local database only, then erases everything it made. The dev server must run with the same
// database, ADMIN_EMAIL=$ADMIN and its own MAIL_DIR:
//
//   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54651/postgres MAIL_DIR=... \
//     ORIGIN=http://localhost:4652 ADMIN=test-admin-parcels@example.com node tools/site/parcels.ts
//
// The circle shortlists the research's target, measures it against the plan's thresholds (one
// short, then measured again), records its written checks with the documents' fingerprints taken in
// the browser (the files themselves never sent), and sees it ready for an offer. Throughout: only
// the circle and the founder see any of it, a member who loses standing with the page open is
// refused, the shortlist holds three at most, a dropped farm keeps its findings, the public pages
// show none of it, and a member who deletes their account leaves the findings unlinked.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core";
import { type InputMap, parcelSpec, plan, type SiteClimate } from "../../model/src/index.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";
import { clearTestLimits } from "../lib/limits.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const pg = createRequire(join(ROOT, "site/package.json"))("pg") as typeof import("pg");
const { createHash, randomBytes } = await import("node:crypto");
const sha256 = (b: string | Uint8Array) => createHash("sha256").update(b).digest("hex");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4652";
const MAIL_DIR = process.env.MAIL_DIR;
const DATABASE_URL = process.env.DATABASE_URL;
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-parcels-shots");
if (!MAIL_DIR || !DATABASE_URL) throw new Error("MAIL_DIR and DATABASE_URL must be set.");
// Never production: this run deletes what it made.
if (!/@(localhost|127\.0\.0\.1):\d+\//.test(DATABASE_URL))
  throw new Error("DATABASE_URL must be a local database: this run never touches production.");
mkdirSync(SHOTS, { recursive: true });

const ADMIN = process.env.ADMIN ?? "test-admin-parcels@example.com";
const MEMBER = (n: string) => `test-${n}-parcels@example.com`;
const EMAILS = [ADMIN, ...["ada", "bo", "ed"].map(MEMBER)];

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

/** A page as `who` sees it: status and the whole response, scripts and all. */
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

// The farms and the plan, read as the site reads them, to pick farms and measure past thresholds.
const candidates = JSON.parse(readFileSync(join(ROOT, "data/parcel-candidates.json"), "utf8")) as {
  region: string;
  candidates: { id: string; name: string; area_ha: number }[];
  choice: { target: { id: string }; runner_up: { id: string } };
};
const target = candidates.choice.target.id;
const runnerUp = candidates.choice.runner_up.id;
const third = candidates.candidates.find((c) => c.id !== target && c.id !== runnerUp)?.id ?? "";
const nameOf = (id: string) => candidates.candidates.find((c) => c.id === id)?.name ?? id;
const planFile = JSON.parse(readFileSync(join(ROOT, "data/derived/plan.json"), "utf8")) as {
  climates: SiteClimate[];
  inputs: ({ id: string } & InputMap[string])[];
};
const inputs: InputMap = Object.fromEntries(
  planFile.inputs.map(({ id, value, low, high, unit }) => [id, { value, low, high, unit }]),
);
const climate = planFile.climates.find((c) => c.id === candidates.region);
if (!climate) throw new Error(`data/derived/plan.json has no climate for ${candidates.region}`);
/** A document's bytes, with a marker no request may carry: the file is never sent. */
const MARK = `asylon-drive-${randomBytes(6).toString("hex")}`;
function docFile(name: string, body: string): { path: string; sha: string } {
  const path = join(SHOTS, name);
  const bytes = Buffer.from(`${body}\n${MARK}\n`);
  writeFileSync(path, bytes);
  return { path, sha: sha256(bytes) };
}

await db.connect();
const before = await count("select 1 from asylon.parcel_shortlist");
const circleBefore = await count(
  "select 1 from asylon.members where stage in ('founding', 'resident')",
);
if (before || circleBefore) {
  console.error(
    `the database has ${before} shortlisting(s) and ${circleBefore} member(s) on a roll stage: use a fresh one.`,
  );
  process.exit(2);
}
const startSeq = (
  await one<{ seq: number }>("select coalesce(max(seq), 0)::int as seq from asylon.ledger_entries")
).seq;
await clearTestLimits(db, EMAILS);
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
const sentBodies: string[] = [];
try {
  const founder = await signIn(browser, ADMIN, "Founder Test");
  const ada = await signIn(browser, MEMBER("ada"), "Ada Test");
  const bo = await signIn(browser, MEMBER("bo"), "Bo Test");
  const ed = await signIn(browser, MEMBER("ed"), "Ed Test");
  for (const who of [ada, bo, founder])
    who.page.on("request", (r) => {
      if (r.method() === "POST") sentBodies.push(r.postData() ?? "");
    });

  // A candidate reads who keeps the checks, and gets no form.
  const edList = (await asMember(ed, "/members/parcels")).body;
  check(
    edList.includes("data-standing") && !edList.includes("shortlist-add"),
    "a candidate is told the founding circle keeps the checks, and gets no form",
  );

  for (const [who, stage] of [
    [ada, "founding"],
    [bo, "founding"],
    [ed, "candidate"],
  ] as const)
    await db.query("update asylon.members set stage = $2 where id = $1", [who.id, stage]);

  // The shortlist starts empty, with the research's target first in the list.
  await ada.page.goto("/members/parcels");
  const add = ada.page.locator("#shortlist-add form");
  await hydrated(add.getByRole("button", { name: "Put it on the shortlist" }));
  const firstTwo = await add
    .locator("select[name=parcel] option:not([disabled])")
    .evaluateAll((os) => os.slice(0, 2).map((o) => (o as HTMLOptionElement).value));
  check(
    (await ada.page.locator("[data-shortlist]").getAttribute("data-shortlist")) === "0" &&
      firstTwo.join() === `${target},${runnerUp}`,
    "a founding member sees an empty shortlist and the research's target and runner up first",
  );
  await add.getByLabel("The farm").selectOption(target);
  await add.getByLabel("Why the circle should check it").fill("Short.");
  check(
    (await send(add, "Put it on the shortlist")).includes("at least 10") &&
      (await count("select 1 from asylon.parcel_shortlist")) === 0,
    "a shortlisting with no real reason is refused",
  );
  await add
    .getByLabel("Why the circle should check it")
    .fill("The research's target: the most room for the plan at the lowest price per hectare.");
  await add.getByRole("button", { name: "Put it on the shortlist" }).click();
  await ada.page.waitForURL(new RegExp(`/members/parcels/${target}$`), { timeout: 240_000 });
  check(
    (await ada.page.locator("p.label", { hasText: /^On the shortlist$/ }).count()) === 1,
    "Ada puts the research's target on the shortlist and lands on its page",
  );
  const listed = await one<{ added_by: string; added_seq: number }>(
    "select added_by, added_seq from asylon.parcel_shortlist where parcel = $1 and dropped_at is null",
    [target],
  );
  const listedEntry = await one<{
    kind: string;
    member_id: string | null;
    record: Record<string, unknown>;
  }>("select kind, member_id, record from asylon.ledger_entries where seq = $1", [
    listed.added_seq,
  ]);
  check(
    listed.added_by === ada.id &&
      listedEntry.kind === "parcel" &&
      listedEntry.member_id === null &&
      listedEntry.record.type === "parcel_shortlisted" &&
      listedEntry.record.parcel === target &&
      (await count(
        "select 1 from asylon.audit_log where action = 'parcel.shortlisted' and actor = $1",
        [ada.email],
      )) === 1,
    "the shortlisting is a parcel ledger entry under no member, with an audit row naming Ada",
  );

  // The farm's page: the plan's thresholds, what the listed area alone says, the written checks.
  await ada.page.goto(`/members/parcels/${target}`);
  const people = Number(/plan sets for (\d+) people/.exec(textOf(await ada.page.content()))?.[1]);
  const needs = parcelSpec(plan(inputs, climate, { people, diet: "plant" }), inputs);
  const rows = await ada.page
    .locator("tr[data-need]")
    .evaluateAll((trs) =>
      trs.map((tr) => [tr.getAttribute("data-need"), tr.getAttribute("data-verdict")]),
    );
  check(
    people > 0 &&
      rows.map((r) => r[0]).join() === needs.map((n) => n.id).join() &&
      rows.find((r) => r[0] === "well")?.[1] === "unknown" &&
      (await ada.page.locator("[data-check]").count()) === 6 &&
      (await ada.page.locator("[data-ready]").getAttribute("data-ready")) === "false",
    `the farm's page sets every threshold of the plan for ${people} people, the well not known, and Uruguay's six written checks`,
  );

  const measure = ada.page.locator("#measure form");
  const written = ada.page.locator("#written form");
  const measureOne = async (
    form: ReturnType<Page["locator"]>,
    item: string,
    value: string,
    note: string,
    doc?: { path: string; sha: string },
  ) => {
    await hydrated(form.getByRole("button", { name: "Record the measurement" }));
    await form.getByLabel("What was measured").selectOption(item);
    await form.getByLabel("The amount").fill(value);
    await form.getByLabel("How it was found: who measured, how and when").fill(note);
    if (doc) {
      await form.getByLabel("The report it rests on").setInputFiles(doc.path);
      await form.locator(`[data-fingerprint="${doc.sha}"]`).waitFor({ timeout: 60_000 });
    }
    return send(form, "Record the measurement");
  };

  // Refusals: no document, no amount, no real note. Nothing is recorded.
  check(
    (await measureOne(measure, "well", "40", "A 24 hour pumping test.")).includes(
      "Choose the report, letter or study",
    ),
    "a measurement with no document's fingerprint is refused",
  );
  const pump = docFile("well-test.txt", "Pumping test, 24 hours, by a licensed driller.");
  check(
    (await measureOne(measure, "well", "lots", "A 24 hour pumping test.", pump)).includes(
      "as a number",
    ) && (await count("select 1 from asylon.parcel_findings")) === 0,
    "a measurement that is not a number is refused, and nothing is recorded",
  );

  // Measured past every threshold's high end, but septic sites: none at first.
  const past = (id: string) => {
    const n = needs.find((x) => x.id === id);
    if (!n) throw new Error(`no threshold ${id}`);
    return String(Math.ceil(n.value.high * 1.1 * 10) / 10);
  };
  const wellMsg = await measureOne(
    measure,
    "well",
    past("well"),
    "Pumping test by the driller, 24 hours, 2026-12-05.",
    pump,
  );
  const well = await one<{
    value: number;
    unit: string;
    evidence_sha256: string;
    ledger_seq: number;
  }>(
    "select value, unit, evidence_sha256, ledger_seq from asylon.parcel_findings where item = 'well'",
  );
  const wellEntry = await one<{ member_id: string | null; record: Record<string, unknown> }>(
    "select member_id, record from asylon.ledger_entries where seq = $1",
    [well.ledger_seq],
  );
  check(
    wellMsg.startsWith("Recorded: well yield") &&
      wellMsg.includes("it reaches the plan's high end") &&
      well.unit === "L/min" &&
      well.evidence_sha256 === pump.sha &&
      wellEntry.member_id === null &&
      wellEntry.record.type === "parcel_finding" &&
      wellEntry.record.value === String(well.value) &&
      wellEntry.record.evidence_sha256 === pump.sha,
    "the well test is recorded in the plan's unit with the report's SHA-256, taken in the browser, and a ledger entry",
  );
  check(
    sentBodies.length > 0 && !sentBodies.some((b) => b.includes(MARK)),
    "the report itself was never sent: no request carried its bytes",
  );
  const septicDoc = docFile("septic.txt", "Soil evaluator's report on the home sites.");
  check(
    (
      await measureOne(
        measure,
        "septic",
        "0",
        "Soil evaluator, no site fit, 2026-12-05.",
        septicDoc,
      )
    ).includes("falls short of the plan's central figure"),
    "a septic survey that finds no fit site is recorded as short of the plan",
  );
  await ada.page.reload();
  check(
    (await ada.page.locator('tr[data-need="septic"]').getAttribute("data-verdict")) === "short" &&
      /It is short of the plan on [^.]*septic sites/.test(textOf(await ada.page.content())),
    "the farm's page says it is short of the plan on septic sites",
  );
  const septicAgain = docFile("septic-2.txt", "Second evaluator, wider survey of the home sites.");
  await measureOne(
    measure,
    "septic",
    past("septic"),
    "Second soil evaluator, wider survey, 2026-12-05.",
    septicAgain,
  );
  for (const n of needs.filter((x) => x.id !== "well" && x.id !== "septic")) {
    const doc = docFile(`${n.id}.txt`, `Survey of ${n.label}.`);
    await measureOne(
      measure,
      n.id,
      past(n.id),
      `Survey of ${n.label.toLowerCase()}, 2026-12-05.`,
      doc,
    );
  }
  await ada.page.reload();
  const verdicts = await ada.page
    .locator("tr[data-need]")
    .evaluateAll((trs) => trs.map((tr) => tr.getAttribute("data-verdict")));
  check(
    verdicts.every((v) => v === "meets") &&
      (await ada.page.locator('[data-finding="septic"]').count()) === 2,
    "measured again, every threshold has room, and both septic surveys stay in the history",
  );

  // The written checks: one typed fingerprint, one problem, then clear.
  const writeOne = async (
    item: string,
    outcome: "clear" | "problem",
    note: string,
    typed?: string,
  ) => {
    await hydrated(written.getByRole("button", { name: "Record the check" }));
    await written.getByLabel("Which check").selectOption(item);
    await written.locator(`input[name=outcome][value=${outcome}]`).check();
    await written.getByLabel("What it says, and who wrote it when").fill(note);
    if (typed) await written.getByLabel("Or its SHA-256, if you took it yourself").fill(typed);
    else {
      const doc = docFile(`${item}-${outcome}.txt`, `${item}: ${note}`);
      await written.getByLabel("The letter, study or report").setInputFiles(doc.path);
      await written.locator(`[data-fingerprint="${doc.sha}"]`).waitFor({ timeout: 60_000 });
    }
    return send(written, "Record the check");
  };
  const typedSha = sha256("the notary's title study, taken with sha256sum");
  check(
    (await writeOne(
      "title",
      "clear",
      "Title study by the circle's notary, clean, 2026-12-05.",
      typedSha,
    )) === "Recorded: the title, clear." &&
      (
        await one<{ evidence_sha256: string }>(
          "select evidence_sha256 from asylon.parcel_findings where item = 'title'",
        )
      ).evidence_sha256 === typedSha,
    "a written check takes a fingerprint the member typed",
  );
  for (const item of ["water", "soil", "rules", "category"])
    await writeOne(item, "clear", `The ${item} check, in writing, 2026-12-05.`);
  check(
    (
      await writeOne("supply", "problem", "The lawyer reads that the village needs a permit first.")
    ).includes("a problem to weigh"),
    "a lawyer's reading that finds a problem is recorded as one",
  );
  await ada.page.reload();
  check(
    (await ada.page.locator("[data-ready]").getAttribute("data-ready")) === "false" &&
      (await ada.page.locator('[data-check="supply"]').getAttribute("data-outcome")) === "problem",
    "with a problem in writing, the farm is not ready",
  );
  await writeOne("supply", "clear", "The permit is granted on application, the lawyer confirms.");
  await ada.page.reload();
  check(
    (await ada.page.locator("[data-ready]").getAttribute("data-ready")) === "true" &&
      (await ada.page.locator('[data-ready] a[href="/members/decisions#propose"]').count()) === 1,
    "every threshold met and every written check clear: the page sends the circle to propose an offer",
  );

  // Bo loses standing with the page open: the server refuses what the form still offers.
  await bo.page.goto(`/members/parcels/${target}`);
  const boForm = bo.page.locator("#written form");
  await hydrated(boForm.getByRole("button", { name: "Record the check" }));
  await db.query("update asylon.members set stage = 'candidate' where id = $1", [bo.id]);
  await boForm.getByLabel("Which check").selectOption("water");
  await boForm.locator("input[name=outcome][value=clear]").check();
  await boForm
    .getByLabel("What it says, and who wrote it when")
    .fill("A second water test, clear.");
  await boForm.getByLabel("Or its SHA-256, if you took it yourself").fill("d".repeat(64));
  const findingsNow = await count("select 1 from asylon.parcel_findings");
  check(
    (await send(boForm, "Record the check")).includes("The founding circle keeps these checks") &&
      (await count("select 1 from asylon.parcel_findings")) === findingsNow,
    "a member no longer at founding is refused by the server, though the form was still open",
  );
  await db.query("update asylon.members set stage = 'founding' where id = $1", [bo.id]);
  const boMsg = await (async () => {
    await bo.page.reload();
    await hydrated(boForm.getByRole("button", { name: "Record the check" }));
    await boForm.getByLabel("Which check").selectOption("water");
    await boForm.locator("input[name=outcome][value=clear]").check();
    await boForm
      .getByLabel("What it says, and who wrote it when")
      .fill("A second water test, clear.");
    await boForm.getByLabel("Or its SHA-256, if you took it yourself").fill("d".repeat(64));
    return send(boForm, "Record the check");
  })();
  check(
    boMsg === "Recorded: the water, clear.",
    "back at founding, Bo records a second water test",
  );

  // A candidate sees none of it.
  const edFarm = (await asMember(ed, `/members/parcels/${target}`)).body;
  check(
    edFarm.includes("data-standing") &&
      !edFarm.includes("Ada Test") &&
      !edFarm.includes("data-need") &&
      !edFarm.includes(pump.sha) &&
      !edFarm.includes("permit"),
    "a candidate who opens the farm's page sees who keeps the checks and none of them",
  );

  // The shortlist holds three at most; a dropped farm keeps its findings.
  for (const [who, id] of [
    [ada, runnerUp],
    [founder, third],
  ] as const) {
    await who.page.goto("/members/parcels");
    const f = who.page.locator("#shortlist-add form");
    await hydrated(f.getByRole("button", { name: "Put it on the shortlist" }));
    await f.getByLabel("The farm").selectOption(id);
    await f.getByLabel("Why the circle should check it").fill("To compare against the target.");
    await f.getByRole("button", { name: "Put it on the shortlist" }).click();
    await who.page.waitForURL(new RegExp(`/members/parcels/${id}$`), { timeout: 240_000 });
  }
  await bo.page.goto("/members/parcels");
  check(
    (await bo.page.locator("[data-full]").count()) === 1 &&
      (await bo.page.locator("#shortlist-add select").count()) === 0 &&
      (await count("select 1 from asylon.parcel_shortlist where dropped_at is null")) === 3,
    "with three farms on it, the shortlist takes no more",
  );
  await ada.page.goto(`/members/parcels/${runnerUp}`);
  const ruDoc = docFile("runner-up-well.txt", "Pumping test on the runner up.");
  await measureOne(
    ada.page.locator("#measure form"),
    "well",
    "1",
    "A dry well, 2026-12-05.",
    ruDoc,
  );
  const drop = ada.page.locator("#drop form");
  await hydrated(drop.getByRole("button", { name: "Drop it" }));
  await drop.getByLabel("Why the circle drops it").fill("Its only well is dry in summer.");
  check(
    (await send(drop, "Drop it")).includes("Tick the box"),
    "dropping a farm needs the box ticked",
  );
  await drop.getByLabel("Why the circle drops it").fill("Its only well is dry in summer.");
  await drop.getByRole("checkbox").check();
  await drop.getByRole("button", { name: "Drop it" }).click();
  await ada.page
    .locator("p.label", { hasText: "Dropped from the shortlist" })
    .waitFor({ timeout: 240_000 });
  check(
    (
      await one<{ dropped_by: string }>(
        "select dropped_by from asylon.parcel_shortlist where parcel = $1 and dropped_at is not null",
        [runnerUp],
      )
    )?.dropped_by === ada.id,
    `Ada drops the runner up, ${nameOf(runnerUp)}, and its page says so`,
  );
  check(
    textOf(await ada.page.content()).includes("Dropped from the shortlist") &&
      (await ada.page.locator("#measure, #written, #drop").count()) === 0 &&
      (await ada.page.locator('[data-finding="well"]').count()) === 1,
    "the dropped farm's page keeps its finding and offers no forms",
  );
  await ada.page.goto("/members/parcels");
  check(
    (await ada.page.locator("[data-dropped]").getAttribute("data-dropped")) === "1" &&
      textOf(await ada.page.content()).includes("Its only well is dry in summer.") &&
      (await ada.page.locator("#shortlist-add select").count()) === 1 &&
      (await ada.page.locator(`[data-parcel="${target}"] [data-ready="true"]`).count()) === 1,
    "the list shows the dropped farm with its reason, room for one more, and the target ready",
  );

  // Nothing public shows any of it.
  const publicParcel = await fetch(`${ORIGIN}/location/parcel`).then((r) => r.text());
  check(
    !publicParcel.includes("Ada Test") &&
      !publicParcel.includes(pump.sha) &&
      !publicParcel.includes("permit is granted"),
    "the public parcel checklist names no member, fingerprint or finding",
  );

  // Exports.
  const exported = (await (await ada.ctx.request.get("/members/account/export")).json()) as {
    parcel_checks: {
      shortlisted: { parcel: string }[];
      dropped: { parcel: string }[];
      findings: { item: string }[];
    };
  };
  check(
    exported.parcel_checks.shortlisted.map((s) => s.parcel).join() === `${target},${runnerUp}` &&
      exported.parcel_checks.dropped.map((s) => s.parcel).join() === runnerUp &&
      exported.parcel_checks.findings.length === needs.length + 1 + 7 + 1,
    "Ada's export holds the farms they shortlisted and dropped and every finding they recorded",
  );

  await look(ada.ctx, "/members/parcels", "parcels-list");
  await look(ada.ctx, `/members/parcels/${target}`, "parcels-farm");

  // A member who leaves: their findings stay, unlinked.
  await bo.page.goto("/members/account");
  await bo.page.getByLabel("Type your email address to confirm").fill(bo.email);
  await bo.page.getByRole("button", { name: "Delete my account" }).click();
  await bo.page.waitForURL(/\/\?goodbye=1$/);
  const boWater = await one<{ recorded_by: string | null }>(
    "select recorded_by from asylon.parcel_findings where evidence_sha256 = $1",
    ["d".repeat(64)],
  );
  await ada.page.goto(`/members/parcels/${target}`);
  check(
    boWater &&
      boWater.recorded_by === null &&
      !textOf(await ada.page.content()).includes("Bo Test"),
    "Bo deletes their account: their water test stays, with no link to them",
  );
} finally {
  await browser.close();
  // Everything this run made: the findings and the shortlist (the run starts only on a database
  // with none), the ledger entries not yet sealed, the audit rows, and the test members.
  const gone = await db.query("delete from asylon.parcel_findings");
  await db.query("delete from asylon.parcel_shortlist");
  const entries = await db.query(
    "delete from asylon.ledger_entries where seq > $1 and batch_id is null and kind = 'parcel'",
    [startSeq],
  );
  await db.query("delete from asylon.audit_log where action like 'parcel.%'");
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
    `removed ${gone.rowCount} findings, ${entries.rowCount} ledger entries, ${left.length} test members; ${await count("select 1 from asylon.parcel_shortlist")} shortlistings left`,
  );
  await db.end();
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exit(1);
}
console.log(`\nall ${step} checks passed; shots in ${SHOTS}`);
