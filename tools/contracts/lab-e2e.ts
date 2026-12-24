// Drives the contract lab (/treasury/lab) in a real browser, against a private regtest node that
// stands in for Mutinynet: the page's requests to https://mutinynet.com/api are answered from the
// node, so nothing touches a public network and the test controls every block.
//
//   node tools/contracts/lab-e2e.ts --bitcoind /path/to/bitcoind [--url http://localhost:4610] [--out DIR]
//
// Makes keys on the page, funds the address it shows, and spends through the page as a visitor
// would: the escrow's refund tried early (refused), then after its lock (accepted), a 2-of-3 spend,
// a set of keys that satisfies no path; then the operating account's 30-day council path, tried
// early (refused) and after its lock (accepted). Checks axe at both widths and saves screenshots.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { type BrowserContext, chromium, type Page } from "playwright-core";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, withoutHotReload } from "../lib/chromium.ts";
import { type Node, startNode } from "./node.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const bitcoind = arg("--bitcoind") ?? "bitcoind";
const URL_ = arg("--url") ?? "http://localhost:4610";
const OUT = arg("--out") ?? join(process.env.TMPDIR ?? "/tmp", "asylon-lab-shots");
mkdirSync(OUT, { recursive: true });

// The page builds signet (tb1) addresses; regtest spells the same script bcrt1.
const require = createRequire(join(ROOT, "site/package.json"));
const btc = (await import(require.resolve("bitcoinjs-lib"))) as typeof import("bitcoinjs-lib");
const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");
const toRegtest = (a: string) =>
  btc.address.fromOutputScript(
    btc.address.toOutputScript(a, btc.networks.testnet),
    btc.networks.regtest,
  );

let step = 0;
let failed = 0;
const check = (ok: boolean, what: string) => {
  step++;
  if (!ok) failed++;
  console.log(`${ok ? "ok" : "not ok"} ${step} ${what}`);
};

/** Answers the page's explorer requests from the node, as Mutinynet's API would. */
async function serve(ctx: BrowserContext, node: Node) {
  await ctx.route("https://mutinynet.com/api/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, "");
    const reply = (status: number, body: string, type = "text/plain") =>
      route.fulfill({
        status,
        body,
        headers: { "access-control-allow-origin": "*", "content-type": type },
      });
    try {
      if (path === "/blocks/tip/height")
        return reply(200, String(await node.rpc<number>("getblockcount")));
      const addr = path.match(/^\/address\/([^/]+)\/utxo$/)?.[1];
      if (addr) {
        const spk = hex(btc.address.toOutputScript(addr, btc.networks.testnet));
        const scan = await node.rpc<{
          unspents: { txid: string; vout: number; amount: number; height: number }[];
        }>("scantxoutset", ["start", [`raw(${spk})`]]);
        // The confirmed set only: a coin spent in the mempool stays listed until a block, like an
        // explorer that has not caught up, so the page must not offer a coin it has just spent.
        const list = scan.unspents.map((u) => ({
          txid: u.txid,
          vout: u.vout,
          value: Math.round(u.amount * 1e8),
          status: { confirmed: true, block_height: u.height },
        }));
        return reply(200, JSON.stringify(list), "application/json");
      }
      const tx = path.match(/^\/tx\/([0-9a-f]{64})\/hex$/)?.[1];
      if (tx) return reply(200, await node.rpc<string>("getrawtransaction", [tx]));
      if (path === "/tx" && req.method() === "POST") {
        try {
          return reply(200, await node.rpc<string>("sendrawtransaction", [req.postData() ?? ""]));
        } catch (e) {
          const message = (e as Error).message.replace(/^sendrawtransaction: /, "");
          return reply(400, `sendrawtransaction RPC error: {"code":-26,"message":"${message}"}`);
        }
      }
      return reply(404, "not found");
    } catch (e) {
      return reply(500, String(e));
    }
  });
}

const verdict = (page: Page, text: string) =>
  page.locator(".lab-verdict", { hasText: text }).waitFor({ timeout: 40_000 });
const logLine = (page: Page, cls: "ok" | "refused", text: string | RegExp) =>
  page.locator(`.lab-log li.${cls}`, { hasText: text }).first().waitFor({ timeout: 40_000 });
const chip = (page: Page, name: string) =>
  page.locator(".lab-keys .chip-toggle", { hasText: new RegExp(`^${name}$`) });
async function choose(page: Page, names: string[]) {
  const pressed = page.locator('.lab-keys .chip-toggle[aria-pressed="true"]');
  while ((await pressed.count()) > 0) await pressed.first().click();
  for (const n of names) await chip(page, n).click();
}
async function attempt<T>(what: string, fn: () => Promise<T>): Promise<boolean> {
  try {
    await fn();
    return true;
  } catch (e) {
    console.error(`  ${what}: ${(e as Error).message.split("\n")[0]}`);
    return false;
  }
}

async function open(ctx: BrowserContext, node: Node, id: string) {
  const page = await ctx.newPage();
  await page.goto(`${URL_}/treasury/lab?c=${id}`, { waitUntil: "networkidle" });
  const make = page.getByRole("button", { name: "Make keys and build the contract" });
  await make.waitFor({ timeout: 60_000 });
  await page.waitForFunction(() => {
    const b = [...document.querySelectorAll("button")].find((x) =>
      x.textContent?.includes("Make keys"),
    );
    return b && !(b as HTMLButtonElement).disabled;
  });
  await make.click();
  const address = ((await page.locator(".lab-address code").textContent()) ?? "").trim();
  for (let i = 0; i < 2; i++)
    await node.rpc("sendtoaddress", [toRegtest(address), 0.0002], "miner");
  await node.mine(1);
  return { page, address };
}

