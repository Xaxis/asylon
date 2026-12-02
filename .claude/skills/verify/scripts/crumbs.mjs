// Every page the sitemap lists, as served: a page two or more levels deep opens its head with a
// breadcrumb trail and no eyebrow; any other page has an eyebrow (or the home hero) and no trail.
// Each trail ends in the page itself, marked current and not a link, with one hidden separator per
// link; its schema.org BreadcrumbList names the same crumbs with their addresses on the site; and
// every link up answers 200 with its anchor (#field-, #group-, #phase-) on that page. Prints one
// line per kind of page and exits 0 when nothing is wrong.
//
//   node .claude/skills/verify/scripts/crumbs.mjs [BASE_URL]
const base = process.argv[2] ?? "http://localhost:4610";
const unescape = (s) =>
  s
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .trim();
const xml = await (await fetch(`${base}/sitemap.xml`)).text();
const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname || "/");
const cache = new Map();
async function html(path) {
  if (!cache.has(path)) {
    const r = await fetch(`${base}${path}`);
    cache.set(path, { status: r.status, body: await r.text() });
  }
  return cache.get(path);
}
const problems = [];
const seen = new Map();
for (const path of paths) {
  const { status, body } = await html(path);
  if (status !== 200) {
    problems.push(`${path} answered ${status}`);
    continue;
  }
  const head = /<header class="page-head[^"]*">[\s\S]*?<h1/.exec(body)?.[0] ?? "";
  const nav = /<nav class="crumbs" aria-label="Breadcrumb">([\s\S]*?)<\/nav>/.exec(body);
  const deep = path.split("/").filter(Boolean).length >= 2;
  const eyebrow = /class="eyebrow"/.test(head);
  if (deep && (!nav || eyebrow)) problems.push(`${path}: ${nav ? "eyebrow beside the trail" : "no trail"}`);
  if (!deep && nav) problems.push(`${path}: a trail on a top-level page`);
  if (!deep && path !== "/" && !eyebrow) problems.push(`${path}: no eyebrow`);
  if (!nav) continue;
  if (!head.includes('aria-label="Breadcrumb"')) problems.push(`${path}: the trail is not in the head`);
  const up = [...nav[1].matchAll(/<a href="([^"]+)">([\s\S]*?)<\/a>/g)].map((m) => ({
    href: m[1].replace(/&amp;/g, "&"),
    name: unescape(m[2]),
  }));
  const here = /<li aria-current="page">([\s\S]*?)<\/li>/.exec(nav[1]);
  if (!here) problems.push(`${path}: no current page`);
  if (/<li aria-current="page">[\s\S]*?<a /.test(nav[1])) problems.push(`${path}: current page is a link`);
  const seps = nav[1].match(/<span class="crumb-sep" aria-hidden="true">/g)?.length ?? 0;
  if (seps !== up.length) problems.push(`${path}: ${seps} hidden separators for ${up.length} links`);
  const reads = [...up.map((c) => c.name), unescape(here?.[1] ?? "")].join(" / ");
  // The schema.org data names the same crumbs, with each link's address on the site.
  const ld = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(body);
  if (!ld) problems.push(`${path}: no BreadcrumbList`);
  else {
    const data = JSON.parse(ld[1]);
    const names = data.itemListElement.map((i) => i.name).join(" / ");
    if (data["@type"] !== "BreadcrumbList" || names !== reads)
      problems.push(`${path}: data reads "${names}", page "${reads}"`);
    data.itemListElement.forEach((item, i) => {
      if (item.position !== i + 1) problems.push(`${path}: position ${item.position} at ${i + 1}`);
      const c = up[i];
      if (c && item.item !== `https://asylon.space${c.href}`)
        problems.push(`${path}: item ${item.item} for ${c.href}`);
    });
  }
  // Each link up answers, and its anchor is on that page.
  for (const c of up) {
    const [page, anchor] = c.href.split("#");
    const target = await html(page);
    if (target.status !== 200) problems.push(`${path}: ${page} answered ${target.status}`);
    if (anchor && !target.body.includes(`id="${anchor}"`))
      problems.push(`${path}: ${page} has no #${anchor}`);
  }
  const kind = path.split("/").slice(0, 2).join("/");
  if (!seen.has(kind)) seen.set(kind, []);
  seen.get(kind).push(reads);
}
for (const [kind, all] of seen) console.log(`${kind}: ${all.length} pages, e.g. "${all[0]}"`);
const longest = [...seen.values()].flat().sort((a, b) => b.length - a.length)[0];
console.log(`longest trail: "${longest}"`);
console.log(`${paths.length} pages in the sitemap`);
if (problems.length) {
  console.log(`${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exitCode = 1;
} else console.log("every page: trail or eyebrow as it should be; data, links and anchors agree");
