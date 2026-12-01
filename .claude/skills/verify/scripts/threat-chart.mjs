// Drives the /threats chart, light and dark: every threat is a row, placed or marked "No credible
// estimate" (as many as the caption says); hover and keyboard focus each show the figures in a
// tooltip that stays inside the chart, with a focus ring; the top axis sticks under the header; at
// 390 px nothing scrolls sideways, rows are 44 px targets and the table's rows are labelled cards.
// Exit 0 when every line is "ok".
//
//   node .claude/skills/verify/scripts/threat-chart.mjs [BASE_URL] [OUT_PREFIX]
import { chromium } from "playwright-core";
import { withoutHotReload } from "../../../../tools/lib/chromium.ts";

const base = process.argv[2] ?? "http://localhost:4610";
const out = process.argv[3] ?? "/tmp/threat-chart";
const browser = await chromium.launch({ headless: true, args: ["--use-angle=swiftshader", "--disable-gpu-watchdog"] });
const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) fails.push(what);
};
try {
  for (const scheme of ["light", "dark"]) {
    const ctx = await withoutHotReload(await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme, reducedMotion: "reduce" }));
    const page = await ctx.newPage();
    await page.goto(`${base}/threats`, { waitUntil: "networkidle", timeout: 180000 });
    const rows = await page.$$eval(".tc-row", (r) => r.length);
    const dots = await page.$$eval(".tc-dot", (r) => r.length);
    const unknown = await page.$$eval(".tc-unknown", (r) => r.length);
    check(rows === 42, `${scheme}: 42 rows (${rows})`);
    const said = Number((await page.$eval(".tc-caption p", (p) => p.textContent)).match(/(\d+) threats have no estimate/)?.[1]);
    check(dots + unknown === rows && unknown === said, `${scheme}: ${dots} placed, ${unknown} marked no estimate`);
    const fig = await page.$(".tc-figure");
    await fig.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}-1440-${scheme}.png`, fullPage: true });
    // Hover the first row with a dot.
    const first = page.locator(".tc-row:has(.tc-dot)").first();
    await first.scrollIntoViewIfNeeded();
    await first.hover();
    await page.waitForTimeout(200);
    const tip = await page.$eval(".tc-tip", (t) => t.innerText).catch(() => "");
    check(/over the next 25 years/.test(tip) && /Severity \d of 5/.test(tip), `${scheme}: hover shows the tooltip: ${tip.replace(/\n/g, " | ")}`);
    const box = await first.boundingBox();
    await page.screenshot({ path: `${out}-hover-1440-${scheme}.png`, clip: { x: 0, y: Math.max(0, box.y - 120), width: 1440, height: 360 } });
    // A row on the right half puts its tip to the left, inside the chart.
    const tipBox = await page.$eval(".tc-tip", (t) => { const r = t.getBoundingClientRect(); const c = t.closest(".tc").getBoundingClientRect(); return { l: r.left, r: r.right, cl: c.left, cr: c.right }; });
    check(tipBox.l >= tipBox.cl - 1 && tipBox.r <= tipBox.cr + 1, `${scheme}: tooltip stays inside the chart (${Math.round(tipBox.l)}..${Math.round(tipBox.r)} in ${Math.round(tipBox.cl)}..${Math.round(tipBox.cr)})`);
    await page.mouse.move(5, 5);
    // Keyboard: focus reaches a row and shows its tip, with a visible focus ring.
    await page.locator(".tc-row").nth(3).focus();
    await page.waitForTimeout(200);
    const focused = await page.evaluate(() => document.activeElement?.className ?? "");
    const ftip = await page.$eval(".tc-row:focus .tc-tip", (t) => t.innerText).catch(() => "");
    const ring = await page.$eval(".tc-row:focus", (a) => getComputedStyle(a).outlineStyle);
    check(focused.includes("tc-row") && ftip.length > 0, `${scheme}: focus shows the tooltip`);
    check(ring !== "none", `${scheme}: focus ring ${ring}`);
    const label = await page.$eval(".tc-row:focus", (a) => a.getAttribute("aria-label"));
    check(/over 25 years, severity \d of 5/.test(label ?? ""), `${scheme}: row name for screen readers: ${label}`);
    const fbox = await page.locator(".tc-row:focus").boundingBox();
    await page.screenshot({ path: `${out}-focus-1440-${scheme}.png`, clip: { x: 0, y: Math.max(0, fbox.y - 120), width: 1440, height: 360 } });
    // Sticky axis stays under the header while scrolling the chart.
    await page.locator(".tc-group").nth(4).scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(300);
    const axisTop = await page.$eval(".tc-axis-top", (a) => Math.round(a.getBoundingClientRect().top));
    check(axisTop > 50 && axisTop < 70, `${scheme}: top axis sticks under the header at ${axisTop}px`);
    await page.screenshot({ path: `${out}-sticky-1440-${scheme}.png` });
    // 1000 px: the short tick labels.
    await page.setViewportSize({ width: 1000, height: 900 });
    await fig.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}-1000-${scheme}.png` });
    await ctx.close();

    const phoneCtx = await withoutHotReload(await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, reducedMotion: "reduce", hasTouch: true, isMobile: true }));
    const phone = await phoneCtx.newPage();
    await phone.goto(`${base}/threats`, { waitUntil: "networkidle", timeout: 180000 });
    const sw = await phone.evaluate(() => document.documentElement.scrollWidth);
    check(sw <= 390, `${scheme} 390: no sideways scroll (${sw})`);
    await phone.screenshot({ path: `${out}-390-${scheme}.png`, fullPage: true });
    const card = await phone.$eval(".threat-table tbody tr", (tr) => getComputedStyle(tr).display);
    check(card === "grid", `${scheme} 390: table rows are cards (${card})`);
    const before = await phone.$eval(".threat-table td[data-label]", (td) => getComputedStyle(td, "::before").content);
    check(/Chance/.test(before), `${scheme} 390: cells carry their label ${before}`);
    const rowH = await phone.$eval(".tc-row", (r) => r.getBoundingClientRect().height);
    check(rowH >= 44, `${scheme} 390: chart row is a ${Math.round(rowH)}px target`);
    await phoneCtx.close();
  }
} finally {
  await browser.close();
}
console.log(fails.length ? `FAILED ${fails.length}` : "ALL OK");
process.exit(fails.length ? 1 : 0);
