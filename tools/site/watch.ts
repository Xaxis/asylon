// Drives /treasury/watch in Chromium against a running server (no database needed):
//
//   ORIGIN=http://localhost:4651 ~/.claude/claude-core/bin/heavy node tools/site/watch.ts
//
// The page's requests to Mutinynet's explorer are first answered by Playwright routes, a fake chain
// whose tip the run moves, so each stage a coin can reach is shown on demand: no refresh due, due,
// missed, and the lock open. It checks the refusals (a private key, a mainnet key, an unreadable
// descriptor), the address scan's gap rule, a contract the lab built in this browser with its real
// timelocks named, and the page's connect policy. Then it watches a fresh descriptor once against
// the live Mutinynet explorer, read only. Photographs the page at phone and desk widths, checked
// with axe, for sideways scroll, and for blocks touching the edge.
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { chromium, type Page, type Route } from "playwright-core";
import { build } from "../../site/lib/lab/contract.ts";
import { addressAt, GAP, marks } from "../../site/lib/watch.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";
import { touchingEdges } from "../lib/gutter.ts";

const siteRequire = createRequire(resolve(import.meta.dirname, "../../site/package.json"));
const { BIP32, networks } = siteRequire(
  "@bitcoinerlab/descriptors",
) as typeof import("@bitcoinerlab/descriptors");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4651";
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-watch-shots");
const API = "https://mutinynet.com/api";
mkdirSync(SHOTS, { recursive: true });

let step = 0;
function check(cond: unknown, what: string): asserts cond {
  if (!cond) throw new Error(`FAILED: ${what}`);
  console.log(`ok ${++step} ${what}`);
}

const ROOT = resolve(import.meta.dirname, "../..");
const contracts = JSON.parse(readFileSync(join(ROOT, "data/contracts.json"), "utf8")) as {
  id: string;
  name: string;
  onchain: { miniscript?: string };
  refresh?: { every_days: number; alert_days: number[]; older: number };
}[];
const treasury = contracts.find((c) => c.id === "treasury");
if (!treasury?.refresh || !treasury.onchain.miniscript) throw new Error("no treasury refresh rule");
const rule = treasury.refresh;

// 1. The page may talk to the test networks' explorers; another public page may not.
const csp = async (path: string) =>
  (await fetch(`${ORIGIN}${path}`)).headers.get("content-security-policy") ?? "";
const watchCsp = await csp("/treasury/watch");
check(
  /connect-src[^;]*https:\/\/mutinynet\.com[^;]*https:\/\/mempool\.space/.test(watchCsp),
  "the watch page may connect to mutinynet.com and mempool.space",
);
check(!/mutinynet/.test(await csp("/treasury")), "the treasury page may not");

// A descriptor with two test keys, ranged on receive and change chains, and a day's lock.
const tpub = () =>
  BIP32.fromSeed(randomBytes(32), networks.testnet)
    .derivePath("m/48'/1'/0'/2'")
    .neutered()
    .toBase58();
const DESC = `wsh(or_d(pk(${tpub()}/<0;1>/*),and_v(v:pkh(${tpub()}/<0;1>/*),older(144))))`;
const LOCK = 144;
const m = marks(LOCK, rule);
check(m.length === 4, `the treasury rule fits four marks on a ${LOCK}-block lock`);

/** A fake Esplora chain: its tip, and the coins at some addresses. */
const chain = {
  tip: 1000,
  coins: new Map<string, { txid: string; vout: number; value: number; height: number | null }[]>(),
};
const asked: string[] = [];
async function fake(route: Route) {
  const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
  asked.push(path);
  if (path === "/blocks/tip/height") return route.fulfill({ body: String(chain.tip) });
  const [, , address, what] = path.split("/");
  const coins = chain.coins.get(address ?? "") ?? [];
  if (what === "utxo")
    return route.fulfill({
      json: coins.map((c) => ({
        txid: c.txid,
        vout: c.vout,
        value: c.value,
        status:
          c.height === null ? { confirmed: false } : { confirmed: true, block_height: c.height },
      })),
    });
  return route.fulfill({
    json: { chain_stats: { tx_count: coins.length ? 1 : 0 }, mempool_stats: { tx_count: 0 } },
  });
}
chain.coins.set(addressAt(DESC, 0, 0), [
  { txid: "a".repeat(64), vout: 0, value: 5000, height: 1000 },
]);
chain.coins.set(addressAt(DESC, 0, 2), [
  { txid: "b".repeat(64), vout: 1, value: 700, height: null },
]);
chain.coins.set(addressAt(DESC, 1, 1), [
  { txid: "c".repeat(64), vout: 0, value: 2000, height: 990 },
]);

const browser = await chromium.launch({ args: CHROMIUM_ARGS });
const errors: string[] = [];
const watch = (page: Page) => {
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
};

