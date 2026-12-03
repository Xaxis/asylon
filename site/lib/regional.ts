import {
  type InputMap,
  type REGIONAL_INPUTS,
  regionalInputsFor,
  type SiteClimate,
} from "@asylon/model";
import { listText } from "./text";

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

/** One sentence on the prices a cost for a region rests on. */
export function pricesNote(c: SiteClimate | undefined, inputs: InputMap): string {
  if (!c) return "At United States prices.";
  const { borrowed, unpriced } = standingIn(c, inputs);
  const parts = [
    borrowed.length
      ? `with United States values for the ${listText(borrowed)} until they are measured there`
      : "",
    unpriced.length ? `no figure yet for the ${listText(unpriced)}, whose costs are left out` : "",
  ].filter(Boolean);
  if (!parts.length)
    return `At United States prices, with the ${listText(words(regionalInputsFor(c)))} measured there.`;
  return `At United States prices, ${borrowed.length ? "" : "with "}${parts.join(", and ")}.`;
}
