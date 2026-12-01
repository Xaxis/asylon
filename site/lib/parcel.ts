import "server-only";
import { type ParcelNeed, type ParcelNeedId, parcelSpec, plan } from "@asylon/model";
import { type Choice, choice } from "./choice";
import { exists, readJson } from "./repo";
import { villageData } from "./village";

/** A way to check, written for one country's surveys and rules. */
interface Method {
  why?: string;
  how: string;
  sources: string[];
}
interface Check extends Method {
  id: ParcelNeedId;
  why: string;
  /** The same check written for other countries, by ISO code, in place of the default. */
  by_country?: Record<string, Method>;
}
interface ParcelFile {
  /** Whose surveys and rules the default methods name. */
  written_for: { country: string; place: string };
  checks: Check[];
}
interface Gauge {
  site: string;
  name: string;
  drainage_km2: number;
  from_year: number;
  to_year: number;
  months: { month: string; years: number; median_lps: number; lowest_lps: number }[];
  driest_month: string;
  lowest_month: { month: string; lps: number };
}
interface Soil {
  area: string;
  name: string;
  acres: number;
  prime_pct: number;
  prime_if_drained_pct: number;
  statewide_pct: number;
  not_prime_pct: number;
}
/** CONEAT productivity across a catastral section or a department (Uruguay). */
export interface Coneat {
  area: string;
  name: string;
  padrones: number;
  hectares: number;
  mean_index: number;
  at_or_above_mean_pct: number;
  below_50_pct: number;
}
/** The nearest Dinagua gauge that measures flow to a search place (Uruguay); no flows are open. */
export interface FlowGauge {
  near: string;
  km: number;
  station: number;
  name: string;
  river: string;
  drainage_km2: number;
  from_year: number;
}
interface RegionFacts {
  sources: string[];
  gauges: Gauge[];
  soils: Soil[];
  coneat?: Coneat[];
  flow_gauges?: FlowGauge[];
}
interface Facts {
  regions: Record<string, RegionFacts>;
}

export interface ParcelRow {
  why: string;
  how: string;
  sources: string[];
  need: ParcelNeed;
  /** The same threshold for the village grown to full size, if it applies there. */
  grown: ParcelNeed | null;
  /** Where this way to check was written for, when that is not the chosen region's country. */
  writtenFor: string | null;
}
export interface ParcelChecklist {
  region: Choice["regions"][number];
  people: number;
  grown: number;
  rows: ParcelRow[];
  /** The whole land with more meat in the diet, for the note under the land rows. */
  meatLand: ParcelNeed | null;
  facts: RegionFacts | null;
  /** Where the borrowed ways to check were written for, when any row is not this country's own. */
  writtenFor: string | null;
}

/** The village at full size: the roadmap's last phase plans for 100. */
const GROWN = 100;

/**
 * The parcel checklist for the chosen region: each threshold the model computes at the planned
 * size and at full size, with how to check it in the region's country (data/parcel.json, the
 * check's `by_country` entry, else its default) and what the region's creeks and soils give
 * (data/derived/parcel-facts.json). Throws at build if the methods and the model drift.
 */
export function parcelChecklist(): ParcelChecklist | null {
  const c = choice();
  const region = c.regions.find((r) => r.role === "primary");
  const v = villageData();
  const climate = region ? v.climates[region.id] : undefined;
  if (!region || !climate) return null;
  const spec = (people: number, diet: "plant" | "meat") =>
    parcelSpec(plan(v.inputs, climate, { people, diet }), v.inputs);
  const now = spec(c.people, "plant");
  const full = spec(GROWN, "plant");
  const { checks, written_for } = readJson<ParcelFile>("data/parcel.json");
  const ids = new Set(checks.map((k) => k.id));
  for (const n of [...now, ...spec(c.people, "meat")])
    if (!ids.has(n.id)) throw new Error(`data/parcel.json has no check for ${n.id}`);
  const country = region.region.country;
  const rows = now.map((need): ParcelRow => {
    const check = checks.find((k) => k.id === need.id) as Check;
    const own = country === written_for.country ? check : check.by_country?.[country];
    return {
      need,
      grown: full.find((n) => n.id === need.id) ?? null,
      why: own?.why ?? check.why,
      how: (own ?? check).how,
      sources: (own ?? check).sources,
      writtenFor: own ? null : written_for.place,
    };
  });
  const facts = exists("data/derived/parcel-facts.json")
    ? readJson<Facts>("data/derived/parcel-facts.json").regions[region.id]
    : undefined;
  return {
    region,
    people: c.people,
    grown: GROWN,
    rows,
    meatLand: spec(c.people, "meat").find((n) => n.id === "land") ?? null,
    facts: facts ?? null,
    writtenFor: rows.some((r) => r.writtenFor) ? written_for.place : null,
  };
}

/** What the 3D village draws for a size: homes, panel area and cropland, from the plan. */
export function villageSizes(people: number): {
  households: number;
  panelM2: number;
  cropAcres: number;
} | null {
  const c = choice();
  const region = c.regions.find((r) => r.role === "primary");
  const v = villageData();
  const climate = region ? v.climates[region.id] : undefined;
  if (!climate) return null;
  const p = plan(v.inputs, climate, { people, diet: "plant" });
  const spec = parcelSpec(p, v.inputs);
  const households = p.systems
    .find((s) => s.system === "shelter")
    ?.quantities.find((q) => q.id === "households")?.value.value;
  return {
    households: Math.round(households ?? 0),
    panelM2: spec.find((n) => n.id === "solar")?.value.value ?? 0,
    cropAcres: p.land.cropland_acres.value,
  };
}
