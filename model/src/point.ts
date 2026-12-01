/**
 * What can honestly be said about a point that is not yet a researched region: the criteria the
 * repository's own data can score for it on request, and, for every other criterion, what it still
 * needs. A point gets no overall score and no rank: a criterion it cannot compute is left out, never
 * filled with a median or a guess. It becomes a region only once its research is written in data/
 * with sources and `pnpm data` has scored it like every other.
 *
 * Pure, no I/O: the caller passes the targets (data/targets.csv) and the country's research record
 * (data/sites/countries-<group>.json), if the country has one.
 */
import { CRITERIA, type Criterion, type Target } from "./scoring.ts";
import {
  criterionScores,
  type FalloutParams,
  ISLAND_COUNTRIES,
  type IslandKind,
  nearestTarget,
  type RegionFacts,
} from "./sites.ts";

/** Where a criterion's facts come from when the place is only a point. */
export type PointSource =
  /** The point itself and a dataset the repository holds in data/. */
  | { kind: "point"; data: string }
  /** The country's research record, field by field. */
  | { kind: "country"; fields: string[] }
  /** The island rule: known from the country only where the country is an island country. */
  | { kind: "island" }
  /** Region research and datasets the scripts fetch for a listed region; none held for a point. */
  | { kind: "region"; research: string[]; datasets: { what: string; script: string }[] };

const POWER = { what: "NASA POWER climatology at the point", script: "scripts/geo-climate.ts" };

/** For every criterion, where a point's value would come from. */
export const POINT_SOURCES: Record<string, PointSource> = {
  nuclear_distance: { kind: "point", data: "data/targets.csv" },
  fallout_upwind: {
    kind: "region",
    research: [],
    datasets: [
      {
        what: "the mean upper-level wind at the point (NCEP/NCAR Reanalysis 1), held only for listed regions as fallout_wind_<region id> in data/inputs/fallout.json",
        script: "data/inputs/fallout.json",
      },
    ],
  },
  city_distance: {
    kind: "region",
    research: [],
    datasets: [{ what: "Natural Earth populated places", script: "scripts/geo-cities.ts" }],
  },
  isolation: {
    kind: "region",
    research: ["pop_density"],
    datasets: [{ what: "the GHS-POP 1 km population grid", script: "scripts/geo-population.ts" }],
  },
  seismic: {
    kind: "region",
    research: [],
    datasets: [{ what: "the USGS ComCat earthquake catalogue", script: "scripts/geo-hazards.ts" }],
  },
  volcanic: {
    kind: "region",
    research: [],
    datasets: [
      { what: "the Smithsonian GVP Holocene volcano list", script: "scripts/geo-hazards.ts" },
    ],
  },
  tsunami: { kind: "region", research: ["tsunami"], datasets: [] },
  flood_landslide: { kind: "region", research: ["flood_landslide"], datasets: [] },
  wildfire: { kind: "region", research: ["wildfire"], datasets: [] },
  island: { kind: "island" },
  geomagnetic: {
    kind: "region",
    research: [],
    datasets: [
      {
        what: "the IGRF-14 dipole pole, which scripts/geo-relief.ts holds as a constant rather than in data/",
        script: "scripts/geo-relief.ts",
      },
    ],
  },
  climate_2075: { kind: "region", research: ["climate_2075"], datasets: [] },
  nuclear_winter_food: { kind: "country", fields: ["nuclear_winter_food"] },
  water: { kind: "region", research: ["water"], datasets: [POWER] },
  growing: { kind: "region", research: ["soil"], datasets: [POWER] },
  hydro: {
    kind: "region",
    research: [],
    datasets: [
      { what: "relief within 20 km from the Copernicus DEM", script: "scripts/geo-relief.ts" },
      POWER,
    ],
  },
  solar: { kind: "region", research: [], datasets: [POWER] },
  rule_of_law: { kind: "country", fields: ["wjp_rule_of_law"] },
  political_stability: { kind: "country", fields: ["wgi_political_stability"] },
  privacy: { kind: "country", fields: ["privacy"] },
  residency: { kind: "country", fields: ["residency"] },
  foreign_land: { kind: "country", fields: ["foreign_land"] },
  land_cost: { kind: "region", research: ["land_cost"], datasets: [] },
  building: { kind: "region", research: ["building"], datasets: [] },
  density_legal: { kind: "region", research: ["density_legal"], datasets: [] },
  water_rights: { kind: "region", research: ["water_rights"], datasets: [] },
  hydro_permit: { kind: "region", research: ["hydro_permit"], datasets: [] },
  property_rights: { kind: "country", fields: ["property_rights"] },
  tax: { kind: "region", research: ["tax"], datasets: [] },
  community: { kind: "region", research: ["community"], datasets: [] },
  healthcare: { kind: "region", research: ["healthcare"], datasets: [] },
  resupply: { kind: "region", research: ["resupply"], datasets: [] },
  firearms: { kind: "region", research: ["firearms"], datasets: [] },
};

