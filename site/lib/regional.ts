import { REGIONAL_INPUTS } from "@asylon/model";
import { listText } from "./text";

/** Each input a region may measure for itself, as a reader knows it. */
const PLAIN: Record<(typeof REGIONAL_INPUTS)[number], string> = {
  well_depth_ft: "well depth",
  well_casing_ft: "well depth",
  build_cost_region_factor: "building price",
  woodlot_cords_per_acre_year: "firewood a woodlot grows",
  septic_site_acres_min: "septic rules",
  septic_site_rule_min_sites: "septic rules",
};

/** What a region has not measured for itself, so a general (United States) value stands in. */
export function standingIn(regional: Record<string, unknown> | undefined): string[] {
  return [...new Set(REGIONAL_INPUTS.filter((b) => !regional?.[b]).map((b) => PLAIN[b]))];
}

/** One sentence on the prices a cost for a region rests on. */
export function pricesNote(regional: Record<string, unknown> | undefined): string {
  const missing = standingIn(regional);
  return missing.length
    ? `At United States prices, and with United States values for the ${listText(missing)} until they are measured there.`
    : `At United States prices, with the ${listText(standingIn(undefined))} measured there.`;
}
