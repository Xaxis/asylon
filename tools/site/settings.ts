// Drives the founder's settings end to end in a real browser and proves the public pages follow
// them, then puts everything back. Sign-in happens on a dev server whose mail goes to MAIL_DIR
// (SIGNIN, default ORIGIN), with ADMIN_EMAIL=test-admin@example.com; everything else runs against
// ORIGIN, which may be a production build (`next start`) sharing the same database, to prove that a
// save regenerates the prerendered pages:
//
//   node --env-file=.env tools/site/settings.ts
//   SIGNIN=http://localhost:4631 ORIGIN=http://localhost:4632 node --env-file=.env tools/site/settings.ts
//
// The admin refuses bad values (each refused on the server, nothing written), then saves a ranking,
// a switch to the earlier balanced rule, a pin of the founder's own and a village size. Each save is read back: its version row, its audit
// row and its ledger entry (with no address in it); each public page then says what is set and what
// the research's own rule picks. A plain member and a signed-out visitor are turned away. Then each
// setting goes back to its default and the pages return to the published pick with no notice. The
// admin page is checked with axe at phone and desk widths, light and dark.
//
// The database is the production one until launch. The run refuses to start while any setting is
// in force (those would be the founder's), and deletes every version, ledger entry and test
// account it made.
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core";
import { SUPABASE_ROOT_CA } from "../../site/server/supabase-ca.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";
import { clearTestLimits } from "../lib/limits.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const pg = createRequire(join(ROOT, "site/package.json"))("pg") as typeof import("pg");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4610";
const SIGNIN = process.env.SIGNIN ?? ORIGIN;
const MAIL_DIR = process.env.MAIL_DIR;
const DATABASE_URL = process.env.DATABASE_URL;
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-settings-shots");
if (!MAIL_DIR || !DATABASE_URL)
  throw new Error("MAIL_DIR and DATABASE_URL must be set (node --env-file=.env).");
mkdirSync(SHOTS, { recursive: true });

// ADMIN_EMAIL on the server. Two runs at once each need their own, since each deletes its admin at
// the end: give the server and the run another test address with ADMIN.
const ADMIN = process.env.ADMIN ?? "test-admin@example.com";
const stamp = Date.now();
const PLAIN = `test-settings-plain-${stamp}@example.com`;
const PAGE = "/members/admin/settings";

const read = <T>(p: string) => JSON.parse(readFileSync(join(ROOT, p), "utf8")) as T;
const sites = read<{
  choice: { primary: string; backups: string[] };
  choices: { balanced: { primary: string; backups: string[] } };
  regions: { id: string; name: string; country: string; rank: number }[];
}>("data/derived/sites.json");
const writeUp = read<{ plan_people: number; regions: { id: string; role: string }[] }>(
  "data/site-choice.json",
);
const grounds = new Set(read<{ regions: string[] }>("site/public/terrain/index.json").regions);
const name = (id: string) => sites.regions.find((r) => r.id === id)?.name ?? id;
const country = (id: string) => sites.regions.find((r) => r.id === id)?.country;
const PUBLISHED = sites.choice.primary;
const BACKUPS = writeUp.regions.filter((r) => r.role === "backup").map((r) => r.id);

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

