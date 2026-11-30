/**
 * Site scoring. Every criterion becomes a score from 0 to 10 (10 best for the village) by a stated
 * rule; criteria fall on two axes, resilience (how well the place protects people) and feasibility
 * (whether ordinary people can get there, settle and thrive); each axis is a weighted mean.
 *
 * Resilience weights are derived from the threat model: each threat's importance (likelihood x
 * severity x how much location matters) is shared among the site criteria it names. Feasibility
 * weights are design choices, stated here, and adjustable on the site.
 */

export type Axis = "resilience" | "feasibility";

export interface Criterion {
  id: string;
  label: string;
  axis: Axis;
  /** How the raw value becomes 0 to 10, in words, for the site. */
  rule: string;
  /** computed: from coordinates and public datasets by scripts/; researched: from data/sites/. */
  basis: "computed" | "researched" | "both";
}

export const CRITERIA: Criterion[] = [
  // Resilience: what the place does for people when things go wrong.
  {
    id: "nuclear_distance",
    label: "Distance from likely nuclear targets",
    axis: "resilience",
    basis: "computed",
    rule: "Distance to the nearest tier 1 or 2 target (edge of a missile field): 0 at 30 km or less, 10 at 400 km or more, linear between.",
  },
  {
    id: "fallout_upwind",
    label: "Clear of fallout from upwind targets",
    axis: "resilience",
    basis: "computed",
    rule: "10 x exp(-E / 2), where E sums each target's weight x exp(-distance / the 510 km caution distance) x a Gaussian, 45 degrees wide, in the angle between the target and the direction the upper-level wind comes from (data/inputs/fallout.json).",
  },
  {
    id: "city_distance",
    label: "Distance from large cities",
    axis: "resilience",
    basis: "computed",
    rule: "Distance to the nearest metropolitan area over 500,000: 0 at 50 km, 10 at 300 km.",
  },
  {
    id: "corridor_distance",
    label: "Off the main transport corridors",
    axis: "resilience",
    basis: "computed",
    rule: "Distance to the nearest major highway in Natural Earth's 10 m roads (motorways and the main national routes, the same standard worldwide): 0 at 2 km, 10 at 40 km.",
  },
  {
    id: "isolation",
    label: "Low surrounding population",
    axis: "resilience",
    basis: "both",
    rule: "Population of towns within 200 km on a log scale (10 at 20,000 or fewer, 0 at 2 million or more), averaged with local population density on a log scale (10 at 2 per km2 or fewer, 0 at 200 or more).",
  },
  {
    id: "seismic",
    label: "Earthquake exposure",
    axis: "resilience",
    basis: "computed",
    rule: "10 x exp(-H / 6), where H counts M6+ within 150 km plus 3 x M7+ within 300 km since 1900.",
  },
  {
    id: "volcanic",
    label: "Volcano exposure",
    axis: "resilience",
    basis: "computed",
    rule: "Distance to the nearest Holocene volcano: 0 at 20 km, 10 at 300 km, less 1 for each volcano within 100 km.",
  },
  {
    id: "tsunami",
    label: "Tsunami exposure",
    axis: "resilience",
    basis: "researched",
    rule: "Researched score; a sensibly sited parcel above inundation scores high.",
  },
  {
    id: "flood_landslide",
    label: "Flood and landslide exposure",
    axis: "resilience",
    basis: "researched",
    rule: "Researched score.",
  },
  {
    id: "wildfire",
    label: "Wildfire exposure",
    axis: "resilience",
    basis: "researched",
    rule: "Researched score.",
  },
  {
    id: "island",
    label: "A border the sea can close",
    axis: "resilience",
    basis: "computed",
    rule: "10 in a country whose only borders are the sea (New Zealand, Australia, Iceland, the Faroes, Japan); 5 on an island reached only by sea in a country with land borders; 3 on an island with a land border or a fixed link to a continent; 0 on a continent.",
  },
  {
    id: "geomagnetic",
    label: "Geomagnetic storm exposure",
    axis: "resilience",
    basis: "computed",
    rule: "Absolute geomagnetic latitude: 10 at 45 degrees or below, 0 at 70 degrees, linear between.",
  },
  {
    id: "climate_2075",
    label: "Climate stability to 2075",
    axis: "resilience",
    basis: "researched",
    rule: "Researched score from projections, with the 2050 model change shown alongside.",
  },
  {
    id: "nuclear_winter_food",
    label: "Food in a nuclear winter",
    axis: "resilience",
    basis: "researched",
    rule: "Country food calorie change in the 150 Tg case (Xia et al. 2022): 10 x (1 + change / 100), held between 0 and 10.",
  },
  {
    id: "water",
    label: "Water abundance",
    axis: "resilience",
    basis: "both",
    rule: "Researched water score averaged with annual precipitation (0 at 300 mm, 10 at 1,200 mm).",
  },
  {
    id: "growing",
    label: "Growing season and soil",
    axis: "resilience",
    basis: "both",
    rule: "Growing degree days above 5 C (0 at 600, 10 at 2,200), averaged with the researched soil score.",
  },
  {
    id: "hydro",
    label: "Small hydro potential",
    axis: "resilience",
    basis: "computed",
    rule: "Relief within 20 km x annual precipitation (m) on a log scale: 0 at 50, 10 at 2,000.",
  },
  {
    id: "solar",
    label: "Solar resource",
    axis: "resilience",
    basis: "computed",
    rule: "Mean all-sky irradiance: 0 at 2.2, 10 at 4.8 kWh per m2 per day.",
  },
  {
    id: "rule_of_law",
    label: "Rule of law",
    axis: "resilience",
    basis: "researched",
    rule: "WJP Rule of Law Index: 0 at 0.45, 10 at 0.90.",
  },
  {
    id: "political_stability",
    label: "Political stability",
    axis: "resilience",
    basis: "researched",
    rule: "World Bank WGI estimate: 0 at -0.5, 10 at 1.5.",
  },
  {
    id: "privacy",
    label: "Privacy from surveillance",
    axis: "resilience",
    basis: "researched",
    rule: "Researched country score.",
  },
  // Feasibility: whether ordinary people can actually do this here.
  {
    id: "residency",
    label: "Residency for US citizens",
    axis: "feasibility",
    basis: "researched",
    rule: "Researched country score; 10 for a US citizen in the US.",
  },
  {
    id: "foreign_land",
    label: "Land open to the founders",
    axis: "feasibility",
    basis: "researched",
    rule: "Researched country score; 10 where the founders may buy freely.",
  },
  {
    id: "land_cost",
    label: "Land cost",
    axis: "feasibility",
    basis: "researched",
    rule: "Midpoint price per acre on a log scale: 10 at 1,000 USD or less, 0 at 30,000 USD or more.",
  },
  {
    id: "building",
    label: "Freedom to build",
    axis: "feasibility",
    basis: "researched",
    rule: "Researched score.",
  },
  {
    id: "density_legal",
    label: "A village is legal here",
    axis: "feasibility",
    basis: "researched",
    rule: "Researched score: can 10 to 100 people live on one holding.",
  },
  {
    id: "water_rights",
    label: "Water rights obtainable",
    axis: "feasibility",
    basis: "researched",
    rule: "Researched score.",
  },
  {
    id: "hydro_permit",
    label: "Small hydro permittable",
    axis: "feasibility",
    basis: "researched",
    rule: "Researched score.",
  },
  {
    id: "property_rights",
    label: "Property rights",
    axis: "feasibility",
    basis: "researched",
    rule: "International Property Rights Index: 0 at 4.0, 10 at 8.5.",
  },
  {
    id: "tax",
    label: "Tax burden",
    axis: "feasibility",
    basis: "researched",
    rule: "Researched score.",
  },
  {
    id: "community",
    label: "Local community and skills",
    axis: "feasibility",
    basis: "researched",
    rule: "Researched score.",
  },
  {
    id: "healthcare",
    label: "Healthcare access",
    axis: "feasibility",
    basis: "researched",
    rule: "Researched score.",
  },
  {
    id: "resupply",
    label: "Resupply and access",
    axis: "feasibility",
    basis: "researched",
    rule: "Researched score.",
  },
  {
    id: "firearms",
    label: "Lawful self-defense context",
    axis: "feasibility",
    basis: "researched",
    rule: "Researched score, recorded as a legal factor only.",
  },
];

