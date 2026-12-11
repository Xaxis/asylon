/**
 * The capacity and cost model: what a village of N people needs, system by system, and what it
 * costs, computed from the sourced entries in data/inputs/ and one region's climate. Pure, no I/O,
 * so the build script, the tests and the site's calculator all run the same arithmetic.
 *
 * How it sizes the village. Every system starts from people and climate, never from a total typed
 * in by hand: floor area from per-person and minimum room sizes; calories from the village's energy
 * need and the diet, then land from Peters et al.'s land per person scaled to that need; water from
 * people, animals, garden and fire; electricity from per-person loads plus the shared equipment the
 * other systems list; the solar array from the darkest month's sun; heat from floor area, the
 * envelope and the site's heating degree days, then firewood and woodlot; and so on. Climate enters
 * where it truly acts:
 *  - field and garden yields fall in proportion to growing degree days below those of the places the
 *    cool-climate yields were measured (`yield_reference_gdd5`); a warmer site keeps the measured
 *    yields and is not credited with more;
 *  - months too cold for pasture to grow (`pasture_growth_min_mean_c`) set how many days stored
 *    hay must feed the animals, within the feeding seasons the inputs carry;
 *  - the worst month's irradiance sets the solar array;
 *  - heating degree days set space heat, firewood and the woodlot;
 *  - annual precipitation sets the roof a rain-only supply would need;
 *  - the region's land price sets the land purchase.
 *
 * How the ranges work. `value` is computed from every input's central value. Then each input the
 * computation read is set, one at a time, to its `low` and then to its `high`, and the change in
 * every output is recorded. An input's downward and upward swings on an output are the most
 * negative and most positive of those two changes. The swings are combined by root-sum-square,
 * which assumes the inputs vary independently: low = value - sqrt(sum of downward swings squared),
 * high = value + sqrt(sum of upward swings squared), clipped at zero because nothing here can be
 * negative. An input with no published low or high adds no swing on that side, and neither does a
 * side that describes a different case rather than uncertainty (`NOT_A_SWING`). Because the whole
 * plan is recomputed for each perturbation, a total's range accounts for an input that moves
 * several systems at once (floor area moves shelter, heat and the woodlot together).
 *
 * Missing numbers. Reading an input that is absent or null throws with its id: a gap is never
 * silently zero. A few inputs are known to be unfilled (a well's depth and casing outside the
 * regions measured, a diesel generator's price); the model reads those through `maybe`, and while
 * one is null its cost is listed in `unpriced` and left out of the totals. Costs no input prices at
 * all (title insurance, legal costs outside the United States) are listed there too, so a reader
 * sees exactly what the totals leave out, and a filled input moves its cost into them.
 *
 * Regional inputs. Some inputs are measured for one region only (the depth, casing and yield of
 * its domestic wells, its building prices against the national base, the smallest home site its law
 * allows a septic system). A climate carries those in `regional`, under the general input's id, and they
 * stand in for it in that region's plan, ranges included.
 */

export type Diet = "plant" | "meat"; // (a) plant with dairy and eggs, (b) more meat
export type System =
  | "land"
  | "water"
  | "sanitation"
  | "food"
  | "energy"
  | "shelter"
  | "health"
  | "comms"
  | "knowledge"
  | "compute"
  | "security"
  | "economy"
  | "legal";
export const SYSTEMS: System[] = [
  "land",
  "water",
  "sanitation",
  "food",
  "energy",
  "shelter",
  "health",
  "comms",
  "knowledge",
  "compute",
  "security",
  "economy",
  "legal",
];

export interface Range {
  low: number;
  value: number;
  high: number;
}
export interface InputValue {
  value: number | null;
  low?: number | null;
  high?: number | null;
  unit?: string;
}
export type InputMap = Record<string, InputValue>;

export interface SiteClimate {
  id: string;
  /** ISO 3166 code. The legal and property tax inputs are United States law, priced only there. */
  country: string;
  gdd5: number;
  precip_mm: number;
  solar_kwh_m2_day: number;
  solar_worst_month_kwh_m2_day: number;
  temp_mean_c: number;
  hdd18: number;
  /** Mean air temperature of each month, January first (NASA POWER climatology). */
  temp_monthly_c: number[];
  land_cost_usd_acre: number | null;
  /** Inputs measured for this region, used in place of the general input of the same id. */
  regional?: InputMap;
}

/** The inputs a region may measure for itself (see `SiteClimate.regional`). */
export const REGIONAL_INPUTS = [
  "well_depth_ft",
  "well_casing_ft",
  "well_yield_m3_h",
  "build_cost_region_factor",
  "woodlot_cords_per_acre_year",
  "septic_site_acres_min",
  "septic_site_rule_min_sites",
] as const;

/**
 * The regional inputs that bear on a site's plan. In Uruguay the homes share one planted filter
 * rather than each having its own drain field, so no rule for a septic home site applies there.
 */
export function regionalInputsFor(
  c: Pick<SiteClimate, "id" | "country">,
): readonly (typeof REGIONAL_INPUTS)[number][] {
  return lawOf(c) === "UY"
    ? REGIONAL_INPUTS.filter((b) => !b.startsWith("septic_site_"))
    : REGIONAL_INPUTS;
}

/** Building envelope: Passive House, or recent code-era construction. */
export type Envelope = "passive" | "code";
/** Construction methods with both a contracted and an owner-built price in the inputs. */
export type BuildMethod =
  | "stick"
  | "timber_frame"
  | "straw_bale"
  | "earth_sheltered"
  | "clt"
  | "rammed_earth";
export type Builder = "contracted" | "owner";
export type WaterSource = "well" | "rain";
export type HotWater = "heat_pump" | "wood";
export type Firewood = "softwood" | "hardwood";
/** The backup generator's fuel: propane keeps for years; diesel runs a prime-power set but goes stale. */
export type GeneratorFuel = "propane" | "diesel";

export interface PlanOptions {
  people: number;
  diet: Diet;
  /** Default "passive": the research's recommendation, 2 to 7 percent dearer for about 75 percent less heat. */
  envelope?: Envelope;
  /** Default "stick", the method the Census contract price measures. */
  method?: BuildMethod;
  /** Who builds the houses and installs the solar array. Default "contracted", the measured price. */
  builder?: Builder;
  /** Default "well": `water_storage_days_autonomy` is the design for a well with a hand pump. */
  water_source?: WaterSource;
  /** Default "heat_pump": `elec_dhw_heat_pump_kwh_per_person_day`; "wood" burns `dhw_kwh_per_person_day`. */
  hot_water?: HotWater;
  /** Default "softwood": conifers give the least heat per cord, so the woodlot errs large. */
  firewood?: Firewood;
  /** Share of the darkest month's load the solar array must carry; the generator carries the rest. Default 1: size for the dark month. */
  pv_dark_month_share?: number;
  /** Default "propane": the dual-fuel generator in the energy spares budget, on fuel that keeps. "diesel" adds a prime-power set. */
  generator?: GeneratorFuel;
  /** Days of load the battery carries without sun. Default null: `battery_autonomy_days`. */
  battery_days?: number | null;
  /** Years of stored staples, in heavy-work years of the BYU list. Default 1, the list's own basis. */
  pantry_years?: number;
  /** Micro-hydro: the parcel's gross head and usable flow. Default 0, no stream until the parcel is known. */
  hydro_head_m?: number;
  hydro_flow_lps?: number;
  /** Length of gravel road to build to and through the parcel. Default null: the design length `road_km_default`. */
  road_km?: number | null;
  /** The parcel's well depth. Default null: the region's measured `well_depth_ft` if it has one, else unpriced. */
  well_depth_m?: number | null;
}

export const PLAN_CHOICES = {
  diet: ["plant", "meat"],
  envelope: ["passive", "code"],
  method: ["stick", "timber_frame", "straw_bale", "earth_sheltered", "clt", "rammed_earth"],
  builder: ["contracted", "owner"],
  water_source: ["well", "rain"],
  hot_water: ["heat_pump", "wood"],
  firewood: ["softwood", "hardwood"],
  generator: ["propane", "diesel"],
} as const;

export const PLAN_DEFAULTS = {
  envelope: "passive",
  method: "stick",
  builder: "contracted",
  water_source: "well",
  hot_water: "heat_pump",
  firewood: "softwood",
  generator: "propane",
  pv_dark_month_share: 1,
  battery_days: null,
  pantry_years: 1,
  hydro_head_m: 0,
  hydro_flow_lps: 0,
  road_km: null,
  well_depth_m: null,
} as const satisfies Omit<Required<PlanOptions>, "people" | "diet">;

export interface Quantity {
  id: string;
  label: string;
  value: Range;
  unit: string;
  /** The inputs that move this quantity. */
  inputs: string[];
}
export interface SystemPlan {
  system: System;
  quantities: Quantity[];
  capex: Range;
  opex_year: Range;
  note: string;
}
/** A cost the inputs cannot price, left out of the totals rather than counted as zero. */
export interface Unpriced {
  system: System;
  what: string;
  why: string;
}
/**
 * A cost the plan can price that applies only if a condition holds, which the research cannot yet
 * settle: shown beside the totals, never in them.
 */
export interface Conditional {
  system: System;
  what: string;
  /** The condition, in words. */
  if: string;
  usd: Range;
}
export interface Plan {
  people: number;
  diet: Diet;
  region: string;
  systems: SystemPlan[]; // in the System order above
  land: {
    cropland_acres: Range;
    pasture_acres: Range;
    woodlot_acres: Range;
    built_acres: Range;
    total_acres: Range;
  };
  totals: {
    capex: Range;
    opex_year: Range;
    capex_per_person: Range;
    opex_per_person_year: Range;
  };
  drivers: { id: string; swing_usd: number; direction: "low raises" | "high raises" }[]; // top 10 inputs by their swing on total capex
  inputs_used: string[];
  unpriced: Unpriced[];
  conditional: Conditional[];
}

// Unit definitions, not model numbers.
const DAYS_PER_YEAR = 365;
const MONTHS_PER_YEAR = 12;
const HOURS_PER_YEAR = DAYS_PER_YEAR * 24;
export const M2_PER_ACRE = 4046.8564224;
export const M2_PER_HA = 10000;
const FT2_PER_M2 = 10.763910417;
const FT2_PER_ACRE = 43560;
const FT_PER_M = 3.280839895;
const L_PER_GAL = 3.785411784;
const SHORT_TON_PER_T = 1.102311311;

/** A figure written into a note, to one decimal place. */
const oneDecimal = (x: number): string => String(Math.round(x * 10) / 10);

/** The land trust and the cooperative (research/legal-governance.md): a structure, not a measurement. */
const LEGAL_ENTITIES = 2;
/** The tiers of the escrow agent's published fee schedule, each an `escrow_fee_tier<n>_*` input. */
const ESCROW_TIERS = 9;
/** Wood stoves beyond the households': the common house's. */
const SHARED_STOVES = 1;
/**
 * The countries where the plan's heat decision (systems-heat in data/decisions/systems.json) puts
 * the homes' heat on their heat pumps: Uruguay, whose mild winters a Passive House home barely
 * feels, so wood heats only the common house. Elsewhere every home keeps a stove.
 */
const HEAT_PUMP_HOMES = new Set(["UY"]);
/** The base of the heating degree days in climate.json (`hdd18`). */
const HDD_BASE_C = 18;
/** The property tax input and the attorney, filing and insurance inputs are United States prices. */
const LAW_PRICED_IN = "US";

/**
 * The law the legal inputs price for a region: the United States (research/legal-governance.md),
 * Uruguay and New Zealand, the backup sites, and New South Wales, the backup before them
 * (research/legal-backups.md). New Zealand's company law and fees are national, so every New
 * Zealand region reads them; New South Wales fees are a state's, so an Australian region is told
 * apart by the state in its id (`au-nsw-...`). Anywhere else the legal costs are unpriced.
 */
type Law = "US" | "UY" | "NZ" | "AU-NSW";
function lawOf(c: Pick<SiteClimate, "id" | "country">): Law | null {
  if (c.country === "US" || c.country === "UY" || c.country === "NZ") return c.country;
  if (c.country === "AU" && c.id.startsWith("au-nsw-")) return "AU-NSW";
  return null;
}

type Side = "low" | "high";
/**
 * Inputs whose published low or high is a different case, not uncertainty about the case the model
 * uses: another diet, product, standard, building class, region or system design. Those sides
 * never swing a range; the input's value is used as a fixed design figure on that side. Each entry
 * quotes why, from the input's own note. Ranges stay for spread between sources, quartiles, price
 * spread among the candidate regions and plausible alternatives for the same thing.
 */
