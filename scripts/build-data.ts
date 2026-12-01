// Builds data/derived/sites.json, the ranking the Location page shows: every region's facts, its
// score on every criterion (model/src/sites.ts), the resilience weights the threat model implies
// (model/src/scoring.ts), and the two axes and overall score. Runs the fetch scripts first when
// their output is missing (they cache what they download; --refresh reruns them all; --offline
// runs none and scores what is there, filling gaps with the median).
//
//   node scripts/build-data.ts [--refresh | --offline]
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  chooseUnder,
  PROTECTION_VARIANTS,
  PUBLISHED_RULE,
  REACH_FLOORS,
} from "../model/src/choose.ts";
import { parseCsv } from "../model/src/csv.ts";
import {
  CRITERIA,
  DEFAULT_ASSUMPTIONS,
  FEASIBILITY_WEIGHTS,
  rank,
  rankUnder,
  type Scores,
  type Target,
  type ThreatForWeights,
  threatWeights,
  VARIANTS,
} from "../model/src/scoring.ts";
import {
  chooseSites,
  criterionScores,
  falloutExposure,
  fillGaps,
  type IslandKind,
  nearestTarget,
  type RegionFacts,
} from "../model/src/sites.ts";
import { DATA, DERIVED, ROOT, regions, round, writeJson } from "./lib/repo.ts";

const refresh = process.argv.includes("--refresh");
const offline = process.argv.includes("--offline");
// Each fetch script and the file it writes, relative to the repo; terrain needs the parcel facts.
for (const [script, out] of [
  ["geo-cities.ts", "data/derived/cities.json"],
  ["geo-relief.ts", "data/derived/relief.json"],
  ["geo-hazards.ts", "data/derived/hazards.json"],
  ["geo-climate.ts", "data/derived/climate.json"],
  ["geo-population.ts", "data/derived/population.json"],
  ["geo-parcel.ts", "data/derived/parcel-facts.json"],
  ["geo-terrain.ts", "site/public/terrain/index.json"],
] as const) {
  if (offline || (!refresh && existsSync(join(ROOT, out)))) continue;
  console.log(`build-data: running scripts/${script}`);
  const run = spawnSync(process.execPath, [join(ROOT, "scripts", script)], { stdio: "inherit" });
  if (run.status !== 0) throw new Error(`scripts/${script} failed`);
}

const json = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const derived = <T>(name: string): Record<string, T> =>
  existsSync(join(DERIVED, name))
    ? json<{ regions: Record<string, T> }>(join(DERIVED, name)).regions
    : {};
const listFiles = (dir: string, re: RegExp) =>
  readdirSync(join(DATA, dir))
    .filter((f) => re.test(f))
    .map((f) => join(DATA, dir, f));

// The research files' shape is checked by scripts/check-data.ts; here they are read as plain JSON.
// biome-ignore lint/suspicious/noExplicitAny: research JSON, validated by check-data
type Any = Record<string, any>;
const cities = derived<Any>("cities.json");
const population = derived<Any>("population.json");
const hazards = derived<Any>("hazards.json");
const relief = derived<Any>("relief.json");
const climate = derived<Any>("climate.json");
const sites = new Map<string, Any>(
  listFiles("sites", /^(?!countries-).*\.json$/).flatMap((f) =>
    json<Any[]>(f).map((r) => [r.id as string, r]),
  ),
);
const countries = new Map<string, Any>(
  listFiles("sites", /^countries-.*\.json$/).flatMap((f) =>
    json<Any[]>(f).map((c) => [c.code as string, c]),
  ),
);
const fallout = new Map<string, Any>(
  json<Any[]>(join(DATA, "inputs/fallout.json")).map((i) => [i.id as string, i]),
);
const targets: Target[] = parseCsv(readFileSync(join(DATA, "targets.csv"), "utf8")).map((t) => ({
  id: t.id ?? "",
  name: t.name ?? "",
  country: t.country ?? "",
  lat: Number(t.lat),
  lon: Number(t.lon),
  kind: t.kind ?? "",
  tier: Number(t.tier),
  radius_km: Number(t.radius_km || 0),
}));
const threats = listFiles("threats", /\.json$/).flatMap((f) => json<ThreatForWeights[]>(f));

const param = (id: string) => {
  const v = fallout.get(id)?.value;
  if (typeof v !== "number") throw new Error(`data/inputs/fallout.json has no ${id}`);
  return v;
};
const FALLOUT = {
  decay_km: param("fallout_caution_distance_km"),
  half_angle_deg: param("fallout_plume_half_angle_deg"),
};

// Whether the sea can close the border (the island criterion's rule, model/src/scoring.ts).
const ISLAND_COUNTRIES = new Set(["NZ", "AU", "IS", "FO", "JP"]);
const LINKED_ISLANDS = new Set(["GB", "IE"]);
const islandOf = (id: string, country: string): IslandKind =>
  ISLAND_COUNTRIES.has(country)
    ? "island_country"
    : id === "ca-bc-vancouver-island"
      ? "island_in_country"
      : LINKED_ISLANDS.has(country)
        ? "linked_island"
        : "mainland";

