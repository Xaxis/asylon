// What one household pays, when, and what it could lose, for a village the capacity model has
// planned. Pure: it reads two plans and the inputs, and follows the money path in data/money.json.
// The founding circle shares a founding fund for the checks on land and the price of the land; the
// first cluster's households then pay for building it, later households for building the rest; and
// everyone who lives there shares the running costs. Every amount comes from plan(); nothing here
// is a price of its own, and no loan payment is shown, because no lender's rate is an input.
import type { InputMap, Plan, Range, Unpriced } from "./capacity.ts";

/** The household figures, in the order the money path reaches them. */
export const HOUSEHOLD_FIGURES = [
  "founding_fund",
  "land",
  "holding",
  "build_first",
  "build_later",
  "dues_first",
  "dues",
] as const;
export type HouseholdFigureId = (typeof HOUSEHOLD_FIGURES)[number];

export interface HouseholdFigure {
  id: HouseholdFigureId;
  label: string;
  /** What one household pays: once, or each month. */
  usd: Range;
  per: "once" | "month";
  /** How many households share the cost. */
  households: number;
  /**
   * What one household could lose once this is paid, if the village were never built: everything
   * it has paid so far that does not come back. Null for a monthly cost, which is spent as paid.
   */
  at_risk: Range | null;
}

export interface HouseholdMoney {
  /** Households in the founding circle, who share the founding fund and the land. */
  founders: number;
  /** The first cluster, built in Phase 2. */
  first: { people: number; households: number };
  /** The village the land is bought for. */
  village: { people: number; households: number };
  figures: HouseholdFigure[];
  /** Costs these figures leave out because the model cannot price them yet. */
  unpriced: Unpriced[];
}

const MONTHS_PER_YEAR = 12;
const ZERO: Range = { low: 0, value: 0, high: 0 };

const add = (...rs: Range[]): Range => ({
  low: rs.reduce((a, r) => a + r.low, 0),
  value: rs.reduce((a, r) => a + r.value, 0),
  high: rs.reduce((a, r) => a + r.high, 0),
});
/** A total less its parts, end by end: the low total less the low parts, and so on. */
const less = (total: Range, ...parts: Range[]): Range => {
  const p = add(...parts);
  return {
    low: Math.max(0, total.low - p.low),
    value: Math.max(0, total.value - p.value),
    high: Math.max(0, total.high - p.high),
  };
};
const per = (r: Range, n: number): Range => ({
  low: r.low / n,
  value: r.value / n,
  high: r.high / n,
});
const times = (a: Range, b: Range): Range => ({
  low: a.low * b.low,
  value: a.value * b.value,
  high: a.high * b.high,
});

function input(inputs: InputMap, id: string): Range {
  const e = inputs[id];
  if (!e || typeof e.value !== "number")
    throw new RangeError(`household: input ${id} has no value`);
  return { low: e.low ?? e.value, value: e.value, high: e.high ?? e.value };
}
function system(p: Plan, s: string) {
  const out = p.systems.find((x) => x.system === s);
  if (!out) throw new RangeError(`household: the plan has no ${s} system`);
  return out;
}
const quantity = (p: Plan, s: string, id: string): Range | null =>
  system(p, s).quantities.find((x) => x.id === id)?.value ?? null;
function households(p: Plan): number {
  const h = quantity(p, "shelter", "households")?.value;
  if (!h || !Number.isFinite(h)) throw new RangeError("household: the plan has no households");
  return h;
}

/**
 * The checks and formation the founding fund pays for: forming the bodies that hold the land and
 * the homes in the region's law (a land trust and a cooperative in the United States, an agrarian
 * co-operative in Uruguay) and the escrow agent's fee (the plan's legal capital cost), and a
 * boundary survey of the parcel. Title insurance and the water and soil tests are not priced, and are listed as such.
 */
const foundingCosts = (p: Plan, inputs: InputMap) =>
  add(system(p, "legal").capex, input(inputs, "survey_parcel_usd"));
/** The land's purchase price, which the founders' escrow holds: zero where it is unpriced. */
const landPrice = (p: Plan) => quantity(p, "legal", "escrow_held_usd") ?? ZERO;