export const NOT_A_SWING: Record<string, { sides: Side[]; why: string }> = {
  land_peters2016_diet_kcal_basis: {
    sides: ["low", "high"],
    why: "A constant: the energy of Peters' healthy diets, which the land figures assume. 2,844 is their baseline diet.",
  },
  water_storage_days_autonomy: {
    sides: ["low", "high"],
    why: "The well design. 90 days is the rain-only rule, which the rain option has as its own input, and 3 days a survival ration.",
  },
  water_storage_days_rain_only: {
    sides: ["low", "high"],
    why: "The rain-only design for a dry summer. 90 is the Texas quarter-of-demand rule and 180 the Fairbanks frozen half-year.",
  },
  water_domestic_l_per_person_day: {
    sides: ["low", "high"],
    why: "Measured use in efficient homes. 100 L is the WHO access threshold and 222 L the mean of all homes.",
  },
  water_fire_reserve_l: {
    sides: ["low", "high"],
    why: "Sized for a common house of 2,501 to 5,000 ft2. The low and high are other building classes; the fire authority sets the real one.",
  },
  water_irrigation_mm_per_season: {
    sides: ["low", "high"],
    why: "The binding dry-summer design. 0 is northern Maine in an average year and 650 mm is pasture, not a garden.",
  },
  battery_autonomy_days: {
    sides: ["high"],
    why: "14 days is Sandia's case with no generator; the village has one.",
  },
  spares_fraction_of_system_cost: {
    sides: ["low"],
    why: "0.10 is the spares kit without the generator, which this budget includes.",
  },
  emp_onsite_fuel_days_level1: { sides: ["high"], why: "30 days is CISA levels 3 and 4." },
  lfp_usable_dod_fraction: {
    sides: ["high"],
    why: "Full depth is for rare emergencies, not the planned cycle.",
  },
  lfp_round_trip_efficiency_ac: {
    sides: ["high"],
    why: "0.865 is the inverter path alone, before cell and wiring losses.",
  },
  rain_runoff_coefficient_metal_roof: {
    sides: ["low"],
    why: "0.85 is a whole system's efficiency, which the model applies separately.",
  },
  elec_kwh_per_person_day: {
    sides: ["low"],
    why: "The low cooks with wood or propane, whose fuel the model does not count.",
  },
  compute_server_watts: {
    sides: ["high"],
    why: "The high adds the local model machine, which the model counts separately.",
  },
  device_raspberry_pi5_power_w: {
    sides: ["high"],
    why: "27 W is the power supply's rating, not the draw.",
  },
  node_watts: { sides: ["high"], why: "25 W is the power supply's rating, not the draw." },
  llm_box_watts: {
    sides: ["high"],
    why: "240 W is another machine's power supply rating.",
  },
  diet_share_meat_plant_dairy_eggs: {
    sides: ["high"],
    why: "Diet (a) has no meat by definition; the high is a diet with meat.",
  },
  land_per_person_acres_plant_dairy_eggs: {
    sides: ["low"],
    why: "0.13 ha is the lacto and vegan diets; diet (a) keeps eggs.",
  },
  land_per_person_acres_more_meat: {
    sides: ["high"],
    why: "The high is the US baseline diet, at 2,844 kcal, not the healthy omnivore diet.",
  },
  store_kcal_per_person_day_provided: {
    sides: ["low"],
    why: "The low is the core staples alone, a different list.",
  },
  store_kg_per_person_year: {
    sides: ["low"],
    why: "The low is the core staples alone, a different list.",
  },
  store_cost_usd_per_person_year: {
    sides: ["low"],
    why: "The low is bulk food before packing, which does not keep.",
  },
  live_sheep_goat_hay_kg_per_day: {
    sides: ["low"],
    why: "The low is a ewe's maintenance ration, not a dairy doe's.",
  },
  live_water_dairy_goat_l_per_day: {
    sides: ["low"],
    why: "The low is for goats generally, not in milk.",
  },
  med_stock_cost_usd_per_person_year: {
    sides: ["low"],
    why: "The low is KwaZulu-Natal's use pattern, a different population.",
  },
  hepa_purifier_price_usd: {
    sides: ["low"],
    why: "The low is a smaller unit, swung against the larger unit's coverage.",
  },
  hepa_purifier_coverage_sqft: {
    sides: ["low"],
    why: "The low is a smaller unit, swung against the larger unit's price.",
  },
  hepa_filter_cost_usd_per_year: {
    sides: ["low"],
    why: "The low is a smaller unit's filters.",
  },
  coverall_price_usd: { sides: ["low"], why: "The low is a coverall that is not splash-sealed." },
  course_emt_price_usd: {
    sides: ["low"],
    why: "The low is tuition alone, not the program's total cost.",
  },
  wifi_outdoor_ap_coverage_m2: {
    sides: ["low"],
    why: "The low is another access point; price and power stay on this one.",
  },
  uv_lamp_price_usd: { sides: ["low"], why: "The low is lamps for smaller units." },
  starlink_terminal_usd: {
    sides: ["low"],
    why: "The low is the Mini kit; the power input is the Standard kit's.",
  },
  legal_tax_filing_usd_per_entity_year: {
    sides: ["low"],
    why: "The low is a Form 990-EZ year; a land trust holding the land files the full 990.",
  },
};

type Get = (id: string) => number;
/** Reads an input that may be null: null means unpriced, never zero. An absent id still throws. */
type Maybe = (id: string) => number | null;
type Options = Required<Omit<PlanOptions, "people" | "diet">> & { people: number; diet: Diet };

interface Q {
  id: string;
  label: string;
  unit: string;
  value: number;
  /** The least the quantity can be, whatever the inputs' swings (a village on wells has one). */
  least?: number;
}
interface Part {
  quantities: Q[];
  capex: number;
  opex: number;
  note: string;
}
type LandKey = "cropland_acres" | "pasture_acres" | "woodlot_acres" | "built_acres" | "total_acres";
interface Core {
  parts: Record<System, Part>;
  land: Record<LandKey, number>;
  unpriced: Unpriced[];
  conditional: (Omit<Conditional, "usd"> & { usd: number })[];
}

const q = (id: string, label: string, unit: string, value: number, least?: number): Q => ({
  id,
  label,
  unit,
  value,
  ...(least === undefined ? {} : { least }),
});
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

// --- Validation at the edge ------------------------------------------------------------------------

function withDefaults(opts: PlanOptions): Options {
  const o: Options = { ...PLAN_DEFAULTS, ...dropUndefined(opts) } as Options;
  if (!Number.isInteger(o.people) || o.people < 1)
    throw new RangeError(`capacity: people must be a whole number of at least 1, not ${o.people}`);
  for (const [k, allowed] of Object.entries(PLAN_CHOICES)) {
    const v = (o as unknown as Record<string, unknown>)[k];
    if (!(allowed as readonly unknown[]).includes(v))
      throw new RangeError(`capacity: ${k} must be one of ${allowed.join(", ")}, not ${String(v)}`);
  }
  for (const k of [
    "pv_dark_month_share",
    "battery_days",
    "pantry_years",
    "hydro_head_m",
    "hydro_flow_lps",
    "road_km",
    "well_depth_m",
  ] as const) {
    const v = o[k];
    if (v === null && (k === "battery_days" || k === "road_km" || k === "well_depth_m")) continue;
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0)
      throw new RangeError(`capacity: ${k} must be a number of at least 0, not ${v}`);
  }
  if (o.pv_dark_month_share > 1)
    throw new RangeError(`capacity: pv_dark_month_share is a share from 0 to 1`);
  return o;
}

function dropUndefined<T extends object>(x: T): Partial<T> {
  return Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as Partial<T>;
}

function checkClimate(c: SiteClimate): void {
  for (const k of [
    "gdd5",
    "precip_mm",
    "solar_kwh_m2_day",
    "solar_worst_month_kwh_m2_day",
    "hdd18",
  ] as const)
    if (!Number.isFinite(c[k]) || c[k] < 0)
      throw new RangeError(`capacity: climate ${c.id} has no usable ${k} (${c[k]})`);
  if (c.temp_monthly_c?.length !== MONTHS_PER_YEAR || !c.temp_monthly_c.every(Number.isFinite))
    throw new RangeError(`capacity: climate ${c.id} needs twelve monthly mean temperatures`);
  if (c.gdd5 <= 0) throw new RangeError(`capacity: climate ${c.id} has no growing season`);
  if (c.solar_kwh_m2_day < c.solar_worst_month_kwh_m2_day)
    throw new RangeError(`capacity: climate ${c.id} has a worst month sunnier than its mean`);
  if (typeof c.country !== "string" || !/^[A-Z]{2}$/.test(c.country))
    throw new RangeError(`capacity: climate ${c.id} needs an ISO country code, not ${c.country}`);
  for (const id of Object.keys(c.regional ?? {}))
    if (!(REGIONAL_INPUTS as readonly string[]).includes(id))
      throw new RangeError(
        `capacity: climate ${c.id} carries ${id}, which is not a regional input`,
      );
}

// --- Sanitation ------------------------------------------------------------------------------------

/**
 * The village's sewage and household waste, built and run by its members
 * (research/village-sanitation.md).
 *
 * Everywhere: the household waste the village makes, at Uruguay's national rate per person, sorted
 * into what it composts and what it returns.
 *
 * In Uruguay, the design the write-up chose and the law that shapes it. Each home keeps a septic
 * tank, as Lavalleja asks of a home without a sewer, sized by the Austrian rule for the tank ahead of
 * a planted filter. The settled water runs by gravity in a small sewer along the water line's route
 * to one shared vertical-flow wetland, a planted sand bed dosed by a siphon with no power, sized by
 * area per person or by the most water a bed may take a day, whichever is larger. It then waters a
 * planted plot of fast-growing trees sized so they take up the nitrogen that is left: Decreto
 * 226/025 lets effluent applied to cropped ground meet its nitrogen limit by that balance, where
 * effluent let into the ground must meet limits a septic tank and filter cannot. Wet weeks, when
 * the plot may not be watered, need a store or a reserve plot. Members build it from Uruguayan
 * stock; a registered professional designs it and answers for it; licensed tankers empty the tanks
 * when members find them filled to the share they check for; a laboratory tests the treated water.
 *
 * Elsewhere, a septic system for every household at the United States price, as before, with what
 * that country's law asks of it listed as unpriced.
 */
function sanitationPart(
  get: Get,
  maybe: Maybe,
  c: SiteClimate,
  v: {
    people: number;
    households: number;
    wastewaterLd: number;
    sewerM: number;
    unpriced: Unpriced[];
  },
): Part {
  const N = v.people;
  const wasteKgYear = N * get("waste_kg_per_person_day") * DAYS_PER_YEAR;
  const wasteQs = [
    q(
      "compost_t_year",
      "Kitchen and garden waste composted",
      "t/year",
      (wasteKgYear * get("waste_organic_fraction")) / 1000,
    ),
    q(
      "dry_waste_t_year",
      "Dry waste to sort and return",
      "t/year",
      (wasteKgYear * get("waste_dry_fraction")) / 1000,
    ),
  ];
  v.unpriced.push({
    system: "sanitation",
    what: "Taking sorted waste and returns to lawful collectors",
    why: "Collection seldom reaches rural land, and no source we opened prices the trips to a collector.",
  });
  if (lawOf(c) !== "UY") {
    v.unpriced.push({
      system: "sanitation",
      what: "Emptying the septic tanks, and what the law asks of the village's sewage",
      why: `The shared design, its tankers, tests and professional are priced for Uruguay's law; here (${c.country}) only a septic system for each household is priced.`,
    });
    return {
      quantities: [
        q("septic_tanks", "Septic systems, one per household", "systems", v.households),
        ...wasteQs,
      ],
      capex: v.households * get("septic_usd_per_household"),
      opex: 0,
      note: "A septic system for every household at the United States price, each with its own drain field; household waste sorted, kitchen and garden waste composted, the rest returned.",
    };
  }
  const uyu = get("fx_uyu_per_usd");
  const tankUsdPerL = get("septic_tank_buried_usd_per_l");
  // Each home's tank, by the people it serves, never under the least size.
  const perHome = N / v.households;
  const tankL = Math.max(perHome * get("septic_l_per_person"), get("septic_min_l"));
  // The shared bed, its sand and gravel, and a liner over its floor and walls.
  const wetlandM2 = Math.max(
    N * get("vf_wetland_m2_per_person"),
    v.wastewaterLd / get("vf_max_hydraulic_load_l_per_m2_day"),
  );
  const sandT = wetlandM2 * get("vf_sand_depth_m") * get("sand_dry_t_per_m3");
  const gravelT = wetlandM2 * get("vf_gravel_depth_m") * get("gravel_dry_t_per_m3");
  const bedDepthM = get("vf_sand_depth_m") + get("vf_gravel_depth_m") + get("vf_freeboard_m");
  const linerM2 = wetlandM2 + 4 * Math.sqrt(wetlandM2) * bedDepthM;
  // The siphon's chamber holds one dose. Wet weeks, when the plot may not be watered, need a store
  // or a reserve plot; the store is sized at a tree plot's first estimate, its form left to design.
  const doseL = v.wastewaterLd / get("vf_doses_per_day");
  const wetStoreL = v.wastewaterLd * get("plot_storage_days");
  // The plot: the nitrogen left after the tank and the bed, at the loading its trees take up.
  const nAppliedKgYear =
    (N * get("ww_n_g_per_person_day") * DAYS_PER_YEAR * (1 - get("ww_n_removed_fraction"))) / 1000;
  const plotHa =
    (nAppliedKgYear * (1 - get("plot_n_loss_fraction"))) / get("plot_n_uptake_kg_ha_year");
  // Tanks are pumped out whole when their sludge reaches the share members check for.
  const pumpedM3Year =
    (N * get("septic_sludge_l_per_person_year")) / get("septic_pump_at_fraction") / 1000;
  const tankerTrips = pumpedM3Year / get("tanker_m3_per_trip");
  const samples = get("effluent_samples_per_year");
  // Members' hours: the Austrian farmhouse bed's monthly check and its yearly cutting, for the area.
  const memberHours =
    get("vf_check_hours_per_month") * MONTHS_PER_YEAR +
    wetlandM2 * get("vf_vegetation_hours_per_m2_year");
  // Prices no seller or fee scale found are listed, not counted as nothing.
  const priced = (id: string, what: string, why: string): number => {
    const x = maybe(id);
    if (x === null) v.unpriced.push({ system: "sanitation", what, why });
    return x ?? 0;
  };
  const tankerUyu = get("tanker_uyu_per_trip");
  const sampleUyu = get("effluent_sample_ur") * get("uyu_per_ur");
  const designUyu = get("sanitation_design_uyu");
  const yearlyProUyu = priced(
    "sanitation_professional_uyu_per_year",
    "The registered professional's yearly responsibility",
    "No fee scale or quote for the professional's part alone was found: the one yearly contract found also pays a firm for the checks, tests and pump-outs the plan has members do or prices on its own.",
  );
  const linerUyu = priced(
    "liner_uyu_per_m2",
    "A liner for the planted filter",
    "No seller's price for a liner in Uruguay was found.",
  );
  v.unpriced.push(
    {
      system: "sanitation",
      what: "Pipes, fittings and the dosing siphon inside the filter and across the plot",
      why: "Their lengths follow the ground's layout, which the professional's design sets.",
    },
    {
      system: "sanitation",
      what: "A store for wet weeks, or a reserve plot instead",
      why: "Which one, and how big, comes from the site's water balance in the application plan.",
    },
  );
  const capex =
    (v.households * tankL + doseL) * tankUsdPerL +
    (linerM2 * linerUyu +
      v.sewerM * get("pipe_pvc_110_uyu_per_m") +
      sandT * get("sand_uyu_per_t") +
      gravelT * get("gravel_uyu_per_t") +
      designUyu) /
      uyu;
  const opex = (tankerTrips * tankerUyu + samples * sampleUyu + yearlyProUyu) / uyu;
  return {
    quantities: [
      q("septic_tanks", "Septic tanks, one per household", "tanks", v.households),
      q("septic_tank_l", "Each home's septic tank", "L", tankL),
      q("sewer_m", "Small sewer for the settled water", "m", v.sewerM),
      q("wetland_m2", "Planted sand filter (vertical-flow wetland)", "m2", wetlandM2),
      q("liner_m2", "Liner over the filter's floor and walls", "m2", linerM2),
      q("filter_sand_t", "Sand for the filter", "t", sandT),
      q("filter_gravel_t", "Gravel for the filter", "t", gravelT),
      q("dose_l", "Siphon chamber, one dose", "L", doseL),
      q("wet_store_l", "Store for wet weeks, at a first estimate", "L", wetStoreL),
      q("plot_ha", "Planted plot the treated water feeds", "ha", plotHa),
      q("pumped_m3_year", "Septage pumped out by tanker", "m3/year", pumpedM3Year),
      q("tanker_trips_year", "Tanker loads", "loads/year", tankerTrips),
      q("effluent_samples_year", "Samples to the laboratory", "samples/year", samples),
      q("member_hours_year", "Members' hours to run the filter", "hours/year", memberHours),
      ...wasteQs,
    ],
    capex,
    opex,
    note: "A septic tank at every home, a small sewer to one shared planted sand filter dosed by a siphon, and a planted plot of trees that takes up the nitrogen left, built by the members from Uruguayan stock and run by them; designed and answered for by a registered professional, emptied by licensed tankers and tested by a laboratory. Household waste is sorted, kitchen and garden waste composted, the rest returned.",
  };
}

