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
 *  - frost-free months set how many days stored hay must feed the animals;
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
 * silently zero. A few inputs are known to be unfilled (a regional well depth, a diesel generator's
 * price, a guardian dog's price); the model reads those through `maybe`, and while one is null its
 * cost is listed in `unpriced` and left out of the totals. Costs no input prices at all (title
 * insurance, a road of unknown length, legal costs outside the United States) are listed there too,
 * so a reader sees exactly what the totals leave out, and a filled input moves its cost into them.
 */

export type Diet = "plant" | "meat"; // (a) plant with dairy and eggs, (b) more meat
export type System =
  | "land"
  | "water"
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
  frost_free_months: number;
  land_cost_usd_acre: number | null;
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
  /** Default "softwood", the conifer fuel of the `firewood_cords_per_person_year` design case. */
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
  /** Length of gravel road to build to and through the parcel. Default null: unknown until the parcel is, so unpriced. */
  road_km?: number | null;
  /** The parcel's well depth. Default null: `well_depth_ft` if the inputs ever carry one, else unpriced. */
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
}

// Unit definitions, not model numbers.
const DAYS_PER_YEAR = 365;
const MONTHS_PER_YEAR = 12;
const HOURS_PER_YEAR = DAYS_PER_YEAR * 24;
const M2_PER_ACRE = 4046.8564224;
const FT2_PER_M2 = 10.763910417;
const FT2_PER_ACRE = 43560;
const FT_PER_M = 3.280839895;

/** The land trust and the cooperative (research/legal-governance.md): a structure, not a measurement. */
const LEGAL_ENTITIES = 2;
/** The legal, tax filing and property tax inputs are United States law and prices. */
const LAW_PRICED_IN = "US";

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
    why: "The well design. 90 days is the rain-only rule (the rain option uses water_storage_days_rain_only) and 3 days a survival ration.",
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
  signer_multisig_set_usd: {
    sides: ["low", "high"],
    why: "The design is three signers from three vendors; the low and high sets break that rule.",
  },
  legal_tax_filing_usd_per_entity_year: {
    sides: ["low"],
    why: "The low is a Form 990-EZ year; a land trust holding the land files the full 990.",
  },
  escrow_agent_fee_pct: {
    sides: ["low", "high"],
    why: "The low and high are other size tiers of the same fee schedule, not uncertainty.",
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
}

const q = (id: string, label: string, unit: string, value: number): Q => ({
  id,
  label,
  unit,
  value,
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
    "frost_free_months",
  ] as const)
    if (!Number.isFinite(c[k]) || c[k] < 0)
      throw new RangeError(`capacity: climate ${c.id} has no usable ${k} (${c[k]})`);
  if (c.gdd5 <= 0) throw new RangeError(`capacity: climate ${c.id} has no growing season`);
  if (c.solar_kwh_m2_day < c.solar_worst_month_kwh_m2_day)
    throw new RangeError(`capacity: climate ${c.id} has a worst month sunnier than its mean`);
  if (typeof c.country !== "string" || !/^[A-Z]{2}$/.test(c.country))
    throw new RangeError(`capacity: climate ${c.id} needs an ISO country code, not ${c.country}`);
}

// --- The village, sized from first principles (central numbers only) -------------------------------