/**
 * A household's money by step, for a founding circle of `founders` households that buys land for
 * `village` and builds `first` on it first (both from plan(), same region and diet).
 *
 * - founding fund and land: the village's founding costs and land price, split among the founders.
 * - holding: what holding the land costs a month from closing until a household moves in, the
 *   two entities' yearly upkeep and property tax on the land alone (where the plan prices property
 *   tax), split among the founders.
 * - build_first: the first cluster's whole capital cost, less the land and founding costs the
 *   founders carry, split among its households. build_later: the rest of the village's build,
 *   split among the households beyond the first cluster. So the founders' fund and land, the first
 *   cluster's build and the later households' build add up to the village's whole capital cost, at
 *   each end of its range.
 * - dues_first and dues: each plan's yearly running cost per household, a month.
 */
export function householdMoney(o: {
  first: Plan;
  village: Plan;
  inputs: InputMap;
  founders: number;
}): HouseholdMoney {
  const { first, village, inputs, founders } = o;
  if (first.region !== village.region || first.diet !== village.diet)
    throw new RangeError("household: the two plans must share a region and a diet");
  if (first.people > village.people)
    throw new RangeError("household: the first cluster cannot be larger than the village");
  const hFirst = households(first);
  const hVillage = households(village);
  if (!Number.isInteger(founders) || founders < hFirst)
    throw new RangeError(
      `household: a founding circle of ${founders} households cannot fill a first cluster of ${hFirst}`,
    );

  const fund = foundingCosts(village, inputs);
  const land = landPrice(village);
  const taxed = system(village, "land").opex_year.value > 0;
  const landTax = taxed ? times(land, per(input(inputs, "property_tax_pct_of_value"), 100)) : ZERO;
  const holdingYear = add(system(village, "legal").opex_year, landTax);
  const buildFirst = less(first.totals.capex, foundingCosts(first, inputs), landPrice(first));
  const buildVillage = less(village.totals.capex, fund, land);
  const later = hVillage - hFirst;

  const fundShare = per(fund, founders);
  const landShare = per(land, founders);
  const buildFirstShare = per(buildFirst, hFirst);
  const figures: HouseholdFigure[] = [
    {
      id: "founding_fund",
      label: "Your part of the founding fund",
      usd: fundShare,
      per: "once",
      households: founders,
      at_risk: fundShare,
    },
    {
      id: "land",
      label: "Your share of the land, in escrow",
      usd: landShare,
      per: "once",
      households: founders,
      at_risk: add(fundShare, landShare),
    },
    {
      id: "holding",
      label: "Holding the land, a month",
      usd: per(holdingYear, founders * MONTHS_PER_YEAR),
      per: "month",
      households: founders,
      at_risk: null,
    },
    {
      id: "build_first",
      label: "Building the first homes, a household's share",
      usd: buildFirstShare,
      per: "once",
      households: hFirst,
      at_risk: add(fundShare, landShare, buildFirstShare),
    },
  ];
  if (later > 0) {
    const buildLaterShare = per(less(buildVillage, buildFirst), later);
    figures.push({
      id: "build_later",
      label: "Building the later homes, a household's share",
      usd: buildLaterShare,
      per: "once",
      households: later,
      at_risk: add(fundShare, landShare, buildLaterShare),
    });
  }
  figures.push(
    {
      id: "dues_first",
      label: "Running costs, a household a month, for the first cluster",
      usd: per(first.totals.opex_year, hFirst * MONTHS_PER_YEAR),
      per: "month",
      households: hFirst,
      at_risk: null,
    },
    {
      id: "dues",
      label: "Running costs, a household a month, for the whole village",
      usd: per(village.totals.opex_year, hVillage * MONTHS_PER_YEAR),
      per: "month",
      households: hVillage,
      at_risk: null,
    },
  );
  return {
    founders,
    first: { people: first.people, households: hFirst },
    village: { people: village.people, households: hVillage },
    figures,
    unpriced: village.unpriced,
  };
}