// --- The village, sized from first principles (central numbers only) -------------------------------

function core(get: Get, maybe: Maybe, c: SiteClimate, o: Options): Core {
  const N = o.people;
  const unpriced: Unpriced[] = [];
  const conditional: Core["conditional"] = [];

  // Shelter --------------------------------------------------------------------------------------
  // Private floor scales with people. Each shared room has a per-person size and a fixed minimum,
  // so a small village still gets a whole kitchen, workshop and clinic: the minimums are the fixed
  // costs that make the cost per person fall as the village grows.
  const households = Math.ceil(N / get("floor_cohousing_persons_per_unit"));
  const privateM2 = N * get("floor_m2_private_per_person");
  const commonHouseM2 = Math.max(
    get("floor_m2_common_house_min"),
    N * get("floor_m2_common_house_per_person"),
  );
  const workshopM2 = Math.max(
    get("floor_m2_workshop_min"),
    N * get("floor_m2_workshop_per_person"),
  );
  const clinicM2 = Math.max(get("floor_m2_clinic_min"), N * get("floor_m2_clinic_per_person"));
  const pupils = N * get("floor_school_age_fraction");
  const schoolM2 = pupils * get("floor_m2_school_per_pupil");
  const storageM2 = N * get("floor_m2_storage_per_person");
  const commonM2 = commonHouseM2 + workshopM2 + clinicM2 + schoolM2 + storageM2;
  const floorM2 = privateM2 + commonM2;
  // Storage and the root cellar stay cold; everything else is heated.
  const heatedM2 = floorM2 - storageM2;
  const envelopePremium = o.envelope === "passive" ? get("insul_passivehouse_cost_premium") : 0;
  // Every method is priced from one national base; the region's factor moves it to the region's
  // own measured contract price.
  const usdPerFt2 =
    get(`build_usd_per_ft2_${o.method}_${o.builder}`) *
    get("build_cost_region_factor") *
    (1 + envelopePremium) *
    (1 + get("fire_resistant_house_cost_premium"));
  // Storage is unheated, so it goes in post-frame buildings at their own price, never dearer than a
  // home: dry stores, fuel, tools and machinery. One storm and fallout refuge per safe room's
  // worth of people, partly below grade beside the cellar. The region's factor moves both too.
  const region = get("build_cost_region_factor");
  const storeUsdPerFt2 = Math.min(usdPerFt2, get("build_usd_per_ft2_outbuilding") * region);
  const safeRooms = Math.ceil(N / get("safe_room_occupants"));
  const buildUsd =
    (floorM2 - storageM2) * FT2_PER_M2 * usdPerFt2 +
    storageM2 * FT2_PER_M2 * storeUsdPerFt2 +
    safeRooms * get("safe_room_usd") * region;
  // In Uruguay the homes are masonry, as nearly all its homes are (systems-shelter); where the
  // region's factor is measured, it prices them from the housing ministry's masonry homes.
  const masonry = o.method === "stick" && c.country === "UY";
  const shelter: Part = {
    quantities: [
      q("households", "Households", "households", households),
      q("private_m2", "Private floor", "m2", privateM2),
      q("common_house_m2", "Common house", "m2", commonHouseM2),
      q("workshop_m2", "Workshop", "m2", workshopM2),
      q("clinic_m2", "Clinic", "m2", clinicM2),
      q("school_m2", "School", "m2", schoolM2),
      q("storage_m2", "Storage and root cellar", "m2", storageM2),
      q("floor_m2", "All floor", "m2", floorM2),
      q("floor_m2_per_person", "Floor per person", "m2/person", floorM2 / N),
      q("build_usd_ft2", "Build cost, envelope and fire hardening included", "USD/ft2", usdPerFt2),
      q("storage_usd_ft2", "Build cost of the post-frame stores", "USD/ft2", storeUsdPerFt2),
      q("safe_rooms", "Storm and fallout safe rooms", "rooms", safeRooms),
    ],
    capex: buildUsd,
    // Each household's home is insured at a typical homeowner premium and the shared buildings on
    // one commercial policy; every building is kept up at a share of what it cost to build.
    opex:
      households * get("insurance_usd_per_home_year") +
      get("insurance_shared_buildings_usd_per_year") +
      (buildUsd * get("upkeep_pct_of_building_value_year")) / 100,
    note:
      `Private floor per person plus shared rooms, each at least its minimum size. Built ${masonry ? `in masonry, as Uruguay builds,${c.regional?.build_cost_region_factor ? " at the price of its masonry homes," : ""}` : o.method.replaceAll("_", " ")} by ${o.builder === "owner" ? "the members" : "contractors"} to ${o.envelope === "passive" ? "Passive House" : "code"}, ignition-resistant, ` +
      `insured, and kept up each year at a share of what the buildings cost. Stores go in unheated post-frame buildings, and ${masonry ? "a reinforced fallout refuge that also stands up to storms" : "a safe room against tornadoes that doubles as a fallout refuge"} stands beside the cellar. ` +
      "Site work and the road are under land, the water line under water, the septic tanks under sanitation.",
  };
  unpriced.push({
    system: "shelter",
    what: "Digging the root cellar below grade",
    why: "The cellar's floor is priced as a post-frame store; no opened source prices the extra excavation and walls of a below-grade room.",
  });

  // Food -----------------------------------------------------------------------------------------
  // Land per person comes from Peters et al. 2016 at 2,153 kcal a day; it is scaled to the
  // village's heavier need, raised by the planting margin (less the post-harvest loss Peters
  // already counts), and divided by the climate's yield factor. The meat diet's extra land over
  // the plant diet is grazing (Peters: most of the difference is pasture), so it is counted as pasture.
  const kcal = get("kcal_per_person_day");
  const kcalScale = kcal / get("land_peters2016_diet_kcal_basis");
  const yieldFactor = Math.min(1, c.gdd5 / get("yield_reference_gdd5"));
  const margin = Math.max(
    0,
    (1 + get("loss_planting_margin_fraction")) * (1 - get("loss_postharvest_fraction")) - 1,
  );
  const landScale = (kcalScale * (1 + margin)) / yieldFactor;
  const landPlant = get("land_per_person_acres_plant_dairy_eggs");
  const landDiet = o.diet === "plant" ? landPlant : get("land_per_person_acres_more_meat");
  const croplandAcres = N * landPlant * landScale;
  const pastureAcres = N * Math.max(0, landDiet - landPlant) * landScale;

  const dietKey = o.diet === "plant" ? "plant_dairy_eggs" : "more_meat";
  const share = (cat: string) => get(`diet_share_${cat}_${dietKey}`);
  const kcalYear = N * kcal * DAYS_PER_YEAR;
  // The hand-dug garden grows the diet's vegetables (as roots and cabbage) and potatoes at
  // Biointensive yields; it is part of the cropland, near the houses and the water.
  const vegKcalM2 =
    (get("yield_intensive_cabbage_kg_m2") * get("nutr_cabbage_kcal_per_kg") +
      get("yield_intensive_carrot_kg_m2") * get("nutr_carrot_kcal_per_kg")) /
    2;
  const potatoKcalM2 = get("yield_intensive_potato_kg_m2") * get("nutr_potato_kcal_per_kg");
  const gardenM2 =
    (kcalYear *
      (share("vegetables") / vegKcalM2 + share("potatoes_roots") / potatoKcalM2) *
      (1 + margin)) /
    yieldFactor;
  const hens = (kcalYear * share("eggs")) / get("live_hen_kcal_per_year");
  const does = (kcalYear * share("dairy")) / get("live_goat_kcal_per_year");
  const meatKcalYear = kcalYear * share("meat");
  // Animals eat stored hay through the months too cold for pasture to grow, kept within the range
  // of feeding seasons the inputs carry (New Zealand's South Island to the subarctic). A frost alone
  // does not stop grazing: stockpiled grass carries animals through a mild winter's frosty months.
  const coldMonths = c.temp_monthly_c.filter((t) => t < get("pasture_growth_min_mean_c")).length;
  const feedDays = Math.min(
    get("live_winter_feeding_days_subarctic"),
    Math.max(
      get("live_winter_feeding_days_nz_south_island"),
      (coldMonths * DAYS_PER_YEAR) / MONTHS_PER_YEAR,
    ),
  );
  const hayT = (does * get("live_sheep_goat_hay_kg_per_day") * feedDays) / 1000;
  // Stored staples: enough BYU year-lists to cover the heavy-work need for the chosen years.
  const pantryLists = N * o.pantry_years * (kcal / get("store_kcal_per_person_day_provided"));
  // The animals get the same reserve as the people: the pantry's years of winter hay, bought once.
  const hayReserveT = hayT * o.pantry_years;
  // A high tunnel sized to grow each member's winter greens at the measured winter yield; it also
  // starts the garden's transplants in spring. Its film is replaced over the film's life.
  const tunnelFt2 =
    ((N * get("gh_winter_greens_kg_per_person")) / get("gh_winter_greens_yield_kg_m2")) *
    FT2_PER_M2;
  const food: Part = {
    quantities: [
      q("kcal_day", "Food energy per person", "kcal/day", kcal),
      q(
        "yield_factor",
        "Field yield against the measured cool-climate yields",
        "fraction",
        yieldFactor,
      ),
      q("cropland_acres", "Cropland", "acres", croplandAcres),
      q("pasture_acres", "Pasture", "acres", pastureAcres),
      q(
        "garden_m2",
        "Hand-dug garden for vegetables and potatoes (part of the cropland)",
        "m2",
        gardenM2,
      ),
      q("hens", "Laying hens", "hens", hens),
      q("dairy_goats", "Dairy goats in milk", "does", does),
      q("meat_mkcal_year", "Meat in the diet", "million kcal/year", meatKcalYear / 1e6),
      q("winter_feeding_days", "Days on stored hay", "days", feedDays),
      q("hay_t", "Hay for the dairy goats", "t/year", hayT),
      q("hay_reserve_t", "Hay held for a bad year", "t", hayReserveT),
      q("pantry_kg", "Stored staples", "kg", pantryLists * get("store_kg_per_person_year")),
      q("cellar_m3", "Root cellar", "m3", N * get("cellar_m3_per_person")),
      q("tunnel_m2", "High tunnel for winter greens", "m2", tunnelFt2 / FT2_PER_M2),
      q("seedbank_kg", "Seed bank", "kg", get("seedbank_kg_village")),
    ],
    capex:
      pantryLists * get("store_cost_usd_per_person_year") +
      hens * get("live_hen_chick_usd") +
      does * get("live_goat_doe_usd") +
      hayReserveT * SHORT_TON_PER_T * get("live_hay_price_usd_per_short_ton") +
      tunnelFt2 * get("gh_high_tunnel_kit_cost_usd_per_ft2"),
    opex: (tunnelFt2 * get("gh_poly_film_cost_usd_per_ft2")) / get("gh_poly_film_life_years"),
    note:
      "Land from Peters et al. scaled to the village's heavy-work calories, plus a planting margin, " +
      "and raised where the growing season is shorter than where the cool-climate yields were measured. " +
      "Capital is the pantry of stored staples, the founding hens and goats, a hay reserve and a high tunnel; " +
      "the village grows its own food, so the yearly cost is labor and the tunnel's film.",
  };
  unpriced.push({
    system: "food",
    what: "Farm tools and the first year's seed",
    why: "The model sizes the cropland from land per person, not crop by crop, so it cannot yet say which tools and seed to buy.",
  });

  // Water ----------------------------------------------------------------------------------------
  const domesticLd = N * get("water_domestic_l_per_person_day");
  const livestockLd =
    hens * get("live_water_laying_hen_l_per_day") + does * get("live_water_dairy_goat_l_per_day");
  const gardenPeakLd = (gardenM2 * get("water_irrigation_mm_per_week")) / 7;
  const irrigationL = gardenM2 * get("water_irrigation_mm_per_season");
  const annualL = (domesticLd + livestockLd) * DAYS_PER_YEAR + irrigationL;
  // A well with a hand pump stores a week; a rain-only supply stores the dry season, garden included.
  const storageL =
    o.water_source === "well"
      ? (domesticLd + livestockLd) * get("water_storage_days_autonomy")
      : (domesticLd + livestockLd) * get("water_storage_days_rain_only") + irrigationL;
  const fireL = get("water_fire_reserve_l");
  const tankL = storageL + fireL;
  const captureLm2 =
    c.precip_mm *
    get("rain_yield_l_per_m2_per_mm") *
    get("rain_runoff_coefficient_metal_roof") *
    get("rain_system_efficiency");
  const roofNeededM2 = captureLm2 > 0 ? annualL / captureLm2 : Number.POSITIVE_INFINITY;
  const uvKwhDay = get("uv_energy_kwh_per_year") / DAYS_PER_YEAR;
  // The well's depth is the parcel's: the planner's figure, else the depth measured for the region.
  // Its casing is the region's. Until each is known it is unpriced, not free.
  let wellDepthM: number | null = null;
  let casingM: number | null = null;
  if (o.water_source === "well") {
    if (o.well_depth_m !== null) wellDepthM = o.well_depth_m;
    else {
      const ft = maybe("well_depth_ft");
      wellDepthM = ft === null ? null : ft / FT_PER_M;
    }
    if (wellDepthM !== null) {
      const ft = maybe("well_casing_ft");
      casingM = ft === null ? null : Math.min(wellDepthM, ft / FT_PER_M);
    }
  }
  // How many wells the busiest day needs: together they must give its water in the hours the plan
  // pumps a day, each at what a working well yields in the region. Where no yield is measured, one
  // well is counted and any more are listed as unpriced until the parcel's pumping test says.
  const peakLd = domesticLd + livestockLd + gardenPeakLd;
  const pumpHours = o.water_source === "well" ? get("well_pumping_hours_per_day") : 0;
  const yieldNeededM3h = pumpHours > 0 ? peakLd / 1000 / pumpHours : 0;
  const wellYieldM3h = o.water_source === "well" ? maybe("well_yield_m3_h") : null;
  const wells =
    o.water_source !== "well"
      ? 0
      : wellYieldM3h === null || wellYieldM3h <= 0
        ? 1
        : Math.max(1, Math.ceil(yieldNeededM3h / wellYieldM3h));
  // In Uruguay at Lavalleja's own tender, with IVA: the metres drilled, PVC casing, and what each
  // well needs besides (the rig, the sanitary seal, slab, cap and house, and its registration).
  const uyWellUsd = (depthM: number, cased: number) =>
    ((depthM * get("uy_well_drill_uyu_per_m") +
      cased * get("uy_well_casing_pvc_uyu_per_m") +
      get("uy_well_per_well_uyu")) *
      (1 + get("uy_vat_pct") / 100)) /
    get("fx_uyu_per_usd");
  const wellUsd =
    wells *
    (lawOf(c) === "UY"
      ? wellDepthM === null
        ? 0
        : uyWellUsd(wellDepthM, casingM ?? 0)
      : (wellDepthM === null ? 0 : wellDepthM * get("well_drilled_usd_per_m")) +
        (casingM === null ? 0 : casingM * FT_PER_M * get("well_casing_steel_usd_per_ft")));
  // The water line: a branch to each home as long as the spacing between homes, which is a home's
  // width (a square of its private floor) plus the inner fire zone kept lean around each. The
  // contracted price includes the trench; members laying their own pay for the pipe.
  const lineM =
    households * (Math.sqrt(privateM2 / households) + get("defensible_space_zone1_ft") / FT_PER_M);
  const lineUsd =
    o.builder === "owner"
      ? lineM * get("pipe_hdpe_1_5in_usd_per_m")
      : lineM * FT_PER_M * get("water_line_installed_usd_per_ft");
  // Solar well pumps, on their own panels, enough to lift the busiest summer day's water, and at
  // least one in every well.
  const solarPumps =
    o.water_source === "well"
      ? Math.max(wells, Math.ceil(peakLd / get("pump_solar_kit_l_per_day")))
      : 0;
  // From 25 people or 15 homes on a shared supply, whichever comes first, United States law makes it
  // a public water system: a certified operator, the state's monitoring, and chlorine disinfection
  // where the state requires it (UV stays as the backup). Each home is one service connection.
  // Other countries' rules for a shared supply are not priced. Both thresholds are read before they
  // are combined, so usedInputIds sees each whichever one decides.
  const byPeople = N >= get("pws_people_threshold");
  const byHomes = households >= get("pws_connections_threshold");
  const publicSystem = byPeople || byHomes;
  const usPublicSystem = publicSystem && lawOf(c) === LAW_PRICED_IN;
  // In Uruguay the water is chlorinated at any size: its pipes reach every home from the first ten,
  // and WHO asks a piped supply to keep a free chlorine residual at the tap, which UV leaves none of
  // (systems-water in data/decisions/systems.json). UV stays behind it.
  const chlorinated = usPublicSystem || lawOf(c) === "UY";
  // In Uruguay the village has its own water tested at OSE's tariff for homes, at any size: WHO's
  // monthly faecal indicator samples for a small piped supply, and its chemistry each season.
  const uyWaterTestsUsd =
    lawOf(c) === "UY"
      ? ((get("uy_water_faecal_samples_per_year") + get("uy_water_chemistry_samples_per_year")) *
          get("uy_water_test_ur") *
          get("uyu_per_ur")) /
        get("fx_uyu_per_usd")
      : 0;
  const water: Part = {
    quantities: [
      q("domestic_l_day", "Household water", "L/day", domesticLd),
      q("livestock_l_day", "Animals", "L/day", livestockLd),
      q("garden_peak_l_day", "Garden at peak", "L/day", gardenPeakLd),
      q("annual_m3", "Water a year", "m3/year", annualL / 1000),
      q("storage_l", "Treated storage", "L", storageL),
      q("fire_l", "Fire reserve", "L", fireL),
      q("tank_l", "Tank volume", "L", tankL),
      q(
        "sand_filter_m2",
        "Slow sand filter bed",
        "m2",
        (domesticLd / 1000) * get("ssf_area_m2_per_m3_day"),
      ),
      q("roof_needed_m2", "Roof a rain-only supply would need", "m2", roofNeededM2),
      q("roof_m2", "Roof on the village's buildings (one storey)", "m2", floorM2),
      q("water_line_m", "Water line to the homes", "m", lineM),
      ...(o.water_source === "well"
        ? [
            q(
              "well_yield_needed_m3_h",
              `Yield the wells must give together, pumping ${pumpHours} hours a day`,
              "m3/h",
              yieldNeededM3h,
            ),
            ...(wellYieldM3h === null
              ? []
              : [q("well_yield_m3_h", "What a median well here yields", "m3/h", wellYieldM3h)]),
            q("wells", "Wells", "wells", wells, 1),
          ]
        : []),
      ...(wellDepthM === null ? [] : [q("well_depth_m", "Well depth", "m", wellDepthM)]),
      ...(casingM === null ? [] : [q("well_casing_m", "Well casing", "m", casingM)]),
      ...(solarPumps > 0 ? [q("solar_pumps", "Solar well pumps", "pumps", solarPumps)] : []),
    ],
    capex:
      wellUsd +
      solarPumps * get("pump_solar_kit_usd") +
      lineUsd +
      tankL * get("tank_poly_usd_per_l") +
      get("uv_system_14gpm_usd") +
      get("pump_hand_simplepump_usd") +
      households * get("filter_ceramic_gravity_system_usd") +
      (chlorinated ? get("chlorinator_usd") : 0),
    opex:
      (get("uv_lamp_price_usd") * HOURS_PER_YEAR) / get("uv_lamp_interval_h") +
      (usPublicSystem ? get("pws_operator_usd_per_year") + get("pws_sampling_usd_per_year") : 0) +
      uyWaterTestsUsd,
    note:
      `${o.water_source === "well" ? `${wells === 1 ? "A well" : `${wells} wells`} with solar pumps and a hand pump, a week of treated storage` : "Roof rain only, storing the dry season"} ` +
      `and a separate fire reserve, treated by slow sand filtration then ${usPublicSystem ? "chlorine, with UV as backup, as a public water system with a certified operator" : chlorinated ? "UV, with a chlorine residual carried to every tap" : "UV"}, ` +
      "piped to every home, with a ceramic filter in each as backup" +
      (uyWaterTestsUsd > 0 ? ", and tested at OSE's laboratory every month." : ".") +
      (o.water_source !== "well"
        ? ""
        : wellYieldM3h === null
          ? ` One well is counted: it gives the busiest day only if the parcel's pumping test shows ${oneDecimal(yieldNeededM3h)} m3/h over ${pumpHours} hours a day.`
          : wells > 1
            ? ` The busiest day needs ${oneDecimal(yieldNeededM3h)} m3/h over ${pumpHours} hours a day, more than a median well here gives (${oneDecimal(wellYieldM3h)} m3/h), so ${wells} are drilled; one would do only if the parcel's pumping test shows ${oneDecimal(yieldNeededM3h)} m3/h.`
            : ` One median well here (${oneDecimal(wellYieldM3h)} m3/h) gives the busiest day's ${oneDecimal(yieldNeededM3h)} m3/h over ${pumpHours} hours a day; a parcel whose pumping test shows less than that needs a second.`),
  };
  if (lawOf(c) === "UY")
    unpriced.push({
      system: "water",
      what: "What else the law may ask of the village's drinking water",
      why: "Its laboratory tests are priced. Whether a new members' system may run itself, must be agreed with OSE or must pass to OSE, and the water safety plan the regulator would then ask for, waits on a lawyer's reading.",
    });
  else if (publicSystem && !usPublicSystem)
    unpriced.push({
      system: "water",
      what: "What the law asks of a shared drinking water supply",
      why: "A supply this size is regulated; only the United States rules (operator, testing, chlorine) are priced.",
    });
  if (usPublicSystem)
    unpriced.push({
      system: "water",
      what: "Engineered plans for the state's approval of the water system",
      why: "The state must approve a public water system's plans, drawn by an engineer, before it is built (Missouri's rule); no source we could open prices that engineering.",
    });
  if (o.water_source === "well" && wellYieldM3h === null)
    unpriced.push({
      system: "water",
      what: "Any wells beyond the first",
      why: "This region has no measured well yields: one well is counted, and the busiest day needs more if the parcel's pumping test shows less than the yield the plan states.",
    });
  if (o.water_source === "well" && wellDepthM === null)
    unpriced.push({
      system: "water",
      what: "Drilling and casing the well",
      why: "This region has no measured well depths, and the parcel's own depth is not known yet.",
    });
  else if (o.water_source === "well" && casingM === null)
    unpriced.push({
      system: "water",
      what: "The well's casing",
      why: "This region has no measured casing lengths, and how much of a well is cased depends on its rock.",
    });
  // Uruguay's casing is the construction rule's least, which is certain; any more is not.
  else if (o.water_source === "well" && lawOf(c) === "UY")
    unpriced.push({
      system: "water",
      what: "Any casing deeper than the construction rule's least",
      why: "The rule casts the seal at least that far down, to where the casing meets sound rock, and the plan prices that least; where sound rock lies deeper the casing does too, which only the driller's log will show.",
    });
  if (o.water_source === "rain")
    unpriced.push({
      system: "water",
      what: "Extra catchment roofs",
      why: "No source prices a roof built only to catch rain.",
    });
  unpriced.push({
    system: "water",
    what: "Slow sand filter beds",
    why:
      lawOf(c) === "UY"
        ? "The filter sand OSE buys is graded for rapid filters, coarser than a slow sand bed needs, and no seller of the finer grade or of a built filter box was found."
        : "No source we could open prices sand graded for slow sand filtration or a built filter box.",
  });

  // Sanitation -----------------------------------------------------------------------------------
  const sanitation = sanitationPart(get, maybe, c, {
    people: N,
    households,
    wastewaterLd: domesticLd,
    sewerM: lineM,
    unpriced,
  });

  // Communications -------------------------------------------------------------------------------
  // One shared core (HF station, ham and GMRS repeaters, satellite terminal and messenger, Iridium
  // handset, solar kit), a mesh node and GMRS handheld per person, a ham handheld and licences per
  // household, and Wi-Fi access points to cover the buildings, plus the install allowance.
  const aps = Math.ceil(floorM2 / get("wifi_outdoor_ap_coverage_m2"));
  const commsW = get("starlink_power_standard_w") + aps * get("wifi_outdoor_ap_power_w");
  const comms: Part = {
    quantities: [
      q("mesh_nodes", "Mesh text nodes", "nodes", N),
      q("gmrs_handhelds", "GMRS handhelds", "radios", N),
      q("ham_handhelds", "Ham handhelds, one licence per household", "radios", households),
      q("wifi_aps", "Outdoor Wi-Fi access points", "units", aps),
      q("power_w", "Always-on power", "W", commsW),
    ],
    capex:
      (get("ham_hf_station_usd") +
        get("ham_repeater_usd") +
        get("gmrs_repeater_usd") +
        get("starlink_terminal_usd") +
        get("satmsg_device_usd") +
        get("iridium_handset_usd") +
        get("comms_solar_kit_usd") +
        N * (get("mesh_node_usd") + get("gmrs_handheld_usd")) +
        households *
          (get("ham_handheld_usd") +
            get("ham_license_fee_fcc_usd") +
            get("ham_exam_session_fee_usd") +
            get("gmrs_license_fee_usd")) +
        aps * get("wifi_outdoor_ap_usd")) *
      (1 + get("comms_install_allowance_fraction")),
    opex: get("comms_village_opex_usd_per_month") * MONTHS_PER_YEAR,
    note: "Four layers, each cheap enough to duplicate: mesh text and GMRS voice inside the village, ham radio for the region, satellite for the world.",
  };

  // Knowledge ------------------------------------------------------------------------------------
  const teachers = Math.ceil(pupils / get("school_students_per_teacher"));
  const libraryGb = get("kiwix_library_total_gb");
  const knowledgeW = get("device_raspberry_pi5_power_w");
  const knowledge: Part = {
    quantities: [
      q("pupils", "School-age children", "children", pupils),
      q("teachers", "Teachers (members)", "teachers", teachers),
      q("library_gb", "Offline library", "GB", libraryGb),
      q("power_w", "Library server power", "W", knowledgeW),
    ],
    capex:
      get("device_raspberry_pi5_usd") +
      (libraryGb / 1000) * get("storage_hdd_usd_per_tb") * get("backup_copies_min") +
      get("library_medical_shelf_usd") +
      get("library_atl_usd") +
      pupils * get("device_ereader_usd"),
    opex: pupils * get("homeschool_curriculum_usd_per_child_year"),
    note: "An offline library served from a small computer, kept in three copies, a printed medical and appropriate-technology shelf, an e-reader per child and a bought curriculum each year.",
  };

  // Compute --------------------------------------------------------------------------------------
  const computeW = get("compute_server_watts") + get("llm_box_watts");
  const compute: Part = {
    quantities: [
      q("server_w", "Always-on server stack", "W", get("compute_server_watts")),
      q("llm_box_w", "Local model machine", "W", get("llm_box_watts")),
      q("llm_memory_gb", "Local model machine memory", "GB", get("llm_box_memory_gb")),
    ],
    capex:
      get("llm_box_usd") +
      get("compute_rpi5_usd") +
      get("compute_nas_4bay_usd") +
      get("compute_starlabs_starbook_usd"),
    opex: 0,
    note: "A small always-on service host with a network storage enclosure, a local model machine that works without the internet, and an open-firmware laptop kept offline for key ceremonies.",
  };

  // Economy hardware (its cash quantities come last, once every yearly cost is known) -------------
  const nodeW = get("node_watts");
  const economyCapex = get("signer_multisig_set_usd") + get("seed_steel_set_usd") + get("node_usd");

  // Health ---------------------------------------------------------------------------------------
  const quarantineUnits = Math.max(1, Math.ceil(N / get("quarantine_people_per_unit")));
  const cleanAirFt2 = (commonM2 - storageM2) * FT2_PER_M2;
  const hepaUnits = Math.ceil(cleanAirFt2 / get("hepa_purifier_coverage_sqft"));
  const paprs = Math.max(get("papr_units_min"), Math.ceil(N / get("papr_people_per_unit")));
  const wfrs = Math.ceil(N / get("staff_people_per_wfr"));
  const emts = Math.ceil(N / get("staff_people_per_emt"));
  const isolationYears = get("isolation_capability_months") / MONTHS_PER_YEAR;
  const ppePerPerson =
    get("ehmr_per_person") * get("ehmr_price_usd") +
    get("p100_filter_pairs_per_person") * get("p100_filter_pair_price_usd") * isolationYears +
    get("n95_per_person") * get("n95_price_usd") +
    get("face_shields_per_person") * get("face_shield_price_usd") +
    get("coveralls_per_person") * get("coverall_price_usd") +
    get("gowns_per_person") * get("gown_price_usd") +
    get("nitrile_glove_boxes_per_person") * get("nitrile_glove_box_price_usd") * isolationYears;
  // Medicines: a year's essential-medicines basket per member, bought once as the stock each member
  // keeps and then bought again each year as it is used and rotated.
  const medsYearUsd = N * get("med_stock_cost_usd_per_person_year");
  const medsStockUsd = (medsYearUsd * get("med_supply_months_chronic")) / MONTHS_PER_YEAR;
  // Dressings in Uruguay: the renewable dressings of WHO's emergency health kit's basic module, at
  // its rate for its people and months, bought at Uruguayan public prices with IVA. A year's use
  // is a running cost, and a stock for the months the village can stay closed is bought at the
  // start, as the protective gear is. Elsewhere no seller's price was found.
  const uyHealth = lawOf(c) === "UY";
  const dressingsYearUsd = uyHealth
    ? (((N * MONTHS_PER_YEAR) / (get("iehk_basic_people") * get("iehk_basic_months"))) *
        (get("iehk_gauze_compress") * get("uy_gauze_compress_uyu") +
          get("iehk_gauze_bandage_rolls") * get("uy_gauze_bandage_uyu") +
          get("iehk_elastic_bandage_rolls") * get("uy_elastic_bandage_uyu") +
          get("iehk_tape_rolls") * get("uy_adhesive_tape_uyu") +
          get("iehk_cotton_wool_kg") * get("uy_cotton_wool_uyu_per_kg")) *
        (1 + get("uy_vat_pct") / 100)) /
      get("fx_uyu_per_usd")
    : 0;
  const health: Part = {
    quantities: [
      q("quarantine_units", "Quarantine cabins", "cabins", quarantineUnits),
      q("hepa_units", "HEPA purifiers for shared rooms", "units", hepaUnits),
      q("paprs", "Powered air respirators", "kits", paprs),
      q("wfr", "Wilderness First Responders", "members", wfrs),
      q("emt", "EMTs", "members", emts),
      q("midwives", "Midwife", "members", get("staff_midwifery_min")),
      q("dental", "Trained in emergency dentistry", "members", get("staff_dental_trained_min")),
      q(
        "isolation_months",
        "Months the village can stay closed",
        "months",
        get("isolation_capability_months"),
      ),
    ],
    capex:
      quarantineUnits * (get("quarantine_unit_total_cost_usd") + get("pulse_oximeter_price_usd")) +
      get("clinic_aed_price_usd") +
      get("clinic_ultrasound_price_usd") +
      get("clinic_oxygen_concentrator_price_usd") +
      get("clinic_autoclave_price_usd") +
      get("clinic_vitals_monitor_price_usd") +
      get("clinic_dental_kit_cost_usd") +
      hepaUnits * get("hepa_purifier_price_usd") +
      paprs * get("papr_kit_price_usd") +
      N * ppePerPerson +
      wfrs * get("course_wfr_price_usd") +
      emts * get("course_emt_price_usd") +
      get("staff_midwifery_min") * get("course_cpm_tuition_usd") +
      // The dentistry course is priced in pounds.
      (get("staff_dental_trained_min") * get("course_dental_price_gbp")) / get("fx_gbp_per_usd") +
      medsStockUsd +
      dressingsYearUsd * isolationYears,
    opex:
      medsYearUsd +
      dressingsYearUsd +
      hepaUnits * get("hepa_filter_cost_usd_per_year") +
      (wfrs * get("course_wfr_price_usd")) / get("course_wfr_valid_years") +
      (emts * get("course_emt_price_usd")) / get("course_emt_recert_years") +
      N * get("nitrile_glove_boxes_per_person") * get("nitrile_glove_box_price_usd"),
    note: "A clinic with emergency equipment, quarantine cabins, clean air in every shared room, respirators and protective gear for the isolation period, a year of medicines for every member, and trained members: first responders, EMTs, a midwife and emergency dentistry.",
  };
  if (uyHealth)
    health.quantities.push(
      q(
        "dressings_usd_year",
        "Dressings a year, at WHO's emergency kit's rate",
        "USD/year",
        dressingsYearUsd,
      ),
    );
  unpriced.push(
    uyHealth
      ? {
          system: "health",
          what: "Clinic supplies beyond the emergency kit's dressings",
          why: "The dressings are priced at the rate of WHO's emergency kit for health workers with limited training, an emergency floor rather than measured use. Syringes, needles, sutures and the other supplies of its module for physicians are not priced.",
        }
      : {
          system: "health",
          what: "Dressings and clinic supplies beyond protective gear",
          why: "Every supplier page we tried refused our request. The medicines and protective gear are priced.",
        },
  );

  // Energy ---------------------------------------------------------------------------------------
  // Electricity: per-person loads (less the per-person comms share, which the comms kit replaces),
  // electric hot water if chosen, and the shared equipment the other systems list.
  const householdKwhDay =
    N * (get("elec_kwh_per_person_day") - get("elec_load_communications_kwh_per_person_day"));
  const hotWaterKwhDay =
    o.hot_water === "heat_pump" ? N * get("elec_dhw_heat_pump_kwh_per_person_day") : 0;
  const sharedKwhDay = ((commsW + knowledgeW + computeW + nodeW) * 24) / 1000 + uvKwhDay;
  const loadKwhDay = householdKwhDay + hotWaterKwhDay + sharedKwhDay;
  // Heat: floor x envelope x heating degree days. Where the homes' heat pumps heat them
  // (HEAT_PUMP_HOMES), their share of it is electricity, spread over the months by each month's
  // heating degree days from its mean temperature, at the heat pump's seasonal efficiency. The
  // coldest month's load joins the load the array and battery carry in the darkest month: the two
  // are at most a month or two apart, so this errs toward a larger system.
  const heatWhPerM2Hdd = get(
    o.envelope === "passive" ? "heat_wh_per_m2_hdd_passive" : "heat_wh_per_m2_hdd_code",
  );
  const heatKwhYear = (heatedM2 * heatWhPerM2Hdd * c.hdd18) / 1000;
  const homesByHeatPump = HEAT_PUMP_HOMES.has(c.country);
  const homeHeatKwhYear = homesByHeatPump ? (privateM2 * heatWhPerM2Hdd * c.hdd18) / 1000 : 0;
  const monthHdd = c.temp_monthly_c.map((t) => Math.max(0, HDD_BASE_C - t));
  const hddSum = monthHdd.reduce((a, b) => a + b, 0);
  const coldest = monthHdd.indexOf(Math.max(...monthHdd));
  const heatPumpCop = homesByHeatPump ? get("minisplit_heating_cop") : 1;
  /** The heat pumps' electricity a day in the month m after the coldest (0: the coldest). */
  const heatPumpKwhDay = (m: number) =>
    homeHeatKwhYear > 0 && hddSum > 0
      ? (homeHeatKwhYear * ((monthHdd[(coldest + m) % MONTHS_PER_YEAR] ?? 0) / hddSum)) /
        (DAYS_PER_YEAR / MONTHS_PER_YEAR) /
        heatPumpCop
      : 0;
  const darkLoadKwhDay = loadKwhDay + heatPumpKwhDay(0);
  // Micro-hydro, where the parcel has head and flow: P = 9.81 x Q x net head x water-to-wire.
  const hydro = o.hydro_head_m > 0 && o.hydro_flow_lps > 0;
  const hydroKw = hydro
    ? (get("hydro_power_w_per_lps_m") *
        o.hydro_flow_lps *
        o.hydro_head_m *
        (1 - get("penstock_head_loss_fraction")) *
        get("hydro_efficiency_pelton")) /
      1000
    : 0;
  const hydroKwhDay = hydro ? hydroKw * 24 * get("hydro_capacity_factor") : 0;
  // Solar is sized for the darkest month. One kWp is credited with the month's horizontal
  // irradiance in kWh per day, less snow. A tilted array catches more of the low winter sun than a
  // flat surface, which outweighs the system losses: compare the pv_worst_month_kwh_per_kwp_* town
  // yields with the horizontal irradiance of nearby regions in climate.json. So this errs toward a
  // larger array. Energy is assumed to pass through the battery.
  const sunWorst =
    c.solar_worst_month_kwh_m2_day * (1 - get("pv_snow_loss_annual_fraction_general"));
  const roundTrip = get("lfp_round_trip_efficiency_ac");
  const pvCarriesKwhDay = Math.max(0, o.pv_dark_month_share * darkLoadKwhDay - hydroKwhDay);
  if (pvCarriesKwhDay > 0 && sunWorst <= 0)
    throw new RangeError(`capacity: climate ${c.id} has no sun in its darkest month`);
  const pvKwp = pvCarriesKwhDay > 0 ? pvCarriesKwhDay / (sunWorst * roundTrip) : 0;
  const generatorKwhDay = Math.max(0, darkLoadKwhDay - hydroKwhDay - pvCarriesKwhDay);
  // The year's generator energy. The climate gives only the darkest month and the annual mean, so
  // the months between are taken to follow a sine from one to the other: an assumption about the
  // seasonal swing, exact in the darkest month, where the generator matters most. The heat pumps'
  // heating follows the months from the coldest, set on the darkest.
  let generatorKwhYear = 0;
  for (let m = 0; m < MONTHS_PER_YEAR; m++) {
    const sun =
      c.solar_worst_month_kwh_m2_day +
      (c.solar_kwh_m2_day - c.solar_worst_month_kwh_m2_day) *
        (1 - Math.cos((2 * Math.PI * m) / MONTHS_PER_YEAR));
    const pvKwhDay =
      pvCarriesKwhDay > 0 ? (pvCarriesKwhDay * sun) / c.solar_worst_month_kwh_m2_day : 0;
    generatorKwhYear +=
      (Math.max(0, loadKwhDay + heatPumpKwhDay(m) - hydroKwhDay - pvKwhDay) * DAYS_PER_YEAR) /
      MONTHS_PER_YEAR;
  }
  // A bank that empties overnight in a dark week fails exactly when it is needed, so it carries
  // battery_autonomy_days of load unless the planner sets the days.
  const batteryDays = o.battery_days ?? get("battery_autonomy_days");
  const batteryKwh =
    (batteryDays * Math.max(0, darkLoadKwhDay - hydroKwhDay)) / get("lfp_usable_dod_fraction");
  const pvUsd =
    pvKwp *
    1000 *
    get(
      o.builder === "owner"
        ? "pv_installed_usd_per_w_offgrid_diy"
        : "pv_installed_usd_per_w_offgrid_contracted",
    );
  // A contractor installs the bank at the benchmark's price per kWh, which includes the cabinets,
  // inverter-chargers, wiring and labour; members buy modules (the DIY array price carries the
  // inverter-chargers). Either way the modules are what wear out and are replaced.
  const modulesUsd = batteryKwh * get("lfp_usd_per_kwh_retail");
  const batteryUsd =
    o.builder === "owner" ? modulesUsd : batteryKwh * get("battery_installed_usd_per_kwh");
  const hydroUsd = hydroKw * (hydro ? get("hydro_installed_usd_per_kw") : 0);
  // Generator and fuel. The dual-fuel generator is in the spares budget (its input says so); a
  // diesel prime-power set, sized to the average load, is priced only if its price input is filled.
  // The reserve is CISA's first level of on-site fuel. Propane keeps; diesel goes stale, so the
  // village buys at least its reserve again over the fuel's storage life, burning the old in the set.
  const fuel = o.generator;
  const generatorKw = loadKwhDay / 24;
  const fuelLPerKwh = get(`gen_fuel_l_per_kwh_${fuel}`);
  const fuelUsdPerL = get(`${fuel}_usd_per_l`);
  const reserveL = get("emp_onsite_fuel_days_level1") * loadKwhDay * fuelLPerKwh;
  const generatorLYear = generatorKwhYear * fuelLPerKwh;
  const fuelBoughtLYear =
    fuel === "diesel"
      ? Math.max(generatorLYear, reserveL / get("fuel_storage_life_years_diesel"))
      : generatorLYear;
  const gensetUsdPerKw = fuel === "diesel" ? maybe("genset_diesel_usd_per_kw") : null;
  const gensetUsd = gensetUsdPerKw === null ? 0 : gensetUsdPerKw * generatorKw;
  // The reserve's tank: propane tanks are bought by capacity and never filled to the top; diesel
  // goes in one heating-oil tank.
  const propaneTankGal =
    fuel === "propane" ? reserveL / L_PER_GAL / get("propane_tank_fill_fraction") : 0;
  const fuelTankUsd =
    fuel === "propane"
      ? propaneTankGal * get("propane_tank_usd_per_gal")
      : get("fuel_tank_oil_usd");
  // A certified wood stove and its chimney in the common house, and in every home unless its heat
  // pump heats it.
  const stoves = (homesByHeatPump ? 0 : households) + SHARED_STOVES;
  const stovesUsd = stoves * (get("stove_wood_epa_usd") + get("chimney_stove_installed_usd"));
  // A small heat pump in every home for summer cooling and the mild months. It runs on the summer
  // surplus of an array sized for December, so it adds no panels; wood carries the dark months.
  const heatPumpsUsd = households * get("minisplit_usd_per_home");
  // The heat wood carries, burned in certified stoves: all of it, or the shared rooms' where the
  // homes' heat pumps carry theirs.
  const hotWaterHeatKwhYear =
    o.hot_water === "wood" ? N * get("dhw_kwh_per_person_day") * DAYS_PER_YEAR : 0;
  const cordKwh =
    get(`firewood_mbtu_per_cord_${o.firewood}`) *
    get("firewood_kwh_per_mbtu") *
    get("stove_efficiency_epa_certified");
  const cords = (heatKwhYear - homeHeatKwhYear + hotWaterHeatKwhYear) / cordKwh;
  const woodlotAcres = cords / get("woodlot_cords_per_acre_year");
  const energyQs = [
    q("load_kwh_day", "Electricity", "kWh/day", loadKwhDay),
    q("household_kwh_day", "of which households and kitchens", "kWh/day", householdKwhDay),
    q("hot_water_kwh_day", "of which heat pump hot water", "kWh/day", hotWaterKwhDay),
    q("shared_kwh_day", "of which shared equipment", "kWh/day", sharedKwhDay),
    q("sun_worst", "Solar yield in the darkest month", "kWh/kWp/day", sunWorst),
    q("pv_kwp", "Solar array", "kWp", pvKwp),
    q(
      "pv_average_kwh_day",
      "Solar output on an average day",
      "kWh/day",
      pvKwp * c.solar_kwh_m2_day,
    ),
    q("battery_days", "Days the battery carries the load without sun", "days", batteryDays),
    q("battery_kwh", "Battery", "kWh", batteryKwh),
    q("generator_kw", "Generator to carry the average load", "kW", generatorKw),
    q(
      "generator_dark_month_l",
      `Generator ${fuel} in the darkest month`,
      "L/month",
      (generatorKwhDay * DAYS_PER_YEAR * fuelLPerKwh) / MONTHS_PER_YEAR,
    ),
    q("generator_kwh_year", "Generator output in a year", "kWh/year", generatorKwhYear),
    q("fuel_bought_l_year", `${fuel} bought each year`, "L/year", fuelBoughtLYear),
    q("fuel_reserve_l", `${fuel} reserve (CISA level 1)`, "L", reserveL),
    ...(fuel === "propane"
      ? [q("fuel_tank_gal", "Propane tank for the reserve", "gal", propaneTankGal)]
      : []),
    q("heat_kwh_year", "Space heat", "kWh/year", heatKwhYear),
    ...(homesByHeatPump
      ? [
          q(
            "home_heat_kwh_year",
            "of which the homes, from their heat pumps",
            "kWh/year",
            homeHeatKwhYear,
          ),
          q(
            "heat_pump_dark_kwh_day",
            "Heat pumps' electricity in the coldest month",
            "kWh/day",
            heatPumpKwhDay(0),
          ),
          q("wood_stoves", "Wood stoves, in the common house", "stoves", stoves),
          q("heat_pumps", "Small heat pumps to heat and cool, one per home", "units", households),
        ]
      : [
          q(
            "wood_stoves",
            "Wood stoves, one per home and one for the common house",
            "stoves",
            stoves,
          ),
          q("heat_pumps", "Small heat pumps for cooling, one per home", "units", households),
        ]),
    q("firewood_cords", "Firewood", "cords/year", cords),
    q("woodlot_acres", "Woodlot", "acres", woodlotAcres),
  ];
  if (o.hot_water === "wood")
    energyQs.push(
      q("hot_water_heat_kwh_year", "Wood-fired hot water", "kWh/year", hotWaterHeatKwhYear),
    );
  if (hydro)
    energyQs.push(
      q("hydro_kw", "Micro-hydro", "kW", hydroKw),
      q("hydro_kwh_day", "Micro-hydro output", "kWh/day", hydroKwhDay),
    );
  // Power to the homes runs in the water line's trench. In Uruguay it is three-phase, in copper in
  // buried conduit, each feeder's section from UTE's formula S = LW/(KeV) for the inverter-chargers'
  // full output (1 kW per kWp) shared evenly by the homes, at its far home. The plant stands at the
  // centre of the homes with a feeder each way, and the line splits into more feeders until none
  // needs more than UTE's connection rule allows a shared line; that limit is also the largest
  // section priced.
  const uyPower = lawOf(c) === "UY";
  let feeders = 0;
  let cableMm2 = 0;
  let powerLineUsd = 0;
  let cableTooThick = false;
  if (uyPower) {
    const cables = [
      { mm2: 6, uyuPerM: get("uy_cable_cu_4x6_uyu_per_m") },
      { mm2: 10, uyuPerM: get("uy_cable_cu_4x10_uyu_per_m") },
      { mm2: 16, uyuPerM: get("uy_cable_cu_4x16_uyu_per_m") },
    ];
    const spacingM = lineM / households;
    const needMm2 = (n: number) => {
      const homes = Math.ceil(households / n);
      const momentWm = (((pvKwp * 1000) / households) * spacingM * homes * (homes + 1)) / 2;
      const v = get("lv_three_phase_v");
      return (
        momentWm /
        (get("rbt_copper_conductivity") * (get("rbt_voltage_drop_lighting_pct") / 100) * v * v)
      );
    };
    feeders = Math.min(2, households);
    while (feeders < households && needMm2(feeders) > get("ute_shared_line_max_mm2")) feeders++;
    const need = needMm2(feeders);
    // The thinnest priced section that carries it; the thinnest priced, 6 mm2, is the least UTE's
    // regulation allows a distribution line. Only a feeder serving a single home can need more than
    // the shared-line limit, and then the cable is listed, not counted.
    const cable = cables.find((k) => k.mm2 >= need);
    cableTooThick = cable === undefined;
    cableMm2 = cable?.mm2 ?? need;
    powerLineUsd =
      ((cable === undefined ? 0 : lineM * cable.uyuPerM * (1 + get("uy_vat_pct") / 100)) +
        lineM * get("uy_conduit_pvc63_uyu_per_m")) /
      get("fx_uyu_per_usd");
    energyQs.push(
      q(
        "power_feeders",
        "Power feeders from the plant at the centre of the homes",
        "feeders",
        feeders,
      ),
      q("power_cable_mm2", "Copper in each of a feeder's four cores", "mm2", cableMm2),
      q("power_cable_m", "Buried power cable in conduit, in the water line's trench", "m", lineM),
    );
  }
  const energy: Part = {
    quantities: energyQs,
    // The spares budget includes a dual-fuel backup generator (spares_fraction_of_system_cost).
    capex:
      pvUsd +
      batteryUsd +
      get("spares_fraction_of_system_cost") * (pvUsd + modulesUsd) +
      hydroUsd +
      gensetUsd +
      reserveL * fuelUsdPerL +
      fuelTankUsd +
      stovesUsd +
      heatPumpsUsd +
      powerLineUsd,
    opex:
      fuelBoughtLYear * fuelUsdPerL +
      pvKwp * get("pv_om_usd_per_kwdc_year") +
      modulesUsd / get("lfp_calendar_life_years") +
      // About 1 kW of inverter-charger per kWp, replaced over its life.
      (pvKwp * get("inverter_usd_per_kw")) / get("inverter_expected_life_years") +
      (hydro ? hydroUsd * get("hydro_om_fraction_capex_per_year") : 0),
    note:
      `Solar sized for the darkest month, a battery for sunless days, and a generator with a week of ${fuel} for longer dark spells` +
      (hydro ? ", with micro-hydro carrying what it can." : ".") +
      (homesByHeatPump
        ? " A small heat pump in each home heats it through the mild winter and cools it in summer, on the array's power; wood from the village's own woodlot heats the common house in a certified stove."
        : " Heat comes from wood in certified stoves, one in every home and one in the common house, grown in the village's own woodlot; a small heat pump in each home cools it in summer.") +
      (uyPower
        ? " Power reaches the homes on buried three-phase feeders from the plant at their centre."
        : ""),
  };
  unpriced.push(
    uyPower
      ? {
          system: "energy",
          what: "The splice where each home taps its feeder",
          why: "The splices a state tender bought tap a street lamp's small cable, not a home's 6 mm2 branch, and no price for that was found. The cable and its conduit are priced.",
        }
      : {
          system: "energy",
          what: "Buried power cable to each home",
          why: "No source we could open prices buried feeder cable. It runs in the water line's trench, which is priced.",
        },
  );
  if (cableTooThick)
    unpriced.push({
      system: "energy",
      what: "Power cable thicker than the sections priced",
      why: "Even with a feeder for each home, the line needs more copper than the thickest cable priced; its conduit is priced.",
    });
  if (fuel === "diesel" && gensetUsdPerKw === null)
    unpriced.push({
      system: "energy",
      what: "The diesel prime-power generator",
      why: "No dealer price for a diesel generator could be opened.",
    });

  // Security -------------------------------------------------------------------------------------
  // A predator-proof electric fence around the fields (taken as one square block), guardian dogs
  // for the herd, shielded motion lights, and a fuel-reduced ring around the buildings.
  const fencedAcres = croplandAcres + pastureAcres;
  const fenceFt = 4 * Math.sqrt(fencedAcres * FT2_PER_ACRE);
  const dogs = Math.ceil(does / get("lgd_stock_per_dog_max"));
  const builtSideFt = Math.sqrt(floorM2 * FT2_PER_M2);
  const ringFt = get("defensible_space_zone2_ft");
  const ringAcres = ((builtSideFt + 2 * ringFt) ** 2 - builtSideFt ** 2) / FT2_PER_ACRE;
  const dogPrice = dogs > 0 ? maybe("lgd_usd_acquire") : 0;
  const security: Part = {
    quantities: [
      q("fence_ft", "Electric predator fence around the fields", "ft", fenceFt),
      q("guardian_dogs", "Livestock guardian dogs", "dogs", dogs),
      q("lights", "Shielded motion lights", "fixtures", households),
      q("defensible_acres", "Fuel-reduced ring around the buildings", "acres", ringAcres),
      q(
        "fire_brigade_members",
        "Members in the local volunteer fire brigade",
        "members",
        get("neighbor_vfd_members"),
      ),
    ],
    capex:
      fenceFt *
        get(
          o.builder === "owner"
            ? "fence_electric_ht_usd_per_ft"
            : "fence_electric_predator_installed_usd_per_ft",
        ) +
      get("fence_energizer_solar_usd") +
      get("gate_farm_usd") +
      households * get("light_shielded_motion_usd") +
      dogs * (get("lgd_usd_setup_one_time") + (dogPrice ?? 0)) +
      ringAcres * get("fuel_reduction_usd_per_acre"),
    opex: dogs * get("lgd_usd_per_year"),
    note: "Lawful, passive and defensive: fire-safe ground first, fences that keep stock in and predators out, warm shielded lights, and neighbors who know us. The watch observes and reports, never confronts.",
  };
  if (dogPrice === null)
    unpriced.push({
      system: "security",
      what: "Buying the guardian dogs",
      why: "No US purchase price for a guardian dog was found.",
    });

  // Land -----------------------------------------------------------------------------------------
  // Buying the land, then preparing it: a boundary survey, clearing and grading the building
  // footprint and a gravel road, of the design length until the parcel says how long. The septic
  // tanks and what treats their water are under sanitation.
  const quarantineM2 = (quarantineUnits * get("quarantine_unit_area_sqft")) / FT2_PER_M2;
  const footprintAcres = (floorM2 + quarantineM2) / M2_PER_ACRE;
  // Home sites for the septic systems. Where a region's rule sets the smallest home site that may
  // have its own system once a development has enough sites (Missouri: 0.92 acre from seven sites),
  // every household needs that much ground, less its home's floor, which the footprint counts.
  // Bought and counted in the land, but not cleared and graded.
  const siteMinAcres = maybe("septic_site_acres_min");
  const siteRuleFrom = maybe("septic_site_rule_min_sites");
  const septicSiteAcres =
    siteMinAcres !== null && siteRuleFrom !== null && households >= siteRuleFrom
      ? Math.max(0, households * siteMinAcres - privateM2 / M2_PER_ACRE)
      : 0;
  // In Uruguay the homes share one planted filter instead: its bed is bought with the land, and the
  // plot it waters is part of the woodlot, adding ground only where the woodlot is smaller.
  const sanitationQ = (id: string) => sanitation.quantities.find((x) => x.id === id)?.value ?? 0;
  const filterAcres =
    sanitationQ("wetland_m2") / M2_PER_ACRE +
    Math.max(0, (sanitationQ("plot_ha") * M2_PER_HA) / M2_PER_ACRE - woodlotAcres);
  const builtAcres = footprintAcres + septicSiteAcres + filterAcres;
  const totalAcres = croplandAcres + pastureAcres + woodlotAcres + builtAcres;
  const landPrice =
    c.land_cost_usd_acre !== null && Number.isFinite(c.land_cost_usd_acre)
      ? c.land_cost_usd_acre
      : null;
  const purchaseUsd = landPrice === null ? 0 : totalAcres * landPrice;
  const sitePrepUsd = footprintAcres * get("site_prep_usd_per_acre");
  const roadKm = o.road_km ?? get("road_km_default");
  const usLaw = c.country === LAW_PRICED_IN;
  const uyLaw = lawOf(c) === "UY";
  // In Uruguay the lane and the survey are priced at what public bodies there paid, in pesos:
  // a farm colony's 5 m access lanes, earthworks, ditches and culverts included, and a surveyor's
  // mensura of a rural padrón. Elsewhere the US surfacing and survey prices.
  const roadUsd =
    roadKm *
    (uyLaw ? get("uy_road_uyu_per_km") / get("fx_uyu_per_usd") : get("road_usd_per_km_gravel"));
  const surveyUsd = uyLaw ? get("uy_survey_uyu") / get("fx_uyu_per_usd") : get("survey_parcel_usd");
  // In Uruguay rural land is taxed on Catastro's value of it, never on its price. Outside Montevideo
  // that value is the land plus a fixed 20 percent for improvements, so the homes add nothing.
  const cadastralUsd = uyLaw
    ? ((totalAcres * M2_PER_ACRE) / M2_PER_HA) *
      (get("uy_rural_valor_real_uyu_per_ha") / get("fx_uyu_per_usd"))
    : 0;
  // Property tax on the land alone: in the United States on its price, in Uruguay the rural
  // contribution on its cadastral value. The holding costs read it before anything is built.
  const landTaxUsd =
    usLaw && landPrice !== null
      ? (purchaseUsd * get("property_tax_pct_of_value")) / 100
      : uyLaw
        ? (cadastralUsd * get("uy_rural_contribution_pct")) / 100
        : 0;
  // Closing in Uruguay: the notary's 3 percent of the greater of the price and the cadastral
  // value, with IVA on it, counted all on the village; the buyer's transfer tax on the lesser of
  // the two; and the registry's fee for the deed. Bought with the land, from the founders' escrow.
  const closingUsd =
    uyLaw && landPrice !== null
      ? ((Math.max(purchaseUsd, cadastralUsd) * get("uy_land_purchase_notary_pct")) / 100) *
          (1 + get("uy_vat_pct") / 100) +
        (Math.min(purchaseUsd, cadastralUsd) * get("uy_itp_buyer_pct")) / 100 +
        get("uy_registry_document_fee_uyu") / get("fx_uyu_per_usd")
      : 0;
  // Once built: in the United States on the market value, taken as the land's price plus what the
  // buildings cost; in Uruguay the same contribution as before.
  const propertyTaxUsd =
    usLaw && landPrice !== null
      ? ((purchaseUsd + shelter.capex) * get("property_tax_pct_of_value")) / 100
      : landTaxUsd;
  const landQs = [
    q("cropland_acres", "Cropland", "acres", croplandAcres),
    q("pasture_acres", "Pasture", "acres", pastureAcres),
    q("woodlot_acres", "Woodlot", "acres", woodlotAcres),
    q("built_acres", "Buildings and home sites", "acres", builtAcres),
    q("total_acres", "All land", "acres", totalAcres),
  ];
  if (siteMinAcres !== null)
    landQs.push(
      q(
        "septic_site_acres",
        "Ground the home sites add for their septic systems, at the state minimum",
        "acres",
        septicSiteAcres,
      ),
    );
  else if (lawOf(c) === "UY")
    landQs.push(
      q(
        "sanitation_acres",
        "Ground for the shared planted filter, and for its plot beyond the woodlot",
        "acres",
        filterAcres,
      ),
    );
  else
    unpriced.push({
      system: "land",
      what: "Ground for each home's septic system",
      why: "The inputs hold a smallest home site for a septic system only where a region's rule was read (Missouri); here the land total counts the buildings' footprint alone.",
    });
  if (landPrice !== null)
    landQs.push(q("price_usd_acre", "Land price in this region", "USD/acre", landPrice));
  else
    unpriced.push({
      system: "land",
      what: "Buying the land",
      why: "The research has no land price for this region yet.",
    });
  landQs.push(
    q(
      "road_km",
      o.road_km === null ? "Gravel road (design length until the parcel is known)" : "Gravel road",
      "km",
      roadKm,
    ),
    // The founding fund pays for the survey, so it reads it here.
    q("survey_usd", "Surveying the parcel when it is bought", "USD", surveyUsd),
  );
  if (uyLaw)
    landQs.push(
      q(
        "cadastral_value_usd",
        "The land's cadastral value (valor real), on which it is taxed",
        "USD",
        cadastralUsd,
      ),
    );
  if (usLaw ? landPrice !== null : uyLaw)
    landQs.push(q("land_tax_usd_year", "Property tax on the land alone", "USD/year", landTaxUsd));
  if (uyLaw && landPrice !== null)
    landQs.push(
      q(
        "closing_usd",
        "Notary with IVA, transfer tax and registry when the land is bought",
        "USD",
        closingUsd,
      ),
    );
  if (!usLaw && !uyLaw)
    unpriced.push({
      system: "land",
      what: "Property tax",
      why: `The property tax inputs are for the United States and Uruguay, not ${c.country}.`,
    });
  else if (usLaw && landPrice === null)
    unpriced.push({
      system: "land",
      what: "Property tax",
      why: "Without a land price there is no value to tax.",
    });
  // Ley 18.308 art. 38: if the home cluster counts as a new urbanisation once its ground is
  // recategorised, at least a share of the sector is ceded outright to the Intendencia, beside the
  // roads, and the urbanisation builds its own roads and urban services. The sector is taken as the
  // ground the buildings stand on, and the village buys that much more land to keep it. Whether the
  // article reaches a cluster on one title waits on a planning reading, so the cost stands beside
  // the totals.
  if (lawOf(c) === "UY") {
    const share = get("uy_art38_cession_share");
    const cededAcres = (builtAcres * share) / (1 - share);
    landQs.push(
      q(
        "art38_ceded_acres",
        "Ground ceded if the homes count as a new urbanisation (Ley 18.308 art. 38)",
        "acres",
        cededAcres,
      ),
    );
    if (landPrice !== null)
      conditional.push({
        system: "land",
        what: "The ground ceded to the Intendencia, bought again at the land price",
        if: "If the cluster of homes counts as a new urbanisation under Ley 18.308 art. 38, which cedes at least a tenth of the sector (the department may allow 8 percent), here taken as the ground the buildings stand on; a wider sector cedes more.",
        usd: cededAcres * landPrice,
      });
    // A new urbanisation also builds its roads and urban services at its own cost (art. 38, with
    // the services of art. 32 a). Lavalleja asks a paved road surface at least the firm width, kerb
    // and gutter, drains and power (Decreto 3571 arts. 64, 79 and 95), and art. 32 a adds street
    // lighting. The road the plan prices is paved to that width over its gravel, kerbed on both
    // sides and lit on one; the gravel under the width beyond the priced lane's is not counted.
    const roadM = roadKm * 1000;
    conditional.push({
      system: "land",
      what: "The paved road, kerbs, drains and street lights art. 38 would have the village build",
      if: "If the cluster of homes counts as a new urbanisation under Ley 18.308 art. 38, which since Ley 20.446 of 2025 names developments in horizontal property too: the road the plan prices, surfaced 7 m wide (Lavalleja's least) with a double bituminous treatment on its gravel, with concrete kerb and gutter on both sides and lights on one, each priced at one recent award by an Intendencia. The lane the plan prices is narrower gravel, so the base under the extra width is not counted, and the kerb's price leaves out social charges, so those err low; the lights' price is an avenue's, so it errs high.",
      usd:
        (roadM *
          (get("uy_road_firm_width_m") * get("uy_road_bitumen_uyu_per_m2") +
            2 * get("uy_kerb_gutter_uyu_per_m") +
            get("uy_street_lighting_uyu_per_m"))) /
        get("fx_uyu_per_usd"),
    });
  }
  unpriced.push(
    uyLaw && landPrice !== null
      ? {
          system: "land",
          what: "Title insurance",
          why: "No insurer's rate for Uruguayan land was found. The notary who authorizes the deed studies the title at no fee beyond the deed's, and that fee, the transfer tax and the registry fee at closing are priced with the land, and so is the survey.",
        }
      : {
          system: "land",
          what: "Title insurance and closing costs",
          why: "No source we could open gives title insurance rates or closing fees for a rural purchase. The survey is priced.",
        },
  );
  const land: Part = {
    quantities: landQs,
    capex: purchaseUsd + closingUsd + surveyUsd + sitePrepUsd + roadUsd,
    opex: propertyTaxUsd,
    note: "Cropland and pasture to feed the village, a woodlot to heat it, and the buildings' footprint, surveyed, cleared and graded, with a gravel road in. Where the state sets a smallest home site for a septic system, the home sites are counted at that size. Paths, yards and wild margins come on top.",
  };

  // Legal ----------------------------------------------------------------------------------------
  // The entities that hold the land, formed and kept in good standing under the region's law where
  // the research prices it, and the escrow agent's fee on the founding capital that buys the land
  // (research/bitcoin-contracts.md).
  const law = lawOf(c);
  let formationUsd = 0;
  let legalYearUsd = 0;
  let entities = LEGAL_ENTITIES;
  let entitiesLabel = "Land trust and cooperative";
  const uyLegalQs: Q[] = [];
  let legalNote =
    "A land trust that holds the land and a cooperative that holds the homes, bound by the charter (research/legal-governance.md): formed by an attorney, kept in good standing each year with filings, tax returns and liability cover, and an escrow agent holding the founding capital until the land closes.";
  const attorneyHours = law === "US" ? get("legal_formation_attorney_hours") : 0;
  if (law === "US") {
    // Two entities, formed by an attorney and kept in good standing.
    formationUsd =
      get("legal_filing_fees_formation_usd") + attorneyHours * get("legal_attorney_usd_per_hour");
    legalYearUsd =
      LEGAL_ENTITIES *
        (get("legal_registered_agent_usd_per_entity_year") +
          get("legal_tax_filing_usd_per_entity_year") +
          get("legal_insurance_do_usd_per_entity_year")) +
      get("legal_annual_report_usd_per_year") +
      get("legal_insurance_gl_usd_per_year");
  } else if (law === "UY") {
    // An agrarian co-operative owns the holding: formed at the official notarial tariff and
    // registered, then kept in good standing by an accountant each year. The co-operative levy is
    // nil while its own yearly income stays at or under 500,000 UI. Lawyers are priced once known.
    const uyuPerUsd = get("fx_uyu_per_usd");
    const lawyerUyu = maybe("uy_lawyer_fees_uyu");
    formationUsd = (get("uy_coop_formation_uyu") + (lawyerUyu ?? 0)) / uyuPerUsd;
    legalYearUsd = get("uy_coop_annual_uyu") / uyuPerUsd;
    entities = 1;
    entitiesLabel = "Agrarian co-operative";
    // The housing co-operative that would hold the homes needs at least ten members (Ley 18.407
    // art. 127), and a couple who head a household hold one shared title (art. 119): read
    // cautiously, ten households, which a small village may not yet have.
    const coopMin = get("uy_housing_coop_min_members");
    const coopShort = Math.max(0, coopMin - households);
    uyLegalQs.push(
      q(
        "housing_coop_min_households",
        "Households a housing co-operative needs to form, a couple's shared title counted once",
        "households",
        coopMin,
      ),
      q(
        "housing_coop_short_households",
        "Households still to come before it can",
        "households",
        coopShort,
      ),
    );
    legalNote =
      "An agrarian co-operative that owns the holding, bound by the charter (research/legal-backups.md): its statutes drafted, approved and registered at Uruguay's official notarial tariff, its accounts kept by an accountant each year, and an escrow agent holding the founding capital until the land closes. " +
      (coopShort > 0
        ? `The homes' housing co-operative needs at least ${coopMin} member households and this village has ${households}, so until ${coopShort} more join, the homes stay with the agrarian co-operative as the farm housing the law allows.`
        : `With ${households} households the village has the ${coopMin} a housing co-operative needs, even if a couple's shared title counts once.`);
    if (lawyerUyu === null)
      unpriced.push({
        system: "legal",
        what: "Lawyers' fees for planning work and member agreements",
        why: "The Uruguayan bar's fee schedule is behind a member login and no survey of lawyers' fees was found.",
      });
    unpriced.push({
      system: "legal",
      what: "The housing co-operative for the homes, once part of the land is rezoned",
      why: `It is formed only if part of the land is rezoned suburban, which may take years or never come, and only with at least ${coopMin} member households (Ley 18.407 art. 127, a couple's shared title counted once)${coopShort > 0 ? `, ${coopShort} more than this village has` : ""}; the research priced only the agrarian co-operative.`,
    });
  } else if (law === "NZ") {
    // A co-operative company owns the holding: incorporated and registered with the Companies
    // Office, then an annual return each year. Members settle and become ordinarily resident
    // before it buys, so it is not an overseas person needing consent. Lawyers are priced once known.
    const nzdPerUsd = get("fx_nzd_per_usd");
    const lawyerNzd = maybe("nz_lawyer_fees_nzd");
    formationUsd = (get("nz_coop_formation_filing_nzd") + (lawyerNzd ?? 0)) / nzdPerUsd;
    legalYearUsd = get("nz_coop_annual_return_nzd") / nzdPerUsd;
    entities = 1;
    entitiesLabel = "Co-operative company";
    legalNote =
      "A co-operative company that owns the holding, bound by the charter (research/legal-backups.md): one voting share for each household, a licence to occupy for each home with the buyback in the licence, incorporated and registered with the Companies Office, an annual return each year, and an escrow agent holding the founding capital until the land closes.";
    if (lawyerNzd === null)
      unpriced.push({
        system: "legal",
        what: "Lawyers' fees for the constitution, the licences and a resource consent",
        why: "No published schedule or survey of New Zealand lawyers' fees was found.",
      });
  } else if (law === "AU-NSW") {
    // A non-distributing co-operative owns the land: its rules approved and registered with NSW
    // Fair Trading, then an annual return each year. Lawyers are priced once known.
    const audPerUsd = get("fx_aud_per_usd");
    const lawyerAud = maybe("nsw_lawyer_fees_aud");
    formationUsd = (get("nsw_coop_formation_filing_aud") + (lawyerAud ?? 0)) / audPerUsd;
    legalYearUsd = get("nsw_coop_annual_return_aud") / audPerUsd;
    entities = 1;
    entitiesLabel = "Non-distributing co-operative";
    legalNote =
      "A non-distributing co-operative that owns the land, bound by the charter (research/legal-backups.md): its rules approved and registered with NSW Fair Trading, an annual return each year, and an escrow agent holding the founding capital until the land closes.";
    if (lawyerAud === null)
      unpriced.push({
        system: "legal",
        what: "Lawyers' fees for the rules, occupancy agreements and a development application",
        why: "No published schedule or survey of New South Wales lawyers' fees was found.",
      });
  }
  // The escrow agent's published schedule: the amount held picks one tier, whose rate applies to
  // the whole amount, never below the tier's minimum fee. The top tier has no ceiling.
  const tiers = Array.from({ length: ESCROW_TIERS }, (_, i) => ({
    max: maybe(`escrow_fee_tier${i + 1}_max_usd`),
    pct: get(`escrow_fee_tier${i + 1}_pct`),
    min: maybe(`escrow_fee_tier${i + 1}_min_usd`),
  }));
  // The escrow holds the land's price and its closing costs (the capital escrow agreement's Target).
  const heldUsd = purchaseUsd + closingUsd;
  const tier = tiers.find((t) => t.max === null || heldUsd <= t.max);
  const escrowUsd = heldUsd > 0 && tier ? Math.max(tier.min ?? 0, (heldUsd * tier.pct) / 100) : 0;
  const legalQs = [q("entities", entitiesLabel, "entities", entities)];
  if (law === "US")
    legalQs.push(q("attorney_hours", "Attorney hours to form them", "hours", attorneyHours));
  if (landPrice !== null)
    legalQs.push(q("escrow_held_usd", "Founding capital held in escrow", "USD", heldUsd));
  legalQs.push(...uyLegalQs);
  const legal: Part = {
    quantities: legalQs,
    capex: formationUsd + escrowUsd,
    opex: legalYearUsd,
    note: legalNote,
  };
  if (law === null)
    unpriced.push({
      system: "legal",
      what: "Forming the land trust and cooperative, and their yearly filings",
      why: `The legal research prices the United States, Uruguay, New Zealand and New South Wales, not this region's law (${c.country}).`,
    });
  if (landPrice === null)
    unpriced.push({
      system: "legal",
      what: "The escrow agent's fee",
      why: "It is a share of the land price, which is unknown here.",
    });

  // Economy: what the village must earn in cash each year for the costs this plan prices ----------
  const opexElsewhere = sum(
    [
      shelter,
      food,
      water,
      sanitation,
      comms,
      knowledge,
      compute,
      health,
      energy,
      security,
      land,
      legal,
    ].map((p) => p.opex),
  );
  const earners = N * get("need_age_share_19_64") * get("remote_work_village_earner_share");
  const economyQs = [
    q("cash_need_usd_year", "Cash the priced running costs need", "USD/year", opexElsewhere),
    q("remote_earners", "Members earning remotely", "members", earners),
    q("cash_need_per_earner", "Cash need per remote earner", "USD/year", opexElsewhere / earners),
    q(
      "onsite_income_usd_year",
      "On-site income once producing (CSA, courses, farm stays)",
      "USD/year",
      get("farm_income_village_onsite_gross_usd_per_year"),
    ),
    q("node_w", "Bitcoin node power", "W", nodeW),
  ];
  if (hydro)
    economyQs.push(
      q(
        "mining_usd_year",
        "Mining revenue from hydro the village cannot use",
        "USD/year",
        Math.max(0, hydroKwhDay - loadKwhDay) * DAYS_PER_YEAR * get("mining_usd_per_kwh"),
      ),
    );
  const economy: Part = {
    quantities: economyQs,
    capex: economyCapex,
    opex: 0,
    note: "The signing devices for the treasury, the reserve and the operating account, no maker holding a quorum, with a fourth kind of signer under test, a steel backup for each key and the village's own node. Remote salaries carry the build; once food, heat and power come from the land, the cash need shrinks to the running costs this plan prices, property tax and insurance among them.",
  };

  const parts: Record<System, Part> = {
    land,
    water,
    sanitation,
    food,
    energy,
    shelter,
    health,
    comms,
    knowledge,
    compute,
    security,
    economy,
    legal,
  };
  return {
    parts,
    land: {
      cropland_acres: croplandAcres,
      pasture_acres: pastureAcres,
      woodlot_acres: woodlotAcres,
      built_acres: builtAcres,
      total_acres: totalAcres,
    },
    unpriced,
    conditional,
  };
}