/** A country's research record as data/sites/countries-<group>.json holds it. */
export type CountryRecord = { code: string; name?: string } & Record<string, unknown>;

export interface PointComputed {
  id: string;
  label: string;
  axis: Criterion["axis"];
  /** 0 to 10, two decimals, by the criterion's published rule. */
  score: number;
  rule: string;
  /** What the score was computed from, in words. */
  from: string;
  /** For nuclear distance: the nearest tier 1 or 2 target. */
  nearest_target?: { id: string; name: string; country: string; km: number };
}

export interface PointMissing {
  id: string;
  label: string;
  axis: Criterion["axis"];
  rule: string;
  /** What it would take, in words. */
  needs: string;
  /** Region research fields (data/sites/<group>.json) it reads. */
  research: string[];
  /** Country research fields (data/sites/countries-<group>.json) it reads, when the country lacks them. */
  country_fields: string[];
}

export interface PointModel {
  point: { lat: number; lon: number };
  country: string;
  country_researched: boolean;
  computed: PointComputed[];
  missing: PointMissing[];
}

const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const field = (c: CountryRecord | null, k: string): unknown =>
  c ? (c[k] as { value?: unknown; score?: unknown } | undefined) : undefined;
const countryValue = (c: CountryRecord | null, k: string) =>
  num((field(c, k) as { value?: unknown } | undefined)?.value);
const scoreOf = (c: CountryRecord | null, k: string) =>
  num((field(c, k) as { score?: unknown } | undefined)?.score);

/** Whether the country record holds the number a country field's criterion reads. */
function hasCountryField(c: CountryRecord | null, k: string): boolean {
  return k === "privacy" || k === "residency" || k === "foreign_land"
    ? scoreOf(c, k) !== null
    : countryValue(c, k) !== null;
}

const round2 = (x: number) => Math.round(x * 100) / 100;

/**
 * Models one point: the criteria the repository can score for it now, and what every other
 * criterion still needs. `country` is the ISO 3166 code; `record` is its research, or null.
 */
