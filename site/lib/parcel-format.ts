import type { ParcelNeed, Range } from "@asylon/model";

const L_PER_GAL = 3.785411784; // the US gallon, exact by definition
const HA_PER_ACRE = 0.40468564224; // the international acre, exact by definition
const FT2_PER_M2 = 10.763910417;

const sig = (n: number, digits = 2) => (n === 0 ? 0 : Number(n.toPrecision(digits)));
const fmt = (n: number, digits: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: digits });

/** A threshold's number alone, rounded as finely as the inputs justify. */
export function parcelNumber(unit: string, n: number): string {
  switch (unit) {
    case "acres":
      return fmt(n, n < 10 ? 1 : 0);
    case "L/min":
      return fmt(n, 1);
    case "L/s":
      return fmt(sig(n), 3);
    case "sites":
      return fmt(n, 0);
    default:
      return fmt(sig(n), 0);
  }
}

const UNIT: Record<string, string> = {
  acres: "acres",
  "L/min": "L/min",
  "L/s": "L/s",
  "m x L/s": "m × L/s",
  m2: "m²",
  sites: "sites",
};

const hectares = (acres: number) => {
  const ha = acres * HA_PER_ACRE;
  return fmt(ha, ha < 10 ? 1 : 0);
};

/**
 * A threshold with its unit, and the US unit beside the metric one where a US buyer needs it.
 * `metric` (a region outside the United States) gives land in hectares first, acres in brackets,
 * since listings and the law there count in hectares.
 */
export function parcelValue(unit: string, n: number, metric = false): string {
  if (unit === "acres" && metric) return `${hectares(n)} ha (${parcelNumber(unit, n)} acres)`;
  const main = `${parcelNumber(unit, n)} ${UNIT[unit] ?? unit}`;
  if (unit === "L/min") return `${main} (${fmt(n / L_PER_GAL, 1)} gal/min)`;
  if (unit === "m2") return `${main} (${fmt(sig(n * FT2_PER_M2), 0)} sq ft)`;
  if (unit === "sites" && Math.round(n) === 1) return `1 site`;
  return main;
}

/** A threshold's range, or null when both ends round to the same figure. */
export function parcelRange(unit: string, r: Range, metric = false): string | null {
  const show = (n: number) =>
    unit === "acres" && metric ? `${hectares(n)} ha` : parcelNumber(unit, n);
  const [low, high] = [show(r.low), show(r.high)];
  return low === high ? null : `${low} to ${high}`;
}

/** Ways a stream could meet the fall-times-flow threshold: the flow needed at a few falls. */
export function hydroExamples(n: ParcelNeed): { fall_m: number; lps: number }[] {
  if (n.id !== "hydro") return [];
  return [2, 5, 20].map((fall_m) => ({ fall_m, lps: sig(n.value.value / fall_m) }));
}