// --- Ranges by one-at-a-time perturbation ----------------------------------------------------------

type Tweak = { id: string; side: "low" | "high" | "bump" };

function reader(
  inputs: InputMap,
  tweak: Tweak | null,
  used: Set<string>,
): { get: Get; maybe: Maybe } {
  const maybe: Maybe = (id) => {
    used.add(id);
    const e = inputs[id];
    if (!e) throw new Error(`capacity: input "${id}" is missing`);
    const v = e.value;
    if (v === null) return null;
    if (typeof v !== "number" || !Number.isFinite(v))
      throw new Error(`capacity: input "${id}" has no usable value`);
    if (!tweak || tweak.id !== id) return v;
    // A tiny nudge, to find which outputs an input without a range moves.
    if (tweak.side === "bump") return v === 0 ? 1e-9 : v * (1 + 1e-6);
    const s = e[tweak.side];
    return typeof s === "number" && Number.isFinite(s) ? s : v;
  };
  const get: Get = (id) => {
    const v = maybe(id);
    if (v === null) throw new Error(`capacity: input "${id}" has no value`);
    return v;
  };
  return { get, maybe };
}

function flatten(core: Core): Map<string, number> {
  const out = new Map<string, number>();
  let capex = 0;
  let opex = 0;
  for (const s of SYSTEMS) {
    const p = core.parts[s];
    out.set(`${s}.capex`, p.capex);
    out.set(`${s}.opex`, p.opex);
    for (const x of p.quantities) out.set(`${s}.q.${x.id}`, x.value);
    capex += p.capex;
    opex += p.opex;
  }
  for (const [k, v] of Object.entries(core.land)) out.set(`land.${k}`, v);
  for (const x of core.conditional) out.set(`conditional.${x.what}`, x.usd);
  out.set("total.capex", capex);
  out.set("total.opex", opex);
  return out;
}

