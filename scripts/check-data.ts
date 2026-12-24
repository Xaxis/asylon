// Checks every dataset against the data contract (data/SCHEMA.md): each source entry is complete
// and its key unique, every source key cited anywhere (data files and research write-ups) exists,
// and threats, regions, countries, model inputs and decisions hold values on their stated scales. Prints each
// problem and exits 1 if there is any.
//
//   node scripts/check-data.ts
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { parseCsv } from "../model/src/csv.ts";
import { HOUSEHOLD_FIGURES } from "../model/src/household.ts";
import { PARCEL_NEED_IDS } from "../model/src/parcel.ts";
import { PathwayFile } from "../site/lib/pathway.ts";
import { CRITERION_IDS, CRITERION_SHORT } from "../site/lib/stages.ts";
import { ROOT } from "./lib/repo.ts";

const FIGURES = new Set<string>(HOUSEHOLD_FIGURES);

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
const sources = new Map<string, { file: string; title: string; url: string }>();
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
    if (s.short !== undefined && (typeof s.short !== "string" || !s.short || s.short.length > 28))
      fail(where, "short must be a name of 1 to 28 characters");
    // A key reused across tracks must name the same document (its link may differ: a DOI in one
    // file, the publisher's page in another).
    const seen = sources.get(s.key);
    const title = String(s.title ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 15);
    if (seen && seen.title !== title)
      fail(where, `key also in ${seen.file} for a different document`);
    if (!seen) sources.set(s.key, { file: rel(file), title, url: String(s.url) });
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
    if ("high_basis" in l && (!BASIS.has(l.high_basis) || l.high_basis === l.basis))
      fail(where, `high_basis ${l.high_basis} is not a basis other than the low end's`);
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
// The model reads these region values in one unit each, so a figure in another would be scored as if
// it were in this one.
const UNITS: Record<string, string> = {
  pop_density: "people/km2",
  hospital: "km",
  land_cost: "USD/acre",
  frost_free_days: "days",
};
// Every researched score or value cites a source: a judgment with none fails, by name.
function scores(where: string, node: Record<string, unknown>) {
  for (const [k, v] of Object.entries(node)) {
    if (v && typeof v === "object" && !Array.isArray(v) && "score" in v) {
      const sc = (v as { score: unknown }).score;
      if (sc !== null && !(typeof sc === "number" && sc >= 0 && sc <= 10))
        fail(where, `${k}.score ${String(sc)} is not 0 to 10`);
    }
    if (
      v &&
      typeof v === "object" &&
      !Array.isArray(v) &&
      ("score" in v || "value" in v || "low" in v)
    ) {
      const c = v as {
        score?: unknown;
        value?: unknown;
        low?: unknown;
        high?: unknown;
        sources?: unknown;
      };
      const numeric = [c.score, c.value, c.low, c.high].some((x) => typeof x === "number");
      if (numeric && !(Array.isArray(c.sources) && c.sources.length))
        fail(where, `${k} cites no source: give it the source its score or value rests on`);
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
    for (const [k, unit] of Object.entries(UNITS)) {
      const u = (r[k] as { unit?: unknown } | undefined)?.unit;
      if (!country && r[k] !== undefined && u !== unit)
        fail(where, `${k} is in ${String(u)}: give it in ${unit}, which the model reads`);
    }
    // Local density comes from a statistics office, never an encyclopedia or an aggregator.
    const density = r.pop_density as { sources?: unknown } | undefined;
    for (const k of Array.isArray(density?.sources) ? density.sources : [])
      if (/wikipedia\.org|citypopulation\.de/.test(sources.get(String(k))?.url ?? ""))
        fail(
          where,
          `pop_density cites ${String(k)}: take population and area from a statistics office`,
        );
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

// An input that restates others (`restates`: the value of one, the range across several) must
// agree with them, so a price corrected in one place cannot go stale in the other.
{
  const all = new Map<string, Record<string, unknown>>();
  for (const file of walk(join(ROOT, "data/inputs"), ".json"))
    for (const i of (readJson(file) ?? []) as Record<string, unknown>[]) all.set(String(i.id), i);
  const num = (v: unknown) => (typeof v === "number" ? v : null);
  for (const [id, i] of all) {
    const r = i.restates as { value?: string; range?: string[] } | undefined;
    if (!r) continue;
    const where = `data/inputs ${id} restates`;
    const named = [r.value, ...(r.range ?? [])].filter((x): x is string => !!x);
    const missing = named.filter((x) => !all.has(x));
    if (missing.length) {
      fail(where, `no input ${missing.join(", ")}`);
      continue;
    }
    if (r.value && num(all.get(r.value)?.value) !== num(i.value))
      fail(
        where,
        `value ${String(i.value)} is not ${r.value}'s ${String(all.get(r.value)?.value)}`,
      );
    if (r.range?.length) {
      const lows = r.range.map((x) => num(all.get(x)?.low) ?? num(all.get(x)?.value) ?? Number.NaN);
      const highs = r.range.map(
        (x) => num(all.get(x)?.high) ?? num(all.get(x)?.value) ?? Number.NaN,
      );
      if (num(i.low) !== Math.min(...lows))
        fail(
          where,
          `low ${String(i.low)} is not the least of ${r.range.join(", ")} (${Math.min(...lows)})`,
        );
      if (num(i.high) !== Math.max(...highs))
        fail(
          where,
          `high ${String(i.high)} is not the most of ${r.range.join(", ")} (${Math.max(...highs)})`,
        );
    }
  }
}

// Phase 0 -----------------------------------------------------------------------------------------

{
  const where = "data/phase0.json";
  // biome-ignore lint/suspicious/noExplicitAny: this is the code that checks the shape
  const p = (readJson(join(ROOT, where)) ?? {}) as Record<string, any>;
  // The target's days are checked with /join's rule, below; here, what grounds them.
  const t = p.target ?? {};
  if (!text(t.why)) fail(where, "target has no why");
  if (!text(p.note)) fail(where, "no note");
  // The target, {start} and {goal}, may be filled into any text; the guidance may also name an
  // input by id, {id}, whose value the page prints, so a sourced number is read from data/inputs
  // rather than typed.
  if (inputIds.has("start") || inputIds.has("goal"))
    fail(where, "an input named start or goal would be read as the target");
  const tokens = (w: string, s: unknown, inputsToo = false) => {
    for (const m of String(s).matchAll(/\{([^}]*)\}/g)) {
      const id = m[1] as string;
      if (id === "start" || id === "goal") continue;
      if (inputsToo && inputIds.has(id)) continue;
      fail(w, `unknown placeholder {${id}}`);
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
// The argued part of a decision: the default, or its version for another country (`by_country`).
const argued = (where: string, d: Record<string, unknown>) => {
  if (!VERDICTS.has(String(d.verdict))) fail(where, `verdict ${String(d.verdict)}`);
  for (const k of ["recommendation", "would_change"] as const)
    if (!text(d[k])) fail(where, `no ${k}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.reviewed))) fail(where, "reviewed is not a date");
  if (d.verdict !== "stands" && !text(d.changed))
    fail(where, "a refined or changed decision must say what changed");
  if (d.verdict === "stands" && d.changed !== undefined) fail(where, "stands, yet says it changed");
  const why = d.why as unknown[];
  if (!Array.isArray(why) || why.length < 1 || why.length > 4)
    fail(where, "needs one to four reasons");
  else for (const [i, w] of why.entries()) cites(where, w, `reason ${i + 1}`);
  cites(where, d.alternative, "the alternative");
};
// The countries a decision may be argued for: those with a candidate region.
const candidateCountries = new Set(
  parseCsv(readFileSync(join(ROOT, "data/regions.csv"), "utf8")).map((r) => r.country),
);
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
    if (!text(d.question)) fail(where, "no question");
    argued(where, d);
    // Where it was argued (data/SCHEMA.md): a systems decision rests on a country's climate, law
    // and prices, so it names that country; another country's version goes in `by_country`.
    const wf = d.written_for as { country?: unknown; place?: unknown; also?: unknown } | undefined;
    if (wf === undefined) {
      if (d.area === "systems") fail(where, "a systems decision needs written_for");
      if (d.by_country !== undefined) fail(where, "by_country without written_for");
    } else {
      const home = String(wf.country);
      if (!candidateCountries.has(home) || !text(wf.place))
        fail(where, "written_for needs a candidate country's ISO code and the place in words");
      const seen = new Set([home]);
      const also = wf.also ?? [];
      if (!Array.isArray(also)) fail(where, "written_for.also must list ISO codes");
      for (const code of Array.isArray(also) ? also : []) {
        if (!candidateCountries.has(String(code)) || seen.has(String(code)))
          fail(where, `written_for.also ${String(code)} is not another candidate country`);
        seen.add(String(code));
      }
      const by = d.by_country;
      if (by !== undefined && (!by || typeof by !== "object" || Array.isArray(by)))
        fail(where, "by_country must map ISO codes to the decision argued there");
      else
        for (const [code, v] of Object.entries((by ?? {}) as Record<string, unknown>)) {
          const at = `${where} ${code}`;
          if (!candidateCountries.has(code) || seen.has(code))
            fail(at, "by_country names a country that is not another candidate country");
          seen.add(code);
          if (!v || typeof v !== "object") {
            fail(at, "not a decision");
            continue;
          }
          const e = v as Record<string, unknown>;
          if (!text(e.place)) fail(at, "no place");
          argued(at, e);
        }
    }
    const link = d.link as { href?: unknown; label?: unknown } | undefined;
    if (!text(link?.label) || !/^\/[a-z0-9/-]*$/.test(String(link?.href)))
      fail(where, "link needs a label and a site path");
  }
}

// Roadmap, money path and contracts ---------------------------------------------------------------

// Text in the roadmap may name a model input as {input_id}; the site fills in its value.
const inputValue = new Map<string, unknown>();
for (const file of walk(join(ROOT, "data/inputs"), ".json"))
  for (const i of (readJson(file) ?? []) as { id: string; value: unknown }[])
    inputValue.set(i.id, i.value);
const NUMBER_WORDS = "zero one two three four five six seven eight nine ten eleven twelve".split(
  " ",
);

const roadmapFile = join(ROOT, "data/roadmap.json");
const roadmap = readJson(roadmapFile) as { phases?: Record<string, unknown>[] } | undefined;
const phaseIds: string[] = [];
for (const p of roadmap?.phases ?? []) {
  const where = `data/roadmap.json phase ${String(p.id)}`;
  phaseIds.push(String(p.id));
  for (const k of ["start_month", "timing"])
    if (k in p) fail(where, `${k} is computed from the phases' months; remove it`);
  const m = p.months;
  if (m !== null && !(Array.isArray(m) && m.length === 2 && m[0] > 0 && m[0] <= m[1]))
    fail(where, "months must be null or [shortest, longest], in months");
  for (const t of JSON.stringify(p).matchAll(/\{([a-z0-9_]+)\}/g))
    if (typeof inputValue.get(t[1] as string) !== "number")
      fail(where, `{${t[1]}} names no input with a number`);
  if (p.households !== undefined) {
    const [lo, hi] = Array.isArray(p.households) ? (p.households as number[]) : [];
    if (!(lo !== undefined && hi !== undefined && lo > 0 && lo <= hi))
      fail(where, "households must be [fewest, most]");
    else if (p.people !== `${lo} to ${hi} households`)
      fail(where, `people must read "${lo} to ${hi} households"`);
    // The founding circle's size, in words in the gate that opens it, must match the numbers.
    const opening = JSON.stringify(roadmap?.phases?.[0]?.gates ?? []).toLowerCase();
    if (
      lo !== undefined &&
      hi !== undefined &&
      !opening.includes(`${NUMBER_WORDS[lo]} to ${NUMBER_WORDS[hi]}`)
    )
      fail("data/roadmap.json phase 0", "its gate must name the founding circle's size in words");
  }
}

// A body's legal minimum (`min_members` in data/entities.json) agrees with the model input that
// carries it, and no phase forms a body with fewer households than its law requires.
{
  type Minimum = { value?: unknown; counts?: unknown; input?: unknown };
  const minimum = new Map<string, number>();
  for (const e of (readJson(join(ROOT, "data/entities.json")) ?? []) as {
    id: string;
    min_members?: Minimum;
  }[]) {
    const m = e.min_members;
    if (m === undefined) continue;
    const where = `data/entities.json ${e.id} min_members`;
    if (!(typeof m.value === "number" && Number.isInteger(m.value) && m.value > 0))
      fail(where, "value must be a whole number above zero");
    else minimum.set(e.id, m.value);
    if (m.counts !== "members" && m.counts !== "households")
      fail(where, 'counts must be "members" or "households"');
    if (m.input !== undefined && inputValue.get(String(m.input)) !== m.value)
      fail(where, `must equal the input ${String(m.input)}`);
  }
  const perHousehold = inputValue.get("floor_cohousing_persons_per_unit");
  for (const p of roadmap?.phases ?? []) {
    if (p.forms === undefined) continue;
    const where = `data/roadmap.json phase ${String(p.id)}`;
    if (!Array.isArray(p.forms)) {
      fail(where, "forms must be a list of entity ids");
      continue;
    }
    // The model's households: people over people per household, rounded up.
    const fewest = Array.isArray(p.households)
      ? Number(p.households[0])
      : typeof p.plan_size === "number" && typeof perHousehold === "number"
        ? Math.ceil(p.plan_size / perHousehold)
        : null;
    for (const id of p.forms as unknown[]) {
      const min = minimum.get(String(id));
      if (min === undefined) fail(where, `forms ${String(id)}, which has no min_members`);
      else if (fewest === null)
        fail(where, `forms ${String(id)} but has no households or plan_size`);
      else if (fewest < min)
        fail(
          where,
          `forms ${String(id)} with ${fewest} households, below its legal minimum of ${min}`,
        );
    }
  }
}

// The Phase 0 target /join puts in words: whole days, the goal longer than the start.
const target = (readJson(join(ROOT, "data/phase0.json")) as { target?: Record<string, unknown> })
  ?.target;
const [startDays, goalDays] = [target?.start_days, target?.goal_days];
if (
  !Number.isInteger(startDays) ||
  !Number.isInteger(goalDays) ||
  Number(startDays) <= 0 ||
  Number(goalDays) <= Number(startDays)
)
  fail("data/phase0.json", "target needs whole start_days and goal_days, the goal the longer");

const contractList = (readJson(join(ROOT, "data/contracts.json")) ?? []) as Record<
  string,
  unknown
>[];
const contractIds = new Set(contractList.map((c) => String(c.id)));
// The latest text of a Register document, agreements/<id>/v<n>.md, or undefined if there is none.
function registerText(id: unknown): string | undefined {
  if (typeof id !== "string" || !/^[a-z0-9-]+$/.test(id)) return undefined;
  const dir = join(ROOT, "agreements", id);
  if (!existsSync(dir)) return undefined;
  const latest = Math.max(
    ...readdirSync(dir).map((f) => Number(/^v(\d+)\.md$/.exec(f)?.[1] ?? Number.NaN)),
  );
  return Number.isFinite(latest) ? readFileSync(join(dir, `v${latest}.md`), "utf8") : undefined;
}
// Each contract opens with one plain sentence a household can read before the mechanism, and
// names the Register document that governs it, if one does.
for (const c of contractList) {
  const where = `data/contracts.json ${String(c.id)}`;
  if (!text(c.plain)) fail(where, "no plain-language lead");
  else if (/P2WSH|SIGHASH|miniscript|descriptor|\bwsh\(|\btr\(/i.test(String(c.plain)))
    fail(where, "the plain lead uses a technical term");
  // The short name is what a list of arrangements shows a household: plain, and short.
  if (!text(c.short)) fail(where, "no short plain name");
  else if (
    String(c.short).length > 60 ||
    /multisig|timelock|P2WSH|miniscript|descriptor|Ricardian|Merkle|assurance contract/i.test(
      String(c.short),
    )
  )
    fail(where, "the short name is long or uses a technical term");
  if ("agreement" in c && !registerText(c.agreement))
    fail(where, `agreement ${String(c.agreement)} has no agreements/<id>/v<n>.md`);
  if ("refresh" in c) checkRefresh(where, c);
}

// A refresh schedule (data/SCHEMA.md, Contracts): it keeps the contract's shortest relative lock
// closed, its alerts fall after the planned refresh and before that lock opens, and the
// mitigations say the same days the numbers do.
function checkRefresh(where: string, c: Record<string, unknown>) {
  const r = c.refresh as { every_days?: unknown; alert_days?: unknown; older?: unknown };
  const onchain = c.onchain as { miniscript?: unknown } | undefined;
  const olders = [...String(onchain?.miniscript ?? "").matchAll(/older\((\d+)\)/g)].map((m) =>
    Number(m[1]),
  );
  const every = Number(r.every_days);
  const alerts = Array.isArray(r.alert_days) ? r.alert_days.map(Number) : [];
  const older = Number(r.older);
  if (!olders.length) return fail(where, "refresh given but the miniscript has no older()");
  if (older !== Math.min(...olders))
    fail(where, `refresh.older ${older} is not the shortest older() (${Math.min(...olders)})`);
  if (!Number.isInteger(every) || every <= 0) fail(where, "refresh.every_days is not a whole day");
  if (!alerts.length || alerts.some((d) => !Number.isInteger(d)))
    fail(where, "refresh.alert_days is not a list of whole days");
  const days = [every, ...alerts];
  if (days.some((d, i) => i > 0 && d <= (days[i - 1] as number)))
    fail(where, "refresh days are not ascending from every_days through alert_days");
  if (days.some((d) => d * 144 >= older))
    fail(where, `a refresh day falls on or after the lock opens (${older} blocks)`);
  const said = (Array.isArray(c.mitigations) ? c.mitigations : []).join(" ");
  for (const d of alerts)
    if (!new RegExp(`\\b${d}\\b`).test(said)) fail(where, `mitigations do not name alert day ${d}`);
}
const contractAgreement = new Map(contractList.map((c) => [String(c.id), c.agreement]));

// A gate that holds back a contract's money is written into that contract's agreement: every piece
// of the gate's conditions (after its first colon, split at commas, semicolons and "and") appears in
// the agreement's latest version, so the release terms and the roadmap cannot drift apart.
for (const p of roadmap?.phases ?? []) {
  for (const g of (p.gates ?? []) as Record<string, unknown>[]) {
    if (g.releases === undefined) continue;
    const where = `data/roadmap.json phase ${String(p.id)} gate releasing ${String(g.releases)}`;
    const doc = registerText(contractAgreement.get(String(g.releases)));
    if (!doc) {
      fail(where, "names no contract with an agreement");
      continue;
    }
    const body = doc.replace(/\*\*/g, "").replace(/\s+/g, " ").toLowerCase();
    const gate = String(g.text);
    const conditions = gate.slice(gate.indexOf(":") + 1).replace(/\.$/, "");
    for (const piece of conditions.split(/[;,]|\band\b/).map((x) => x.trim().toLowerCase()))
      if (piece && !body.includes(piece))
        fail(
          where,
          `agreement ${String(contractAgreement.get(String(g.releases)))} omits "${piece}"`,
        );
  }
}

// The money path: data/money.json. Each step's phase is a roadmap phase, in order; nothing is paid
// in Phase 0; the cooperative forms before any money moves, and capital waits in escrow before the
// land is bought.
const money = readJson(join(ROOT, "data/money.json")) as
  | { steps?: Record<string, unknown>[]; terms?: Record<string, unknown>[] }
  | undefined;
const PAYS = new Set(["none", "once", "month"]);
const stepIds: string[] = [];
let lastPhase = -1;
for (const s of money?.steps ?? []) {
  const where = `data/money.json ${String(s.id)}`;
  if (!text(s.id) || stepIds.includes(String(s.id))) fail(where, "missing or duplicate id");
  stepIds.push(String(s.id));
  const at = phaseIds.indexOf(String(s.phase));
  if (at < 0) fail(where, `phase ${String(s.phase)} is not a roadmap phase`);
  if (at < lastPhase) fail(where, "steps must follow the roadmap's phase order");
  lastPhase = Math.max(lastPhase, at);
  for (const k of ["title", "what", "holds", "refund", "risk"] as const)
    if (!text(s[k])) fail(where, `no ${k}`);
  if (!PAYS.has(String(s.pays))) fail(where, `pays ${String(s.pays)}`);
  if (!Array.isArray(s.size)) fail(where, "size must be a list of household figures");
  else if ((s.pays === "none") !== (s.size.length === 0))
    fail(where, "a step that pays nothing shows no amount, and one that pays shows one");
  for (const id of [...(Array.isArray(s.size) ? s.size : []), s.risk_at].filter((x) => x !== null))
    if (!FIGURES.has(String(id))) fail(where, `${String(id)} is not a householdMoney() figure`);
  if (s.phase === "0" && s.pays !== "none") fail(where, "nothing is paid in Phase 0");
  if (s.contract !== null && !contractIds.has(String(s.contract)))
    fail(where, `contract ${String(s.contract)} is not in data/contracts.json`);
  if (!("agreement" in s)) fail(where, "no agreement (an agreements/<id> folder, or null)");
  else if (s.agreement !== null && !registerText(s.agreement))
    fail(where, `agreement ${String(s.agreement)} has no agreements/<id>/v<n>.md`);
  const governs = s.contract === null ? undefined : contractAgreement.get(String(s.contract));
  if (governs !== undefined && s.agreement !== governs)
    fail(
      where,
      `its contract is governed by ${String(governs)}, so the step's agreement must be too`,
    );
  const ds = s.decisions as unknown[];
  if (!Array.isArray(ds) || !ds.length) fail(where, "names no decision it follows");
  else for (const d of ds) if (!decisionIds.has(String(d))) fail(where, `no decision ${String(d)}`);
}
const ORDER = ["join", "founding-fund", "escrow", "closing", "build"];
const order = ORDER.map((id) => stepIds.indexOf(id));
if (order.some((i) => i < 0) || order.some((i, k) => k > 0 && i < (order[k - 1] as number)))
  fail("data/money.json", `steps must include, in this order: ${ORDER.join(", ")}`);
for (const t of money?.terms ?? [])
  if (!text(t.term) || !text(t.means)) fail("data/money.json terms", "a term needs its meaning");
// A contract the money path names is first used in the phase of the first step that names it, so
// its treasury page and the money path give the same phase.
for (const c of contractList) {
  const first = (money?.steps ?? []).find((s) => s.contract === c.id);
  if (first && String(c.phase) !== String(first.phase))
    fail(
      `data/contracts.json ${String(c.id)}`,
      `phase ${String(c.phase)}, but the money path first uses it in phase ${String(first.phase)} (${String(first.id)})`,
    );
}

// Parcel checks -----------------------------------------------------------------------------------
// data/parcel.json: one check for every threshold the model computes, each with why, how and
// sources, written for `written_for`; `by_country` writes the same check for another candidate
// country, which the checklist uses in its place there.
{
  const where = "data/parcel.json";
  const parcel = (readJson(join(ROOT, where)) ?? {}) as {
    written_for?: { country?: unknown; place?: unknown };
    checks?: Record<string, unknown>[];
  };
  const countries = new Set(
    readFileSync(join(ROOT, "data/regions.csv"), "utf8")
      .split("\n")
      .slice(1)
      .map((line) => line.split(",")[2])
      .filter(Boolean),
  );
  const home = String(parcel.written_for?.country);
  if (!countries.has(home) || !text(parcel.written_for?.place))
    fail(where, "written_for needs a candidate country's ISO code and the place in words");
  const method = (at: string, m: Record<string, unknown>, needsWhy: boolean) => {
    if (needsWhy ? !text(m.why) : m.why !== undefined && !text(m.why)) fail(at, "no why");
    if (!text(m.how)) fail(at, "no how");
    if (!Array.isArray(m.sources) || !m.sources.length) fail(at, "cites nothing");
  };
  const seen = new Set<string>();
  for (const c of parcel.checks ?? []) {
    const at = `${where} ${String(c.id)}`;
    if (!(PARCEL_NEED_IDS as readonly string[]).includes(String(c.id)))
      fail(at, "id is not a ParcelNeedId (model/src/parcel.ts)");
    if (seen.has(String(c.id))) fail(at, "duplicate id");
    seen.add(String(c.id));
    method(at, c, true);
    if (c.by_country === undefined) continue;
    if (!c.by_country || typeof c.by_country !== "object" || Array.isArray(c.by_country)) {
      fail(at, "by_country must map ISO codes to methods");
      continue;
    }
    for (const [code, m] of Object.entries(c.by_country as Record<string, unknown>)) {
      if (!countries.has(code) || code === home)
        fail(at, `by_country ${code} is not another candidate country`);
      if (!m || typeof m !== "object") fail(`${at} ${code}`, "not a method");
      else method(`${at} ${code}`, m as Record<string, unknown>, false);
    }
  }
  for (const id of PARCEL_NEED_IDS) if (!seen.has(id)) fail(where, `no check for ${id}`);
}

// Parcel candidates -------------------------------------------------------------------------------
// data/parcel-candidates.json: farms for sale in the primary region, each with a unique id, a
// listing that is a source, an area and where it lies; the target and the runner up are two of
// them; each visit check names a parcel threshold or none. Every farm is measured in
// data/derived/parcel-candidates.json and checked in data/derived/parcel-checks.json, and no farm
// is measured that the file does not name (data/SCHEMA.md).
{
  const where = "data/parcel-candidates.json";
  const file = (readJson(join(ROOT, where)) ?? {}) as {
    region?: unknown;
    as_of?: unknown;
    research?: unknown;
    transformable?: {
      department?: unknown;
      rule?: unknown;
      text?: unknown;
      sources?: unknown[];
      whole?: unknown[];
      part?: unknown[];
    };
    candidates?: Record<string, unknown>[];
    choice?: {
      target?: { id?: unknown };
      runner_up?: { id?: unknown };
      visit?: { check?: unknown }[];
    };
  };
  const regionIds = new Set(
    readFileSync(join(ROOT, "data/regions.csv"), "utf8")
      .split("\n")
      .slice(1)
      .map((line) => line.split(",")[0]),
  );
  if (!regionIds.has(String(file.region))) fail(where, "region is not in data/regions.csv");
  if (typeof file.as_of !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(file.as_of))
    fail(where, "as_of must be the date the listings were read");
  if (
    typeof file.research !== "string" ||
    !/^research\/.+\.md$/.test(file.research) ||
    !existsSync(join(ROOT, file.research))
  )
    fail(where, "research must name the note under research/ that explains the choice");
  // The decree's list of potentially transformable padrones: whole numbers, none in both lists.
  const tr = file.transformable;
  if (!tr || typeof tr.department !== "string" || !text(tr.rule) || !text(tr.text))
    fail(where, "transformable needs the department, the rule and what the mark means");
  for (const k of tr?.sources ?? [])
    if (!sources.has(String(k))) fail(where, `transformable source ${String(k)} is not a source`);
  if (!tr?.sources?.length) fail(where, "transformable needs a source");
  const whole = new Set(tr?.whole ?? []);
  for (const n of [...(tr?.whole ?? []), ...(tr?.part ?? [])])
    if (!(Number.isInteger(n) && (n as number) > 0))
      fail(where, `transformable padrón ${String(n)} is not a number`);
  for (const n of tr?.part ?? [])
    if (whole.has(n)) fail(where, `transformable padrón ${String(n)} is both whole and in part`);
  const ids = new Set<string>();
  for (const c of file.candidates ?? []) {
    const at = `${where} ${String(c.id)}`;
    if (typeof c.id !== "string" || !/^[a-z0-9-]+$/.test(c.id)) fail(at, "id must be a slug");
    if (ids.has(String(c.id))) fail(at, "duplicate id");
    ids.add(String(c.id));
    if (!(typeof c.area_ha === "number" && c.area_ha > 0)) fail(at, "area_ha must be positive");
    const listings = c.listings as { source?: unknown; first_seen?: unknown }[] | undefined;
    if (!Array.isArray(listings) || !listings.length) fail(at, "needs a listing");
    for (const l of listings ?? []) {
      if (!sources.has(String(l.source))) fail(at, `listing ${String(l.source)} is not a source`);
      if (typeof l.first_seen !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(l.first_seen))
        fail(at, "a listing needs the date it was first seen");
    }
    for (const s of (c.stated ?? []) as { source?: unknown; es?: unknown; en?: unknown }[]) {
      if (!sources.has(String(s.source))) fail(at, `stated source ${String(s.source)} unknown`);
      if (!text(s.es) || !text(s.en)) fail(at, "a stated claim needs the Spanish and its English");
    }
    const padron = c.padron !== null && c.padron !== undefined;
    const area = c.cadastral as { m2?: unknown } | null | undefined;
    const point = c.at as { radius_km?: unknown } | null | undefined;
    if (!padron && !area && !point) fail(at, "needs a padrón, a cadastral area or a point");
    if (point && !(typeof point.radius_km === "number" && point.radius_km > 0))
      fail(at, "a point needs the radius the land could lie within");
  }
  if (!ids.size) fail(where, "lists no candidates");
  const target = String(file.choice?.target?.id);
  const runnerUp = String(file.choice?.runner_up?.id);
  if (!ids.has(target)) fail(where, `the target ${target} is not a candidate`);
  if (!ids.has(runnerUp)) fail(where, `the runner up ${runnerUp} is not a candidate`);
  if (target === runnerUp) fail(where, "the target and the runner up are the same farm");
  for (const v of file.choice?.visit ?? [])
    if (v.check !== null && !(PARCEL_NEED_IDS as readonly string[]).includes(String(v.check)))
      fail(where, `visit check ${String(v.check)} is not a ParcelNeedId`);
  // The measured and checked files hold exactly these farms, so neither can go stale unnoticed.
  for (const [name, rerun] of [
    ["parcel-candidates.json", "node scripts/geo-parcel-candidates.ts"],
    ["parcel-checks.json", "node scripts/build-parcel-checks.ts"],
  ] as const) {
    const at = `data/derived/${name}`;
    const derived = readJson(join(ROOT, at)) as
      | { region?: unknown; sources?: unknown[]; candidates?: Record<string, unknown> }
      | undefined;
    if (!derived) continue;
    const got = new Set(Object.keys(derived.candidates ?? {}));
    const missing = [...ids].filter((id) => !got.has(id));
    const extra = [...got].filter((id) => !ids.has(id));
    if (derived.region !== file.region || missing.length || extra.length)
      fail(at, `does not match ${where} (${[...missing, ...extra].join(", ")}); run ${rerun}`);
    for (const s of derived.sources ?? [])
      if (!sources.has(String(s))) fail(at, `source ${String(s)} is not in research/sources`);
  }
}

// The ranking's words ------------------------------------------------------------------------------
// data/derived/sites.json copies each region's strengths and weaknesses from its research file, and
// the region pages read the copy; a note changed without a rebuild would ship the old words.
{
  const sites = readJson(join(ROOT, "data", "derived", "sites.json")) as
    | { regions: { id: string; strengths?: unknown; weaknesses?: unknown }[] }
    | undefined;
  const written = new Map<string, Record<string, unknown>>();
  for (const file of walk(join(ROOT, "data/sites"), ".json")) {
    const list = readJson(file);
    if (!Array.isArray(list)) continue;
    for (const r of list as Record<string, unknown>[])
      if (typeof r.id === "string" && Array.isArray(r.strengths)) written.set(r.id, r);
  }
  for (const r of sites?.regions ?? []) {
    const w = written.get(r.id);
    if (!w) continue;
    for (const k of ["strengths", "weaknesses"] as const)
      if (JSON.stringify(r[k] ?? []) !== JSON.stringify(w[k] ?? []))
        fail(
          "data/derived/sites.json",
          `${r.id} ${k} differ from data/sites; run node scripts/build-data.ts`,
        );
  }
}

// Terrain -----------------------------------------------------------------------------------------
// Every scored region has its ground for the 3D village and the page heads, so the region a visitor
// or the founder picks is the one drawn; each file names its dataset, and a Copernicus or IDE
// Uruguay square carries the notice its licence asks for (data/SCHEMA.md).
{
  const sites = readJson(join(ROOT, "data", "derived", "sites.json")) as
    | { regions: { id: string }[] }
    | undefined;
  const dir = join(ROOT, "site", "public", "terrain");
  const index = readJson(join(dir, "index.json")) as { regions: string[] } | undefined;
  const listed = new Set(index?.regions ?? []);
  for (const r of sites?.regions ?? []) {
    const where = `site/public/terrain/${r.id}`;
    if (!listed.has(r.id))
      fail(
        "site/public/terrain/index.json",
        `${r.id} is a scored region but has no terrain; run node scripts/geo-terrain.ts`,
      );
    if (!existsSync(`${join(dir, r.id)}.bin`)) {
      fail(where, "no .bin");
      continue;
    }
    const meta = readJson(`${join(dir, r.id)}.json`) as
      | { n: number; source: string; attribution: string | null; place: string }
      | undefined;
    if (!meta) continue;
    if (statSync(`${join(dir, r.id)}.bin`).size !== meta.n * meta.n * 3)
      fail(where, `.bin is not ${meta.n} by ${meta.n} cells of 3 bytes`);
    if (!sources.has(meta.source)) fail(where, `source ${meta.source} is not in research/sources`);
    if (
      meta.source === "copernicus2026glo30" &&
      !meta.attribution?.startsWith("produced using Copernicus")
    )
      fail(where, "a Copernicus square needs the licence notice in attribution");
    if (
      meta.source === "ideuy2026mdt" &&
      !/Infraestructura de Datos Espaciales de Uruguay.*Licencia de Datos Abiertos/.test(
        meta.attribution ?? "",
      )
    )
      fail(where, "an IDE Uruguay square must name the provider, the licence and the sheets");
    if (
      meta.source.startsWith("linz") &&
      !/LiDAR.*licensor.*Land Information New Zealand.*CC BY 4\.0.*averaged/.test(
        meta.attribution ?? "",
      )
    )
      fail(
        where,
        "a LINZ square must name the survey, its licensor and host, CC BY 4.0 and the change",
      );
    if (!text(meta.place)) fail(where, "needs a place in words");
    // The land cover and the land around the square (data/SCHEMA.md): WorldCover's classes and its
    // notice, the ring's sources and the Copernicus notice wherever the ring uses GLO-30, and a
    // .land.bin of exactly the size the two grids need.
    const { land, ring } = meta as {
      land?: { source: string; attribution: string; classes: number[] };
      ring?: { n: number; sources: string[]; attribution: string | null };
    };
    if (!land || !ring) {
      fail(where, "needs land and ring; run node scripts/geo-terrain.ts");
      continue;
    }
    if (!sources.has(land.source))
      fail(where, `land source ${land.source} is not in research/sources`);
    if (
      !/^© ESA WorldCover project 2021 \/ Contains modified Copernicus Sentinel data \(2021\) processed by ESA WorldCover consortium$/.test(
        land.attribution ?? "",
      )
    )
      fail(where, "the land cover needs WorldCover's attribution notice");
    if (String(land.classes) !== "0,10,20,30,40,50,60,70,80,90,95,100")
      fail(where, "land classes must be WorldCover's codes in order");
    for (const s of ring.sources ?? [])
      if (!sources.has(s)) fail(where, `ring source ${s} is not in research/sources`);
    if (
      ring.sources?.includes("copernicus2026glo30") &&
      !ring.attribution?.startsWith("produced using Copernicus")
    )
      fail(where, "a ring from Copernicus needs the licence notice in its attribution");
    const landBin = `${join(dir, r.id)}.land.bin`;
    const size =
      Math.ceil((meta.n * meta.n) / 2) + ring.n * ring.n * 2 + Math.ceil((ring.n * ring.n) / 2);
    if (!existsSync(landBin)) fail(where, "no .land.bin");
    else if (statSync(landBin).size !== size)
      fail(where, `.land.bin is not ${size} bytes (land cover, ring heights, ring land cover)`);
  }
}

// Skills matrix -----------------------------------------------------------------------------------
// data/skills.json is the catalog; data/derived/skills.json is what scripts/build-skills.ts made of
// it (model/src/skills.ts). Every skill has one row with a cell for each plan size, a count that is a
// whole number or null, a basis the page can explain and a phase on the roadmap; every source a row
// names exists.

{
  type Skill = {
    id?: unknown;
    label?: unknown;
    why?: unknown;
    phase?: unknown;
    phase_why?: unknown;
  };
  type Group = Skill & { skills?: (Skill & { not_counted?: unknown })[] };
  const roadmapPhases = new Set(
    ((readJson(join(ROOT, "data/roadmap.json")) as { phases?: { id: string }[] }).phases ?? []).map(
      (p) => p.id,
    ),
  );
  const catalog = readJson(join(ROOT, "data/skills.json")) as {
    not_counted?: unknown;
    groups?: Group[];
  };
  const order: string[] = [];
  if (!text(catalog.not_counted)) fail("data/skills.json", "no general not_counted reason");
  for (const g of catalog.groups ?? []) {
    const where = `data/skills.json ${String(g.id)}`;
    if (!text(g.id) || !text(g.label)) fail(where, "a group needs an id and a label");
    if (!roadmapPhases.has(String(g.phase)) || !text(g.phase_why))
      fail(where, "a group needs a roadmap phase and why");
    for (const s of g.skills ?? []) {
      const at = `data/skills.json ${String(s.id)}`;
      if (!text(s.id) || !text(s.label) || !text(s.why)) fail(at, "a skill needs id, label, why");
      if (order.includes(String(s.id))) fail(at, "duplicate skill id");
      order.push(String(s.id));
      if (s.phase !== undefined && (!roadmapPhases.has(String(s.phase)) || !text(s.phase_why)))
        fail(at, "a skill's own phase must be on the roadmap and say why");
      if (s.not_counted !== undefined && !text(s.not_counted)) fail(at, "empty not_counted");
    }
  }
  const derived = join(ROOT, "data/derived/skills.json");
  const where = "data/derived/skills.json";
  if (!existsSync(derived)) fail(where, "missing; run node scripts/build-skills.ts");
  else {
    const d = readJson(derived) as {
      sizes?: number[];
      rows?: {
        id: string;
        basis: string;
        level: unknown;
        text: unknown;
        phase: unknown;
        phase_why: unknown;
        sources?: string[];
        cells?: { people: number; count: unknown; low: unknown; high: unknown }[];
      }[];
    };
    const rows = d.rows ?? [];
    if (rows.map((r) => r.id).join() !== order.join())
      fail(where, "rows do not match data/skills.json; rerun node scripts/build-skills.ts");
    const BASES = new Set(["plan", "labour", "law", "not-counted"]);
    const whole = (v: unknown) => v === null || (Number.isInteger(v) && (v as number) >= 0);
    for (const r of rows) {
      const at = `${where} ${r.id}`;
      if (!BASES.has(r.basis)) fail(at, `basis ${r.basis}`);
      if (!text(r.text)) fail(at, "no text saying where the number comes from");
      if (!roadmapPhases.has(String(r.phase)) || !text(r.phase_why)) fail(at, "phase");
      const cells = r.cells ?? [];
      if (cells.map((c) => c.people).join() !== (d.sizes ?? []).join())
        fail(at, "needs one cell for each plan size");
      for (const c of cells)
        if (!whole(c.count) || !whole(c.low) || !whole(c.high))
          fail(at, `the count at ${c.people} is not a whole number or null`);
      if (r.basis === "not-counted") {
        if (r.level !== null || cells.some((c) => c.count !== null))
          fail(at, "not counted, yet has a level or a count");
      } else if (!(r.level === 2 || r.level === 3) || cells.every((c) => c.count === null))
        fail(at, "counted, yet has no level or no count at any size");
      for (const k of r.sources ?? []) if (!sources.has(k)) fail(at, `unknown source ${k}`);
    }
  }
}

// Proposed places: data/proposals.json -----------------------------------------------------------

const proposalsFile = join(ROOT, "data/proposals.json");
if (existsSync(proposalsFile)) {
  const where = "data/proposals.json";
  const raw = readFileSync(proposalsFile, "utf8");
  // Nothing that identifies a member: no address, and no field but the public ones.
  if (/[^\s@"]+@[^\s@"]+\.[a-z]{2,}/i.test(raw)) fail(where, "holds an email address");
  const d = readJson(proposalsFile) as { pulled?: unknown; note?: unknown; proposals?: unknown };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d?.pulled))) fail(where, "pulled must be a date");
  if (!Array.isArray(d?.proposals)) fail(where, "proposals must be an array");
  const FIELDS = "country,featured,id,lat,leads,lon,name,reason,status,why";
  const tenth = (v: unknown, max: number) =>
    typeof v === "number" && Math.abs(v) <= max && Math.round(v * 10) / 10 === v;
  const words = (v: unknown, min: number) => typeof v === "string" && v.trim().length >= min;
  const seenIds = new Set<string>();
  for (const p of (Array.isArray(d?.proposals) ? d.proposals : []) as Record<string, unknown>[]) {
    const at = `${where} ${String(p.id)}`;
    if (Object.keys(p).sort().join() !== FIELDS) fail(at, `fields must be exactly ${FIELDS}`);
    if (!/^p_[A-Za-z0-9]{14}$/.test(String(p.id)) || seenIds.has(String(p.id))) fail(at, "id");
    seenIds.add(String(p.id));
    if (!words(p.name, 3)) fail(at, "name");
    if (!tenth(p.lat, 90) || !tenth(p.lon, 180))
      fail(at, "lat and lon must be degrees to one decimal place, never a precise point");
    if (!/^[A-Z]{2}$/.test(String(p.country))) fail(at, "country must be an ISO two-letter code");
    if (p.status !== "featured" && p.status !== "researching")
      fail(at, "status must be featured or researching");
    if (!words(p.why, 20)) fail(at, "why");
    if (!words(p.reason, 10)) fail(at, "reason: the founder's public reason");
    if (p.featured !== null && !/^\d{4}-\d{2}-\d{2}$/.test(String(p.featured)))
      fail(at, "featured must be a date or null");
    const leads = Array.isArray(p.leads) ? (p.leads as Record<string, unknown>[]) : null;
    if (!leads || leads.length > 10) fail(at, "leads must be an array of at most ten");
    for (const l of leads ?? [])
      if (!/^https?:\/\//.test(String(l.url)) || !words(l.says, 3))
        fail(at, "a lead needs url and says");
  }
}

// The path to join ---------------------------------------------------------------------------------
// data/pathway.json is read through the same parser the site uses (site/lib/pathway.ts): the stages
// in order, every step with how the portal knows it is done and the written criteria it bears on,
// each question worded once, each cited text listing exactly what it cites. Here, beside that: a
// document a step asks someone to sign exists in the Register.
{
  const where = "data/pathway.json";
  const parsed = PathwayFile.safeParse(readJson(join(ROOT, where)));
  if (!parsed.success)
    for (const i of parsed.error.issues) fail(where, `${i.path.join(".")} ${i.message}`);
  else
    for (const s of parsed.data.stages)
      for (const q of s.quests)
        if (q.evidence.kind === "signed" && registerText(q.evidence.doc) === undefined)
          fail(where, `${q.id} asks for ${q.evidence.doc}, which has no agreements/ folder`);
}

// The latest charter's written criteria (its "**The criteria.**" list) are the ones the portal
// records with every decision (site/lib/stages.ts), named by the same short words in the same order.
{
  const where = "agreements/charter (latest version)";
  const after = (registerText("charter") ?? "").split("**The criteria.**")[1];
  const named: string[] = [];
  for (const line of (after ?? "").split("\n")) {
    const m = /^\d+\. \*\*(.+?):\*\*/.exec(line);
    if (m) named.push(m[1] as string);
    else if (named.length && /^\S/.test(line)) break;
  }
  const expected = CRITERION_IDS.map((id) => CRITERION_SHORT[id]);
  if (after === undefined) fail(where, 'has no "**The criteria.**" list');
  else if (named.join("|") !== expected.join("|"))
    fail(
      where,
      `lists the criteria as ${named.join(", ") || "nothing"}; site/lib/stages.ts has ${expected.join(", ")}`,
    );
}

// -------------------------------------------------------------------------------------------------

const unused = [...sources.keys()].filter((k) => !cited.has(k));
for (const p of problems) console.error(`check:data: ${p}`);
console.log(
  `check:data: ${sources.size} sources (${unused.length} listed but not cited), ${ids.size} threats, ${inputIds.size} inputs, ${dataFiles.length} data files; ${problems.length} problems`,
);
process.exit(problems.length ? 1 : 0);
