/**
 * The site criteria's rules, as code: every raw fact about a region becomes a score from 0 to 10
 * (10 best for the village). The rules are the ones CRITERIA states in words (scoring.ts); the
 * facts come from scripts/ (computed from public datasets) and data/sites/ (researched). Pure, no
 * I/O, so the build script, the tests and the site's weight explorer all share them.
 */
import { angleBetween, bearingDeg, distanceKm } from "./geo.ts";
import { linear, logScale, mean, type Scores, type Target, targetWeight } from "./scoring.ts";

/** A researched score as data/sites/ records it. */
export interface Scored {
  score: number | null;
}

export interface RegionFacts {
  id: string;
  country: string;
  lat: number;
  lon: number;
  /** Computed by scripts/ (data/derived/). */
  city_500k_km: number | null;
  pop_within_200km: number | null;
  quakes_m6_150km: number | null;
  quakes_m7_300km: number | null;
  volcano_nearest_km: number | null;
  volcanoes_within_100km: number | null;
  geomagnetic_lat: number | null;
  relief_20km_m: number | null;
  precip_mm: number | null;
  gdd5: number | null;
  solar_kwh_m2_day: number | null;
  /** Mean upper-level wind, the direction it blows from, degrees clockwise from north. */
  wind_from_deg: number | null;
  /** Researched (data/sites/<group>.json). */
  pop_density: number | null;
  land_cost_usd_acre: number | null;
  researched: Record<string, number | null>;
  /** Country facts (data/sites/countries-<group>.json). */
  wjp_rule_of_law: number | null;
  wgi_political_stability: number | null;
  ipri_property_rights: number | null;
  nuclear_winter_food_pct: number | null;
  country_scores: Record<string, number | null>;
  island: IslandKind;
}

/**
 * Whether the sea can close a border: an island country (sea borders only), an island reached
 * only by sea inside a country with land borders, an island with a land border or fixed link to
 * a continent, or the mainland.
 */
export type IslandKind = "island_country" | "island_in_country" | "linked_island" | "mainland";
export const ISLAND_SCORE: Record<IslandKind, number> = {
  island_country: 10,
  island_in_country: 5,
  linked_island: 3,
  mainland: 0,
};

/** Countries whose only borders are the sea, as the island criterion's rule names them. */
export const ISLAND_COUNTRIES: ReadonlySet<string> = new Set(["NZ", "AU", "IS", "FO", "JP"]);
/** Island countries with a land border or a fixed link to a continent. */
export const LINKED_ISLANDS: ReadonlySet<string> = new Set(["GB", "IE"]);
/** The one candidate region on an island reached only by sea inside a country with land borders. */
const ISLANDS_IN_COUNTRY: ReadonlySet<string> = new Set(["ca-bc-vancouver-island"]);

/** Whether the sea can close a region's border, by its country and, for one region, its id. */
export function islandOf(id: string, country: string): IslandKind {
  if (ISLAND_COUNTRIES.has(country)) return "island_country";
  if (ISLANDS_IN_COUNTRY.has(id)) return "island_in_country";
  if (LINKED_ISLANDS.has(country)) return "linked_island";
  return "mainland";
}

/** The researched scores a region's file in data/sites/ holds, each `{ score, note, sources }`. */
export const RESEARCHED_SCORES = [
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
] as const;

/** Fallout parameters, from data/inputs/fallout.json. */
export interface FalloutParams {
  /** Distance over which a target's fallout weight falls by e (the caution distance). */
  decay_km: number;
  /** Half-angle of the downwind cone; the Gaussian's width. */
  half_angle_deg: number;
}

/** The nearest tier 1 or 2 target, measured to the edge of a dispersed one. */
export function nearestTarget(
  p: { lat: number; lon: number },
  targets: Target[],
): { target: Target; km: number } | null {
  let best: { target: Target; km: number } | null = null;
  for (const t of targets) {
    if (t.tier > 2) continue;
    const km = Math.max(0, distanceKm(p, t) - t.radius_km);
    if (!best || km < best.km) best = { target: t, km };
  }
  return best;
}