/**
 * Plans a village of `opts.people` for one region. See the module comment for how each system is
 * sized and how `low` and `high` are found: one input at a time to its low and its high, swings
 * combined by root-sum-square on the assumption that the inputs are independent.
 */
export function plan(general: InputMap, climate: SiteClimate, opts: PlanOptions): Plan {
  const o = withDefaults(opts);
  checkClimate(climate);
  // The region's own measurements stand in for the general inputs of the same id.
  const inputs: InputMap = { ...general, ...climate.regional };
  const used = new Set<string>();
  const run = (tweak: Tweak | null) => {
    const { get, maybe } = reader(inputs, tweak, used);
    return core(get, maybe, climate, o);
  };
  const central = run(null);
  const base = flatten(central);
  const perturbed = [...used].sort();

  const downSq = new Map<string, number>();
  const upSq = new Map<string, number>();
  const movedBy = new Map<string, Set<string>>();
  const drivers: Plan["drivers"] = [];
  for (const id of perturbed) {
    const e = inputs[id] as InputValue;
    const at: { low?: Map<string, number>; high?: Map<string, number> } = {};
    for (const side of ["low", "high"] as const) {
      if (NOT_A_SWING[id]?.sides.includes(side)) continue;
      const v = e[side];
      if (typeof v === "number" && Number.isFinite(v) && v !== e.value)
        at[side] = flatten(run({ id, side }));
    }
    const bumped = flatten(run({ id, side: "bump" }));
    for (const [k, b] of base) {
      const dl = (at.low?.get(k) ?? b) - b;
      const dh = (at.high?.get(k) ?? b) - b;
      const down = Math.min(0, dl, dh);
      const up = Math.max(0, dl, dh);
      if (down) downSq.set(k, (downSq.get(k) ?? 0) + down * down);
      if (up) upSq.set(k, (upSq.get(k) ?? 0) + up * up);
      const nudged = Math.abs((bumped.get(k) ?? b) - b) > 1e-12 * Math.max(1, Math.abs(b));
      if (dl || dh || nudged) {
        const set = movedBy.get(k) ?? new Set<string>();
        set.add(id);
        movedBy.set(k, set);
      }
    }
    const b = base.get("total.capex") as number;
    const lo = at.low?.get("total.capex") ?? b;
    const hi = at.high?.get("total.capex") ?? b;
    if (hi !== lo)
      drivers.push({
        id,
        swing_usd: Math.abs(hi - lo),
        direction: hi > lo ? "high raises" : "low raises",
      });
  }

  const range = (k: string, div = 1): Range => {
    const v = base.get(k);
    if (v === undefined) throw new Error(`capacity: no output ${k}`);
    return {
      low: Math.max(0, v - Math.sqrt(downSq.get(k) ?? 0)) / div,
      value: v / div,
      high: (v + Math.sqrt(upSq.get(k) ?? 0)) / div,
    };
  };
  const inputsOf = (k: string) => [...(movedBy.get(k) ?? [])].sort();
  // Root-sum-square swings know nothing of a count's floor; a quantity that has one keeps it.
  const atLeast = (r: Range, least: number | undefined): Range =>
    least === undefined ? r : { ...r, low: Math.max(least, r.low) };

  return {
    people: o.people,
    diet: o.diet,
    region: climate.id,
    systems: SYSTEMS.map((s) => {
      const p = central.parts[s];
      return {
        system: s,
        quantities: p.quantities.map((x) => ({
          id: x.id,
          label: x.label,
          value: atLeast(range(`${s}.q.${x.id}`), x.least),
          unit: x.unit,
          inputs: inputsOf(`${s}.q.${x.id}`),
        })),
        capex: range(`${s}.capex`),
        opex_year: range(`${s}.opex`),
        note: p.note,
      };
    }),
    land: {
      cropland_acres: range("land.cropland_acres"),
      pasture_acres: range("land.pasture_acres"),
      woodlot_acres: range("land.woodlot_acres"),
      built_acres: range("land.built_acres"),
      total_acres: range("land.total_acres"),
    },
    totals: {
      capex: range("total.capex"),
      opex_year: range("total.opex"),
      capex_per_person: range("total.capex", o.people),
      opex_per_person_year: range("total.opex", o.people),
    },
    drivers: drivers.sort((a, b) => b.swing_usd - a.swing_usd).slice(0, 10),
    inputs_used: [...used].sort(),
    unpriced: central.unpriced,
    conditional: central.conditional.map((x) => ({
      system: x.system,
      what: x.what,
      if: x.if,
      usd: range(`conditional.${x.what}`),
    })),
  };
}

