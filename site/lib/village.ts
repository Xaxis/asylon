import "server-only";
import type { InputMap, Plan, SiteClimate } from "@asylon/model";
import { siteData } from "./location";
import { readJson } from "./repo";

interface PlanFile {
  built: string;
  region: { id: string; name: string; rank: number };
  plans: Plan[];
  climates: SiteClimate[];
  inputs: ({ id: string } & InputMap[string])[];
}

/** The capacity model's output (scripts/build-plan.ts): plans, every region's climate, the inputs. */
export function villageData() {
  const file = readJson<PlanFile>("data/derived/plan.json");
  const inputs: InputMap = Object.fromEntries(
    file.inputs.map(({ id, value, low, high, unit }) => [id, { value, low, high, unit }]),
  );
  const climates = Object.fromEntries(file.climates.map((c) => [c.id, c]));
  const regions = siteData()
    .regions.filter((r) => climates[r.id])
    .map((r) => ({ id: r.id, name: r.name, rank: r.rank }));
  return { built: file.built, region: file.region, plans: file.plans, inputs, climates, regions };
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
  elec_kwh_per_person_day: "Electricity per person",
  battery_autonomy_days: "Days of battery storage",
  kcal_per_person_day: "Food energy per person",
  pv_usd_per_w_offgrid: "Solar cost per watt",
  battery_usd_per_kwh: "Battery cost per kWh",
  land_cost_usd_acre: "Land price",
  food_storage_usd_per_person_year: "A year of stored food",
  septic_usd_per_household: "Septic system per household",
  site_prep_usd_per_acre: "Site preparation per acre",
  property_tax_pct_of_value: "Property tax rate",
  insurance_usd_per_home_year: "Home insurance",
  legal_attorney_usd_per_hour: "Lawyer's hourly rate",
  legal_formation_attorney_hours: "Lawyer's hours to form the entities",
  escrow_agent_fee_pct: "Escrow fee",
  med_stock_cost_usd_per_person_year: "Medicines per person",
};

/** "floor_m2_private_per_person" to "floor m2 private per person", for ids with no plain name. */
export const inputLabel = (id: string) => INPUT_LABELS[id] ?? id.replaceAll("_", " ");