/** Signs in on SIGNIN; the session cookie then serves ORIGIN too (same host, same database). */
async function signIn(browser: Browser, email: string): Promise<Who> {
  const ctx = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  const page = await ctx.newPage();
  await page.goto(`${SIGNIN}/signin`);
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

interface Posted {
  url: string;
  headers: Record<string, string>;
  body: Buffer | null;
}
const KEEP = ["next-action", "next-router-state-tree", "content-type", "accept", "origin"];

/** Clicks a button in a form; returns the message it produced there and the request it sent. */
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

/** A public page's visible text, fetched as a visitor with no cookie. */
async function publicText(path: string): Promise<{ text: string; cache: string | null }> {
  const res = await fetch(`${ORIGIN}${path}`);
  const html = (await res.text())
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
  return { text: html, cache: res.headers.get("x-nextjs-cache") };
}

/**
 * Reloads a public page until it shows `want` (a prerendered page regenerates on a visit after a
 * save); returns the text and how many loads it took, or fails after a few.
 */
async function until(path: string, want: (t: string) => boolean, what: string) {
  for (let i = 1; i <= 6; i++) {
    const page = await publicText(path);
    if (want(page.text)) {
      ok(`${path}: ${what}${i > 1 ? ` (on load ${i})` : ""}`);
      return page.text;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`FAILED: ${path} never showed: ${what}`);
}

async function svgHash(): Promise<string> {
  const res = await fetch(`${ORIGIN}/terrain/contours.svg`);
  return createHash("sha256")
    .update(Buffer.from(await res.arrayBuffer()))
    .digest("hex");
}

async function look(ctx: BrowserContext, path: string, label: string) {
  for (const scheme of ["light", "dark"] as const) {
    for (const width of [390, 1440]) {
      const page = await ctx.newPage();
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      for (const d of await page.locator("details").all())
        await d.evaluate((e) => e.setAttribute("open", ""));
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (sideways > 0)
        problems.push(`${label} at ${width} ${scheme}: scrolls sideways by ${sideways}px`);
      for (const v of (await axeViolations(page)).filter(fails))
        problems.push(`${label} ${width} ${scheme}: ${v.id} (${v.impact}) ${v.targets.join(", ")}`);
      await page.screenshot({
        path: join(SHOTS, `${label}-${width}-${scheme}.png`),
        fullPage: true,
      });
      await page.close();
    }
  }
}

const versions = async () =>
  (await q<{ n: number }>("select count(*)::int as n from asylon.settings_versions"))[0]?.n ?? 0;

await db.connect();
await clearTestLimits(db, [ADMIN]);
const [{ max: startId } = { max: 0 }] = await q<{ max: number }>(
  "select coalesce(max(id), 0)::int as max from asylon.settings_versions",
);
const [{ max: startSeq } = { max: 0 }] = await q<{ max: number }>(
  "select coalesce(max(seq), 0)::int as max from asylon.ledger_entries",
);
const inForce = await q<{ key: string }>(
  `select key from (select distinct on (key) key, value from asylon.settings_versions
                     order by key, id desc) v where value is not null`,
);
if (inForce.length) {
  console.error(
    `settings in force (${inForce.map((r) => r.key).join(", ")}): these are the founder's; not running.`,
  );
  process.exit(2);
}
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
try {
  // Before: the published pick, no notice, and (on a production build) a prerendered page.
  const before = await publicText("/location");
  check(
    before.text.includes("None is in force") && !before.text.includes("What is set, and why"),
    `/location starts at the published defaults (cache: ${before.cache ?? "none"})`,
  );
  const contoursBefore = await svgHash();

  const admin = await signIn(browser, ADMIN);
  await admin.page.goto(PAGE);
  const sub = admin.page.getByRole("navigation", { name: "Admin" });
  check(
    (await sub.getByRole("link").allTextContents()).includes("Settings"),
    "the admin's navigation lists Settings",
  );
  check(
    (await admin.page.getByText("Nothing is set").count()) === 1,
    "the settings page says nothing is set",
  );
  const form = (key: string) => admin.page.locator(`form[data-setting="${key}"]`);
  const reason = (key: string, text: string) =>
    form(key)
      .getByLabel(/^Reason|^Why/)
      .fill(text);

  // Refused on the server, each leaving the database as it was.
  const n0 = await versions();
  await form("plan.people")
    .getByLabel("People")
    .evaluate((el) => el.removeAttribute("min"));
  await form("plan.people").getByLabel("People").fill("5");
  await reason("plan.people", "A test of a size below the range.");
  check(
    (await send(form("plan.people"), "Save the village size")).text.startsWith(
      "The village is planned for 10 to 100 people",
    ),
    "a village of 5 is refused",
  );
  await form("plan.people").getByLabel("People").fill("40");
  await form("plan.people")
    .locator("input[name=reason]")
    .evaluate((el) => {
      el.removeAttribute("required");
      (el as HTMLInputElement).value = "";
    });
  check(
    (await send(form("plan.people"), "Save the village size")).text.startsWith("Give a reason"),
    "a save without a reason is refused",
  );
  await form("location.ranking")
    .locator("input[name=value]")
    .evaluate((el) => {
      (el as HTMLInputElement).value = JSON.stringify({ balance: 0.9 });
    });
  await reason("location.ranking", "A test of a balance out of range.");
  const tampered = await send(form("location.ranking"), "Save this ranking");
  check(
    tampered.text.includes("at most 0.8"),
    `a protection share of 90% is refused: "${tampered.text}"`,
  );
  check((await versions()) === n0, "nothing was written by the refused saves");
  await admin.page.reload();

  // The ranking: leave the published primary out and weigh protection more. Under the published
  // floors the regions every household can reach are then all in one country, so the rule's pick
  // has no backup from another, and the preview says so before any save; a lower residency floor
  // opens regions in more countries, and the rule names two.
  const rank = form("location.ranking");
  const slider = rank.getByLabel("Protection or practicality");
  await hydrated(slider);
  await slider.fill("0.6");
  check(
    (await rank.getByText("Protection 60%", { exact: true }).count()) === 1,
    "the slider holds the new balance once the page is live",
  );
  await rank.getByText("Regions left out").click();
  await rank.getByLabel(name(PUBLISHED), { exact: true }).check();
  const preview = rank.locator("[data-pick=shown] dd");
  await preview
    .getByText(
      /with no backup: every other region the rule may pick is in a country already chosen/,
    )
    .waitFor();
  check(
    (await rank.locator("[data-problem]").count()) === 0,
    "with the research's primary left out, the preview shows the rule's pick with no backup, and refuses nothing",
  );
  await rank.getByRole("combobox", { name: /^Residency/ }).selectOption("4");
  await preview.getByText(/with backups .+, the rule's next picks from other countries/).waitFor();
  const previewed = ((await preview.locator("strong").textContent()) ?? "").trim();
  check(
    previewed !== "" && previewed !== name(PUBLISHED),
    `the preview shows the rule's pick move to ${previewed}`,
  );
  check(
    (await rank
      .getByText(`A different first choice: ${previewed} instead of ${name(PUBLISHED)}.`)
      .count()) === 1,
    "the preview says how the pick differs from the published one",
  );
  await reason("location.ranking", "Testing the founder's weighting.");
  const saved = await send(rank, "Save this ranking");
  check(/^Saved as version \d+\./.test(saved.text), `the ranking is saved: "${saved.text}"`);
  const rankingPost = saved.post;
  const [rv] = await q<{
    id: number;
    value: Record<string, unknown>;
    set_by: string;
    set_by_role: string;
  }>(
    "select id::int as id, value, set_by, set_by_role from asylon.settings_versions where key = 'location.ranking' order by id desc limit 1",
  );
  check(
    rv?.value.balance === 0.6 &&
      JSON.stringify(rv.value.exclude) === JSON.stringify([PUBLISHED]) &&
      JSON.stringify(rv.value.floors) === JSON.stringify({ residency: 4 }) &&
      rv.set_by === admin.id &&
      rv.set_by_role === "admin",
    `the version row holds exactly what was changed, set by the admin (${JSON.stringify(rv?.value)}, ${rv?.set_by_role}, ${rv?.set_by === admin.id ? "the admin's id" : "another id"})`,
  );
  const [audit] = await q<{ detail: Record<string, unknown> }>(
    "select detail from asylon.audit_log where action = 'admin.setting_saved' and actor = $1 and (detail->>'version')::int = $2",
    [ADMIN, rv.id],
  );
  check(audit?.detail.key === "location.ranking", "the audit log holds the save under the admin");
  const [entry] = await q<{ record: Record<string, unknown>; member_id: string | null }>(
    "select record, member_id from asylon.ledger_entries where kind = 'setting' and ref_id = $1",
    [`location.ranking#${rv.id}`],
  );
  check(
    entry?.record.key === "location.ranking" &&
      entry.record.version === rv.id &&
      typeof entry.record.value_sha256 === "string" &&
      typeof entry.record.reason_sha256 === "string" &&
      entry.member_id === null &&
      !JSON.stringify(entry.record).includes("@"),
    "the ledger entry names the key, the version and fingerprints, and no address",
  );
  const pick = previewed;
  await until(
    "/location",
    (t) =>
      t.includes(
        "Ranked with the founder's weighting: residency at least 4 of 10, not 6; protection 60%, practicality 40%",
      ) &&
      t.includes(`The research's own rule picks ${name(PUBLISHED)}.`) &&
      t.includes(`left out`) &&
      t.includes("Testing the founder's weighting."),
    `says the founder's weighting, the rule's own pick and the reason; the choice is ${pick}`,
  );
  const loc = (await publicText("/location")).text;
  check(
    loc.indexOf(`Chosen · `) >= 0 && loc.includes(pick) && !loc.includes(ADMIN),
    "the choice section shows the new pick, and no address",
  );
  await until(
    "/",
    (t) => t.includes(`First village · ${pick}`) && t.includes("under the founder's weighting"),
    "home names the new pick and says it is ranked with the founder's weighting",
  );
  await until(
    "/summary",
    (t) => t.includes(`${pick}, `) && t.includes("Ranked with the founder's weighting"),
    "the summary follows",
  );
  const pickId = sites.regions.find((r) => r.name === pick)?.id ?? "";
  await until(
    `/location/${PUBLISHED}`,
    (t) => t.includes("The research's choice"),
    "the published primary's page says it is the research's choice",
  );
  await until(
    `/location/${pickId}`,
    (t) => /Chosen/.test(t),
    "the new pick's page is tagged Chosen",
  );
  const contoursRanked = await svgHash();
  if (grounds.has(pickId) && pickId !== PUBLISHED)
    check(contoursRanked !== contoursBefore, "the page-head contours follow the new pick's ground");

  // The earlier balanced rule, from the published ranking otherwise.
  await admin.page.reload();
  const BALANCED = sites.choices.balanced.primary;
  // This button only moves the controls; the form's "Back to the published ranking" saves.
  const resetControls = rank.getByRole("button", {
    name: "Reset these controls to the published ranking",
  });
  await hydrated(resetControls);
  await resetControls.click();
  await rank.getByLabel("Protection and practicality together (the earlier rule)").check();
  await rank
    .locator("[data-pick=shown] strong")
    .getByText(name(BALANCED), { exact: true })
    .waitFor();
  ok(`the preview shows the balanced rule's pick, ${name(BALANCED)}`);
  await reason("location.ranking", "Testing the earlier rule.");
  const balancedSaved = await send(rank, "Save this ranking");
  check(/^Saved as version \d+\./.test(balancedSaved.text), "the switch of rule is saved");
  const [bv] = await q<{ value: Record<string, unknown> }>(
    "select value from asylon.settings_versions where key = 'location.ranking' order by id desc limit 1",
  );
  check(
    JSON.stringify(bv?.value) === JSON.stringify({ rule: "balanced" }),
    "the version holds only the rule",
  );
  await until(
    "/location",
    (t) =>
      t.includes(
        "Ranked with the founder's weighting: protection and practicality counted together, the earlier balanced rule.",
      ) &&
      t.includes("what the earlier balanced rule picks under that weighting") &&
      t.includes(`The research's own rule picks ${name(PUBLISHED)}.`),
    `says the rule is the founder's and shows its pick, ${name(BALANCED)}`,
  );
  await until(
    "/",
    (t) => t.includes(`First village · ${name(BALANCED)}`),
    "home names the balanced rule's pick",
  );

  // The founder's own pin, overriding the ranking: a region with no write-up and no ground, with
  // a backup in its own country (warned, not refused).
  const pinned = sites.regions.find(
    (r) =>
      !grounds.has(r.id) &&
      !writeUp.regions.some((w) => w.id === r.id) &&
      sites.regions.some((o) => o.id !== r.id && o.country === r.country),
  );
  if (!pinned) throw new Error("no region without ground and write-up shares a country");
  const home = sites.regions.find((o) => o.id !== pinned.id && o.country === pinned.country);
  const abroad = BACKUPS.find((b) => country(b) !== pinned.country) ?? sites.choice.backups[0];
  if (!home || !abroad) throw new Error("no backups to pin");
  const pin = form("location.pin");
  await pin.getByLabel("First choice").selectOption(pinned.id);
  await pin.getByLabel("First backup").selectOption(home.id);
  await pin.getByLabel("Second backup").selectOption(abroad);
  check(
    (await pin.getByText(/same country/).count()) === 1,
    "choosing a backup in the primary's country warns before saving",
  );
  const PIN_REASON = "A test pin of the founder's own choice";
  await reason("location.pin", PIN_REASON);
  const pinSaved = (await send(pin, "Choose these regions")).text;
  check(
    /^Saved as version \d+\./.test(pinSaved) && pinSaved.includes("same country"),
    `the pin is saved, with the warning: "${pinSaved}"`,
  );
  await until(
    "/location",
    (t) =>
      t.includes(`Chosen by the founder: ${PIN_REASON}.`) &&
      t.includes(`The research's own rule picks ${name(PUBLISHED)}.`) &&
      t.includes("Its full write-up is not done yet"),
    `says the pin, its reason and the rule's own pick, and shows ${pinned.name} from the model's data`,
  );
  await until(
    "/",
    (t) =>
      t.includes(`First village · ${pinned.name}`) &&
      t.includes("Chosen by the founder, from the") &&
      t.includes(`No ground has been built for the ${pinned.name} yet`),
    "home names the pin and says the 3D village stands on the research's ground",
  );
  await until(
    "/village",
    (t) => t.includes(`has no ground built for the 3D village yet`),
    "the village calculator says why it opens on another region",
  );
  check((await svgHash()) === contoursBefore, "the contours fall back to the research's ground");

  // The village size.
  const ppl = form("plan.people");
  await ppl.getByLabel("People").fill("50");
  await reason("plan.people", "Testing a village of fifty.");
  check(
    /^Saved as version \d+\./.test((await send(ppl, "Save the village size")).text),
    "the village size is saved",
  );
  await until(
    "/",
    (t) =>
      t.includes("The village is drawn to the plan for 50") &&
      t.includes(
        `Planned for 50 people, the founder's choice; the research plans for ${writeUp.plan_people}.`,
      ) &&
      t.includes("To build a village of 50"),
    "home draws and prices the village for 50, and says whose choice it is",
  );
  await until(
    "/summary",
    (t) => t.includes("For the planned village of 50") && t.includes("Planned for 50 people"),
    "the summary's land figure follows",
  );
  await until(
    "/location",
    (t) => t.includes("the land 50 people need here") && t.includes("Testing a village of fifty."),
    "the choice's land figures follow, and /location lists the setting with its reason",
  );

  // The history, as the admin reads it.
  await admin.page.reload();
  const history = admin.page.locator("section[aria-labelledby=history] li[data-version]");
  const shown = await history.allTextContents();
  check(
    shown.length >= 4 &&
      shown.slice(0, 4).every((t) => t.includes("by the founder")) &&
      shown.every((t) => !t.includes("@")),
    "the history lists each version, by the founder, with no address",
  );

  // Others are turned away: a plain member, and a direct POST from their session.
  const plain = await signIn(browser, PLAIN);
  const res = await plain.page.goto(PAGE);
  // A notFound() thrown in a layout is drawn once the browser hydrates, as in admin.ts: on a busy
  // machine that is after the load event.
  const nothing = plain.page.getByRole("heading", { name: "Nothing here" });
  await nothing.waitFor({ timeout: 60_000 }).catch(() => undefined);
  check(
    res?.status() === 404 && (await nothing.count()) === 1,
    "a plain member gets the ordinary 404",
  );
  const n1 = await versions();
  const replay = await plain.ctx.request.post(rankingPost.url, {
    headers: rankingPost.headers,
    data: rankingPost.body ?? undefined,
  });
  check(
    replay.status() === 404 && (await versions()) === n1,
    "a plain member's direct POST of the save is a 404 and writes nothing",
  );
  const anon = await fetch(`${ORIGIN}${PAGE}`, { redirect: "manual" });
  check(
    [303, 307, 308].includes(anon.status) &&
      (anon.headers.get("location") ?? "").includes("/signin"),
    `signed out, ${PAGE} redirects to sign-in like every members page`,
  );

  await look(admin.ctx, PAGE, "admin-settings");
  ok("the settings page photographed and checked with axe at 390 and 1440, light and dark");

  // Back to the defaults, each with a reason.
  await admin.page.reload();
  for (const [key, button] of [
    ["location.pin", "Back to the rule's choice"],
    ["location.ranking", "Back to the published ranking"],
    ["plan.people", `Back to ${writeUp.plan_people} people`],
  ] as const) {
    await reason(key, "The test is over.");
    const text = (await send(form(key), button)).text;
    check(text.startsWith("Back to the published default"), `${key} back to its default`);
  }
  await until(
    "/location",
    (t) => t.includes("None is in force") && !t.includes("What is set, and why"),
    "back to the published pick, with no notice",
  );
  await until(
    "/",
    (t) =>
      t.includes(`First village · ${name(PUBLISHED)}`) &&
      !t.includes("founder's") &&
      t.includes(`The village is drawn to the plan for ${writeUp.plan_people}`),
    "home is back to the published pick and size, with no notice",
  );
  check((await svgHash()) === contoursBefore, "the contours are the research's ground again");

  for (const [who, email] of [
    [plain, PLAIN],
    [admin, ADMIN],
  ] as const) {
    await who.page.goto(`${SIGNIN}/members/account`);
    await who.page.getByLabel("Type your email address to confirm").fill(email);
    await who.page.getByRole("button", { name: "Delete my account" }).click();
    await who.page.waitForURL(/\/\?goodbye=1$/);
  }
  ok("the test accounts deleted");
} finally {
  await browser.close();
  // Every version this run saved, and their ledger entries while no batch holds them, so the
  // database starts again at the published defaults.
  const gone = await db.query("delete from asylon.settings_versions where id > $1", [startId]);
  const entries = await db.query(
    "delete from asylon.ledger_entries where kind = 'setting' and seq > $1 and batch_id is null",
    [startSeq],
  );
  console.log(`removed ${gone.rowCount} settings versions and ${entries.rowCount} ledger entries`);
  // A run that stopped early has not reached the Account pages: erase its test members here, as
  // eraseMember does, so none is left in the database.
  const left = await q<{ id: string }>("select id from asylon.members where email = any($1)", [
    [ADMIN, PLAIN],
  ]);
  for (const { id } of left) {
    await db.query("update asylon.ledger_entries set record = $2, salt = '' where member_id = $1", [
      id,
      JSON.stringify({ erased: true }),
    ]);
    await db.query("delete from asylon.sessions where member_id = $1", [id]);
    await db.query("delete from asylon.members where id = $1", [id]);
  }
  if (left.length) console.log(`erased ${left.length} test member(s) the run left`);
  await db.end();
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nall ${step} checks passed; shots in ${SHOTS}`);
}