// --- Every input the model can read ----------------------------------------------------------------

let everyId: string[] | null = null;

/**
 * Every input id plan() can read under any choice of options, found by running the model through
 * every combination with a reader that records ids, so the list cannot drift from the code.
 */
export function usedInputIds(): string[] {
  if (everyId) return [...everyId];
  const ids = new Set<string>();
  const get: Get = (id) => {
    ids.add(id);
    return 0.5;
  };
  const climate: SiteClimate = {
    id: "any",
    country: LAW_PRICED_IN,
    gdd5: 1000,
    precip_mm: 1000,
    solar_kwh_m2_day: 3,
    solar_worst_month_kwh_m2_day: 1,
    temp_mean_c: 8,
    hdd18: 3000,
    temp_monthly_c: [-5, -3, 2, 8, 14, 19, 22, 21, 16, 9, 3, -2],
    land_cost_usd_acre: 1000,
  };
  // The parcel unknown (the defaults), or known: a stream, a road and a well depth.
  const parcel: Partial<PlanOptions>[] = [
    {},
    { hydro_head_m: 10, hydro_flow_lps: 10, road_km: 1, well_depth_m: 50 },
  ];
  let combos: Partial<PlanOptions>[] = parcel;
  for (const [k, values] of Object.entries(PLAN_CHOICES)) {
    const next: Partial<PlanOptions>[] = [];
    for (const c of combos) for (const v of values) next.push({ ...c, [k]: v });
    combos = next;
  }
  // Each law the legal inputs price reads its own inputs.
  const laws: SiteClimate[] = [
    climate,
    { ...climate, id: "uy-any", country: "UY" },
    { ...climate, id: "nz-any", country: "NZ" },
    { ...climate, id: "au-nsw-any", country: "AU" },
  ];
  for (const where of laws)
    for (const c of combos)
      core(get, get, where, withDefaults({ people: 30, diet: "plant", ...c }));
  everyId = [...ids].sort();
  return [...everyId];
}

