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
    id: "isolation",
    label: "Low surrounding population",
    axis: "resilience",
    basis: "both",
    rule: "Everyone living within 200 km, from the GHS-POP 1 km population grid for 2025, on a log scale (10 at 20,000 or fewer, 0 at 20 million or more, the size of the largest metropolitan regions), averaged with local population density (of the municipalities, counties or districts the region's research names, never a wider statistical region) on a log scale (10 at 2 per km2 or fewer, 0 at 200 or more).",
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
    rule: "Researched water score averaged with annual precipitation (0 at 300 mm, 10 at 1,200 mm). The precipitation half scores the average year, not a dry one: no record fetched for every region gives its dry years, so drought counts only through the researched half.",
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
    rule: "Researched score: can 10 to 100 people live on one holding. 5 a small number of homes as of right and a discretionary route for the rest; 4 a lawful route to the whole village that needs a council's discretionary decision; 3 or below no ordinary route, so the village must be capped, split across titles or wait on a change to the plan itself.",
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

/** Of the 100 points of resilience weight, how many the daily-life floor holds; threats set the rest. */
export const RESILIENCE_FLOOR_POINTS = 20;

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

/**
 * A probability over `years` restated over 25, assuming a constant yearly rate:
 * 1 - (1 - p)^(25 / years).
 */
export function over25(p: number | null, years = 25): number | null {
  if (p === null || !Number.isFinite(p)) return null;
  if (years === 25) return p;
  return 1 - (1 - p) ** (25 / years);
}

export interface ThreatForWeights {
  id: string;
  likelihood: {
    p_low: number | null;
    p_high: number | null;
    horizon_years?: number;
    /** "region": the probability is already for the most exposed candidate region, not the world. */
    scope?: "world" | "region";
  };
  severity: number;
  location_sensitivity: { level: number; criteria: string[] };
}

/**
 * How much each level of severity counts against the one below, by default. Severity
 * (data/SCHEMA.md) is harm to people: regional disruption, national excess deaths, a global
 * catastrophe, then near-total. Each level reaches roughly ten times as many people as the one
 * below (a region 10^6 to 10^7, a nation 10^7 to 10^8, a tenth of humanity 8 x 10^8) and harms
 * them at least as badly, so ten is the step the scale itself implies. The site and the red team
 * also try the lower and higher steps in SEVERITY_STEP_CHOICES.
 */
export const SEVERITY_STEP = 10;
/** The severity steps offered beside the default: common harms weigh more, or the worst dominate. */
export const SEVERITY_STEP_CHOICES = { low: 3, high: 30 } as const;
/** The probabilities over 25 years a threat with none published may be counted at, by choice. */
export const UNKNOWN_P_CHOICES = [0.01, 0.05] as const;

export interface WeightOptions {
  /** Default SEVERITY_STEP. */
  severityStep?: number;
  /**
   * The probability assumed for a threat with none published. Default null: such a threat carries
   * no weight, because any number would be invented. The site lists them and offers UNKNOWN_P_CHOICES.
   */
  unknownP?: number | null;
  /**
   * Count threats whose probability is already regional (`likelihood.scope` "region": an
   * earthquake on a named fault, a fire season in a fire-prone region) as at least this severity.
   * Default none. The red team's variant uses 4: harm to the village comparable to a global event.
   */
  localSeverity?: number;
}

/**
 * How much each resilience criterion matters, from the threats. A threat's importance is its
 * midpoint probability over 25 years x `severityStep` to the power (severity - 1) x location
 * sensitivity / 3. Each threat's importance is split evenly among every criterion it names; the
 * shares that fall on feasibility criteria are dropped rather than handed to the resilience ones.
 * The floor weights are added and the result scaled so the resilience weights sum to 100.
 * `unweighted` lists the threats left out for want of a probability.
 */
export function threatWeights(
  threats: ThreatForWeights[],
  opts: WeightOptions = {},
): {
  weights: Record<string, number>;
  contributions: { threat: string; criterion: string; share: number }[];
  unweighted: string[];
} {
  const unknownP = opts.unknownP ?? null;
  const step = opts.severityStep ?? SEVERITY_STEP;
  const raw: Record<string, number> = {};
  const contributions: { threat: string; criterion: string; share: number }[] = [];
  const unweighted: string[] = [];
  const resilience = new Set(CRITERIA.filter((c) => c.axis === "resilience").map((c) => c.id));
  for (const t of threats) {
    const named = t.location_sensitivity.criteria;
    if (!named.length || t.location_sensitivity.level <= 0) continue;
    const p_low = over25(t.likelihood.p_low, t.likelihood.horizon_years);
    const p_high = over25(t.likelihood.p_high, t.likelihood.horizon_years);
    const p =
      p_low !== null && p_high !== null ? (p_low + p_high) / 2 : (p_high ?? p_low ?? unknownP);
    if (p === null) {
      unweighted.push(t.id);
      continue;
    }
    const severity =
      t.likelihood.scope === "region" && opts.localSeverity
        ? Math.max(t.severity, opts.localSeverity)
        : t.severity;
    const importance = p * step ** (severity - 1) * (t.location_sensitivity.level / 3);
    for (const c of named) {
      if (!resilience.has(c)) continue;
      const share = importance / named.length;
      raw[c] = (raw[c] ?? 0) + share;
      contributions.push({ threat: t.id, criterion: c, share });
    }
  }
  const total = Object.values(raw).reduce((s, x) => s + x, 0) || 1;
  const floorTotal = Object.values(RESILIENCE_FLOOR).reduce((s, x) => s + x, 0);
  // Threats carry the points of the 100 that the daily-life floor does not.
  const weights: Record<string, number> = {};
  for (const id of resilience) {
    weights[id] =
      ((raw[id] ?? 0) / total) * (100 - RESILIENCE_FLOOR_POINTS) +
      ((RESILIENCE_FLOOR[id] ?? 0) / floorTotal) * RESILIENCE_FLOOR_POINTS;
  }
  return { weights, contributions, unweighted };
}

