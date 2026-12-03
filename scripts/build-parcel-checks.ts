/**
 * Sets each farm in data/parcel-candidates.json against the parcel thresholds of the primary
 * region's plan (model/src/parcel.ts) at the planned size and at full size, on each diet, and its
 * asking price against the plan's land price. Writes data/derived/parcel-checks.json; runs after
 * scripts/build-plan.ts, whose inputs and climates it reads, so it follows every change to them.
 *
 *   node scripts/build-parcel-checks.ts
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type Diet,
  type InputMap,
  M2_PER_ACRE,
  M2_PER_HA,
  plan,
  type SiteClimate,
} from "../model/src/capacity.ts";
import {
  checkParcel,
  listedParcelFacts,
  type PARCEL_NEED_IDS,
  type ParcelVerdict,
  parcelSpec,
} from "../model/src/parcel.ts";
import { DATA, DERIVED, round, writeJson } from "./lib/repo.ts";

/** The village at full size, as the parcel checklist and the roadmap's last phase plan for. */
const GROWN = 100;
const DIETS: Diet[] = ["plant", "meat"];

const read = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const planFile = read<{
  climates: SiteClimate[];
  inputs: ({ id: string } & InputMap[string])[];
}>(join(DERIVED, "plan.json"));
const { plan_people } = read<{ plan_people: number }>(join(DATA, "site-choice.json"));
const spec = read<{
  region: string;
  candidates: { id: string; area_ha: number; price_usd: number | null }[];
}>(join(DATA, "parcel-candidates.json"));

const inputs: InputMap = Object.fromEntries(
  planFile.inputs.map(({ id, value, low, high, unit }) => [id, { value, low, high, unit }]),
);
const climate = planFile.climates.find((c) => c.id === spec.region);
if (!climate) throw new Error(`plan.json has no climate for ${spec.region}`);
const landUsdAcre = climate.land_cost_usd_acre;
if (landUsdAcre === null) throw new Error(`${spec.region} has no land price`);
const haToAcres = M2_PER_HA / M2_PER_ACRE;
const landUsdHa = landUsdAcre * haToAcres;

const cases = [plan_people, GROWN].flatMap((people) =>
  DIETS.map((diet) => ({
    people,
    diet,
    needs: parcelSpec(plan(inputs, climate, { people, diet }), inputs),
  })),
);

const candidates = Object.fromEntries(
  spec.candidates.map((c) => {
    const facts = listedParcelFacts(c.area_ha);
    return [
      c.id,
      {
        area_acres: round(c.area_ha * haToAcres, 1),
        price_usd_ha: c.price_usd === null ? null : Math.round(c.price_usd / c.area_ha),
        price_vs_plan: c.price_usd === null ? null : round(c.price_usd / c.area_ha / landUsdHa, 2),
        checks: cases.map(({ people, diet, needs }) => ({
          people,
          diet,
          verdicts: Object.fromEntries(
            checkParcel(needs, facts).map((k) => [k.need.id, k.verdict]),
          ) as Partial<Record<(typeof PARCEL_NEED_IDS)[number], ParcelVerdict>>,
        })),
      },
    ];
  }),
);

await writeJson(join(DERIVED, "parcel-checks.json"), {
  computed_by: "scripts/build-parcel-checks.ts",
  model: "model/src/parcel.ts",
  region: spec.region,
  land_price: {
    usd_acre: landUsdAcre,
    usd_ha: Math.round(landUsdHa),
    from: "the region's land_cost in data/sites, the plan's land price input",
  },
  notes: [
    "checks: each threshold of parcelSpec for the plan at that size and diet, set against what the listing's area alone says (listedParcelFacts): the land itself, and a ceiling on the ground for crops, pasture, wood and panels. meets: the area reaches the threshold's high end; central: its central figure; short: below it; unknown: an area cannot settle it (wells, streams, fall and flow, septic ground, and any part the area could hold).",
    "price_usd_ha is the asking price over the listed area; price_vs_plan divides it by the plan's land price per hectare, so 2 means twice what the plan pays.",
  ],
  sizes: [plan_people, GROWN],
  needs: cases.map(({ people, diet, needs }) => ({
    people,
    diet,
    land_ha: Object.fromEntries(
      (["low", "value", "high"] as const).map((k) => [
        k,
        round((needs.find((n) => n.id === "land")?.value[k] ?? 0) / haToAcres, 1),
      ]),
    ),
  })),
  candidates,
});
console.log(
  `parcel checks: ${Object.keys(candidates).length} farms at ${plan_people} and ${GROWN}`,
);
