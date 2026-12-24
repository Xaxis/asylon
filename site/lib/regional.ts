import {
  type InputMap,
  type REGIONAL_INPUTS,
  regionalInputsFor,
  type SiteClimate,
} from "@asylon/model";
import { listText } from "./text.ts";

/** Each input a region may measure for itself, as a reader knows it. */
const PLAIN: Record<(typeof REGIONAL_INPUTS)[number], string> = {
  well_depth_ft: "well depth",
  well_casing_ft: "well casing",
  well_yield_m3_h: "well yield",
  build_cost_region_factor: "building price",
  woodlot_cords_per_acre_year: "firewood a woodlot grows",
  septic_site_acres_min: "septic rules",
  septic_site_rule_min_sites: "septic rules",
};

const words = (ids: readonly (typeof REGIONAL_INPUTS)[number][]) => [
  ...new Set(ids.map((b) => PLAIN[b])),
];

/**
 * What a region has not measured for itself, of the inputs that bear on its plan: `borrowed`, where
 * the general (United States) value stands in, and `unpriced`, where there is no general value and
 * the plan leaves the cost out.
 */
export function standingIn(
  c: SiteClimate | undefined,
  inputs: InputMap,
): { borrowed: string[]; unpriced: string[] } {
  if (!c) return { borrowed: [], unpriced: [] };
  const missing = regionalInputsFor(c).filter((b) => !c.regional?.[b]);
  const general = (b: (typeof REGIONAL_INPUTS)[number]) =>
    inputs[b]?.value !== null && inputs[b]?.value !== undefined;
  const unpriced = words(missing.filter((b) => !general(b)));
  return {
    borrowed: words(missing.filter(general)).filter((w) => !unpriced.includes(w)),
    unpriced,
  };
}

/**
 * The currencies a country's own prices are written in, by ISO code: units, not model numbers. UR is
 * Uruguay's unidad reajustable, the indexed unit its fees are set in.
 */
const OWN_CURRENCY: Record<string, readonly string[]> = {
  UY: ["UYU", "UR"],
  NZ: ["NZD"],
  AU: ["AUD"],
};

/** What a reader calls the costs in each area of the inputs (`data/inputs/<area>.json`), in order. */
export const AREA_COSTS: Record<string, string> = {
  site: "site work",
  parcel: "land",
  water: "water",
  sanitation: "sanitation",
  energy: "power",
  shelter: "building",
  food: "food",
  health: "health",
  security: "security",
  comms: "radio",
  compute: "computing",
  knowledge: "library",
  skills: "training",
  household: "household",
  economy: "running",
  legal: "legal",
  "legal-intl": "legal",
};

/** Each price input written in a currency other than the dollar, with its area and currency. */
export type LocalPrices = Record<string, { area: string; currency: string }>;

/** The currency a unit is written in (`UYU/m`, `UR`, `NZD per hour`), or null for any other unit. */
export function currencyOf(unit: string | undefined): string | null {
  const head = unit?.split(/[/ ]/)[0] ?? "";
  return /^[A-Z]{2,3}$/.test(head) ? head : null;
}

/**
 * The costs a region's plan prices, at least in part, in its own country's currency, as a reader
 * knows them: from the price inputs the plan read (`inputs_used`) written in that currency.
 */
export function pricedThere(
  c: SiteClimate | undefined,
  used: readonly string[],
  prices: LocalPrices,
): string[] {
  const own = (c && OWN_CURRENCY[c.country]) || [];
  const areas = new Set(
    used.flatMap((id) => {
      const p = prices[id];
      return p && own.includes(p.currency) ? [p.area] : [];
    }),
  );
  const order = Object.keys(AREA_COSTS);
  return [
    ...new Set(
      [...areas].sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((a) => AREA_COSTS[a] ?? a),
    ),
  ];
}

const COUNTRY = new Intl.DisplayNames(["en"], { type: "region" });
/** A country's name in English from its ISO code, or the code. */
export const countryOf = (c: SiteClimate) => COUNTRY.of(c.country) ?? c.country;

/**
 * The prices a cost for a region rests on: United States prices, what the region has measured for
 * itself, what still stands in or has no figure, and which costs it prices in its own currency.
 */
export function pricesNote(
  c: SiteClimate | undefined,
  inputs: InputMap,
  used: readonly string[],
  prices: LocalPrices,
): string {
  if (!c) return "At United States prices.";
  const { borrowed, unpriced } = standingIn(c, inputs);
  const parts = [
    borrowed.length
      ? `with United States values for the ${listText(borrowed)} until they are measured for this region`
      : "",
    unpriced.length ? `no figure yet for the ${listText(unpriced)}, whose costs are left out` : "",
  ].filter(Boolean);
  const first = parts.length
    ? `At United States prices, ${borrowed.length ? "" : "with "}${parts.join(", and ")}.`
    : `At United States prices, with the ${listText(words(regionalInputsFor(c)))} measured for this region.`;
  const there = pricedThere(c, used, prices);
  return there.length
    ? `${first} Some ${listText(there)} costs are priced in ${countryOf(c)}.`
    : first;
}