const node = await startNode(bitcoind);
const browser = await chromium.launch({ headless: true, args: CHROMIUM_ARGS });
try {
  const ctx = await withoutHotReload(
    await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      colorScheme: "light",
    }),
  );
  await serve(ctx, node);

  // The founding escrow: a refund by date, and any 2 of 3 at once.
  const { page, address } = await open(ctx, node, "founding-escrow");
  check(
    address.startsWith("tb1q") && address.length === 62,
    `the escrow is built at a P2WSH address (${address.slice(0, 14)}...)`,
  );
  check(
    await attempt("coins", () =>
      page.locator(".lab-coin", { hasText: "in block" }).nth(1).waitFor({ timeout: 40_000 }),
    ),
    "the page sees both test coins once they are in a block",
  );
  check(
    await attempt("refund verdict", () => verdict(page, "Opens at block")),
    "the member's refund key alone opens later, and the page says at which block",
  );
  await page.screenshot({ path: join(OUT, "lab-1-funded.png"), fullPage: true });
  await page.getByRole("button", { name: /Try it now/ }).click();
  check(
    await attempt("refused", () => logLine(page, "refused", /has not come yet.*\(non-final/)),
    "spent early, the refund is refused, in plain words and the node's: non-final",
  );
  const opens = Number(
    ((await page.locator(".lab-verdict").textContent()) ?? "")
      .match(/Opens at block ([\d,]+)/)?.[1]
      ?.replace(/,/g, ""),
  );
  while ((await node.rpc<number>("getblockcount")) < opens) await node.mine(1);
  check(
    await attempt("open", () => verdict(page, "Open now")),
    "once the chain reaches that block, the page says the refund is open",
  );
  await page.getByRole("button", { name: /Sign and send/ }).click();
  check(
    await attempt("accepted", () => logLine(page, "ok", "accepted")),
    "the refund is then accepted",
  );
  await node.mine(1);
  await choose(page, ["Member", "Cooperative"]);
  check(
    await attempt("2-of-3", () => verdict(page, "Cooperative + Member")),
    "member and cooperative together match the 2-of-3 path",
  );
  check(
    await attempt("2-of-3 open", () => verdict(page, "Open now")),
    "the 2-of-3 path is open at once",
  );
  await page.getByRole("button", { name: /Sign and send/ }).click();
  check(
    await attempt("2-of-3 accepted", () =>
      page.locator(".lab-log li.ok").nth(1).waitFor({ timeout: 40_000 }),
    ),
    "the 2-of-3 spend is accepted",
  );
  await choose(page, ["Member"]);
  check(
    await attempt("no path", () => verdict(page, "cannot move it on any path")),
    "the member alone, before the date, matches no path",
  );
  await page.screenshot({ path: join(OUT, "lab-2-escrow-spent.png"), fullPage: true });

  // The operating account: any 2 of 3 operators, or 3 of the council after the coin sits 30 days.
  const op = await open(ctx, node, "operating-account");
  check(
    await attempt("op coins", () =>
      op.page.locator(".lab-coin", { hasText: "in block" }).nth(1).waitFor({ timeout: 40_000 }),
    ),
    "the operating account sees its coins",
  );
  await choose(op.page, ["Council 1", "Council 2", "Council 3"]);
  check(
    await attempt("op wait", () => verdict(op.page, "after the coin sits")),
    "three council keys match the path that waits on the coin's age",
  );
  await op.page.getByRole("button", { name: /Try it now/ }).click();
  check(
    await attempt("op refused", () =>
      logLine(op.page, "refused", /lock has not opened yet.*\(non-BIP68-final/),
    ),
    "spent too soon, it is refused, in plain words and the node's: non-BIP68-final",
  );
  for (
    let i = 0;
    i < 6 && !(await op.page.locator(".lab-verdict", { hasText: "Open now" }).count());
    i++
  ) {
    await node.mine(1);
    await op.page.waitForTimeout(11_000);
  }
  check(
    await attempt("op open", () => verdict(op.page, "Open now")),
    "after the coin has sat long enough, the page says the path is open",
  );
  await op.page.getByRole("button", { name: /Sign and send/ }).click();
  check(
    await attempt("op accepted", () => logLine(op.page, "ok", "accepted")),
    "the council spend is then accepted",
  );
  await node.mine(1);

  for (const [p, label] of [
    [page, "escrow"],
    [op.page, "operating account"],
  ] as const) {
    const bad = (await axeViolations(p)).filter(fails);
    check(
      bad.length === 0,
      `axe finds nothing serious on the built ${label} at 1440 (${bad.map((v) => v.id).join(", ") || "clean"})`,
    );
  }
  const phone = await withoutHotReload(
    await browser.newContext({
      viewport: { width: 390, height: 844 },
      colorScheme: "dark",
    }),
  );
  await serve(phone, node);
  const small = await open(phone, node, "treasury");
  await small.page
    .locator(".lab-coin", { hasText: "in block" })
    .first()
    .waitFor({ timeout: 40_000 });
  const wide = await small.page.evaluate(() => document.documentElement.scrollWidth);
  check(wide <= 390, `the built treasury fits a 390 px phone (${wide} px)`);
  const bad = (await axeViolations(small.page)).filter(fails);
  check(
    bad.length === 0,
    `axe finds nothing serious on a phone in dark mode (${bad.map((v) => v.id).join(", ") || "clean"})`,
  );
  await small.page.screenshot({ path: join(OUT, "lab-3-phone-dark.png"), fullPage: true });
} finally {
  await browser.close();
  await node.stop();
}
console.log(
  failed
    ? `\n${failed} of ${step} checks failed; shots in ${OUT}`
    : `\nall ${step} checks passed; shots in ${OUT}`,
);
process.exit(failed ? 1 : 0);
