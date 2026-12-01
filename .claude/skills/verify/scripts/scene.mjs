// Prove a 3D scene renders: open a page in headless Chromium on SwiftShader, wait for the scene's
// ready class, screenshot it, and report page errors. Optionally click a button by its text first,
// or choose an option in a <select> (`--select '#region=nz-west-coast'`) and wait for the scene to
// be ready again.
//
//   node .claude/skills/verify/scripts/scene.mjs URL SELECTOR OUT.png [light|dark] [WIDTHxHEIGHT] [--click TEXT] [--select CSS=VALUE]
//
// Exit 0 and "ready" when the selector appeared and no page error was thrown.
import { chromium } from "playwright-core";
import { withoutHotReload } from "../../../../tools/lib/chromium.ts";

const args = process.argv.slice(2);
const click = args.includes("--click") ? args.splice(args.indexOf("--click"), 2)[1] : null;
const choose = args.includes("--select") ? args.splice(args.indexOf("--select"), 2)[1] : null;
const [url, selector, out, scheme = "light", size = "1440x900"] = args;
if (!url || !selector || !out) {
  console.error("usage: scene.mjs URL SELECTOR OUT.png [light|dark] [WxH] [--click TEXT]");
  process.exit(2);
}
const [width, height] = size.split("x").map(Number);
const t0 = Date.now();
const log = (m) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s ${m}`);
const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-watchdog"],
});
const page = await (await withoutHotReload(await browser.newContext({ viewport: { width, height }, colorScheme: scheme }))).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(url, { waitUntil: "load" });
log("load");
const ready = await page
  .waitForSelector(selector, { timeout: 90_000 })
  .then(() => true)
  .catch(() => false);
log(ready ? "ready" : `never ready: ${selector}`);
if (click) {
  await page.click(`button:has-text(${JSON.stringify(click)})`);
  await page.waitForTimeout(2500);
  log(`clicked ${click}`);
}
let again = true;
if (choose) {
  const at = choose.lastIndexOf("=");
  await page.selectOption(choose.slice(0, at), choose.slice(at + 1));
  // The scene drops its ready class while the new ground loads, then sets it again.
  await page.waitForTimeout(500);
  again = await page
    .waitForSelector(selector, { timeout: 90_000 })
    .then(() => true)
    .catch(() => false);
  log(again ? `selected ${choose}, ready again` : `selected ${choose}, never ready again`);
}
await page.waitForTimeout(1500);
await page.screenshot({ path: out });
log(`shot ${out}`);
if (errors.length) log(`page errors: ${errors.join(" | ")}`);
await browser.close();
process.exit(ready && again && !errors.length ? 0 : 1);
