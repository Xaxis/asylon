// Builds data/derived/plan.json and data/derived/costs.csv: the capacity and cost model
// (model/src/capacity.ts) run for the chosen region in data/derived/sites.json (`choice.primary`,
// or the region ranked first if there is no choice yet), at 10, 30 and 100 people on both diets, plus every region's climate in the shape the model reads and the
// inputs it uses, so the site's calculator can rerun the model in the browser for any region.
//
//   node scripts/build-plan.ts
import { readdirSync, readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  type Diet,
  type InputMap,
  NOT_A_SWING,
  PLAN_CHOICES,
  PLAN_DEFAULTS,
  type Plan,
  plan,
  REGIONAL_INPUTS,
  regionalInputsFor,
  type SiteClimate,
  usedInputIds,
  YIELD_REFERENCE_REGIONS,
  yieldReferenceGdd5,
} from "../model/src/capacity.ts";
import { toCsv } from "../model/src/csv.ts";
import { PARCEL_INPUT_IDS } from "../model/src/parcel.ts";
import { DATA, DERIVED, writeJson } from "./lib/repo.ts";

const SIZES = [10, 30, 100];
const DIETS: Diet[] = ["plant", "meat"];

interface InputEntry {
  id: string;
  value: number | null;
  low: number | null;
  high: number | null;
  unit: string;
  kind: string;
  note: string;
  sources: string[];
  date?: string;
}

const json = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

// Inputs: every area's file except fallout.json, which the site scoring reads.
const entries = new Map<string, InputEntry>();
// The area file each input is written in, so a page can say which costs a region prices itself.
const areas = new Map<string, string>();
for (const f of readdirSync(join(DATA, "inputs")).filter((f) => f.endsWith(".json"))) {
  if (f === "fallout.json") continue;
  for (const e of json<InputEntry[]>(join(DATA, "inputs", f))) {
    if (entries.has(e.id)) throw new Error(`input ${e.id} appears twice (again in ${f})`);
    entries.set(e.id, e);
    areas.set(e.id, f.slice(0, -".json".length));
  }
}

// Climate per region, in the model's shape, in rank order.
// biome-ignore lint/suspicious/noExplicitAny: derived JSON written by scripts/
type Any = Record<string, any>;
const climate = json<{ regions: Record<string, Any> }>(join(DERIVED, "climate.json")).regions;
const sitesFile = json<{ regions: Any[]; choice?: { primary?: string } }>(
  join(DERIVED, "sites.json"),
);
const sites = sitesFile.regions.sort((a, b) => a.rank - b.rank);
// A region's own measurement of a general input is the entry `<input id>_<region id>`, with the
// region id's hyphens as underscores (`well_depth_ft_us_mo_ozarks`).
const claimed = new Set<string>();
const regionalInputs = (region: string): Pick<SiteClimate, "regional"> => {
  const regional: InputMap = {};
  for (const base of REGIONAL_INPUTS) {
    const id = `${base}_${region.replaceAll("-", "_")}`;
    const e = entries.get(id);
    if (!e) continue;
    claimed.add(id);
    regional[base] = { value: e.value, low: e.low, high: e.high, unit: e.unit };
  }
  return Object.keys(regional).length ? { regional } : {};
};
const num = (id: string, k: string, v: unknown): number => {
  if (typeof v !== "number" || !Number.isFinite(v))
    throw new Error(`climate.json: ${id} has no ${k}; rerun node scripts/geo-climate.ts`);
  return v;
};
const months = (id: string, v: unknown): number[] => {
  if (
    !Array.isArray(v) ||
    v.length !== 12 ||
    !v.every((x) => typeof x === "number" && Number.isFinite(x))
  )
    throw new Error(`climate.json: ${id} has no temp_monthly_c; rerun node scripts/geo-climate.ts`);
  return v;
};
const climates: SiteClimate[] = sites.map((s) => {
  const c = climate[s.id];
  if (!c) throw new Error(`climate.json has no ${s.id}`);
  const land = s.facts?.land_cost_usd_acre;
  if (typeof s.country !== "string") throw new Error(`sites.json: ${s.id} has no country`);
  return {
    id: s.id,
    country: s.country,
    gdd5: num(s.id, "gdd5", c.gdd5),
    precip_mm: num(s.id, "precip_mm", c.precip_mm),
    solar_kwh_m2_day: num(s.id, "solar_kwh_m2_day", c.solar_kwh_m2_day),
    solar_worst_month_kwh_m2_day: num(
      s.id,
      "solar_worst_month_kwh_m2_day",
      c.solar_worst_month_kwh_m2_day,
    ),
    temp_mean_c: num(s.id, "temp_mean_c", c.temp_mean_c),
    hdd18: num(s.id, "hdd18", c.hdd18),
    temp_monthly_c: months(s.id, c.temp_monthly_c),
    land_cost_usd_acre: typeof land === "number" && Number.isFinite(land) ? land : null,
    ...regionalInputs(s.id),
  };
});
// Every input named for a region must name one that exists, so a misspelt id cannot go unused.
for (const id of entries.keys())
  for (const base of REGIONAL_INPUTS)
    if (id.startsWith(`${base}_`) && !claimed.has(id))
      throw new Error(`input ${id} looks regional but names no candidate region`);