// --- The yield reference ---------------------------------------------------------------------------

/**
 * The candidate regions that stand for where the field yields in data/inputs were measured: Maine
 * (NASS state means) and the Norwegian, Swedish and Finnish national means (FAOSTAT).
 */
export const YIELD_REFERENCE_REGIONS = [
  "us-me-north",
  "no-trondelag",
  "se-jamtland",
  "fi-savo",
] as const;

/**
 * `yield_reference_gdd5`: the growing degree days at which the inputs' cool-climate yields hold,
 * as the mean of the reference regions' gdd5, with their minimum and maximum as low and high.
 * National means come mostly from each country's warmer farmland, so the true reference is likely
 * nearer the high; the range carries that doubt into every land figure.
 */
export function yieldReferenceGdd5(
  climates: Pick<SiteClimate, "id" | "gdd5">[],
): Required<InputValue> {
  const gdd = YIELD_REFERENCE_REGIONS.map((id) => {
    const c = climates.find((x) => x.id === id);
    if (!c || !Number.isFinite(c.gdd5)) throw new Error(`capacity: no gdd5 for ${id}`);
    return c.gdd5;
  });
  return {
    value: sum(gdd) / gdd.length,
    low: Math.min(...gdd),
    high: Math.max(...gdd),
    unit: "C-day/yr",
  };
}