const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const score = (x: unknown): number | null => num((x as Any | null)?.score);
const RESEARCHED = [
  "soil",
  "wildfire",
  "flood_landslide",
  "tsunami",
  "water",
  "water_rights",
  "hydro_permit",
  "building",
  "density_legal",
  "tax",
  "firearms",
  "community",
  "resupply",
  "healthcare",
  "climate_2075",
];

const all = await regions();
const missing: string[] = [];
const built = all.map((r) => {
  const site = sites.get(r.id);
  if (!site) missing.push(r.id);
  const country = countries.get(r.country);
  const c = cities[r.id] ?? {};
  const h = hazards[r.id] ?? {};
  const rel = relief[r.id] ?? {};
  const cl = climate[r.id] ?? {};
  const land = site?.land_cost ?? {};
  // A central value the research gives (a transaction median) beats the midpoint of a listing range.
  const landMid =
    num(land.value) ??
    (num(land.low) !== null && num(land.high) !== null ? (land.low + land.high) / 2 : null);
  const facts: RegionFacts = {
    id: r.id,
    country: r.country,
    lat: r.lat,
    lon: r.lon,
    city_500k_km: num(c.city_500k?.km),
    // Gridded population (GHS-POP), one standard everywhere; Natural Earth's town list is uneven.
    pop_within_200km: num(population[r.id]?.pop_200km),
    quakes_m6_150km: num(h.quakes_m6_150km),
    quakes_m7_300km: num(h.quakes_m7_300km),
    volcano_nearest_km: num(h.volcano_nearest?.km),
    volcanoes_within_100km: num(h.volcanoes_within_100km),
    geomagnetic_lat: num(rel.geomagnetic_lat),
    relief_20km_m: num(rel.relief_20km_m),
    precip_mm: num(cl.precip_mm),
    gdd5: num(cl.gdd5),
    solar_kwh_m2_day: num(cl.solar_kwh_m2_day),
    wind_from_deg: num(fallout.get(`fallout_wind_${r.id}`)?.value),
    pop_density: num(site?.pop_density?.value),
    land_cost_usd_acre: landMid,
    researched: Object.fromEntries(RESEARCHED.map((k) => [k, score(site?.[k])])),
    wjp_rule_of_law: num(country?.wjp_rule_of_law?.value),
    wgi_political_stability: num(country?.wgi_political_stability?.value),
    ipri_property_rights: num(country?.property_rights?.value),
    nuclear_winter_food_pct: num(country?.nuclear_winter_food?.value),
    country_scores: {
      privacy: score(site?.privacy_local) ?? score(country?.privacy),
      residency: score(country?.residency),
      foreign_land: score(country?.foreign_land),
    },
    island: islandOf(r.id, r.country),
  };
  const nearest = nearestTarget(r, targets);
  const plume =
    facts.wind_from_deg === null
      ? null
      : falloutExposure({ ...r, wind_from_deg: facts.wind_from_deg }, targets, FALLOUT);
  return {
    region: r,
    site,
    facts,
    scores: criterionScores(facts, targets, FALLOUT) as Scores,
    nearest: nearest
      ? { id: nearest.target.id, name: nearest.target.name, km: Math.round(nearest.km) }
      : null,
    plume: plume?.top.map((t) => ({ ...t, share: round(t.share, 3) })) ?? [],
    // What the computed criteria were computed from, for the region's page.
    context: {
      cities: c,
      hazards: h,
      relief: rel,
      climate: cl,
      population: population[r.id] ?? null,
    },
  };
});

const filled = fillGaps(
  built.map((b) => ({ id: b.region.id, country: b.region.country, scores: b.scores })),
);
const { weights: resilienceWeights, contributions, unweighted } = threatWeights(threats);
const weights = { ...resilienceWeights, ...FEASIBILITY_WEIGHTS };
// Ranked from the scores exactly as published (two decimals), so anyone can reproduce the ranking,
// the variants and the choice from sites.json alone, as the admin panel's re-ranking does.
const published = (scores: Record<string, number | null>) =>
  Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, v === null ? null : round(v, 2)]));
const scored = built.map((b) => ({ id: b.region.id, scores: published(b.scores) }));
const ranked = rank(scored, weights, DEFAULT_ASSUMPTIONS);
const order = new Map(ranked.map((r, i) => [r.id, { ...r, rank: i + 1 }]));

// The rank of every region under each assumption the red team varied, one at a time.
const variantRanks = VARIANTS.map((v) => {
  const list = rankUnder(scored, threats, { ...DEFAULT_ASSUMPTIONS, ...v.change });
  return new Map(list.map((r, i) => [r.id, i + 1]));
});

// Which threats drive each resilience criterion, largest first.
const drivers: Record<string, { threat: string; share: number }[]> = {};
for (const c of contributions)
  drivers[c.criterion] = [...(drivers[c.criterion] ?? []), { threat: c.threat, share: c.share }];
for (const list of Object.values(drivers)) list.sort((a, b) => b.share - a.share);

