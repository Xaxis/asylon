// Drives the page furniture: a page's sources fold under their count and open on a citation or a
// shared #ref- link (the /location choice's at the page's end); sources with one short label share
// a pill with a count; /location answers before its ranking, which tags the choice, and lists its
// sections under the head; footer columns start level under their headings; /village shows its totals
// under the controls, 44 px size presets and the tall diagram on a phone; the 404's text starts at
// the page's left edge. Exit 0 when every line is "ok".
//
//   node .claude/skills/verify/scripts/layout.mjs [BASE_URL] [OUT_PREFIX]
import { chromium } from "playwright-core";
import { withoutHotReload } from "../../../../tools/lib/chromium.ts";

const base = process.argv[2] ?? "http://localhost:4610";
const out = process.argv[3] ?? "/tmp/layout";
const browser = await chromium.launch({ headless: true, args: ["--use-angle=swiftshader", "--disable-gpu-watchdog"] });
const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) fails.push(what);
};
try {
  const ctx = await withoutHotReload(await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }));
  const page = await ctx.newPage();
  // 5: /location, the choice's sources at the end, closed, with a count.
  await page.goto(`${base}/location`, { waitUntil: "load", timeout: 300000 });
  const lists = await page.$$eval("details.source-list", (ds) => ds.map((d) => ({ open: d.open, sum: d.querySelector("summary").textContent.trim(), n: d.querySelectorAll("li").length })));
  check(lists.length === 1 && !lists[0].open, `/location has one folded source list: ${JSON.stringify(lists)}`);
  check(new RegExp(`${lists[0]?.n}$`).test(lists[0]?.sum ?? ""), `its summary shows the count ${lists[0]?.n}`);
  const last = await page.$eval("main", (m) => {
    const sections = [...m.querySelectorAll(":scope > section, :scope > * > section")];
    return sections.at(-1)?.querySelector("details.source-list") !== null;
  });
  check(last, "the source list is in the page's last section");
  // The answer before the evidence: the choice comes before the ranking, which marks it where it stands.
  const firsts = await page.$eval("main", (m) => {
    const at = (id) => [...m.querySelectorAll("h2[id]")].findIndex((h) => h.id === id);
    return [at("choice"), at("explore")];
  });
  check(firsts[0] >= 0 && firsts[0] < firsts[1], `/location: the choice (h2 ${firsts[0]}) comes before the ranking (h2 ${firsts[1]})`);
  const tags = await page.$$eval(".rank-table th .tag", (ts) => ts.map((t) => t.textContent.trim()));
  check(tags.filter((t) => t === "Chosen").length === 1 && tags.includes("Backup"), `/location: the ranking tags the chosen region and its backups (${tags.join(", ")})`);
  const contents = await page.$$eval(".page-contents a", (as) => as.map((a) => a.getAttribute("href")));
  check(contents.length >= 5 && contents[0] === "#choice", `/location lists its sections under the head, the choice first (${contents.length})`);
  const choiceHasList = await page.$eval("[aria-labelledby=choice]", (s) => s.querySelector(".source-list") !== null);
  check(!choiceHasList, "no source list in the middle of the choice");
  // Merged pills: a label shows once with its count.
  const pills = await page.$$eval("[aria-labelledby=choice] .cites", (cs) => cs.map((c) => [...c.querySelectorAll(".cite-label")].map((a) => a.childNodes[0].textContent)));
  const dup = pills.some((labels) => new Set(labels).size !== labels.length);
  check(!dup, `no citation label repeats within one sentence (${pills.length} cite groups)`);
  const merged = await page.$$eval(".cite-n", (ns) => ns.map((n) => n.closest("a").textContent));
  check(merged.length > 0, `merged pills: ${merged.slice(0, 3).join(" | ")}`);
  const pill = page.locator(".cite-label:has(.cite-n)").first();
  await pill.scrollIntoViewIfNeeded();
  const pb = await pill.boundingBox();
  await page.screenshot({ path: `${out}-pills-1440.png`, clip: { x: 0, y: Math.max(0, pb.y - 200), width: 1440, height: 400 } });
  // Click a citation: the list opens and its entry is in view and targeted.
  const href = await pill.getAttribute("href");
  await pill.click();
  await page.waitForTimeout(600);
  const opened = await page.$eval("details.source-list", (d) => d.open);
  const target = await page.$eval(href, (li) => { const r = li.getBoundingClientRect(); return { inView: r.top >= 0 && r.bottom <= innerHeight, bg: getComputedStyle(li).backgroundColor }; });
  check(opened && target.inView, `a citation opens the list and shows ${href} (${JSON.stringify(target)})`);
  await page.screenshot({ path: `${out}-opened-1440.png` });
  const cols = await page.$eval("details.source-list ol", (o) => getComputedStyle(o).columnCount);
  check(cols === "2", `two columns at 1440 (${cols})`);
  // A second click on the same citation, after closing the list, opens it again.
  await page.$eval("details.source-list", (d) => { d.open = false; });
  await page.evaluate(() => scrollTo(0, 0));
  await pill.scrollIntoViewIfNeeded();
  await pill.click();
  await page.waitForTimeout(600);
  check(await page.$eval("details.source-list", (d) => d.open), "a second click on the same citation reopens it");
  // A shared link with a #ref- hash opens on load.
  const p2 = await ctx.newPage();
  await p2.goto(`${base}/location${href}`, { waitUntil: "load", timeout: 300000 });
  await p2.waitForTimeout(1200);
  const o2 = await p2.$eval("details.source-list", (d) => d.open);
  const v2 = await p2.$eval(href, (li) => { const r = li.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
  check(o2 && v2, `a shared ${href} link opens the list on load with the entry in view`);
  await p2.close();
  // Keyboard: the summary takes focus and Enter opens it.
  await page.goto(`${base}/decisions`, { waitUntil: "load", timeout: 300000 });
  await page.locator("details.source-list summary").focus();
  await page.keyboard.press("Enter");
  check(await page.$eval("details.source-list", (d) => d.open), "/decisions: Enter on the summary opens the list");
  // 6: footer.
  const f = await page.$$eval(".footer-grid > *", (els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  check(new Set(f).size === 1, `footer columns share a top (${f.join(",")})`);
  const heads = await page.$$eval(".site-footer h2.footer-h", (hs) => hs.map((h) => h.textContent));
  check(heads.join() === "The plan,How it is held,Taking part", `footer headings: ${heads.join(", ")}`);
  const gaps = await page.$$eval(".footer-grid ul", (uls) => uls.map((u) => { const li = [...u.children]; return li.length > 1 ? Math.round(li[1].getBoundingClientRect().top - li[0].getBoundingClientRect().top) : 0; }));
  check(new Set(gaps).size === 1, `every footer list keeps one rhythm (${gaps.join(",")} px)`);
  const footer = await page.$(".site-footer");
  await footer.screenshot({ path: `${out}-footer-1440.png` });
  // 7: /village.
  await page.goto(`${base}/village`, { waitUntil: "load", timeout: 300000 });
  const order = await page.$eval(".calc", (c) => [...c.children].map((e) => e.className.split(" ")[0]).slice(0, 3).join(","));
  check(order === "calc-controls,hero-stats,calc-scene", `controls, then figures, then the scene (${order})`);
  const presets = await page.$$eval(".calc-presets button", (bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return `${b.textContent}:${Math.round(r.width)}x${Math.round(r.height)}:${b.getAttribute("aria-pressed")}`; }));
  check(presets.length === 3 && presets.every((p) => { const [, wh] = p.split(":"); const [w, h] = wh.split("x").map(Number); return w >= 44 && h >= 44; }), `presets ${presets.join(" ")}`);
  await page.click('.calc-presets button:has-text("100")');
  await page.waitForTimeout(400);
  const pressed = await page.$$eval('.calc-presets button[aria-pressed="true"]', (bs) => bs.map((b) => b.textContent));
  const people = await page.$eval(".calc-people", (s) => s.textContent);
  check(pressed.join() === "100" && people === "100", `pressing 100 sets 100 people and marks it (${pressed}, ${people})`);
  const unp = await page.$eval(".calc-unpriced", (d) => Math.round(d.getBoundingClientRect().width));
  const measure = await page.$eval(".calc-unpriced", (d) => parseFloat(getComputedStyle(d).maxWidth));
  check(unp <= measure + 1, `"Not yet priced" capped at the measure (${unp} <= ${measure})`);
  const ctrl = await page.$(".calc");
  const cb = await ctrl.boundingBox();
  await page.screenshot({ path: `${out}-village-1440.png`, clip: { x: 0, y: cb.y - 20, width: 1440, height: 900 } });
  const flow = page.locator("figure.flow");
  await flow.scrollIntoViewIfNeeded();
  await flow.screenshot({ path: `${out}-flow-1440.png` });
  check(await page.$eval(".flow-wide", (e) => getComputedStyle(e).display !== "none"), "wide diagram shows at 1440");
  await ctx.close();

  const phone = await withoutHotReload(await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", isMobile: true, hasTouch: true }));
  const pp = await phone.newPage();
  await pp.goto(`${base}/village`, { waitUntil: "load", timeout: 300000 });
  const tall = await pp.$eval(".flow-tall", (e) => getComputedStyle(e).display);
  const wide = await pp.$eval(".flow-wide", (e) => getComputedStyle(e).display);
  check(tall !== "none" && wide === "none", `390: the tall diagram replaces the wide one (${tall}/${wide})`);
  const sw = await pp.evaluate(() => document.documentElement.scrollWidth);
  check(sw <= 390, `390: /village has no sideways scroll (${sw})`);
  await pp.locator("figure.flow").scrollIntoViewIfNeeded();
  await pp.locator("figure.flow").screenshot({ path: `${out}-flow-390.png` });
  await pp.locator(".calc").scrollIntoViewIfNeeded();
  await pp.screenshot({ path: `${out}-village-390.png` });
  // 8: the 404 lines up with the header's brand.
  await pp.setViewportSize({ width: 1440, height: 900 });
  await pp.goto(`${base}/no-such-page`, { waitUntil: "load", timeout: 300000 });
  const left = await pp.$eval("main h1", (h) => Math.round(h.getBoundingClientRect().left));
  const brand = await pp.$eval(".site-header .brand", (b) => Math.round(b.getBoundingClientRect().left));
  const pw = await pp.$eval("main .prose", (p) => Math.round(p.getBoundingClientRect().width));
  check(Math.abs(left - brand) <= 1 && pw < 900, `404: text starts at the brand's edge (${left} vs ${brand}), at the measure (${pw}px)`);
  await pp.screenshot({ path: `${out}-404-1440.png` });
  await phone.close();
} finally {
  await browser.close();
}
console.log(fails.length ? `FAILED ${fails.length}` : "ALL OK");
process.exit(fails.length ? 1 : 0);
