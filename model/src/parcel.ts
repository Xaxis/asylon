// What a parcel must have for a planned village: the land, water and energy the capacity model
// sizes, turned into thresholds a buyer can measure on a site visit. Pure: it reads a plan and the
// inputs, and asks the parcel nothing. `checkParcel` then sets what is known of a real parcel
// against those thresholds.
import { type InputMap, M2_PER_ACRE, M2_PER_HA, type Plan, type Range } from "./capacity.ts";

/** Every threshold a parcel is checked against; data/parcel.json has one check for each. */
export const PARCEL_NEED_IDS = [
  "cropland",
  "pasture",
  "woodlot",
  "land",
  "well",
  "stream",
  "hydro",
  "solar",
  "septic",
] as const;
export type ParcelNeedId = (typeof PARCEL_NEED_IDS)[number];

export interface ParcelNeed {
  id: ParcelNeedId;
  label: string;
  value: Range;
  unit: string;
}

/** Inputs read here that a plan itself may not read; the build writes them beside the plan's. */
export const PARCEL_INPUT_IDS = [
  "hydro_power_w_per_lps_m",
  "penstock_head_loss_fraction",
  "hydro_efficiency_pelton",
  "hydro_capacity_factor",
  "pv_module_w_per_m2",
  "well_pumping_hours_per_day",
] as const;

const MINUTES_PER_DAY = 24 * 60;
const SECONDS_PER_DAY = MINUTES_PER_DAY * 60;

function input(inputs: InputMap, id: string): Range {
  const e = inputs[id];
  if (!e || typeof e.value !== "number") throw new RangeError(`parcel: input ${id} has no value`);
  return { low: e.low ?? e.value, value: e.value, high: e.high ?? e.value };
}

function quantity(p: Plan, system: string, id: string): Range {
  const q = p.systems.find((s) => s.system === system)?.quantities.find((x) => x.id === id);
  if (!q) throw new RangeError(`parcel: the plan has no ${system} ${id}`);
  return q.value;
}

const sum = (...rs: Range[]): Range => ({
  low: rs.reduce((a, r) => a + r.low, 0),
  value: rs.reduce((a, r) => a + r.value, 0),
  high: rs.reduce((a, r) => a + r.high, 0),
});
const scale = (r: Range, k: number): Range => ({
  low: r.low * k,
  value: r.value * k,
  high: r.high * k,
});

/**
 * The parcel's thresholds for this plan, in the order a site visit takes them. Ranges add the
 * plan's ranges end to end, so they are wider than the plan's own root-sum-square ranges: a
 * threshold errs toward asking more of the land.
 */