export const CRITERION = Object.fromEntries(CRITERIA.map((c) => [c.id, c])) as Record<
  string,
  Criterion
>;

/** Feasibility weights: design choices. The research names why each matters. */
export const FEASIBILITY_WEIGHTS: Record<string, number> = {
  residency: 3,
  foreign_land: 3,
  density_legal: 3,
  land_cost: 2,
  building: 2,
  water_rights: 2,
  property_rights: 1.5,
  community: 1.5,
  healthcare: 1.5,
  resupply: 1.5,
  hydro_permit: 1,
  tax: 1,
  firearms: 0.5,
};

/** Resilience criteria that matter for daily life whatever happens, with a floor weight each. */
export const RESILIENCE_FLOOR: Record<string, number> = {
  water: 1,
  growing: 1,
  hydro: 0.5,
  solar: 0.25,
  climate_2075: 0.5,
  rule_of_law: 0.5,
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const linear = (x: number, at0: number, at10: number) =>
  10 * clamp01((x - at0) / (at10 - at0));
export const logScale = (x: number, at0: number, at10: number) =>
  x <= 0
    ? at10 < at0
      ? 10
      : 0
    : 10 * clamp01((Math.log(x) - Math.log(at0)) / (Math.log(at10) - Math.log(at0)));
export const mean = (xs: (number | null | undefined)[]) => {
  const v = xs.filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
};

// Threat-derived weights -----------------------------------------------------------------------

export interface ThreatForWeights {
  id: string;
  likelihood: { p_low: number | null; p_high: number | null };
  severity: number;
  location_sensitivity: { level: number; criteria: string[] };
}

/**
 * How much each resilience criterion matters, from the threats. A threat's importance is its
 * midpoint probability over the horizon x `severityStep` to the power (severity - 1) x location
 * sensitivity / 3: each level of the severity scale counts `severityStep` times the one below, so
 * rarer, worse events are not discounted against common, milder ones (the scale's levels are
 * roughly an order of magnitude apart in harm; the default of 3 is a deliberately cautious middle).
 * Threats with no credible probability use `unknownP` (stated on the site). Each threat's
 * importance is split evenly among every criterion it names; the shares that fall on feasibility
 * criteria are dropped rather than handed to the resilience ones. The floor weights are added and
 * the result scaled so the resilience weights sum to 100.
 */
export function threatWeights(
  threats: ThreatForWeights[],
  opts: { unknownP?: number; severityStep?: number } = {},
): {
  weights: Record<string, number>;
  contributions: { threat: string; criterion: string; share: number }[];
} {
  const unknownP = opts.unknownP ?? 0.05;
  const step = opts.severityStep ?? 3;
  const raw: Record<string, number> = {};
  const contributions: { threat: string; criterion: string; share: number }[] = [];
  const resilience = new Set(CRITERIA.filter((c) => c.axis === "resilience").map((c) => c.id));
  for (const t of threats) {
    const named = t.location_sensitivity.criteria;
    if (!named.length || t.location_sensitivity.level <= 0) continue;
    const { p_low, p_high } = t.likelihood;
    const p =
      p_low !== null && p_high !== null ? (p_low + p_high) / 2 : (p_high ?? p_low ?? unknownP);
    const importance = p * step ** (t.severity - 1) * (t.location_sensitivity.level / 3);
    for (const c of named) {
      if (!resilience.has(c)) continue;
      const share = importance / named.length;
      raw[c] = (raw[c] ?? 0) + share;
      contributions.push({ threat: t.id, criterion: c, share });
    }
  }
  const total = Object.values(raw).reduce((s, x) => s + x, 0) || 1;
  const floorTotal = Object.values(RESILIENCE_FLOOR).reduce((s, x) => s + x, 0);
  // Threat-driven weight carries 80 of the 100 points, the daily-life floor the other 20.
  const weights: Record<string, number> = {};
  for (const id of resilience) {
    weights[id] = ((raw[id] ?? 0) / total) * 80 + ((RESILIENCE_FLOOR[id] ?? 0) / floorTotal) * 20;
  }
  return { weights, contributions };
}

// Scoring ----------------------------------------------------------------------------------------

export type Scores = Record<string, number | null>;

export interface Ranked {
  id: string;
  resilience: number;
  feasibility: number;
  overall: number;
}

/** Weighted mean over the criteria that have a score; missing scores drop out of both sums. */
export function axisScore(scores: Scores, weights: Record<string, number>, axis: Axis): number {
  let num = 0;
  let den = 0;
  for (const c of CRITERIA) {
    if (c.axis !== axis) continue;
    const w = weights[c.id] ?? 0;
    const s = scores[c.id];
    if (w <= 0 || s === null || s === undefined || !Number.isFinite(s)) continue;
    num += w * s;
    den += w;
  }
  return den ? num / den : 0;
}

/**
 * Overall score: a weighted geometric mean of the two axes, so a place cannot win on one axis
 * while failing the other. `balance` is the resilience share, 0 to 1.
 */
export function overall(resilience: number, feasibility: number, balance = 0.5): number {
  const r = Math.max(0.1, resilience);
  const f = Math.max(0.1, feasibility);
  return Math.exp(balance * Math.log(r) + (1 - balance) * Math.log(f));
}

export function rank(
  all: { id: string; scores: Scores }[],
  weights: Record<string, number>,
  balance = 0.5,
): Ranked[] {
  return all
    .map(({ id, scores }) => {
      const resilience = axisScore(scores, weights, "resilience");
      const feasibility = axisScore(scores, weights, "feasibility");
      return { id, resilience, feasibility, overall: overall(resilience, feasibility, balance) };
    })
    .sort((a, b) => b.overall - a.overall);
}

// Fallout exposure ---------------------------------------------------------------------------------

export interface Target {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  kind: string;
  tier: number;
  radius_km: number;
}

/** A target's weight in the fallout sum: dispersed missile fields draw hundreds of ground bursts. */
export function targetWeight(t: Target): number {
  const tier = t.tier === 1 ? 1 : t.tier === 2 ? 0.5 : 0.2;
  const kind =
    t.kind === "icbm_field" ? 8 : t.kind === "bomber_base" || t.kind === "ssbn_base" ? 2 : 1;
  return tier * kind;
}
