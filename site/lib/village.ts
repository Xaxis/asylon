import "server-only";
import type { InputMap, Plan, SiteClimate } from "@asylon/model";
import { siteData } from "./location";
import { currencyOf, type LocalPrices } from "./regional";
import { readJson } from "./repo";
import { sources } from "./sources";

interface PlanFile {
  built: string;
  region: { id: string; name: string; rank: number };
  plans: Plan[];
  climates: SiteClimate[];
  inputs: ({ id: string; kind?: string; area?: string; sources?: string[] } & InputMap[string])[];
}

/** The capacity model's output (scripts/build-plan.ts): plans, every region's climate, the inputs. */
export function villageData() {
  const file = readJson<PlanFile>("data/derived/plan.json");
  const inputs: InputMap = Object.fromEntries(
    file.inputs.map(({ id, value, low, high, unit }) => [id, { value, low, high, unit }]),
  );
  // The prices written in another currency than the dollar, for saying which a region prices itself.
  const prices: LocalPrices = {};
  for (const i of file.inputs) {
    const currency = currencyOf(i.unit);
    if (i.kind === "price" && i.area && currency && currency !== "USD")
      prices[i.id] = { area: i.area, currency };
  }
  const climates = Object.fromEntries(file.climates.map((c) => [c.id, c]));
  const regions = siteData()
    .regions.filter((r) => climates[r.id])
    .map((r) => ({ id: r.id, name: r.name, rank: r.rank, country: r.country }));
  // When the prices were read: the months the price inputs' sources were opened, first and last.
  const read = file.inputs
    .filter((i) => i.kind === "price")
    .flatMap((i) => i.sources ?? [])
    .map((k) => sources().get(k)?.accessed?.slice(0, 7))
    .filter((m): m is string => !!m);
  return {
    pricesRead: read,
    built: file.built,
    region: file.region,
    plans: file.plans,
    inputs,
    prices,
    climates,
    regions,
  };
}

/** Plain names for the inputs that move the cost most, for the drivers chart. */
export const INPUT_LABELS: Record<string, string> = {
  floor_m2_private_per_person: "Private floor area per person",
  floor_m2_storage_per_person: "Storage floor area per person",
  floor_m2_common_house_per_person: "Common house floor area per person",
  floor_m2_common_per_person: "Shared floor area per person",
  floor_m2_workshop_per_person: "Workshop floor area per person",
  build_usd_per_ft2_stick_contracted: "Building cost, contracted",
  build_usd_per_ft2_stick_owner: "Building cost, owner built",
  build_cost_region_factor: "Regional building price",
  elec_kwh_per_person_day: "Electricity per person",
  battery_autonomy_days: "Days of battery storage",
  kcal_per_person_day: "Food energy per person",
  septic_usd_per_household: "Septic system per household",
  septic_min_l: "Least septic tank per home",
  septic_l_per_person: "Septic tank per person",
  septic_tank_buried_usd_per_l: "Buried tank price per litre",
  vf_wetland_m2_per_person: "Planted filter area per person",
  vf_sand_depth_m: "Planted filter sand depth",
  vf_gravel_depth_m: "Planted filter gravel depth",
  gravel_uyu_per_t: "Gravel price per tonne",
  tanker_uyu_per_trip: "Septic tanker per load",
  site_prep_usd_per_acre: "Site preparation per acre",
  property_tax_pct_of_value: "Property tax rate",
  uy_rural_valor_real_uyu_per_ha: "Cadastral value of rural land per hectare",
  uy_land_purchase_notary_pct: "Notary's fee on buying the land",
  uy_itp_buyer_pct: "Transfer tax on buying the land",
  liner_uyu_per_m2: "Liner for the planted filter",
  uy_well_drill_uyu_per_m: "Drilling a well, a metre",
  well_casing_ft: "Well casing length",
  uy_cable_cu_4x6_uyu_per_m: "Power cable, 4 x 6 mm2, a metre",
  uy_cable_cu_4x10_uyu_per_m: "Power cable, 4 x 10 mm2, a metre",
  uy_cable_cu_4x16_uyu_per_m: "Power cable, 4 x 16 mm2, a metre",
  uy_conduit_pvc63_uyu_per_m: "Conduit for the power cable, a metre",
  insurance_usd_per_home_year: "Home insurance",
  legal_attorney_usd_per_hour: "Lawyer's hourly rate",
  legal_formation_attorney_hours: "Lawyer's hours to form the entities",
  med_stock_cost_usd_per_person_year: "Medicines per person",
  uy_elastic_bandage_uyu: "Elastic bandage, a roll",
  uy_adhesive_tape_uyu: "Adhesive tape, a roll",
  elec_dhw_heat_pump_kwh_per_person_day: "Hot water electricity per person",
  pv_installed_usd_per_w_offgrid_contracted: "Solar installed cost per watt",
  pv_snow_loss_annual_fraction_general: "Solar lost to snow",
  road_km_default: "Length of road to build",
  uy_road_uyu_per_km: "Gravel lane in Uruguay, a kilometre",
  uy_survey_uyu: "Surveying the parcel in Uruguay",
  woodlot_cords_per_acre_year: "Firewood grown per acre",
  yield_reference_gdd5: "Growing season the yields were measured in",
  loss_planting_margin_fraction: "Extra planted for losses and bad years",
  spares_fraction_of_system_cost: "Spare parts for the power system",
  land_per_person_acres_plant_dairy_eggs: "Cropland per person",
  battery_installed_usd_per_kwh: "Battery bank installed, per kWh",
  build_usd_per_ft2_outbuilding: "Post-frame stores per square foot",
  safe_room_usd: "Storm and fallout safe room",
  minisplit_usd_per_home: "Heat pump per home",
};

/** "floor_m2_private_per_person" to "floor m2 private per person", for ids with no plain name. */
export const inputLabel = (id: string) => INPUT_LABELS[id] ?? id.replaceAll("_", " ");