async function layout(page: Page, name: string) {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(300);
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    check(sideways <= 0, `${name} at ${width}px: no sideways scroll (${sideways})`);
    const edges = await page.evaluate(touchingEdges);
    check(
      edges.length === 0,
      `${name} at ${width}px: no block touches the edge ${edges.join(", ")}`,
    );
    const bad = (await axeViolations(page)).filter(fails);
    check(bad.length === 0, `${name} at ${width}px: axe clean ${bad.map((v) => v.id).join(", ")}`);
    await page.screenshot({ path: join(SHOTS, `${name}-${width}.png`), fullPage: true });
  }
}

try {
  // 2. A fresh browser: nothing built in the lab, so the paste is chosen.
  const ctx = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  await ctx.route(`${API}/**`, fake);
  const page = await ctx.newPage();
  watch(page);
  await page.goto("/treasury/watch");
  const button = page.getByRole("button", { name: "Watch it" });
  await hydrated(button);
  check(
    await page.getByLabel("One you paste").isChecked(),
    "with nothing built, the paste is chosen",
  );
  check(
    await page.getByLabel("A contract you built in the lab").isDisabled(),
    "the lab choice is disabled",
  );
  check(
    await page.getByText("No contract built in this browser yet").isVisible(),
    "the page says how to build one",
  );

  // 3. Refusals, each before anything is asked of the network.
  const box = page.getByLabel("Descriptor, with public keys only");
  // Next.js keeps a role="alert" route announcer of its own, so the page's error is found by class.
  const alert = page.locator("[data-watch-page] .lab-error");
  const tprv = BIP32.fromSeed(randomBytes(32), networks.testnet).toBase58();
  await box.fill(`wpkh(${tprv}/0/*)`);
  await button.click();
  check(/private key/.test((await alert.textContent()) ?? ""), "a private key is refused");
  const xpub = BIP32.fromSeed(randomBytes(32), networks.bitcoin).neutered().toBase58();
  await box.fill(`wpkh(${xpub}/0/*)`);
  await button.click();
  check(/mainnet/.test((await alert.textContent()) ?? ""), "a mainnet key is refused");
  await box.fill("wsh(this_is_not_a_descriptor)");
  await button.click();
  check(
    /could not read that descriptor/.test((await alert.textContent()) ?? ""),
    "an unreadable one is refused",
  );
  check(asked.length === 0, "nothing was asked of the network for a refused descriptor");

  // 4. The fake chain at block 1000: the oldest coin, at block 990, has 11 confirmations.
  await box.fill(`${DESC}#00000000`);
  await button.click();
  const status = page.locator(".watch-status");
  await status.waitFor();
  const scanned = 3 + GAP + 2 + GAP;
  check(
    (await page.locator("[data-watch]").textContent())?.includes(
      `${scanned} addresses on Mutinynet, at block 1,000`,
    ),
    `the scan read ${scanned} addresses: each chain until ${GAP} in a row were unused`,
  );
  check((await page.locator("[data-balance]").textContent()) === "7,000", "7,000 sats in blocks");
  check(await page.getByText("700", { exact: true }).isVisible(), "700 sats waiting for a block");
  const rows = page.locator(".watch-coins tbody tr");
  check((await rows.count()) === 3, "three coins listed");
  check((await rows.nth(0).textContent())?.includes("block 990"), "the oldest coin comes first");
  check((await rows.nth(2).textContent())?.includes("not yet"), "the unmined coin comes last");
  check(
    (await page.locator(".watch-receive code").textContent()) === addressAt(DESC, 0, 0),
    "the first receive address is the descriptor's own",
  );
  const plannedAt = 990 + (m[0]?.at ?? 0) - 1;
  check(
    (await status.getAttribute("data-stage")) === "fine" &&
      (await status.textContent())?.includes(
        `planned refresh at block ${plannedAt.toLocaleString("en-US")}`,
      ),
    `no refresh due; the planned refresh is at block ${plannedAt}`,
  );
  check(
    (await page
      .getByText(
        /the planned refresh falls 72 blocks after a coin is mined, and the alerts at 96, 120 and 132 blocks/,
      )
      .count()) === 1,
    "the treasury's days are scaled to the 144-block lock",
  );
  await layout(page, "watch-fine");

  // 5. Move the tip: due, each alert, then the lock open.
  const at = async (tip: number) => {
    chain.tip = tip;
    await page.getByRole("button", { name: "Check again" }).click();
    // The tip the page last read, as an attribute: the status line names blocks too.
    await page.locator(`[data-tip="${tip}"]`).waitFor();
    return {
      stage: await status.getAttribute("data-stage"),
      text: (await status.textContent()) ?? "",
    };
  };
  const due = await at(990 + 72 - 1);
  check(
    due.stage === "planned" && due.text.includes("Refresh due"),
    "at 72 confirmations a refresh is due",
  );
  const a1 = await at(990 + 96 - 1);
  check(a1.stage === "alert" && a1.text.includes("alert 1 of 3"), "at 96, the first alert");
  const a3 = await at(990 + 132 - 1);
  check(a3.stage === "alert" && a3.text.includes("alert 3 of 3"), "at 132, the third alert");
  await layout(page, "watch-alert");
  const open = await at(990 + LOCK - 1);
  check(
    open.stage === "open" && open.text.includes("can move one coin now"),
    "at 144 the lock is open on the oldest coin",
  );
  check((await rows.nth(0).textContent())?.includes("Lock open"), "its row says the lock is open");
  check(!(await rows.nth(1).textContent())?.includes("Lock open"), "the younger coin's does not");
  await ctx.close();

  // 6. A contract the lab built in this browser: chosen first, its real timelocks named.
  const lab = build("treasury", treasury.onchain.miniscript, 1000, "signet");
  const labCtx = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  await labCtx.route(`${API}/**`, fake);
  await labCtx.addInitScript(
    (store) => localStorage.setItem("asylon-lab-v1", store),
    JSON.stringify({
      chain: "mutinynet",
      built: { "mutinynet:treasury": { ...lab, chain: "mutinynet" } },
    }),
  );
  const labPage = await labCtx.newPage();
  watch(labPage);
  await labPage.goto("/treasury/watch");
  await hydrated(labPage.getByRole("button", { name: "Watch it" }));
  check(
    await labPage.getByLabel("A contract you built in the lab").isChecked(),
    "a built contract is chosen first",
  );
  check(
    (await labPage.locator("[data-watch-page] select option").first().textContent())?.includes(
      `${treasury.name}, on Mutinynet`,
    ),
    "it is named as the lab names it",
  );
  await labPage.getByRole("button", { name: "Watch it" }).click();
  await labPage.locator(".watch-status").waitFor();
  check(
    (await labPage.locator(".watch-receive code").textContent()) === lab.address,
    "the lab contract's own address is watched",
  );
  check(
    await labPage
      .getByText(
        `in the real contract, ${rule.older.toLocaleString("en-US")} blocks (about ${Math.round(rule.older / 144)} days)`,
      )
      .isVisible(),
    "its short test lock is shown beside the real one",
  );
  check(
    await labPage.getByText("the lock is too short to fit the alerts").isVisible(),
    "a two-block lock fits the planned refresh only",
  );
  await labCtx.close();

  // 7. The two pages share the lab's store: a contract built in the lab, on the live Mutinynet tip,
  // survives a reload of the lab and is the one the watch page offers and watches.
  const tripCtx = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  const trip = await tripCtx.newPage();
  watch(trip);
  await trip.goto("/treasury/lab");
  const make = trip.getByRole("button", { name: "Make keys and build the contract" });
  await make.waitFor({ timeout: 60_000 });
  await make.click();
  const built = (await trip.locator(".lab-address code").textContent()) ?? "";
  check(/^tb1q[0-9a-z]{58}$/.test(built), `the lab built a contract at ${built}`);
  await trip.reload();
  await trip.locator(".lab-address code").waitFor({ timeout: 60_000 });
  check(
    (await trip.locator(".lab-address code").textContent()) === built,
    "a reload of the lab restores it",
  );
  await trip.goto("/treasury/watch");
  await hydrated(trip.getByRole("button", { name: "Watch it" }));
  check(
    await trip.getByLabel("A contract you built in the lab").isChecked(),
    "the watch page offers it",
  );
  await trip.getByRole("button", { name: "Watch it" }).click();
  await trip.locator(".watch-status").waitFor({ timeout: 60_000 });
  check(
    (await trip.locator(".watch-receive code").textContent()) === built,
    "and watches that address",
  );
  await tripCtx.close();

  // 8. The live Mutinynet explorer, read only: a fresh descriptor holds nothing.
  const tip = Number(await (await fetch(`${API}/blocks/tip/height`)).text());
  const liveCtx = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  const live = await liveCtx.newPage();
  watch(live);
  await live.goto("/treasury/watch");
  await hydrated(live.getByRole("button", { name: "Watch it" }));
  const fresh = `wpkh(${tpub()}/<0;1>/*)`;
  await live.getByLabel("Descriptor, with public keys only").fill(fresh);
  await live.getByRole("button", { name: "Watch it" }).click();
  await live.locator(".watch-status").waitFor({ timeout: 60_000 });
  const said = (await live.locator("[data-watch]").textContent()) ?? "";
  const shown = Number(/at block ([\d,]+)/.exec(said)?.[1]?.replace(/,/g, ""));
  check(
    shown >= tip && shown <= tip + 5,
    `live: Mutinynet's tip, block ${shown} (node saw ${tip})`,
  );
  check(
    said.includes(`${2 * GAP} addresses`),
    `live: ${2 * GAP} unused addresses read, ${GAP} on each chain`,
  );
  check(
    (await live.locator(".watch-status").textContent())?.includes("No coins yet"),
    "live: no coins yet",
  );
  await liveCtx.close();

  check(errors.length === 0, `no console errors or blocked requests ${errors.join(" | ")}`);
  console.log(`all ${step} checks passed; shots in ${SHOTS}`);
} finally {
  await browser.close();
}
