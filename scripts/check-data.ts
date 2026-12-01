// Checks every dataset against the data contract (data/SCHEMA.md): each source entry is complete
// and its key unique, every source key cited anywhere (data files and research write-ups) exists,
// and threats, regions, countries, model inputs and decisions hold values on their stated scales. Prints each
// problem and exits 1 if there is any.
//
//   node scripts/check-data.ts
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT } from "./lib/repo.ts";

const problems: string[] = [];
const fail = (where: string, what: string) => problems.push(`${where}: ${what}`);

function walk(dir: string, ext: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return walk(p, ext);
    return p.endsWith(ext) ? [p] : [];
  });
}
const rel = (p: string) => relative(ROOT, p);
function readJson(p: string): unknown {
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch (e) {
    fail(rel(p), `not valid JSON (${(e as Error).message})`);
    return undefined;
  }
}

// Sources -----------------------------------------------------------------------------------------

const TYPES = new Set([
  "paper",
  "report",
  "dataset",
  "law",
  "government",
  "forecast",
  "survey",
  "news",
  "book",
  "web",
]);
const sources = new Map<string, { file: string; title: string }>();
for (const file of walk(join(ROOT, "research/sources"), ".json")) {
  const list = readJson(file);
  if (!Array.isArray(list)) {
    fail(rel(file), "must be an array of sources");
    continue;
  }
  for (const s of list as Record<string, unknown>[]) {
    const where = `${rel(file)} ${String(s.key)}`;
    if (typeof s.key !== "string" || !/^[a-z0-9][a-z0-9_-]*$/.test(s.key)) {
      fail(where, "key must be lowercase letters, digits, - or _");
      continue;
    }
    if (typeof s.title !== "string" || !s.title) fail(where, "no title");
    if (typeof s.url !== "string" || !/^https?:\/\//.test(s.url)) fail(where, "no http(s) url");
    if (typeof s.type !== "string" || !TYPES.has(s.type)) fail(where, `type ${String(s.type)}`);
    if (typeof s.accessed !== "string" || !/^\d{4}-\d{2}(-\d{2})?$/.test(s.accessed))
      fail(where, "accessed must be a date");
    // A key reused across tracks must name the same document (its link may differ: a DOI in one
    // file, the publisher's page in another).
    const seen = sources.get(s.key);
    const title = String(s.title ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 15);
    if (seen && seen.title !== title)
      fail(where, `key also in ${seen.file} for a different document`);
    if (!seen) sources.set(s.key, { file: rel(file), title });
  }
}

// Every cited key exists --------------------------------------------------------------------------

const cited = new Set<string>();
function citeKeys(where: string, node: unknown): void {
  if (Array.isArray(node)) {
    for (const v of node) citeKeys(where, v);
    return;
  }
  if (node === null || typeof node !== "object") return;
  for (const [k, v] of Object.entries(node)) {
    if (k === "sources") {
      if (!Array.isArray(v)) fail(where, "sources must be an array of keys");
      else
        for (const key of v) {
          cited.add(String(key));
          if (!sources.has(String(key))) fail(where, `unknown source ${String(key)}`);
        }
    } else citeKeys(where, v);
  }
}
const dataFiles = walk(join(ROOT, "data"), ".json").filter(
  (p) => !rel(p).startsWith("data/raw/") && !rel(p).startsWith("data/derived/"),
);
for (const file of dataFiles) citeKeys(rel(file), readJson(file));

for (const file of [
  ...walk(join(ROOT, "research"), ".md"),
  ...walk(join(ROOT, "agreements"), ".md"),
]) {
  const text = readFileSync(file, "utf8").replace(/`[^`\n]*`/g, "");
  for (const m of text.matchAll(/\[(@[^\]]+)\]/g)) {
    for (const part of (m[1] as string).split(";")) {
      const key = /@([a-z0-9][a-z0-9_-]*)/.exec(part.trim())?.[1];
      if (!key) continue;
      cited.add(key);
      if (!sources.has(key)) fail(rel(file), `unknown source @${key}`);
    }
  }
}

// Threats -----------------------------------------------------------------------------------------

const CATEGORIES = new Set(["ai", "bio", "war", "grid", "natural", "climate", "social"]);
const CRITERIA = new Set(
  (
    readFileSync(join(ROOT, "data/SCHEMA.md"), "utf8")
      .split("Site criteria names")[1]
      ?.split("\n## ")[0]
      ?.match(/`([a-z0-9_]+)`/g) ?? []
  ).map((s) => s.slice(1, -1)),
);
const INFRA = new Set([
  "water",
  "food",
  "energy",
  "shelter",
  "health",
  "comms",
  "knowledge",
  "compute",
  "economy",
  "security",
  "governance",
]);
const BASIS = new Set([
  "forecast",
  "survey",
  "register",
  "historical-rate",
  "model",
  "expert-judgment",
  "none",
]);
const prob = (v: unknown) => v === null || (typeof v === "number" && v >= 0 && v <= 1);
const text = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const ids = new Set<string>();
for (const file of walk(join(ROOT, "data/threats"), ".json")) {
  const list = readJson(file);
  if (!Array.isArray(list)) {
    fail(rel(file), "must be an array");
    continue;
  }
  // biome-ignore lint/suspicious/noExplicitAny: this is the code that checks the shape
  for (const t of list as Record<string, any>[]) {
    const where = `${rel(file)} ${t.id}`;
    if (!text(t.id) || ids.has(t.id)) fail(where, "missing or duplicate id");
    ids.add(t.id);
    if (!CATEGORIES.has(t.category)) fail(where, `category ${t.category}`);
    for (const f of ["name", "summary", "mechanism"]) if (!text(t[f])) fail(where, `no ${f}`);
    const l = t.likelihood ?? {};
    if (!prob(l.p_low) || !prob(l.p_high)) fail(where, "p_low and p_high must be 0 to 1 or null");
    if (typeof l.p_low === "number" && typeof l.p_high === "number" && l.p_low > l.p_high)
      fail(where, "p_low above p_high");
    if (!(typeof l.horizon_years === "number" && l.horizon_years > 0)) fail(where, "horizon_years");
    if (!BASIS.has(l.basis)) fail(where, `basis ${l.basis}`);
    if (!text(l.note)) fail(where, "likelihood has no note");
    if (!["near", "mid", "long"].includes(t.horizon)) fail(where, `horizon ${t.horizon}`);
    if (![1, 2, 3, 4, 5].includes(t.severity)) fail(where, `severity ${t.severity}`);
    const d = t.defensibility ?? {};
    if (![0, 1, 2, 3].includes(d.level)) fail(where, `defensibility ${d.level}`);
    for (const f of ["village_can_defend", "village_can_soften", "village_cannot_touch"])
      if (!text(d[f])) fail(where, `defensibility has no ${f}`);
    const s = t.location_sensitivity ?? {};
    if (![0, 1, 2, 3].includes(s.level)) fail(where, `location_sensitivity ${s.level}`);
    for (const c of s.criteria ?? []) if (!CRITERIA.has(c)) fail(where, `unknown criterion ${c}`);
    for (const c of t.infrastructure ?? []) if (!INFRA.has(c)) fail(where, `unknown system ${c}`);
    if (!(t.sources?.length || l.sources?.length)) fail(where, "cites nothing");
  }
}

// Regions and countries ---------------------------------------------------------------------------

const regionIds = new Set(
  readFileSync(join(ROOT, "data/regions.csv"), "utf8")
    .split("\n")
    .slice(1)
    .map((line) => line.split(",")[0])
    .filter(Boolean),
);
function scores(where: string, node: Record<string, unknown>) {
  for (const [k, v] of Object.entries(node)) {
    if (v && typeof v === "object" && !Array.isArray(v) && "score" in v) {
      const sc = (v as { score: unknown }).score;
      if (sc !== null && !(typeof sc === "number" && sc >= 0 && sc <= 10))
        fail(where, `${k}.score ${String(sc)} is not 0 to 10`);
    }
  }
}
for (const file of walk(join(ROOT, "data/sites"), ".json")) {
  const list = readJson(file);
  const items = Array.isArray(list) ? list : Object.values((list ?? {}) as object);
  for (const r of items as Record<string, unknown>[]) {
    const country = rel(file).includes("countries-");
    const where = `${rel(file)} ${String(country ? r.code : r.id)}`;
    if (!country && !regionIds.has(String(r.id))) fail(where, "id is not in data/regions.csv");
    if (!country && !["high", "medium", "low"].includes(String(r.confidence)))
      fail(where, `confidence ${String(r.confidence)}`);
    scores(where, r);
  }
}

// Model inputs ------------------------------------------------------------------------------------

const KINDS = new Set(["measured", "spec", "price", "estimate", "assumption", "design"]);
const inputIds = new Set<string>();
for (const file of walk(join(ROOT, "data/inputs"), ".json")) {
  const list = readJson(file);
  if (!Array.isArray(list)) {
    fail(rel(file), "must be an array");
    continue;
  }
  for (const i of list as Record<string, unknown>[]) {
    const where = `${rel(file)} ${String(i.id)}`;
    if (!text(i.id) || inputIds.has(String(i.id))) fail(where, "missing or duplicate id");
    inputIds.add(String(i.id));
    if (!(i.value === null || typeof i.value === "number")) fail(where, "value must be a number");
    for (const b of ["low", "high"] as const)
      if (i[b] !== undefined && i[b] !== null && typeof i[b] !== "number")
        fail(where, `${b} must be a number`);
    if (!text(i.unit)) fail(where, "no unit");
    if (!KINDS.has(String(i.kind))) fail(where, `kind ${String(i.kind)}`);
    if (["measured", "spec", "price"].includes(String(i.kind)) && !(i.sources as unknown[])?.length)
      fail(where, `a ${String(i.kind)} value cites nothing`);
    if (i.kind === "price" && !text(i.date)) fail(where, "a price has no date");
  }
}

// Phase 0 -----------------------------------------------------------------------------------------

{
  const where = "data/phase0.json";
  // biome-ignore lint/suspicious/noExplicitAny: this is the code that checks the shape
  const p = (readJson(join(ROOT, where)) ?? {}) as Record<string, any>;
  const days = (v: unknown) => Number.isInteger(v) && (v as number) > 0;
  const t = p.target ?? {};
  if (!days(t.start_days) || !days(t.goal_days))
    fail(where, "target.start_days and target.goal_days must be whole days above zero");
  else if (t.start_days > t.goal_days) fail(where, "target starts after its goal");
  if (!text(t.why)) fail(where, "target has no why");
  if (!text(p.note)) fail(where, "no note");
  // The target may be filled into any text; the guidance may also name an input, {in:id}, whose
  // value the page prints, so a sourced number is read from data/inputs rather than typed.
  const tokens = (w: string, s: unknown, inputsToo = false) => {
    for (const m of String(s).matchAll(/\{([^}]*)\}/g)) {
      const id = /^in:([a-z0-9_]+)$/.exec(m[1] as string)?.[1];
      if (m[1] === "start" || m[1] === "goal") continue;
      if (inputsToo && id && inputIds.has(id)) continue;
      fail(w, `unknown placeholder {${m[1]}}`);
    }
  };
  // [@key] citations in the page's text.
  const cites = (w: string, s: unknown) => {
    for (const m of String(s).matchAll(/\[(@[^\]]+)\]/g))
      for (const part of (m[1] as string).split(";")) {
        const key = /@([a-z0-9][a-z0-9_-]*)/.exec(part.trim())?.[1];
        if (!key) continue;
        cited.add(key);
        if (!sources.has(key)) fail(w, `unknown source @${key}`);
      }
  };
  tokens(where, p.note);
  tokens(where, t.why, true);
  cites(where, t.why);
  // The target's days are a choice other pages state, so it names the sources that ground it,
  // and its why cites each of them.
  const grounds = Array.isArray(t.sources) ? (t.sources as unknown[]) : [];
  if (!grounds.length) fail(where, "target names no sources");
  for (const k of grounds)
    if (!sources.has(String(k))) fail(where, `target source ${String(k)} is unknown`);
    else if (!String(t.why).includes(`@${String(k)}`))
      fail(where, `target source ${String(k)} is not cited in its why`);
  const guides = new Set<string>();
  for (const g of p.household ?? []) {
    const w = `${where} household ${g.id}`;
    if (!/^[a-z][a-z0-9-]*$/.test(String(g.id)) || guides.has(g.id))
      fail(w, "missing or duplicate id");
    guides.add(g.id);
    if (!text(g.title)) fail(w, "no title");
    if (!Array.isArray(g.text) || !g.text.length || !g.text.every(text))
      fail(w, "text must be paragraphs");
    for (const s of g.text ?? []) {
      tokens(w, s, true);
      cites(w, s);
    }
    for (const l of g.links ?? [])
      if (
        !text(l.label) ||
        !/^\/[a-z0-9/#-]*$/.test(String(l.href)) ||
        /^\/(members|signin)/.test(l.href)
      )
        fail(w, `link ${String(l.href)} must be a public page of the site`);
  }
  const WHEN = new Set(["month", "quarter", "year"]);
  const DAYS = new Set(["start", "goal", "rest"]);
  const itemIds = new Set<string>();
  for (const g of p.groups ?? []) {
    if (!text(g.id) || !text(g.label))
      fail(`${where} ${String(g.id)}`, "a group needs an id and a label");
    tokens(`${where} ${g.id}`, g.label);
    for (const it of g.items ?? []) {
      const w = `${where} ${it.id}`;
      if (!/^[a-z][a-z0-9-]*$/.test(String(it.id)) || itemIds.has(it.id))
        fail(w, "missing or duplicate id");
      itemIds.add(it.id);
      for (const f of ["label", "why"]) {
        if (!text(it[f])) fail(w, `no ${f}`);
        tokens(w, it[f]);
      }
      cites(w, it.why);
      if (!WHEN.has(it.when)) fail(w, `when ${String(it.when)} is not month, quarter or year`);
      if (it.guide !== undefined && !guides.has(it.guide))
        fail(w, `no household section ${it.guide}`);
      if (
        it.link !== undefined &&
        (!/^\/[a-z0-9/-]*$/.test(String(it.link)) || /^\/(members|signin)/.test(it.link))
      )
        fail(w, `link ${String(it.link)} must be a public page of the site`);
      if (it.optional !== undefined && !text(it.optional))
        fail(w, "optional must say who needs it");
      const lines = it.lines ?? [];
      if (it.no_cost === true) {
        if (lines.length) fail(w, "no_cost, yet it lists things to buy");
      } else if (!Array.isArray(lines) || !lines.length) fail(w, "needs lines, or no_cost");
      const input = (id: unknown, what: string) => {
        if (typeof id !== "string" || !inputIds.has(id))
          fail(w, `${what} ${String(id)} is not an input`);
      };
      for (const l of lines) {
        const lw = `${w} "${String(l.what)}"`;
        if (!text(l.what) || !text(l.unit)) fail(lw, "needs what and unit");
        if (l.per !== "person" && l.per !== "household")
          fail(lw, "per must be person or household");
        // A literal amount is a count the plan chooses (one filter a household); a measured or
        // priced amount is an input.
        if (typeof l.amount === "number") {
          if (!(Number.isInteger(l.amount) && l.amount > 0))
            fail(lw, "a literal amount must be a whole count");
        } else input(l.amount, "amount");
        if (l.days !== undefined && !DAYS.has(l.days)) fail(lw, `days ${String(l.days)}`);
        if (l.yearly !== undefined && (l.yearly !== true || l.days === undefined))
          fail(lw, "yearly needs days");
        if (l.pack !== undefined) input(l.pack, "pack");
        const how = ["price", "rate", "unpriced"].filter((k) => l[k] !== undefined);
        if (how.length !== 1) fail(lw, "needs exactly one of price, rate or unpriced");
        if (l.price !== undefined) input(l.price, "price");
        if (l.rate !== undefined) input(l.rate, "rate");
        if (l.unpriced !== undefined && !text(l.unpriced)) fail(lw, "unpriced must say why");
      }
    }
  }
  for (const g of guides)
    if (
      ![...(p.groups ?? [])].some((gr) => gr.items?.some((i: { guide?: string }) => i.guide === g))
    )
      fail(`${where} household ${g}`, "no item points at it");
}

// Decisions ---------------------------------------------------------------------------------------

const AREAS = new Set(["place", "law", "money", "systems", "plan"]);
const VERDICTS = new Set(["stands", "refined", "changed"]);
const decisionIds = new Set<string>();
const cites = (where: string, p: unknown, what: string) => {
  const point = p as { text?: unknown; sources?: unknown };
  if (!text(point?.text)) fail(where, `${what} has no text`);
  if (!Array.isArray(point?.sources) || !point.sources.length) fail(where, `${what} cites nothing`);
};
for (const file of walk(join(ROOT, "data/decisions"), ".json")) {
  const list = readJson(file);
  if (!Array.isArray(list)) {
    fail(rel(file), "must be an array");
    continue;
  }
  for (const d of list as Record<string, unknown>[]) {
    const where = `${rel(file)} ${String(d.id)}`;
    if (!text(d.id) || decisionIds.has(String(d.id))) fail(where, "missing or duplicate id");
    decisionIds.add(String(d.id));
    if (!AREAS.has(String(d.area))) fail(where, `area ${String(d.area)}`);
    if (!VERDICTS.has(String(d.verdict))) fail(where, `verdict ${String(d.verdict)}`);
    for (const k of ["question", "recommendation", "would_change"] as const)
      if (!text(d[k])) fail(where, `no ${k}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.reviewed))) fail(where, "reviewed is not a date");
    if (d.verdict !== "stands" && !text(d.changed))
      fail(where, "a refined or changed decision must say what changed");
    if (d.verdict === "stands" && d.changed !== undefined)
      fail(where, "stands, yet says it changed");
    const why = d.why as unknown[];
    if (!Array.isArray(why) || why.length < 1 || why.length > 4)
      fail(where, "needs one to four reasons");
    else for (const [i, w] of why.entries()) cites(where, w, `reason ${i + 1}`);
    cites(where, d.alternative, "the alternative");
    const link = d.link as { href?: unknown; label?: unknown } | undefined;
    if (!text(link?.label) || !/^\/[a-z0-9/-]*$/.test(String(link?.href)))
      fail(where, "link needs a label and a site path");
  }
}

// -------------------------------------------------------------------------------------------------

const unused = [...sources.keys()].filter((k) => !cited.has(k));
for (const p of problems) console.error(`check:data: ${p}`);
console.log(
  `check:data: ${sources.size} sources (${unused.length} listed but not cited), ${ids.size} threats, ${inputIds.size} inputs, ${dataFiles.length} data files; ${problems.length} problems`,
);
process.exit(problems.length ? 1 : 0);
