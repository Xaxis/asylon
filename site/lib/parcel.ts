import "server-only";
import { type ParcelNeed, type ParcelNeedId, parcelSpec, plan } from "@asylon/model";
import { type Choice, choice } from "./choice";
import { exists, readJson } from "./repo";
import { villageData } from "./village";

interface Check {
  id: ParcelNeedId;
  why: string;
  how: string;
  sources: string[];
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
interface Facts {
  sources: string[];
  regions: Record<string, { gauges: Gauge[]; soils: Soil[] }>;
}

export interface ParcelRow extends Omit<Check, "id"> {
  need: ParcelNeed;
  /** The same threshold for the village grown to full size, if it applies there. */
  grown: ParcelNeed | null;
}
export interface ParcelChecklist {
  region: Choice["regions"][number];
  people: number;
  grown: number;
  rows: ParcelRow[];
  /** The whole land with more meat in the diet, for the note under the land rows. */
  meatLand: ParcelNeed | null;
  facts: { gauges: Gauge[]; soils: Soil[]; sources: string[] } | null;
  /** Where the ways to check were written for, when that is not the chosen region's country. */
  writtenFor: string | null;
}

/** The village at full size: the roadmap's last phase plans for 100. */
const GROWN = 100;

/**
 * The parcel checklist for the chosen region: each threshold the model computes at the planned
 * size and at full size, with how to check it (data/parcel.json) and what the region's creeks and
 * soils give (data/derived/parcel-facts.json). Throws at build if the methods and the model drift.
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
  const { checks, written_for } = readJson<{
    checks: Check[];
    written_for: { country: string; place: string };
  }>("data/parcel.json");
  const ids = new Set(checks.map((k) => k.id));
  for (const n of [...now, ...spec(c.people, "meat")])
    if (!ids.has(n.id)) throw new Error(`data/parcel.json has no check for ${n.id}`);
  const rows = now.map((need) => {
    const { id: _, ...check } = checks.find((k) => k.id === need.id) as Check;
    return { need, grown: full.find((n) => n.id === need.id) ?? null, ...check };
  });
  const factsFile = exists("data/derived/parcel-facts.json")
    ? readJson<Facts>("data/derived/parcel-facts.json")
    : null;
  const facts = factsFile?.regions[region.id];
  return {
    region,
    people: c.people,
    grown: GROWN,
    rows,
    meatLand: spec(c.people, "meat").find((n) => n.id === "land") ?? null,
    facts: facts ? { ...facts, sources: factsFile?.sources ?? [] } : null,
    writtenFor: written_for.country === region.region.country ? null : written_for.place,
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
