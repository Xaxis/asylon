import { type InputMap, REGIONAL_INPUTS } from "@asylon/model";
import { listText } from "./text";

/** Each input a region may measure for itself, as a reader knows it. */
const PLAIN: Record<(typeof REGIONAL_INPUTS)[number], string> = {
  well_depth_ft: "well depth",
  well_casing_ft: "well casing",
  build_cost_region_factor: "building price",
  woodlot_cords_per_acre_year: "firewood a woodlot grows",
  septic_site_acres_min: "septic rules",
  septic_site_rule_min_sites: "septic rules",
};

const words = (ids: readonly (typeof REGIONAL_INPUTS)[number][]) => [
  ...new Set(ids.map((b) => PLAIN[b])),
];

/**
 * What a region has not measured for itself: `borrowed`, where the general (United States) value
 * stands in, and `unpriced`, where there is no general value and the plan leaves the cost out.
 */
export function standingIn(
  regional: Record<string, unknown> | undefined,
  inputs: InputMap,
): { borrowed: string[]; unpriced: string[] } {
  const missing = REGIONAL_INPUTS.filter((b) => !regional?.[b]);
  const general = (b: (typeof REGIONAL_INPUTS)[number]) =>
    inputs[b]?.value !== null && inputs[b]?.value !== undefined;
  const unpriced = words(missing.filter((b) => !general(b)));
  return {
    borrowed: words(missing.filter(general)).filter((w) => !unpriced.includes(w)),
    unpriced,
  };
}

/** One sentence on the prices a cost for a region rests on. */
export function pricesNote(
  regional: Record<string, unknown> | undefined,
  inputs: InputMap,
): string {
  const { borrowed, unpriced } = standingIn(regional, inputs);
  const parts = [
    borrowed.length
      ? `with United States values for the ${listText(borrowed)} until they are measured there`
      : "",
    unpriced.length ? `no figure yet for the ${listText(unpriced)}, whose costs are left out` : "",
  ].filter(Boolean);
  if (!parts.length)
    return `At United States prices, with the ${listText(words(REGIONAL_INPUTS))} measured there.`;
  return `At United States prices, ${borrowed.length ? "" : "with "}${parts.join(", and ")}.`;
}
