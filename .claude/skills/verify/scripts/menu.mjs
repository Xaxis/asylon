// Drives the phone menu at 390 px: open it, tap a link, confirm it closed and the section is
// marked; then the desktop nav at 1440 marks a section from a child page, and Join is a button;
// every header control answers a 44 px touch. Exit 0 when every line is "ok".
//
//   node .claude/skills/verify/scripts/menu.mjs [BASE_URL] [OUT_PREFIX]
import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://localhost:4610";
const out = process.argv[3] ?? "/tmp/asylon-menu";
const browser = await chromium.launch({ headless: true, args: ["--use-angle=swiftshader", "--disable-gpu-watchdog"] });
const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) fails.push(what);
};
try {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await phone.goto(`${base}/`, { waitUntil: "networkidle", timeout: 180000 });
  await phone.click("details.menu-toggle summary");
  check(await phone.$eval("details.menu-toggle", (d) => d.open), "menu opens on tap");
  await phone.screenshot({ path: `${out}-open-390.png` });
  await phone.click('.menu-panel a[href="/threats"]');
  await phone.waitForURL(`${base}/threats`, { timeout: 180000 });
  await phone.waitForTimeout(800);
  check(!(await phone.$eval("details.menu-toggle", (d) => d.open)), "menu closed after navigating to /threats");
  await phone.screenshot({ path: `${out}-after-nav-390.png` });
  await phone.click("details.menu-toggle summary");
  const cur = await phone.$$eval(".menu-panel a[aria-current]", (as) => as.map((a) => `${a.textContent}=${a.getAttribute("aria-current")}`));
  check(cur.join() === "Threats=page", `menu marks the page: ${cur.join()}`);
  await phone.keyboard.press("Escape");
  check(!(await phone.$eval("details.menu-toggle", (d) => d.open)), "Escape closes the menu");
  // Choosing the page already open still closes the menu.
  await phone.click("details.menu-toggle summary");
  await phone.click('.menu-panel a[href="/threats"]');
  await phone.waitForTimeout(500);
  check(!(await phone.$eval("details.menu-toggle", (d) => d.open)), "choosing the open page closes the menu");
  // Back and forward close it too.
  await phone.click("details.menu-toggle summary");
  await phone.goBack();
  await phone.waitForURL(`${base}/`, { timeout: 180000 });
  await phone.waitForTimeout(500);
  check(!(await phone.$eval("details.menu-toggle", (d) => d.open)), "back closes the menu");

  const wide = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await wide.goto(`${base}/threats/ai-misaligned-superintelligence`, { waitUntil: "networkidle", timeout: 180000 });
  const wcur = await wide.$$eval(".nav a[aria-current]", (as) => as.map((a) => `${a.textContent}=${a.getAttribute("aria-current")}`));
  check(wcur.join() === "Threats=true", `desktop nav marks the section from a child page: ${wcur.join()}`);
  const border = await wide.$eval(".nav a[aria-current]", (a) => getComputedStyle(a).borderBottomColor);
  check(border !== "rgba(0, 0, 0, 0)", `the current section is underlined (${border})`);
  const join = await wide.$eval(".header-join", (a) => ({ vis: getComputedStyle(a).display, href: a.getAttribute("href"), h: a.getBoundingClientRect().height }));
  check(join.vis !== "none" && join.href === "/join", `Join shows as a button on desktop (${JSON.stringify(join)})`);
  await wide.screenshot({ path: `${out}-header-1440.png`, clip: { x: 0, y: 0, width: 1440, height: 70 } });
  await wide.goto(`${base}/join`, { waitUntil: "networkidle", timeout: 180000 });
  check((await wide.$eval(".header-join", (a) => a.getAttribute("aria-current"))) === "page", "Join is marked on /join");
  await wide.setViewportSize({ width: 1100, height: 600 });
  await wide.screenshot({ path: `${out}-header-1100.png`, clip: { x: 0, y: 0, width: 1100, height: 70 } });
  await wide.setViewportSize({ width: 820, height: 600 });
  await wide.screenshot({ path: `${out}-header-820.png`, clip: { x: 0, y: 0, width: 820, height: 70 } });
  // Touch targets in the phone header.
  const targets = await phone.$$eval(".header-tools > .btn, .header-tools .icon-btn", (els) =>
    els.filter((e) => getComputedStyle(e).display !== "none").map((e) => {
      const r = e.getBoundingClientRect();
      const a = getComputedStyle(e, "::after");
      return { cls: e.className, w: r.width - parseFloat(a.left) - parseFloat(a.right), h: r.height - parseFloat(a.top) - parseFloat(a.bottom) };
    }),
  );
  for (const t of targets) check(t.w >= 44 && t.h >= 44, `touch target ${t.cls} ${t.w.toFixed(0)}x${t.h.toFixed(0)}`);
} finally {
  await browser.close();
}
process.exit(fails.length ? 1 : 0);
