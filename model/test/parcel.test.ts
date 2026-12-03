import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  type InputMap,
  type Plan,
  type PlanOptions,
  plan,
  type SiteClimate,
} from "../src/capacity.ts";
import { type ParcelNeedId, parcelSpec } from "../src/parcel.ts";

const INPUTS: InputMap = {};
const dir = join(import.meta.dirname, "..", "..", "data", "inputs");
for (const f of readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "fallout.json"))
  for (const e of JSON.parse(readFileSync(join(dir, f), "utf8")) as ({
    id: string;
  } & InputMap[string])[])
    INPUTS[e.id] = e;
INPUTS.yield_reference_gdd5 = { value: 1200, low: 900, high: 1600, unit: "C-day/yr" };

const SITE: SiteClimate = {
  id: "test-site",
  country: "US",
  gdd5: 1800,
  precip_mm: 1000,
  solar_kwh_m2_day: 3.5,
  solar_worst_month_kwh_m2_day: 1.5,
  temp_mean_c: 9,
  hdd18: 3500,
  temp_monthly_c: [-5, -3, 2, 8, 14, 19, 22, 21, 16, 9, 3, -2],
  land_cost_usd_acre: 5000,
};
const make = (o: Partial<PlanOptions> = {}) =>
  plan(INPUTS, SITE, { people: 30, diet: "plant", ...o });
const need = (p: Plan, id: ParcelNeedId) => {
  const n = parcelSpec(p, INPUTS).find((x) => x.id === id);
  assert.ok(n, `the spec has ${id}`);
  return n.value;
};
const qty = (p: Plan, system: string, id: string) => {
  const q = p.systems.find((s) => s.system === system)?.quantities.find((x) => x.id === id);
  assert.ok(q, `plan has ${system} ${id}`);
  return q.value.value;
};

test("a stream with the stated fall times flow carries the whole load, and less does not", () => {
  const base = make();
  const hq = need(base, "hydro").value;
  assert.ok(hq > 0 && Number.isFinite(hq));
  const head = 12;
  const enough = make({ hydro_head_m: head, hydro_flow_lps: (hq / head) * 1.000001 });
  assert.ok(qty(enough, "energy", "pv_kwp") < 1e-6, "no solar array is needed");
  assert.ok(qty(enough, "energy", "battery_kwh") < 1e-6, "no battery is needed");
  assert.ok(qty(enough, "energy", "generator_kwh_year") < 1e-6, "the generator never runs");
  const short = make({ hydro_head_m: head, hydro_flow_lps: (hq / head) * 0.9 });
  assert.ok(qty(short, "energy", "pv_kwp") > 0, "a tenth less still needs some solar");
  // With the stream carrying the load, the spec asks no ground for panels.
  assert.equal(need(enough, "solar").value, 0);
});

test("the wells give the busiest day in their pumping hours, the stream around the clock", () => {
  const p = make();
  const peak =
    qty(p, "water", "domestic_l_day") +
    qty(p, "water", "livestock_l_day") +
    qty(p, "water", "garden_peak_l_day");
  const hours = INPUTS.well_pumping_hours_per_day?.value ?? 0;
  assert.ok(hours > 0 && hours < 24, "fixture: the wells pump part of the day");
  assert.ok(Math.abs(need(p, "well").value - peak / (hours * 60)) < 1e-9);
  // The same need the plan counts its wells from, in L/min.
  assert.ok(
    Math.abs(need(p, "well").value - (qty(p, "water", "well_yield_needed_m3_h") * 1000) / 60) <
      1e-9,
  );
  const label = parcelSpec(p, INPUTS).find((x) => x.id === "well")?.label ?? "";
  assert.ok(label.includes(`${hours} hours a day`), label);
  assert.ok(Math.abs(need(p, "stream").value - peak / 86400) < 1e-9);
  // A bigger village asks more of the same water.
  assert.ok(
    need(make({ people: 100 }), "well").value > 3 * need(make({ people: 30 }), "well").value,
  );
});

test("panel area is the plan's array over the module's power per square metre", () => {
  const p = make();
  const area = need(p, "solar");
  assert.ok(
    Math.abs(area.value - (qty(p, "energy", "pv_kwp") * 1000) / 225) < 1e-6,
    "225 W per m2 of module",
  );
  // A smaller share of the dark month on solar means less panel.
  assert.ok(need(make({ pv_dark_month_share: 0.5 }), "solar").value < area.value);
});

test("land follows the plan, and pasture appears only where the diet grazes animals", () => {
  const plant = make();
  assert.deepEqual(need(plant, "land"), plant.land.total_acres);
  assert.ok(!parcelSpec(plant, INPUTS).some((n) => n.id === "pasture"));
  const meat = make({ diet: "meat" });
  assert.ok(need(meat, "pasture").value > 0);
  assert.equal(need(meat, "septic").value, qty(meat, "sanitation", "septic_tanks"));
});

test("every threshold is a finite, ordered range", () => {
  for (const o of [{}, { people: 10 }, { people: 100, diet: "meat" as const }])
    for (const n of parcelSpec(make(o), INPUTS)) {
      for (const k of ["low", "value", "high"] as const)
        assert.ok(Number.isFinite(n.value[k]) && n.value[k] >= 0, `${n.id} ${k}`);
      assert.ok(
        n.value.low <= n.value.value && n.value.value <= n.value.high,
        `${n.id} is ordered`,
      );
    }
});