/** Every resilience criterion weighted the same, summing to 100: a red-team variant. */
export function equalResilienceWeights(): Record<string, number> {
  const ids = CRITERIA.filter((c) => c.axis === "resilience").map((c) => c.id);
  return Object.fromEntries(ids.map((id) => [id, 100 / ids.length]));
}

// Scoring ----------------------------------------------------------------------------------------

export type Scores = Record<string, number | null>;

export interface Ranked {
  id: string;
  resilience: number;
  feasibility: number;
  overall: number;
  /** The legal criterion that capped practicality, when one did. */
  gated: string | null;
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
 * The criteria that decide whether a village is lawful there at all. A place where members cannot
 * stay, cannot own the land or cannot build more than one house is not a slightly worse place for
 * a village, so practicality is capped at GATE_FACTOR x the lowest of them rather than averaged.
 */
export const LEGAL_GATES = ["residency", "foreign_land", "density_legal"];
export const GATE_FACTOR = 2;
/** What it means when each gate caps a region's practicality, in a reader's words. */
export const GATE_CAPS: Record<(typeof LEGAL_GATES)[number], string> = {
  residency: "hard for US citizens to stay",
  foreign_land: "land hard for the founders to own",
  density_legal: "a village may not be lawful here",
};

/** Practicality with the legal gate: the weighted mean, capped by the weakest legal criterion. */
export function feasibilityScore(
  scores: Scores,
  weights: Record<string, number>,
  gate = true,
): { feasibility: number; gated: string | null } {
  const mean = axisScore(scores, weights, "feasibility");
  if (!gate) return { feasibility: mean, gated: null };
  let gated: string | null = null;
  let cap = Number.POSITIVE_INFINITY;
  for (const c of LEGAL_GATES) {
    const s = scores[c];
    if (s === null || s === undefined || !Number.isFinite(s)) continue;
    if (GATE_FACTOR * s < cap) {
      cap = GATE_FACTOR * s;
      if (cap < mean) gated = c;
    }
  }
  return cap < mean ? { feasibility: cap, gated } : { feasibility: mean, gated: null };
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
  opts: { balance?: number; gate?: boolean } = {},
): Ranked[] {
  const balance = opts.balance ?? 0.5;
  return all
    .map(({ id, scores }) => {
      const resilience = axisScore(scores, weights, "resilience");
      const { feasibility, gated } = feasibilityScore(scores, weights, opts.gate ?? true);
      return {
        id,
        resilience,
        feasibility,
        overall: overall(resilience, feasibility, balance),
        gated,
      };
    })
    .sort((a, b) => b.overall - a.overall);
}

/** Everything that sets the ranking, so a variant can change one thing at a time. */
export interface Assumptions extends WeightOptions {
  balance: number;
  gate: boolean;
  equalResilience?: boolean;
}

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  severityStep: SEVERITY_STEP,
  unknownP: null,
  balance: 0.5,
  gate: true,
};

/** The assumptions the red team varied (research/site-redteam.md), one at a time. */
export const VARIANTS: { id: string; label: string; change: Partial<Assumptions> }[] = [
  { id: "default", label: "As published", change: {} },
  {
    id: `step${SEVERITY_STEP_CHOICES.low}`,
    label: `Severity step ${SEVERITY_STEP_CHOICES.low}`,
    change: { severityStep: SEVERITY_STEP_CHOICES.low },
  },
  {
    id: `step${SEVERITY_STEP_CHOICES.high}`,
    label: `Severity step ${SEVERITY_STEP_CHOICES.high}`,
    change: { severityStep: SEVERITY_STEP_CHOICES.high },
  },
  ...UNKNOWN_P_CHOICES.map((p) => ({
    id: `unknown${Math.round(p * 100)}`,
    label: `Unknown odds at ${Math.round(p * 100)}%`,
    change: { unknownP: p },
  })),
  { id: "local4", label: "Local hazards as severity 4", change: { localSeverity: 4 } },
  { id: "protect40", label: "Protection 40%", change: { balance: 0.4 } },
  { id: "protect60", label: "Protection 60%", change: { balance: 0.6 } },
  { id: "equal", label: "Equal protection weights", change: { equalResilience: true } },
  { id: "nogate", label: "No legal gate", change: { gate: false } },
];

/** The full ranking under a set of assumptions. */
export function rankUnder(
  all: { id: string; scores: Scores }[],
  threats: ThreatForWeights[],
  a: Assumptions,
): Ranked[] {
  const resilience = a.equalResilience
    ? equalResilienceWeights()
    : threatWeights(threats, a).weights;
  return rank(all, { ...resilience, ...FEASIBILITY_WEIGHTS }, a);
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