// The one derived input: the growing degree days where the cool-climate yields were measured.
const ref = yieldReferenceGdd5(climates);
entries.set("yield_reference_gdd5", {
  id: "yield_reference_gdd5",
  ...ref,
  kind: "estimate",
  note: `Computed by scripts/build-plan.ts: the mean of gdd5 (NASA POWER normals, data/derived/climate.json) over ${YIELD_REFERENCE_REGIONS.join(", ")}, the candidate regions standing for where the field yields were measured (Maine state means, Norwegian, Swedish and Finnish national means); low and high are their minimum and maximum. Below it, field and garden yields fall in proportion to a site's gdd5.`,
  sources: ["fao2026qcl", "nass2026cropan"],
  date: new Date().toISOString().slice(0, 10),
});

const inputs: InputMap = Object.fromEntries(
  [...entries].map(([id, e]) => [id, { value: e.value, low: e.low, high: e.high, unit: e.unit }]),
);
// The parcel checklist (model/src/parcel.ts) reads a few inputs a plan may not; the site needs them too.
const ids = [...new Set([...usedInputIds(), ...PARCEL_INPUT_IDS])].sort();
const missing = ids.filter((id) => !entries.has(id));
if (missing.length)
  throw new Error(`the model reads inputs that do not exist: ${missing.join(", ")}`);

const chosenId = sitesFile.choice?.primary ?? sites[0]?.id;
const top = sites.find((s) => s.id === chosenId);
const topClimate = climates.find((c) => c.id === chosenId);
if (!top || !topClimate) throw new Error(`sites.json has no region ${chosenId}`);
const plans: Plan[] = [];
for (const diet of DIETS)
  for (const people of SIZES) plans.push(plan(inputs, topClimate, { people, diet }));

// Four significant figures keep the file small without changing what anyone reads.
const sig = (x: unknown): unknown => {
  if (typeof x === "number") return Number.isFinite(x) && x !== 0 ? Number(x.toPrecision(4)) : x;
  if (Array.isArray(x)) return x.map(sig);
  if (x && typeof x === "object")
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, sig(v)]));
  return x;
};

await writeJson(join(DERIVED, "plan.json"), {
  computed_by: "scripts/build-plan.ts",
  model: "model/src/capacity.ts",
  built: new Date().toISOString().slice(0, 10),
  region: {
    id: top.id,
    name: top.name,
    rank: top.rank,
    chosen_by: sitesFile.choice?.primary ? "choice.primary" : "rank",
    // The inputs this region has measured for itself, and those where the general (mostly United
    // States) value still stands in, so a page can say which. Only the inputs that bear on its plan:
    // Uruguay's homes share one planted filter, so no septic home site rule applies there.
    measured: regionalInputsFor(topClimate).filter((b) => topClimate.regional?.[b]),
    standing_in: regionalInputsFor(topClimate).filter((b) => !topClimate.regional?.[b]),
  },
  notes: [
    "Each range is the central value with the inputs' one-at-a-time swings to their low and high combined by root-sum-square, assuming the inputs vary independently.",
    "A low or high that describes a different case rather than uncertainty does not swing; such inputs carry not_a_swing with the reason.",
    "Totals leave out what the inputs cannot price; each plan lists those under unpriced.",
    "Totals also leave out what applies only if a condition the research has not settled holds; each plan lists those, priced, under conditional.",
    "Prices are US prices in USD as read in November 2026 unless an input says otherwise.",
  ],
  defaults: PLAN_DEFAULTS,
  choices: PLAN_CHOICES,
  plans: sig(plans),
  climates,
  inputs: ids.map((id) => {
    const e = entries.get(id) as InputEntry;
    return {
      id,
      value: e.value,
      low: e.low ?? null,
      high: e.high ?? null,
      unit: e.unit,
      kind: e.kind,
      area: areas.get(id),
      sources: e.sources,
      ...(NOT_A_SWING[id] ? { not_a_swing: NOT_A_SWING[id] } : {}),
    };
  }),
});

const rows: Record<string, unknown>[] = [];
const usd = (x: number) => Math.round(x);
for (const p of plans) {
  for (const s of p.systems)
    rows.push({
      region: p.region,
      diet: p.diet,
      people: p.people,
      system: s.system,
      capex_low: usd(s.capex.low),
      capex_value: usd(s.capex.value),
      capex_high: usd(s.capex.high),
      opex_year_low: usd(s.opex_year.low),
      opex_year_value: usd(s.opex_year.value),
      opex_year_high: usd(s.opex_year.high),
    });
  rows.push({
    region: p.region,
    diet: p.diet,
    people: p.people,
    system: "total",
    capex_low: usd(p.totals.capex.low),
    capex_value: usd(p.totals.capex.value),
    capex_high: usd(p.totals.capex.high),
    opex_year_low: usd(p.totals.opex_year.low),
    opex_year_value: usd(p.totals.opex_year.value),
    opex_year_high: usd(p.totals.opex_year.high),
  });
}
await writeFile(join(DERIVED, "costs.csv"), toCsv(rows));

for (const p of plans)
  console.log(
    `plan: ${p.region} ${p.diet} ${p.people} people: capex ${usd(p.totals.capex.value)} USD (${usd(p.totals.capex.low)} to ${usd(p.totals.capex.high)}), ${usd(p.totals.capex_per_person.value)} per person`,
  );
console.log(
  `build-plan: data/derived/plan.json (${plans.length} plans, ${climates.length} climates, ${ids.length} inputs) and data/derived/costs.csv (${rows.length} rows)`,
);