const out = {
  computed_by: "scripts/build-data.ts",
  built: new Date().toISOString().slice(0, 10),
  missing_research: missing,
  fallout: FALLOUT,
  assumptions: DEFAULT_ASSUMPTIONS,
  unweighted,
  variants: VARIANTS.map(({ id, label, change }) => ({ id, label, change })),
  criteria: CRITERIA.map((c) => ({
    ...c,
    weight: round(weights[c.id] ?? 0, 2),
    drivers: (drivers[c.id] ?? []).slice(0, 5).map((d) => ({ ...d, share: round(d.share, 4) })),
  })),
  regions: built
    .map((b) => {
      const o = order.get(b.region.id);
      return {
        id: b.region.id,
        name: b.region.name,
        country: b.region.country,
        group: b.region.group,
        lat: b.region.lat,
        lon: b.region.lon,
        why_considered: b.region.why_considered,
        rank: o?.rank ?? null,
        resilience: round(o?.resilience ?? 0, 2),
        feasibility: round(o?.feasibility ?? 0, 2),
        overall: round(o?.overall ?? 0, 2),
        gated: o?.gated ?? null,
        variant_ranks: variantRanks.map((m) => m.get(b.region.id) ?? null),
        scores: published(b.scores),
        filled: filled[b.region.id] ?? [],
        facts: b.facts,
        nearest_target: b.nearest,
        context: b.context,
        fallout_from: b.plume,
        confidence: b.site?.confidence ?? null,
        strengths: b.site?.strengths ?? [],
        weaknesses: b.site?.weaknesses ?? [],
      };
    })
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)),
};
// The published rule (research/sites/primary-review.md): protection first among the regions every
// founding household can reach. The balanced rule's pick is kept beside it. Backups are named by
// research judgment in data/site-choice.json, for the ways the primary could fail; `choices` keeps
// each rule's own mechanical pick, which the site shows beside them.
const both = chooseUnder(
  built.map((b) => ({ id: b.region.id, country: b.region.country, scores: published(b.scores) })),
  threats,
);
if (both.choices.balanced.primary !== chooseSites(out.regions).primary)
  throw new Error(
    "build-data: chooseUnder and the published ranking disagree on the balanced pick",
  );
const protection = new Map(both.ranked.map((r) => [r.id, r]));
const regionsOut = out.regions.map((r) => {
  const p = protection.get(r.id);
  return {
    ...r,
    reaches: p?.reaches ?? false,
    protection_rank: p?.protection_rank ?? null,
    protection_variant_ranks: p?.protection_variant_ranks ?? [],
  };
});
// The published decision: the rule's primary, and the backups the write-up names. The write-up must
// name the rule's primary, and every chosen region must be scored and in its own country.
const named = (
  JSON.parse(readFileSync(join(DATA, "site-choice.json"), "utf8")) as {
    regions: { id: string; role: "primary" | "backup" }[];
  }
).regions;
const rulePrimary = both.choices[PUBLISHED_RULE].primary;
const namedPrimary = named.find((r) => r.role === "primary")?.id;
if (namedPrimary !== rulePrimary)
  throw new Error(
    `data/site-choice.json names ${namedPrimary} as primary but the ${PUBLISHED_RULE} rule picks ${rulePrimary}: update the write-up.`,
  );
const choice = {
  primary: rulePrimary,
  backups: named.filter((r) => r.role === "backup").map((r) => r.id),
};
const countryOf = new Map(out.regions.map((r) => [r.id, r.country]));
const chosenCountries = [choice.primary, ...choice.backups].map((id) => countryOf.get(id));
if (chosenCountries.some((c) => !c) || new Set(chosenCountries).size !== chosenCountries.length)
  throw new Error(
    "data/site-choice.json: every chosen region must be scored and in its own country.",
  );
await writeJson(join(DERIVED, "sites.json"), {
  ...out,
  rule: PUBLISHED_RULE,
  reach_floors: REACH_FLOORS,
  protection_variants: PROTECTION_VARIANTS.map(({ id, label, change }) => ({ id, label, change })),
  regions: regionsOut,
  choice,
  choices: both.choices,
});

console.log(
  `build-data: ${out.regions.length} regions scored on ${CRITERIA.length} criteria from ${threats.length} threats and ${targets.length} targets` +
    (missing.length ? `; no research yet for ${missing.length}: ${missing.join(", ")}` : ""),
);
console.log(
  `  chosen (${PUBLISHED_RULE} rule): ${choice.primary}; named backups ${choice.backups.join(", ")}; the rule's own ${both.choices[PUBLISHED_RULE].backups.join(", ")}; the balanced rule: ${both.choices.balanced.primary}`,
);
for (const r of out.regions.slice(0, 12))
  console.log(
    `  ${String(r.rank).padStart(2)} ${r.id.padEnd(24)} overall ${r.overall.toFixed(2)}  resilience ${r.resilience.toFixed(2)}  feasibility ${r.feasibility.toFixed(2)}  filled ${r.filled.length}`,
  );