export function parcelSpec(p: Plan, inputs: InputMap): ParcelNeed[] {
  const needs: ParcelNeed[] = [
    {
      id: "cropland",
      label: "Ground for crops and gardens",
      value: p.land.cropland_acres,
      unit: "acres",
    },
  ];
  if (p.land.pasture_acres.high > 0)
    needs.push({
      id: "pasture",
      label: "Pasture and hay ground",
      value: p.land.pasture_acres,
      unit: "acres",
    });
  needs.push(
    { id: "woodlot", label: "Woodland for firewood", value: p.land.woodlot_acres, unit: "acres" },
    {
      id: "land",
      label: "All the land, homes and paths included",
      value: p.land.total_acres,
      unit: "acres",
    },
  );

  // The busiest day: households, animals and the garden at its summer peak.
  const peakDay = sum(
    quantity(p, "water", "domestic_l_day"),
    quantity(p, "water", "livestock_l_day"),
    quantity(p, "water", "garden_peak_l_day"),
  );
  // The wells pump only part of the day, so together they must give the busiest day in those
  // hours; the plan counts how many wells that takes at the region's yield.
  const pumpHours = input(inputs, "well_pumping_hours_per_day").value;
  needs.push(
    {
      id: "well",
      label: `Well yield, all wells together, pumping ${pumpHours} hours a day`,
      value: scale(peakDay, 1 / (pumpHours * 60)),
      unit: "L/min",
    },
    {
      id: "stream",
      label: "Spring or creek flow at the end of the dry season",
      value: scale(peakDay, 1 / SECONDS_PER_DAY),
      unit: "L/s",
    },
  );

  // The fall times the flow a stream needs to carry the whole electric load, inverting the plan's
  // own micro-hydro credit: kWh a day = 9.81 x Q x H x (1 - penstock loss) x efficiency x 24 x
  // capacity factor / 1000. The low end takes the kindest inputs, the high end the harshest.
  const load = quantity(p, "energy", "load_kwh_day");
  const w = input(inputs, "hydro_power_w_per_lps_m");
  const loss = input(inputs, "penstock_head_loss_fraction");
  const eff = input(inputs, "hydro_efficiency_pelton");
  const cf = input(inputs, "hydro_capacity_factor");
  // kWh a day from each metre of fall for each litre a second, with the penstock losing the
  // `lossAt` end of its range and the turbine and the stream giving the `gainAt` end of theirs.
  type End = keyof Range;
  const perLpsM = (lossAt: End, gainAt: End) =>
    (w.value * (1 - loss[lossAt]) * eff[gainAt] * 24 * cf[gainAt]) / 1000;
  needs.push({
    id: "hydro",
    label: "Fall times flow to carry the whole electric load",
    value: {
      low: load.low / perLpsM("low", "high"),
      value: load.value / perLpsM("value", "value"),
      high: load.high / perLpsM("high", "low"),
    },
    unit: "m x L/s",
  });

  // Panel area for the array the plan sizes; rows need more ground than this.
  const kwp = quantity(p, "energy", "pv_kwp");
  const wm2 = input(inputs, "pv_module_w_per_m2");
  needs.push(
    {
      id: "solar",
      label: "Open ground facing the sun, for panels alone",
      value: {
        low: (kwp.low * 1000) / wm2.high,
        value: (kwp.value * 1000) / wm2.value,
        high: (kwp.high * 1000) / wm2.low,
      },
      unit: "m2",
    },
    {
      id: "septic",
      label: "Septic sites, one per household",
      value: quantity(p, "sanitation", "septic_tanks"),
      unit: "sites",
    },
  );
  return needs;
}

/**
 * What is known of a real parcel against one threshold, in the threshold's unit: an amount
 * measured or stated (`have`), only a ceiling on it (`at_most`: no part of a parcel is larger than
 * the parcel), or nothing (null).
 */
export type ParcelFact = { have: number } | { at_most: number } | null;

/**
 * meets: the amount reaches the threshold's high end. central: it reaches the central figure but
 * not the high end. short: it is below the central figure, or its ceiling is. unknown: nothing
 * measured settles it either way.
 */
export type ParcelVerdict = "meets" | "central" | "short" | "unknown";

export interface ParcelCheck {
  need: ParcelNeed;
  fact: ParcelFact;
  verdict: ParcelVerdict;
}

/** Each threshold of a spec set against what is known of a parcel. */
export function checkParcel(
  needs: ParcelNeed[],
  facts: Partial<Record<ParcelNeedId, ParcelFact>>,
): ParcelCheck[] {
  return needs.map((need) => {
    const fact = facts[need.id] ?? null;
    let verdict: ParcelVerdict = "unknown";
    if (fact && "have" in fact)
      verdict =
        fact.have >= need.value.high
          ? "meets"
          : fact.have >= need.value.value
            ? "central"
            : "short";
    else if (fact && fact.at_most < need.value.value) verdict = "short";
    return { need, fact, verdict };
  });
}

/**
 * What a listing's area alone says of a parcel: its land, and that no ground on it for crops,
 * pasture, wood or panels can be larger than the whole. Water, fall, flow and septic ground stay
 * unknown, since an area says nothing of them.
 */
export function listedParcelFacts(areaHa: number): Partial<Record<ParcelNeedId, ParcelFact>> {
  const acres = (areaHa * M2_PER_HA) / M2_PER_ACRE;
  return {
    land: { have: acres },
    cropland: { at_most: acres },
    pasture: { at_most: acres },
    woodlot: { at_most: acres },
    solar: { at_most: areaHa * M2_PER_HA },
  };
}