function core(get: Get, maybe: Maybe, c: SiteClimate, o: Options): Core {
  const N = o.people;
  const unpriced: Unpriced[] = [];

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
  const usdPerFt2 =
    get(`build_usd_per_ft2_${o.method}_${o.builder}`) *
    (1 + envelopePremium) *
    (1 + get("fire_resistant_house_cost_premium"));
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
    ],
    capex: floorM2 * FT2_PER_M2 * usdPerFt2,
    // Each household's home is insured at a typical homeowner premium.
    opex: households * get("insurance_usd_per_home_year"),
    note:
      `Private floor per person plus shared rooms, each at least its minimum size. Built ${o.method.replaceAll("_", " ")} by ${o.builder === "owner" ? "the members" : "contractors"} to ${o.envelope === "passive" ? "Passive House" : "code"}, ignition-resistant, ` +
      "with each home insured. Site work, septic and the road are under land.",
  };
  unpriced.push(
    {
      system: "shelter",
      what: "Utility trenches and the shared buildings' insurance",
      why: "No input prices trenches, and the premium input is for a home, not a common house or workshop.",
    },
    {
      system: "shelter",
      what: "Building upkeep",
      why: "No input prices it.",
    },
  );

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
  // Animals eat stored hay through the months without frost-free grazing, kept within the range
  // of feeding seasons the inputs carry (New Zealand's South Island to the subarctic).
  const feedDays = Math.min(
    get("live_winter_feeding_days_subarctic"),
    Math.max(
      get("live_winter_feeding_days_nz_south_island"),
      ((MONTHS_PER_YEAR - c.frost_free_months) * DAYS_PER_YEAR) / MONTHS_PER_YEAR,
    ),
  );
  const hayT = (does * get("live_sheep_goat_hay_kg_per_day") * feedDays) / 1000;
  // Stored staples: enough BYU year-lists to cover the heavy-work need for the chosen years.
  const pantryLists = N * o.pantry_years * (kcal / get("store_kcal_per_person_day_provided"));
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
      q("pantry_kg", "Stored staples", "kg", pantryLists * get("store_kg_per_person_year")),
      q("cellar_m3", "Root cellar", "m3", N * get("cellar_m3_per_person")),
      q("seedbank_kg", "Seed bank", "kg", get("seedbank_kg_village")),
    ],
    capex: pantryLists * get("store_cost_usd_per_person_year"),
    opex: 0,
    note:
      "Land from Peters et al. scaled to the village's heavy-work calories, plus a planting margin, " +
      "and raised where the growing season is shorter than where the cool-climate yields were measured. " +
      "Capital is the pantry of stored staples; the village grows its own food, so the yearly cost is labor.",
  };
  unpriced.push({
    system: "food",
    what: "Tools, seed stock, animals, fodder in a bad year and high tunnels",
    why: "No input prices animals or tools, and none sets a tunnel area.",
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
  // The well's depth is the parcel's: the planner's figure, else a regional input if one is ever
  // filled. Until then drilling is unpriced, not free.
  let wellDepthM: number | null = null;
  if (o.water_source === "well") {
    if (o.well_depth_m !== null) wellDepthM = o.well_depth_m;
    else {
      const ft = maybe("well_depth_ft");
      wellDepthM = ft === null ? null : ft / FT_PER_M;
    }
  }
  const wellUsd = wellDepthM === null ? 0 : wellDepthM * get("well_drilled_usd_per_m");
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
      ...(wellDepthM === null ? [] : [q("well_depth_m", "Well depth", "m", wellDepthM)]),
    ],
    capex:
      wellUsd +
      tankL * get("tank_poly_usd_per_l") +
      get("uv_system_14gpm_usd") +
      get("pump_hand_simplepump_usd") +
      households * get("filter_ceramic_gravity_system_usd"),
    opex: (get("uv_lamp_price_usd") * HOURS_PER_YEAR) / get("uv_lamp_interval_h"),
    note:
      `${o.water_source === "well" ? "A well with a hand pump, a week of treated storage" : "Roof rain only, storing the dry season"} ` +
      "and a separate fire reserve, treated by slow sand filtration then UV, with a ceramic filter in every household as backup.",
  };
  if (o.water_source === "well" && wellDepthM === null)
    unpriced.push({
      system: "water",
      what: "Drilling the well",
      why: "Its depth is the parcel's: well_depth_ft is null and no well_depth_m was given.",
    });
  unpriced.push(
    o.water_source === "well"
      ? {
          system: "water",
          what: "A solar well pump",
          why: "No solar submersible pump price could be opened; the hand pump is priced.",
        }
      : {
          system: "water",
          what: "Extra catchment roofs",
          why: "No input prices a roof built only to catch rain.",
        },
    {
      system: "water",
      what: "Slow sand filter beds and the distribution pipe network",
      why: "No input prices filter construction, and pipe runs depend on the parcel layout.",
    },
  );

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
    capex: get("llm_box_usd") + get("compute_rpi5_usd") + get("compute_starlabs_starbook_usd"),
    opex: 0,
    note: "A small always-on service host, a local model machine that works without the internet, and an open-firmware laptop kept offline for key ceremonies.",
  };
  unpriced.push({
    system: "compute",
    what: "The network storage enclosure",
    why: "The inputs give its power draw but not its price.",
  });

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
  const health: Part = {
    quantities: [
      q("quarantine_units", "Quarantine cabins", "cabins", quarantineUnits),
      q("hepa_units", "HEPA purifiers for shared rooms", "units", hepaUnits),
      q("paprs", "Powered air respirators", "kits", paprs),
      q("wfr", "Wilderness First Responders", "members", wfrs),
      q("emt", "EMTs", "members", emts),
      q("midwives", "Midwife", "members", get("staff_midwifery_min")),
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
      medsStockUsd,
    opex:
      medsYearUsd +
      hepaUnits * get("hepa_filter_cost_usd_per_year") +
      (wfrs * get("course_wfr_price_usd")) / get("course_wfr_valid_years") +
      (emts * get("course_emt_price_usd")) / get("course_emt_recert_years") +
      N * get("nitrile_glove_boxes_per_person") * get("nitrile_glove_box_price_usd"),
    note: "A clinic with emergency equipment, quarantine cabins, clean air in every shared room, respirators and protective gear for the isolation period, a year of medicines for every member, and trained members: first responders, EMTs and a midwife.",
  };
  unpriced.push(
    {
      system: "health",
      what: "Dressings and clinic consumables beyond protective gear",
      why: "The medicines input covers medicines only.",
    },
    {
      system: "health",
      what: "Emergency dentistry training",
      why: "The course is priced in pounds and the inputs carry no pound exchange rate.",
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
  const pvCarriesKwhDay = Math.max(0, o.pv_dark_month_share * loadKwhDay - hydroKwhDay);
  if (pvCarriesKwhDay > 0 && sunWorst <= 0)
    throw new RangeError(`capacity: climate ${c.id} has no sun in its darkest month`);
  const pvKwp = pvCarriesKwhDay > 0 ? pvCarriesKwhDay / (sunWorst * roundTrip) : 0;
  const generatorKwhDay = Math.max(0, loadKwhDay - hydroKwhDay - pvCarriesKwhDay);
  // The year's generator energy. The climate gives only the darkest month and the annual mean, so
  // the months between are taken to follow a sine from one to the other: an assumption about the
  // seasonal swing, exact in the darkest month, where the generator matters most.
  let generatorKwhYear = 0;
  for (let m = 0; m < MONTHS_PER_YEAR; m++) {
    const sun =
      c.solar_worst_month_kwh_m2_day +
      (c.solar_kwh_m2_day - c.solar_worst_month_kwh_m2_day) *
        (1 - Math.cos((2 * Math.PI * m) / MONTHS_PER_YEAR));
    const pvKwhDay =
      pvCarriesKwhDay > 0 ? (pvCarriesKwhDay * sun) / c.solar_worst_month_kwh_m2_day : 0;
    generatorKwhYear +=
      (Math.max(0, loadKwhDay - hydroKwhDay - pvKwhDay) * DAYS_PER_YEAR) / MONTHS_PER_YEAR;
  }
  // A bank that empties overnight in a dark week fails exactly when it is needed, so it carries
  // battery_autonomy_days of load unless the planner sets the days.
  const batteryDays = o.battery_days ?? get("battery_autonomy_days");
  const batteryKwh =
    (batteryDays * Math.max(0, loadKwhDay - hydroKwhDay)) / get("lfp_usable_dod_fraction");
  const pvUsd =
    pvKwp *
    1000 *
    get(
      o.builder === "owner"
        ? "pv_installed_usd_per_w_offgrid_diy"
        : "pv_installed_usd_per_w_offgrid_contracted",
    );
  const batteryUsd = batteryKwh * get("lfp_usd_per_kwh_retail");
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
  // Heat: floor x envelope x heating degree days, burned in certified stoves.
  const heatKwhYear =
    (heatedM2 *
      get(o.envelope === "passive" ? "heat_wh_per_m2_hdd_passive" : "heat_wh_per_m2_hdd_code") *
      c.hdd18) /
    1000;
  const hotWaterHeatKwhYear =
    o.hot_water === "wood" ? N * get("dhw_kwh_per_person_day") * DAYS_PER_YEAR : 0;
  const cordKwh =
    get(`firewood_mbtu_per_cord_${o.firewood}`) *
    get("firewood_kwh_per_mbtu") *
    get("stove_efficiency_epa_certified");
  const cords = (heatKwhYear + hotWaterHeatKwhYear) / cordKwh;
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
    q("heat_kwh_year", "Space heat", "kWh/year", heatKwhYear),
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
  const energy: Part = {
    quantities: energyQs,
    // The spares budget includes a dual-fuel backup generator (spares_fraction_of_system_cost).
    capex:
      pvUsd +
      batteryUsd +
      get("spares_fraction_of_system_cost") * (pvUsd + batteryUsd) +
      hydroUsd +
      gensetUsd +
      reserveL * fuelUsdPerL,
    opex:
      fuelBoughtLYear * fuelUsdPerL +
      pvKwp * get("pv_om_usd_per_kwdc_year") +
      batteryUsd / get("lfp_calendar_life_years") +
      // About 1 kW of inverter-charger per kWp, replaced over its life.
      (pvKwp * get("inverter_usd_per_kw")) / get("inverter_expected_life_years") +
      (hydro ? hydroUsd * get("hydro_om_fraction_capex_per_year") : 0),
    note:
      `Solar sized for the darkest month, a battery for sunless days, and a generator with a week of ${fuel} for longer dark spells` +
      (hydro ? ", with micro-hydro carrying what it can." : ".") +
      " Heat comes from wood in certified stoves, grown in the village's own woodlot.",
  };
  unpriced.push(
    {
      system: "energy",
      what: "Wood stoves and chimneys beyond the house price, and fuel tanks",
      why: "The contract build price includes a heating system, not wood stoves; no input prices a fuel tank.",
    },
    ...(fuel === "diesel" && gensetUsdPerKw === null
      ? [
          {
            system: "energy" as const,
            what: "The diesel prime-power generator",
            why: "genset_diesel_usd_per_kw is null: no dealer price could be opened.",
          },
        ]
      : []),
  );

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
      why: "lgd_usd_acquire is null: no US purchase price was found.",
    });

  // Land -----------------------------------------------------------------------------------------
  // Buying the land, then preparing it: clearing and grading the building footprint, a septic
  // system per household and, once the parcel says how long, a gravel road.
  const quarantineM2 = (quarantineUnits * get("quarantine_unit_area_sqft")) / FT2_PER_M2;
  const builtAcres = (floorM2 + quarantineM2) / M2_PER_ACRE;
  const totalAcres = croplandAcres + pastureAcres + woodlotAcres + builtAcres;
  const landPrice =
    c.land_cost_usd_acre !== null && Number.isFinite(c.land_cost_usd_acre)
      ? c.land_cost_usd_acre
      : null;
  const purchaseUsd = landPrice === null ? 0 : totalAcres * landPrice;
  const sitePrepUsd = builtAcres * get("site_prep_usd_per_acre");
  const septicUsd = households * get("septic_usd_per_household");
  const roadUsd = o.road_km === null ? 0 : o.road_km * get("road_usd_per_km_gravel");
  const usLaw = c.country === LAW_PRICED_IN;
  // Property tax on the market value, taken as the land's price plus what the buildings cost.
  const propertyTaxUsd =
    usLaw && landPrice !== null
      ? ((purchaseUsd + shelter.capex) * get("property_tax_pct_of_value")) / 100
      : 0;
  const landQs = [
    q("cropland_acres", "Cropland", "acres", croplandAcres),
    q("pasture_acres", "Pasture", "acres", pastureAcres),
    q("woodlot_acres", "Woodlot", "acres", woodlotAcres),
    q("built_acres", "Building footprint", "acres", builtAcres),
    q("total_acres", "All land", "acres", totalAcres),
    q("septic_systems", "Septic systems, one per household", "systems", households),
  ];
  if (landPrice !== null)
    landQs.push(q("price_usd_acre", "Land price in this region", "USD/acre", landPrice));
  else
    unpriced.push({
      system: "land",
      what: "Buying the land",
      why: `The research has no land price for ${c.id}.`,
    });
  if (o.road_km !== null) landQs.push(q("road_km", "Gravel road", "km", o.road_km));
  else
    unpriced.push({
      system: "land",
      what: "The access road",
      why: "Its length is the parcel's; give road_km to price it.",
    });
  if (!usLaw)
    unpriced.push({
      system: "land",
      what: "Property tax",
      why: `The property tax input is for the United States, not ${c.country}.`,
    });
  else if (landPrice === null)
    unpriced.push({
      system: "land",
      what: "Property tax",
      why: "Without a land price there is no value to tax.",
    });
  unpriced.push({
    system: "land",
    what: "Title insurance, surveys and closing costs",
    why: "No input gives them.",
  });
  const land: Part = {
    quantities: landQs,
    capex: purchaseUsd + sitePrepUsd + septicUsd + roadUsd,
    opex: propertyTaxUsd,
    note: "Cropland and pasture to feed the village, a woodlot to heat it, and the buildings' footprint, cleared and graded, with septic for every household. Paths, yards and wild margins come on top.",
  };

  // Legal ----------------------------------------------------------------------------------------
  // Two entities, formed and kept in good standing (United States law and prices only), and the
  // escrow agent's fee on the founding capital that buys the land (research/bitcoin-contracts.md).
  const attorneyHours = get("legal_formation_attorney_hours");
  const formationUsd = usLaw
    ? get("legal_filing_fees_formation_usd") + attorneyHours * get("legal_attorney_usd_per_hour")
    : 0;
  const legalYearUsd = usLaw
    ? LEGAL_ENTITIES *
        (get("legal_registered_agent_usd_per_entity_year") +
          get("legal_tax_filing_usd_per_entity_year") +
          get("legal_insurance_do_usd_per_entity_year")) +
      get("legal_annual_report_usd_per_year") +
      get("legal_insurance_gl_usd_per_year")
    : 0;
  const escrowUsd = (purchaseUsd * get("escrow_agent_fee_pct")) / 100;
  const legalQs = [q("entities", "Land trust and cooperative", "entities", LEGAL_ENTITIES)];
  if (usLaw)
    legalQs.push(q("attorney_hours", "Attorney hours to form them", "hours", attorneyHours));
  if (landPrice !== null)
    legalQs.push(q("escrow_held_usd", "Founding capital held in escrow", "USD", purchaseUsd));
  const legal: Part = {
    quantities: legalQs,
    capex: formationUsd + escrowUsd,
    opex: legalYearUsd,
    note: "A land trust that holds the land and a cooperative that holds the homes, bound by the charter (research/legal-governance.md): formed by an attorney, kept in good standing each year with filings, tax returns and liability cover, and an escrow agent holding the founding capital until the land closes.",
  };
  if (!usLaw)
    unpriced.push({
      system: "legal",
      what: "Forming the land trust and cooperative, and their yearly filings",
      why: `The legal inputs are United States fees and rates; none are for ${c.country}.`,
    });
  if (landPrice === null)
    unpriced.push({
      system: "legal",
      what: "The escrow agent's fee",
      why: "It is a share of the land price, which is unknown here.",
    });

  // Economy: what the village must earn in cash each year for the costs this plan prices ----------
  const opexElsewhere = sum(
    [shelter, food, water, comms, knowledge, compute, health, energy, security, land, legal].map(
      (p) => p.opex,
    ),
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
    note: "A 2-of-3 multisig from three vendors with steel backups and the village's own node. Remote salaries carry the build; once food, heat and power come from the land, the cash need shrinks to the running costs this plan prices, property tax and insurance among them.",
  };

  const parts: Record<System, Part> = {
    land,
    water,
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
  out.set("total.capex", capex);
  out.set("total.opex", opex);
  return out;
}

/**
 * Plans a village of `opts.people` for one region. See the module comment for how each system is
 * sized and how `low` and `high` are found: one input at a time to its low and its high, swings
 * combined by root-sum-square on the assumption that the inputs are independent.
 */
export function plan(inputs: InputMap, climate: SiteClimate, opts: PlanOptions): Plan {
  const o = withDefaults(opts);
  checkClimate(climate);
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
          value: range(`${s}.q.${x.id}`),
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
    frost_free_months: 6,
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
  for (const c of combos)
    core(get, get, climate, withDefaults({ people: 30, diet: "plant", ...c }));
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