/**
 * Upwind fallout exposure: each target's weight, fading with distance, counted in proportion to
 * how squarely it sits upwind of the site (a Gaussian in the angle between the bearing to it and
 * the direction the wind comes from). Returns the sum and the five largest contributors.
 */
export function falloutExposure(
  p: { lat: number; lon: number; wind_from_deg: number },
  targets: Target[],
  params: FalloutParams,
): { exposure: number; top: { id: string; name: string; km: number; share: number }[] } {
  const parts = targets.map((t) => {
    const km = Math.max(0, distanceKm(p, t) - t.radius_km);
    const off = angleBetween(bearingDeg(p, t), p.wind_from_deg);
    const share =
      targetWeight(t) *
      Math.exp(-km / params.decay_km) *
      Math.exp(-0.5 * (off / params.half_angle_deg) ** 2);
    return { id: t.id, name: t.name, km: Math.round(km), share };
  });
  const exposure = parts.reduce((s, x) => s + x.share, 0);
  const top = parts
    .filter((x) => x.share > 1e-4)
    .sort((a, b) => b.share - a.share)
    .slice(0, 5);
  return { exposure, top };
}

const n = (x: number | null | undefined): x is number =>
  typeof x === "number" && Number.isFinite(x);
const or = <T>(x: number | null | undefined, f: (v: number) => T): T | null => (n(x) ? f(x) : null);

/** Every criterion's score for one region, by the rules in CRITERIA. */
export function criterionScores(f: RegionFacts, targets: Target[], fallout: FalloutParams): Scores {
  const r = f.researched;
  const nearest = nearestTarget(f, targets);
  const precipScore = or(f.precip_mm, (v) => linear(v, 300, 1200));
  return {
    nuclear_distance: nearest ? linear(nearest.km, 30, 400) : null,
    fallout_upwind: n(f.wind_from_deg)
      ? 10 *
        Math.exp(
          -falloutExposure({ ...f, wind_from_deg: f.wind_from_deg }, targets, fallout).exposure / 2,
        )
      : null,
    city_distance: or(f.city_500k_km, (v) => linear(v, 50, 300)),
    isolation: mean([
      or(f.pop_within_200km, (v) => logScale(Math.max(v, 1), 20_000_000, 20_000)),
      or(f.pop_density, (v) => logScale(Math.max(v, 0.01), 200, 2)),
    ]),
    seismic:
      n(f.quakes_m6_150km) && n(f.quakes_m7_300km)
        ? 10 * Math.exp(-(f.quakes_m6_150km + 3 * f.quakes_m7_300km) / 6)
        : null,
    volcanic: n(f.volcano_nearest_km)
      ? Math.max(0, linear(f.volcano_nearest_km, 20, 300) - (f.volcanoes_within_100km ?? 0))
      : null,
    tsunami: r.tsunami ?? null,
    flood_landslide: r.flood_landslide ?? null,
    wildfire: r.wildfire ?? null,
    geomagnetic: or(f.geomagnetic_lat, (v) => linear(Math.abs(v), 70, 45)),
    climate_2075: r.climate_2075 ?? null,
    nuclear_winter_food: or(f.nuclear_winter_food_pct, (v) =>
      Math.min(10, Math.max(0, 10 * (1 + v / 100))),
    ),
    water: mean([r.water, precipScore]),
    growing: mean([or(f.gdd5, (v) => linear(v, 600, 2200)), r.soil]),
    hydro:
      n(f.relief_20km_m) && n(f.precip_mm)
        ? logScale(Math.max(f.relief_20km_m * (f.precip_mm / 1000), 1), 50, 2000)
        : null,
    solar: or(f.solar_kwh_m2_day, (v) => linear(v, 2.2, 4.8)),
    rule_of_law: or(f.wjp_rule_of_law, (v) => linear(v, 0.45, 0.9)),
    political_stability: or(f.wgi_political_stability, (v) => linear(v, -0.5, 1.5)),
    privacy: f.country_scores.privacy ?? null,
    island: ISLAND_SCORE[f.island],
    residency: f.country_scores.residency ?? null,
    foreign_land: f.country_scores.foreign_land ?? null,
    land_cost: or(f.land_cost_usd_acre, (v) => logScale(v, 30_000, 1_000)),
    building: r.building ?? null,
    density_legal: r.density_legal ?? null,
    water_rights: r.water_rights ?? null,
    hydro_permit: r.hydro_permit ?? null,
    property_rights: or(f.ipri_property_rights, (v) => linear(v, 4, 8.5)),
    tax: r.tax ?? null,
    community: r.community ?? null,
    healthcare: r.healthcare ?? null,
    resupply: r.resupply ?? null,
    firearms: r.firearms ?? null,
  };
}