export function modelPoint(
  p: { lat: number; lon: number; country: string },
  record: CountryRecord | null,
  targets: Target[],
  fallout: FalloutParams,
): PointModel {
  const country = p.country.toUpperCase();
  const island: IslandKind = ISLAND_COUNTRIES.has(country) ? "island_country" : "mainland";
  // Only what the point and the country's record can supply; every region fact stays null.
  const facts: RegionFacts = {
    id: "point",
    country,
    lat: p.lat,
    lon: p.lon,
    city_500k_km: null,
    pop_within_200km: null,
    quakes_m6_150km: null,
    quakes_m7_300km: null,
    volcano_nearest_km: null,
    volcanoes_within_100km: null,
    geomagnetic_lat: null,
    relief_20km_m: null,
    precip_mm: null,
    gdd5: null,
    solar_kwh_m2_day: null,
    wind_from_deg: null,
    pop_density: null,
    land_cost_usd_acre: null,
    researched: {},
    wjp_rule_of_law: countryValue(record, "wjp_rule_of_law"),
    wgi_political_stability: countryValue(record, "wgi_political_stability"),
    ipri_property_rights: countryValue(record, "property_rights"),
    nuclear_winter_food_pct: countryValue(record, "nuclear_winter_food"),
    country_scores: {
      privacy: scoreOf(record, "privacy"),
      residency: scoreOf(record, "residency"),
      foreign_land: scoreOf(record, "foreign_land"),
    },
    island,
  };
  const scores = criterionScores(facts, targets, fallout);
  const nearest = nearestTarget(p, targets);
  const name = record?.name ?? country;

  const computed: PointComputed[] = [];
  const missing: PointMissing[] = [];
  for (const c of CRITERIA) {
    const src = POINT_SOURCES[c.id];
    const s = scores[c.id];
    const base = { id: c.id, label: c.label, axis: c.axis, rule: c.rule };
    // A criterion is computed only when its source is one a point has, and the value is there.
    let from: string | null = null;
    if (src?.kind === "point" && c.id === "nuclear_distance" && nearest) from = src.data;
    else if (src?.kind === "island" && island === "island_country")
      from = `${name} is a country whose only borders are the sea`;
    else if (src?.kind === "country" && src.fields.every((f) => hasCountryField(record, f)))
      from = `${name}'s research: ${src.fields.join(", ")}`;
    if (from !== null && typeof s === "number" && Number.isFinite(s)) {
      computed.push({
        ...base,
        score: round2(s),
        from,
        ...(c.id === "nuclear_distance" && nearest
          ? {
              nearest_target: {
                id: nearest.target.id,
                name: nearest.target.name,
                country: nearest.target.country,
                km: Math.round(nearest.km),
              },
            }
          : {}),
      });
      continue;
    }
    missing.push({ ...base, ...needsOf(c.id, src, name) });
  }
  return {
    point: { lat: p.lat, lon: p.lon },
    country,
    country_researched: record !== null,
    computed,
    missing,
  };
}

function needsOf(
  id: string,
  src: PointSource | undefined,
  country: string,
): Pick<PointMissing, "needs" | "research" | "country_fields"> {
  if (!src) return { needs: "No rule for a point.", research: [], country_fields: [] };
  switch (src.kind) {
    case "point":
      return {
        needs: `${src.data} has no target to measure from.`,
        research: [],
        country_fields: [],
      };
    case "island":
      return {
        needs: `Whether the point is on an island reached only by sea, or linked to a continent: known from the country only for island countries, and ${country} is not one.`,
        research: [],
        country_fields: [],
      };
    case "country":
      return {
        needs: `${country} has no researched ${src.fields.join(", ")} in data/sites/countries-<group>.json.`,
        research: [],
        country_fields: src.fields,
      };
    case "region": {
      const parts: string[] = [];
      if (src.research.length)
        parts.push(`region research (${src.research.join(", ")}) in data/sites/<group>.json`);
      for (const d of src.datasets) parts.push(`${d.what} (${d.script})`);
      return {
        needs: `Needs ${parts.join(" and ")}, which exist only once the place is a listed region.${id === "isolation" || id === "water" || id === "growing" ? " Half of it can never be filled by data alone." : ""}`,
        research: src.research,
        country_fields: [],
      };
    }
  }
}

/**
 * The score rubrics of data/SCHEMA.md's "Region research" section, by field: each `- **field**:`
 * bullet (or `- **a**, **b**:`), its continuation lines joined.
 */
export function parseRubrics(schemaMd: string): Record<string, string> {
  const start = schemaMd.indexOf("## Region research");
  if (start < 0) return {};
  const end = schemaMd.indexOf("\n## ", start + 1);
  const section = schemaMd.slice(start, end < 0 ? undefined : end);
  const at = section.indexOf("Score rubrics");
  if (at < 0) return {};
  const bullets: string[] = [];
  for (const line of section.slice(at).split("\n").slice(1)) {
    if (line.startsWith("- ")) bullets.push(line.slice(2).trim());
    else if (/^\s+\S/.test(line) && bullets.length)
      bullets[bullets.length - 1] += ` ${line.trim()}`;
  }
  const out: Record<string, string> = {};
  for (const b of bullets) {
    const m = /^((?:\*\*[a-z0-9_]+\*\*(?:,\s*)?)+):\s*(.+)$/.exec(b);
    if (!m) continue;
    for (const f of (m[1] ?? "").matchAll(/\*\*([a-z0-9_]+)\*\*/g))
      if (f[1]) out[f[1]] = (m[2] ?? "").trim();
  }
  return out;
}