const median = (xs: number[]): number => {
  const v = [...xs].sort((a, b) => a - b);
  const h = v.length / 2;
  return v.length % 2
    ? (v[Math.floor(h)] as number)
    : ((v[h - 1] as number) + (v[h] as number)) / 2;
};

/**
 * Fills each missing score with the median across countries, each country counted once (the
 * median of its own regions), so a gap in the research neither helps nor hurts a region and the
 * many United States regions do not set the value for everyone else. Returns which were filled.
 */
export function fillGaps(
  all: { id: string; country: string; scores: Scores }[],
): Record<string, string[]> {
  const filled: Record<string, string[]> = {};
  const ids = new Set(all.flatMap((r) => Object.keys(r.scores)));
  for (const c of ids) {
    const byCountry = new Map<string, number[]>();
    for (const r of all) {
      const s = r.scores[c];
      if (n(s)) byCountry.set(r.country, [...(byCountry.get(r.country) ?? []), s]);
    }
    if (!byCountry.size) continue;
    const mid = median([...byCountry.values()].map(median));
    for (const r of all) {
      if (n(r.scores[c])) continue;
      r.scores[c] = mid;
      filled[r.id] = [...(filled[r.id] ?? []), c];
    }
  }
  return filled;
}

/** The places a region must reach in a variant ranking to count toward the choice. */
export const TOP_PLACES = 5;

/** How many of the variant rankings put a region in the top `n`. */
export const topCount = (ranks: (number | null)[], n = TOP_PLACES) =>
  ranks.filter((r) => r !== null && r <= n).length;

/**
 * The choice rule, fixed before the last data corrections came in. The primary is the region in
 * the top five under the most variants, ties broken by the published rank. Each backup is the next
 * by the same count from a country not yet chosen: a backup in the same country fails for the same
 * national reasons (food in a nuclear winter, political stability, residency law).
 */
export function chooseSites(
  regions: { id: string; country: string; rank: number | null; variant_ranks: (number | null)[] }[],
  backups = 2,
): { primary: string; backups: string[] } {
  const order = [...regions].sort(
    (a, b) =>
      topCount(b.variant_ranks) - topCount(a.variant_ranks) || (a.rank ?? 999) - (b.rank ?? 999),
  );
  const chosen: typeof order = [];
  for (const r of order) {
    if (chosen.length > backups) break;
    if (chosen.some((c) => c.country === r.country)) continue;
    chosen.push(r);
  }
  const [primary, ...rest] = chosen;
  if (!primary) throw new Error("chooseSites: no regions");
  return { primary: primary.id, backups: rest.map((r) => r.id) };
}

/**
 * A primary and backups from an order already decided (the founding circle's count): the first
 * place, then the backups by chooseSites' rule, each the next in the order from a country not yet
 * chosen. When the order has too few countries for that, the rest are the next in the order,
 * outside the primary's country first, and `fromOtherCountries` says how many followed the rule.
 */
export function pickFromOrder(
  order: readonly string[],
  countryOf: (id: string) => string,
  backups = 2,
): { primary: string; backups: string[]; fromOtherCountries: number } {
  const rule = chooseSites(
    order.map((id, i) => ({ id, country: countryOf(id), rank: i + 1, variant_ranks: [] })),
    backups,
  );
  const chosen = [rule.primary, ...rule.backups];
  const home = countryOf(rule.primary);
  for (const fits of [(id: string) => countryOf(id) !== home, () => true])
    for (const id of order)
      if (chosen.length <= backups && !chosen.includes(id) && fits(id)) chosen.push(id);
  return {
    primary: rule.primary,
    backups: chosen.slice(1),
    fromOtherCountries: rule.backups.length,
  };
}
