import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  type InputMap,
  NOT_A_SWING,
  type Plan,
  type PlanOptions,
  plan,
  type Range,
  REGIONAL_INPUTS,
  regionalInputsFor,
  type SiteClimate,
  SYSTEMS,
  usedInputIds,
  yieldReferenceGdd5,
} from "../src/capacity.ts";

// The real inputs, as the build script reads them. yield_reference_gdd5 is the one input the
// build derives from climate.json; here it is fixed so the tests do not depend on derived data.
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
  solar_worst_month_kwh_m2_day: 1,
  temp_mean_c: 7,
  hdd18: 4000,
  temp_monthly_c: [-6, -4, 1, 7, 13, 18, 21, 20, 15, 8, 2, -4],
  land_cost_usd_acre: 5000,
};
const site = (over: Partial<SiteClimate>): SiteClimate => ({ ...SITE, ...over });
/** A region whose law the research does not price. */
const ELSEWHERE = site({ id: "no-test", country: "NO" });
const opts = (over: Partial<PlanOptions> = {}): PlanOptions => ({
  people: 30,
  diet: "plant",
  ...over,
});

const sys = (p: Plan, s: string) => {
  const x = p.systems.find((y) => y.system === s);
  assert.ok(x, `plan has ${s}`);
  return x;
};
const qty = (p: Plan, s: string, id: string): number => {
  const x = sys(p, s).quantities.find((y) => y.id === id);
  assert.ok(x, `${s} has ${id}`);
  return x.value.value;
};
const near = (a: number, b: number, rel: number, what: string) =>
  assert.ok(Math.abs(a - b) <= rel * Math.max(Math.abs(a), Math.abs(b)), `${what}: ${a} vs ${b}`);

/** Every input with its low and high removed, so plan() reports no spread from it. */
const noRanges = (keep: string[] = []): InputMap =>
  Object.fromEntries(
    Object.entries(INPUTS).map(([id, e]) => [
      id,
      keep.includes(id) ? e : { value: e.value, low: null, high: null, unit: e.unit },
    ]),
  );
const withValue = (inputs: InputMap, id: string, value: number): InputMap => ({
  ...inputs,
  [id]: { ...(inputs[id] ?? { value: null }), value, low: null, high: null },
});

const base = plan(INPUTS, SITE, opts());

test("three times the people need three times the cropland and less than three times the capital", () => {
  const ten = plan(INPUTS, SITE, opts({ people: 10 }));
  const thirty = plan(INPUTS, SITE, opts({ people: 30 }));
  const hundred = plan(INPUTS, SITE, opts({ people: 100 }));
  near(thirty.land.cropland_acres.value, 3 * ten.land.cropland_acres.value, 1e-9, "cropland");
  assert.ok(
    thirty.totals.capex.value < 3 * ten.totals.capex.value,
    "shared rooms and kit are fixed",
  );
  assert.ok(
    ten.totals.capex_per_person.value > thirty.totals.capex_per_person.value &&
      thirty.totals.capex_per_person.value > hundred.totals.capex_per_person.value,
    "cost per person falls as the village grows",
  );
  // The fixed minimums are what fall: a 10-person village has more floor per head.
  assert.ok(
    qty(ten, "shelter", "floor_m2_per_person") > qty(hundred, "shelter", "floor_m2_per_person"),
  );
});

test("a small village still gets whole shared rooms; a large one grows them per person", () => {
  const v = (id: string) => INPUTS[id]?.value as number;
  const five = plan(INPUTS, SITE, opts({ people: 5 }));
  const hundred = plan(INPUTS, SITE, opts({ people: 100 }));
  for (const room of ["common_house", "workshop", "clinic"]) {
    assert.ok(5 * v(`floor_m2_${room}_per_person`) < v(`floor_m2_${room}_min`), `${room} fixture`);
    assert.equal(qty(five, "shelter", `${room}_m2`), v(`floor_m2_${room}_min`), `${room} at 5`);
    near(
      qty(hundred, "shelter", `${room}_m2`),
      100 * v(`floor_m2_${room}_per_person`),
      1e-12,
      `${room} at 100`,
    );
  }
});

test("the plant diet needs less land than the meat diet, and no pasture", () => {
  const meat = plan(INPUTS, SITE, opts({ diet: "meat" }));
  assert.equal(base.land.pasture_acres.value, 0);
  assert.ok(meat.land.pasture_acres.value > 0);
  assert.ok(base.land.total_acres.value < meat.land.total_acres.value);
  assert.ok(sys(base, "land").capex.value < sys(meat, "land").capex.value, "less land to buy");
});

test("a darker worst month needs a bigger solar array, in inverse proportion", () => {
  const bright = plan(INPUTS, site({ solar_worst_month_kwh_m2_day: 2 }), opts());
  const dark = plan(INPUTS, site({ solar_worst_month_kwh_m2_day: 0.5 }), opts());
  near(qty(dark, "energy", "pv_kwp"), 4 * qty(bright, "energy", "pv_kwp"), 1e-9, "pv");
  assert.ok(sys(dark, "energy").capex.value > sys(bright, "energy").capex.value);
  near(qty(dark, "energy", "battery_kwh"), qty(bright, "energy", "battery_kwh"), 1e-12, "battery");
});

test("a colder site burns more firewood and needs a bigger woodlot", () => {
  const mild = plan(INPUTS, site({ hdd18: 2500 }), opts());
  const cold = plan(INPUTS, site({ hdd18: 5000 }), opts());
  near(
    qty(cold, "energy", "firewood_cords"),
    2 * qty(mild, "energy", "firewood_cords"),
    1e-9,
    "wood",
  );
  assert.ok(cold.land.woodlot_acres.value > mild.land.woodlot_acres.value);
  assert.ok(cold.land.total_acres.value > mild.land.total_acres.value);
});

test("in Uruguay the homes' heat pumps heat them, wood only the common house, and the array grows for it", () => {
  const mildMonths = [22.6, 22, 19.8, 16.4, 12.9, 10.1, 9.1, 10.6, 11.9, 14.8, 17.6, 20.6];
  const at = (country: string, inputs: InputMap = INPUTS) =>
    plan(
      inputs,
      site({ id: `${country}-heat`, country, hdd18: 1247, temp_monthly_c: mildMonths }),
      opts(),
    );
  const uy = at("UY");
  const us = at("US");
  const households = qty(us, "shelter", "households");
  assert.equal(qty(us, "energy", "wood_stoves"), households + 1);
  assert.equal(qty(uy, "energy", "wood_stoves"), 1, "one stove, in the common house");
  assert.equal(qty(uy, "energy", "heat_pumps"), households);
  // The homes' heat leaves the wood: only the shared rooms and any wood-heated water burn it.
  const privateM2 = qty(uy, "shelter", "private_m2");
  const homeKwh = (privateM2 * v("heat_wh_per_m2_hdd_passive") * 1247) / 1000;
  near(qty(uy, "energy", "home_heat_kwh_year"), homeKwh, 1e-9, "the homes' heat");
  near(
    qty(us, "energy", "firewood_cords") - qty(uy, "energy", "firewood_cords"),
    homeKwh /
      (v("firewood_mbtu_per_cord_softwood") *
        v("firewood_kwh_per_mbtu") *
        v("stove_efficiency_epa_certified")),
    1e-6,
    "the homes' wood saved",
  );
  // July, the coldest month, carries its share of the year's degree days, at the heat pump's
  // efficiency, on top of the load the array and battery carry in the darkest month.
  const dd = mildMonths.map((t) => Math.max(0, 18 - t));
  const july =
    (homeKwh * ((dd[6] ?? 0) / dd.reduce((a, b) => a + b, 0))) /
    (365 / 12) /
    v("minisplit_heating_cop");
  near(qty(uy, "energy", "heat_pump_dark_kwh_day"), july, 1e-9, "the coldest month's heat pumps");
  assert.ok(qty(uy, "energy", "pv_kwp") > qty(us, "energy", "pv_kwp"));
  assert.ok(qty(uy, "energy", "battery_kwh") > qty(us, "energy", "battery_kwh"));
  // A better heat pump needs a smaller array.
  const better = at(
    "UY",
    withValue(INPUTS, "minisplit_heating_cop", 2 * v("minisplit_heating_cop")),
  );
  near(qty(better, "energy", "heat_pump_dark_kwh_day"), july / 2, 1e-9, "twice the efficiency");
  assert.ok(qty(better, "energy", "pv_kwp") < qty(uy, "energy", "pv_kwp"));
  assert.match(sys(uy, "energy").note, /heat pump in each home heats it/);
  assert.match(sys(us, "energy").note, /one in every home and one in the common house/);
});

test("in Uruguay the homes are masonry and the reinforced room is first a fallout refuge", () => {
  const uy = plan(INPUTS, site({ id: "uy-test", country: "UY" }), opts());
  const measured = plan(
    INPUTS,
    site({
      id: "uy-test",
      country: "UY",
      regional: { build_cost_region_factor: { value: 1.03, low: null, high: null, unit: "ratio" } },
    }),
    opts(),
  );
  assert.match(sys(uy, "shelter").note, /in masonry, as Uruguay builds, by contractors/);
  assert.match(sys(measured, "shelter").note, /at the price of its masonry homes/);
  assert.match(sys(uy, "shelter").note, /reinforced fallout refuge that also stands up to storms/);
  // The same room is priced either way; only what it is first for differs.
  assert.equal(qty(uy, "shelter", "safe_rooms"), qty(base, "shelter", "safe_rooms"));
  assert.match(sys(base, "shelter").note, /Built stick by contractors/);
  assert.match(sys(base, "shelter").note, /safe room against tornadoes/);
  const timber = plan(
    INPUTS,
    site({ id: "uy-test", country: "UY" }),
    opts({ method: "timber_frame" }),
  );
  assert.match(sys(timber, "shelter").note, /Built timber frame/);
});

test("a short growing season needs more cropland; a long one gets no credit past the reference", () => {
  const short = plan(INPUTS, site({ gdd5: 600 }), opts());
  const ref = plan(INPUTS, site({ gdd5: 1200 }), opts());
  const long = plan(INPUTS, site({ gdd5: 2400 }), opts());
  near(short.land.cropland_acres.value, 2 * ref.land.cropland_acres.value, 1e-9, "half the GDD");
  assert.equal(long.land.cropland_acres.value, ref.land.cropland_acres.value);
  assert.ok(qty(short, "food", "garden_m2") > qty(ref, "food", "garden_m2"));
});

// A year with `cold` months far below any pasture threshold and the rest far above it.
const year = (cold: number) => Array.from({ length: 12 }, (_, i) => (i < cold ? -10 : 20));

test("hay lasts through the months too cold for grass, within the inputs' bounds", () => {
  const days = (cold: number) =>
    qty(plan(INPUTS, site({ temp_monthly_c: year(cold) }), opts()), "food", "winter_feeding_days");
  near(days(3), (3 * 365) / 12, 1e-9, "three cold months");
  near(days(7), (7 * 365) / 12, 1e-9, "seven cold months");
  assert.equal(
    days(0),
    INPUTS.live_winter_feeding_days_nz_south_island?.value,
    "never below the mildest",
  );
  assert.equal(
    days(12),
    INPUTS.live_winter_feeding_days_subarctic?.value,
    "never above the subarctic",
  );
  const mild = plan(INPUTS, site({ temp_monthly_c: year(3) }), opts());
  const cold = plan(INPUTS, site({ temp_monthly_c: year(7) }), opts());
  assert.ok(qty(cold, "food", "hay_t") > qty(mild, "food", "hay_t"));
});

test("a wetter site needs half the roof to live on rain", () => {
  const dry = plan(INPUTS, site({ precip_mm: 800 }), opts());
  const wet = plan(INPUTS, site({ precip_mm: 1600 }), opts());
  near(qty(wet, "water", "roof_needed_m2"), qty(dry, "water", "roof_needed_m2") / 2, 1e-9, "roof");
});

test("the region's land price sets the land bill, and an unknown price is listed, not zeroed", () => {
  const dear = plan(INPUTS, site({ land_cost_usd_acre: 10000 }), opts());
  const unknown = plan(INPUTS, site({ land_cost_usd_acre: null }), opts());
  const acres = base.land.total_acres.value;
  const landCapex = (p: Plan) => sys(p, "land").capex.value;
  near(landCapex(base) - landCapex(unknown), acres * 5000, 1e-9, "the purchase at 5,000");
  near(landCapex(dear) - landCapex(unknown), acres * 10000, 1e-9, "the purchase at 10,000");
  for (const what of ["Buying the land", "Property tax", "The escrow agent's fee"])
    assert.ok(
      unknown.unpriced.some((u) => u.what === what),
      `${what} is listed when the price is unknown`,
    );
  assert.ok(!base.unpriced.some((u) => u.what === "Buying the land"));
});

test("every range brackets its value, and totals are the sum of the systems", () => {
  const ranges: [string, Range][] = [
    ...base.systems.flatMap((s) => [
      [`${s.system} capex`, s.capex] as [string, Range],
      [`${s.system} opex`, s.opex_year] as [string, Range],
      ...s.quantities.map((x) => [`${s.system} ${x.id}`, x.value] as [string, Range]),
    ]),
    ...Object.entries(base.land),
    ...Object.entries(base.totals),
  ];
  for (const [what, r] of ranges) {
    assert.ok(Number.isFinite(r.low) && Number.isFinite(r.high), `${what} is finite`);
    assert.ok(
      r.low <= r.value && r.value <= r.high,
      `${what}: ${r.low} <= ${r.value} <= ${r.high}`,
    );
  }
  assert.ok(base.totals.capex.low < base.totals.capex.value, "the inputs' ranges give a spread");
  near(
    base.totals.capex.value,
    base.systems.reduce((s, x) => s + x.capex.value, 0),
    1e-12,
    "capex total",
  );
  const l = base.land;
  near(
    l.total_acres.value,
    l.cropland_acres.value + l.pasture_acres.value + l.woodlot_acres.value + l.built_acres.value,
    1e-12,
    "land total",
  );
  assert.deepEqual(
    base.systems.map((s) => s.system),
    SYSTEMS,
  );
});

test("one input's range moves the total exactly as rerunning at its low and high does", () => {
  const id = "build_usd_per_ft2_stick_contracted";
  const e = INPUTS[id];
  assert.ok(e && typeof e.low === "number" && typeof e.high === "number");
  const only = plan(noRanges([id]), SITE, opts());
  const lo = plan(withValue(noRanges(), id, e.low), SITE, opts()).totals.capex.value;
  const hi = plan(withValue(noRanges(), id, e.high), SITE, opts()).totals.capex.value;
  near(only.totals.capex.low, lo, 1e-9, "low");
  near(only.totals.capex.high, hi, 1e-9, "high");
  assert.equal(only.drivers.length, 1);
  assert.equal(only.drivers[0]?.direction, "high raises");
});

test("two independent swings combine by root-sum-square", () => {
  const a = "build_usd_per_ft2_stick_contracted";
  const b = "lfp_usd_per_kwh_retail";
  const both = plan(noRanges([a, b]), SITE, opts());
  const v = both.totals.capex.value;
  const up = (id: string) =>
    plan(withValue(noRanges(), id, INPUTS[id]?.high as number), SITE, opts()).totals.capex.value -
    v;
  near(both.totals.capex.high - v, Math.hypot(up(a), up(b)), 1e-9, "rss");
  assert.ok(both.totals.capex.high - v < up(a) + up(b), "less than the straight sum");
});

test("with no input ranges there is no spread", () => {
  const flat = plan(noRanges(), SITE, opts());
  assert.equal(flat.totals.capex.low, flat.totals.capex.value);
  assert.equal(flat.totals.capex.high, flat.totals.capex.value);
  assert.equal(flat.drivers.length, 0);
});

test("the top driver really moves total capex the most", () => {
  const swing = (id: string) => {
    const e = INPUTS[id];
    const at = (v: number | null | undefined) =>
      typeof v === "number"
        ? plan(withValue(noRanges(), id, v), SITE, opts()).totals.capex.value
        : 0;
    const v = plan(noRanges(), SITE, opts()).totals.capex.value;
    return Math.abs(
      (typeof e?.high === "number" ? at(e.high) : v) - (typeof e?.low === "number" ? at(e.low) : v),
    );
  };
  const top = base.drivers[0];
  assert.ok(top, "there is a driver");
  near(swing(top.id), top.swing_usd, 1e-9, "the reported swing is the real one");
  for (const d of base.drivers.slice(1)) assert.ok(top.swing_usd >= d.swing_usd, `${d.id}`);
  // And it beats inputs outside the list, checked independently.
  const others = base.inputs_used.filter((id) => !base.drivers.some((d) => d.id === id));
  for (const id of others.filter((_, i) => i % 12 === 0))
    assert.ok(swing(id) <= top.swing_usd, `${id} swings less than ${top.id}`);
});

test("a missing or null input throws with its id instead of counting as zero", () => {
  const { kcal_per_person_day: _, ...without } = INPUTS;
  assert.throws(() => plan(without, SITE, opts()), /kcal_per_person_day/);
  const nulled = { ...INPUTS, floor_m2_private_per_person: { value: null } };
  assert.throws(() => plan(nulled, SITE, opts()), /floor_m2_private_per_person/);
});

test("usedInputIds lists every input any plan reads, and those alone are enough", () => {
  const all = new Set(usedInputIds());
  const subset: InputMap = Object.fromEntries(
    [...all].map((id) => [id, INPUTS[id] ?? { value: null }]),
  );
  // Every size the site renders, under every law the inputs price: a branch taken only at one
  // size or in one country must not hide an input (the site's plans read only these).
  const laws = [
    SITE,
    site({ id: "uy-test", country: "UY" }),
    site({ id: "nz-test", country: "NZ" }),
    site({ id: "au-nsw-test", country: "AU" }),
    ELSEWHERE,
  ];
  for (const where of laws)
    for (const people of [10, 30, 100])
      for (const o of [
        opts({ people }),
        opts({ people, diet: "meat", envelope: "code", builder: "owner", method: "straw_bale" }),
        opts({ people, water_source: "rain", hot_water: "wood", firewood: "hardwood" }),
        opts({ people, hydro_head_m: 40, hydro_flow_lps: 5, pv_dark_month_share: 0.5 }),
      ]) {
        const full = plan(INPUTS, where, o);
        for (const id of full.inputs_used)
          assert.ok(all.has(id), `${id} is listed (${where.id}, ${people} people)`);
        assert.deepEqual(plan(subset, where, o).totals, full.totals);
      }
});

test("micro-hydro takes load off the solar array and the battery", () => {
  const h = plan(INPUTS, SITE, opts({ hydro_head_m: 50, hydro_flow_lps: 10 }));
  const g = (id: string) => INPUTS[id]?.value as number;
  const kw =
    (g("hydro_power_w_per_lps_m") *
      10 *
      50 *
      (1 - g("penstock_head_loss_fraction")) *
      g("hydro_efficiency_pelton")) /
    1000;
  near(qty(h, "energy", "hydro_kw"), kw, 1e-12, "P = 9.81 Q H efficiency");
  assert.ok(qty(h, "energy", "pv_kwp") < qty(base, "energy", "pv_kwp"));
  assert.ok(qty(h, "energy", "battery_kwh") < qty(base, "energy", "battery_kwh"));
});

test("the planner's choices act where they should", () => {
  const rain = plan(INPUTS, SITE, opts({ water_source: "rain" }));
  assert.ok(
    qty(rain, "water", "storage_l") > 5 * qty(base, "water", "storage_l"),
    "rain stores the dry season",
  );
  const code = plan(INPUTS, SITE, opts({ envelope: "code" }));
  assert.ok(qty(base, "energy", "firewood_cords") < qty(code, "energy", "firewood_cords"));
  assert.ok(
    sys(base, "shelter").capex.value > sys(code, "shelter").capex.value,
    "Passive House costs more",
  );
  const owner = plan(INPUTS, SITE, opts({ builder: "owner" }));
  assert.ok(sys(owner, "shelter").capex.value < sys(base, "shelter").capex.value);
  assert.ok(sys(owner, "energy").capex.value < sys(base, "energy").capex.value);
  const wood = plan(INPUTS, SITE, opts({ hot_water: "wood" }));
  assert.ok(qty(wood, "energy", "load_kwh_day") < qty(base, "energy", "load_kwh_day"));
  assert.ok(qty(wood, "energy", "firewood_cords") > qty(base, "energy", "firewood_cords"));
  const half = plan(INPUTS, SITE, opts({ pv_dark_month_share: 0.5 }));
  near(qty(half, "energy", "pv_kwp"), qty(base, "energy", "pv_kwp") / 2, 1e-9, "half the array");
  assert.ok(qty(half, "energy", "generator_dark_month_l") > 0);
  assert.equal(qty(base, "energy", "generator_dark_month_l"), 0);
});

const v = (id: string): number => {
  const x = INPUTS[id]?.value;
  assert.ok(typeof x === "number", `${id} has a value`);
  return x;
};

test("site work is priced from the footprint and the road, at its design length until the parcel says", () => {
  const unknown = plan(INPUTS, site({ land_cost_usd_acre: null }), opts());
  near(
    sys(unknown, "land").capex.value,
    v("survey_parcel_usd") +
      base.land.built_acres.value * v("site_prep_usd_per_acre") +
      v("road_km_default") * v("road_usd_per_km_gravel"),
    1e-9,
    "a survey, clearing the footprint and the design road; septic is under sanitation",
  );
  assert.equal(qty(base, "land", "road_km"), v("road_km_default"));
  const road = plan(INPUTS, SITE, opts({ road_km: 2 }));
  near(
    sys(road, "land").capex.value - sys(base, "land").capex.value,
    (2 - v("road_km_default")) * v("road_usd_per_km_gravel"),
    1e-9,
    "the parcel's own 2 km of gravel road",
  );
  assert.equal(qty(road, "land", "road_km"), 2);
  assert.ok(!road.inputs_used.includes("road_km_default"));
  for (const p of [base, road]) assert.ok(!p.unpriced.some((u) => /road/i.test(u.what)));
});

test("legal costs are built from their parts and agree with the inputs' own totals", () => {
  const legal = sys(base, "legal");
  // Outside the United States only the escrow fee is priced, on the same land.
  const escrow = sys(plan(INPUTS, ELSEWHERE, opts()), "legal").capex.value;
  assert.ok(escrow > 0);
  near(legal.capex.value - escrow, v("legal_formation_usd"), 1e-9, "formation");
  near(legal.opex_year.value, v("legal_annual_usd"), 1e-9, "a year in good standing");
  // Double the attorney's rate: formation rises by the hours times the old rate.
  const dear = plan(
    withValue(INPUTS, "legal_attorney_usd_per_hour", 2 * v("legal_attorney_usd_per_hour")),
    SITE,
    opts(),
  );
  near(
    sys(dear, "legal").capex.value - legal.capex.value,
    v("legal_formation_attorney_hours") * v("legal_attorney_usd_per_hour"),
    1e-9,
    "attorney hours",
  );
});

test("United States law is priced only in the United States", () => {
  const no = plan(INPUTS, ELSEWHERE, opts());
  assert.deepEqual(
    sys(no, "legal").quantities.map((x) => x.id),
    ["entities", "escrow_held_usd"],
    "no attorney hours, only the escrow agent",
  );
  assert.equal(sys(no, "legal").opex_year.value, 0);
  assert.equal(sys(no, "land").opex_year.value, 0);
  assert.ok(no.unpriced.some((u) => u.system === "legal" && /NO/.test(u.why)));
  assert.ok(no.unpriced.some((u) => u.what === "Property tax" && /NO/.test(u.why)));
  assert.ok(!base.unpriced.some((u) => u.what === "Property tax"));
  assert.throws(() => plan(INPUTS, site({ country: "" }), opts()), /country/);
});

test("Uruguayan land is taxed on its cadastral value, and its closing costs are priced", () => {
  const uy = plan(INPUTS, site({ id: "uy-test", country: "UY" }), opts());
  const fx = v("fx_uyu_per_usd");
  const ha = (qty(uy, "land", "total_acres") * 4046.8564224) / 10000;
  const cadastral = (ha * v("uy_rural_valor_real_uyu_per_ha")) / fx;
  near(qty(uy, "land", "cadastral_value_usd"), cadastral, 1e-9, "the land's valor real");
  // The rural contribution on that value, before and after the homes: they add nothing to it.
  const tax = (cadastral * v("uy_rural_contribution_pct")) / 100;
  near(qty(uy, "land", "land_tax_usd_year"), tax, 1e-9, "the contribution on the land");
  near(sys(uy, "land").opex_year.value, tax, 1e-9, "the land's yearly cost is the contribution");
  assert.ok(!uy.unpriced.some((u) => u.what === "Property tax"));
  // Closing: the notary on the greater of price and cadastral value with IVA, the buyer's
  // transfer tax on the lesser, and the registry's fee.
  const price = qty(uy, "land", "total_acres") * qty(uy, "land", "price_usd_acre");
  assert.ok(price > cadastral, "fixture: land bought above its cadastral value");
  const closing =
    ((price * v("uy_land_purchase_notary_pct")) / 100) * (1 + v("uy_vat_pct") / 100) +
    (cadastral * v("uy_itp_buyer_pct")) / 100 +
    v("uy_registry_document_fee_uyu") / fx;
  near(qty(uy, "land", "closing_usd"), closing, 1e-9, "closing costs");
  // They are bought with the land, and the founders' escrow holds them with its price.
  near(qty(uy, "legal", "escrow_held_usd"), price + closing, 1e-9, "the escrow's Target");
  const unclosed = plan(
    withValue(withValue(INPUTS, "uy_land_purchase_notary_pct", 0), "uy_itp_buyer_pct", 0),
    site({ id: "uy-test", country: "UY" }),
    opts(),
  );
  near(
    sys(uy, "land").capex.value - sys(unclosed, "land").capex.value,
    closing - v("uy_registry_document_fee_uyu") / fx,
    1e-9,
    "the notary and the transfer tax are in the land's capital cost",
  );
  // Title insurance alone stays unpriced there; elsewhere closing costs do too.
  assert.ok(uy.unpriced.some((u) => u.what === "Title insurance"));
  assert.ok(!uy.unpriced.some((u) => /closing costs/.test(u.what)));
  const nz = plan(INPUTS, site({ id: "nz-test", country: "NZ" }), opts());
  assert.ok(nz.unpriced.some((u) => u.what === "Title insurance and closing costs"));
  assert.ok(nz.unpriced.some((u) => u.what === "Property tax"));
  // The United States taxes the land alone on its price until the homes are built.
  const us = plan(INPUTS, SITE, opts());
  near(
    qty(us, "land", "land_tax_usd_year"),
    (qty(us, "legal", "escrow_held_usd") * v("property_tax_pct_of_value")) / 100,
    1e-9,
    "US land tax on its price",
  );
});

test("Uruguayan, New Zealand and New South Wales law are priced from their own inputs, lawyers left unpriced", () => {
  const uy = plan(INPUTS, site({ id: "uy-test", country: "UY" }), opts());
  const nz = plan(INPUTS, site({ id: "nz-test", country: "NZ" }), opts());
  const nsw = plan(INPUTS, site({ id: "au-nsw-test", country: "AU" }), opts());
  // The escrow fee is the same everywhere on the same land; outside a priced law it is all there is.
  const escrow = sys(plan(INPUTS, ELSEWHERE, opts()), "legal").capex.value;
  const uyForm = v("uy_coop_formation_uyu") / v("fx_uyu_per_usd");
  const nswForm = v("nsw_coop_formation_filing_aud") / v("fx_aud_per_usd");
  const nzForm = v("nz_coop_formation_filing_nzd") / v("fx_nzd_per_usd");
  assert.ok(uyForm > 0 && nswForm > 0 && nzForm > 0);
  near(sys(nz, "legal").capex.value - escrow, nzForm, 1e-9, "the co-operative company registered");
  near(
    sys(nz, "legal").opex_year.value,
    v("nz_coop_annual_return_nzd") / v("fx_nzd_per_usd"),
    1e-9,
    "the company's annual return",
  );
  // In Uruguay the land differs from elsewhere (the shared filter's bed, a smaller woodlot where
  // the homes' heat pumps heat them), and so does the escrow fee on it: the formation is what moves
  // with its own input.
  const uyUnformed = plan(
    withValue(INPUTS, "uy_coop_formation_uyu", 0),
    site({ id: "uy-test", country: "UY" }),
    opts(),
  );
  near(
    sys(uy, "legal").capex.value - sys(uyUnformed, "legal").capex.value,
    uyForm,
    1e-9,
    "the agrarian co-operative formed",
  );
  near(
    sys(nsw, "legal").capex.value - escrow,
    nswForm,
    1e-9,
    "the co-operative's rules and registration",
  );
  near(
    sys(uy, "legal").opex_year.value,
    v("uy_coop_annual_uyu") / v("fx_uyu_per_usd"),
    1e-9,
    "accounts",
  );
  near(
    sys(nsw, "legal").opex_year.value,
    v("nsw_coop_annual_return_aud") / v("fx_aud_per_usd"),
    1e-9,
    "annual return",
  );
  for (const p of [uy, nz, nsw]) {
    assert.equal(qty(p, "legal", "entities"), 1);
    assert.ok(p.unpriced.some((u) => u.system === "legal" && /lawyer/i.test(u.what)));
    assert.ok(!p.unpriced.some((u) => /land trust/i.test(u.what)));
  }
  // Lawyers' fees are null, so unpriced; once filled they are priced.
  assert.equal(INPUTS.uy_lawyer_fees_uyu?.value, null, "fixture: no Uruguayan lawyer fees");
  assert.equal(INPUTS.nsw_lawyer_fees_aud?.value, null, "fixture: no NSW lawyer fees");
  assert.equal(INPUTS.nz_lawyer_fees_nzd?.value, null, "fixture: no New Zealand lawyer fees");
  const uyLawyer = plan(
    withValue(INPUTS, "uy_lawyer_fees_uyu", 100_000),
    site({ id: "uy-test", country: "UY" }),
    opts(),
  );
  near(
    sys(uyLawyer, "legal").capex.value - sys(uy, "legal").capex.value,
    100_000 / v("fx_uyu_per_usd"),
    1e-9,
    "lawyers",
  );
  assert.ok(!uyLawyer.unpriced.some((u) => /lawyer/i.test(u.what)));
  // Another Australian state's law is not New South Wales'.
  const tas = plan(INPUTS, site({ id: "au-tas-test", country: "AU" }), opts());
  near(sys(tas, "legal").capex.value, escrow, 1e-9, "Tasmania: only the escrow fee");
  assert.ok(tas.unpriced.some((u) => /land trust/i.test(u.what)));
});

test("in Uruguay the plan counts the households the housing co-operative needs against its own", () => {
  const UY = site({ id: "uy-test", country: "UY" });
  const min = v("uy_housing_coop_min_members");
  assert.ok(min > 0, "fixture: a minimum");
  for (const people of [10, 21, 30, 100]) {
    const p = plan(INPUTS, UY, opts({ people }));
    const households = qty(p, "shelter", "households");
    assert.equal(qty(p, "legal", "housing_coop_min_households"), min);
    assert.equal(qty(p, "legal", "housing_coop_short_households"), Math.max(0, min - households));
    const coop = p.unpriced.find((u) => /housing co-operative/.test(u.what));
    assert.ok(coop?.why.includes(`${min} member households`));
    if (coop && households < min) {
      assert.match(sys(p, "legal").note, new RegExp(`until ${min - households} more join`));
      assert.ok(coop.why.includes(`${min - households} more than this village has`));
    } else assert.doesNotMatch(sys(p, "legal").note, /more join/);
  }
  // The first ten people are short of it; a village of 30 is not.
  assert.ok(
    qty(plan(INPUTS, UY, opts({ people: 10 })), "legal", "housing_coop_short_households") > 0,
  );
  assert.equal(
    qty(plan(INPUTS, UY, opts({ people: 30 })), "legal", "housing_coop_short_households"),
    0,
  );
  // The minimum is the input's: a lower one leaves the small village short of fewer.
  const six = plan(withValue(INPUTS, "uy_housing_coop_min_members", 6), UY, opts({ people: 10 }));
  assert.equal(
    qty(six, "legal", "housing_coop_short_households"),
    Math.max(0, 6 - qty(six, "shelter", "households")),
  );
  // Elsewhere no housing co-operative under Uruguayan law is counted.
  for (const where of [SITE, site({ id: "nz-test", country: "NZ" })])
    assert.ok(
      !sys(plan(INPUTS, where, opts()), "legal").quantities.some((x) =>
        x.id.startsWith("housing_coop"),
      ),
    );
});

test("in Uruguay art. 38's cession is priced beside the totals, never in them, and its services listed", () => {
  const UY = site({ id: "uy-test", country: "UY" });
  const p = plan(INPUTS, UY, opts({ people: 100 }));
  const share = v("uy_art38_cession_share");
  const ceded = (p.land.built_acres.value * share) / (1 - share);
  near(qty(p, "land", "art38_ceded_acres"), ceded, 1e-9, "the ceded ground");
  assert.equal(p.conditional.length, 2);
  const [cession, services] = p.conditional;
  assert.equal(cession?.system, "land");
  near(cession?.usd.value ?? 0, ceded * 5000, 1e-9, "the ceded ground at the land price");
  assert.match(cession?.if ?? "", /art\. 38/);
  // The department's 8 percent is the low.
  assert.ok((cession?.usd.low ?? 0) < (cession?.usd.value ?? 0));
  // Not in the totals: doubling the share moves the conditional cost and nothing the plan sums.
  const wider = plan(
    withValue(INPUTS, "uy_art38_cession_share", 2 * share),
    UY,
    opts({ people: 100 }),
  );
  assert.ok((wider.conditional[0]?.usd.value ?? 0) > (cession?.usd.value ?? 0));
  assert.equal(wider.totals.capex.value, p.totals.capex.value);
  assert.equal(sys(wider, "land").capex.value, sys(p, "land").capex.value);
  // The road's services: the firm width surfaced, kerb and gutter on both sides, lights on one,
  // along the road the plan prices, in pesos at the dollar rate. Priced now, so none is unpriced.
  const perM =
    v("uy_road_firm_width_m") * v("uy_road_bitumen_uyu_per_m2") +
    2 * v("uy_kerb_gutter_uyu_per_m") +
    v("uy_street_lighting_uyu_per_m");
  const roadKm = qty(p, "land", "road_km");
  assert.equal(services?.system, "land");
  near(services?.usd.value ?? 0, (roadKm * 1000 * perM) / v("fx_uyu_per_usd"), 1e-9, "services");
  assert.match(services?.if ?? "", /art\. 38/);
  assert.ok(!p.unpriced.some((u) => /art\. 38/.test(u.what)));
  // A longer road costs more, still beside the totals' services, never in them.
  const longer = plan(INPUTS, UY, opts({ people: 100, road_km: 2 * roadKm }));
  near(
    longer.conditional[1]?.usd.value ?? 0,
    2 * (services?.usd.value ?? 0),
    1e-9,
    "services scale with the road",
  );
  // Without a land price the cession is not priced, but the services still are.
  const noPrice = plan(
    INPUTS,
    site({ id: "uy-test", country: "UY", land_cost_usd_acre: null }),
    opts(),
  );
  assert.deepEqual(
    noPrice.conditional.map((x) => x.what),
    [services?.what],
  );
  // Elsewhere there is nothing conditional and no art. 38.
  for (const where of [SITE, ELSEWHERE, site({ id: "nz-test", country: "NZ" })]) {
    const x = plan(INPUTS, where, opts());
    assert.deepEqual(x.conditional, []);
    assert.ok(!x.unpriced.some((u) => /art\. 38/.test(u.what)));
  }
});

test("property tax is a share of the land price and the buildings' cost", () => {
  const value = base.land.total_acres.value * 5000 + sys(base, "shelter").capex.value;
  near(
    sys(base, "land").opex_year.value,
    (value * v("property_tax_pct_of_value")) / 100,
    1e-9,
    "property tax",
  );
});

test("each home is insured, the shared buildings too, all are kept up, and every member has a year of medicines", () => {
  near(
    sys(base, "shelter").opex_year.value,
    qty(base, "shelter", "households") * v("insurance_usd_per_home_year") +
      v("insurance_shared_buildings_usd_per_year") +
      (sys(base, "shelter").capex.value * v("upkeep_pct_of_building_value_year")) / 100,
    1e-9,
    "home and shared-building insurance, and upkeep as a share of what the buildings cost",
  );
  const id = "med_stock_cost_usd_per_person_year";
  const dear = plan(withValue(INPUTS, id, 2 * v(id)), SITE, opts());
  const extra = 30 * v(id);
  near(
    sys(dear, "health").opex_year.value - sys(base, "health").opex_year.value,
    extra,
    1e-9,
    "a year of medicines",
  );
  near(
    sys(dear, "health").capex.value - sys(base, "health").capex.value,
    (extra * v("med_supply_months_chronic")) / 12,
    1e-9,
    "the stock each member keeps",
  );
});

test("the battery carries battery_autonomy_days of load unless the planner sets the days", () => {
  assert.equal(qty(base, "energy", "battery_days"), v("battery_autonomy_days"));
  const one = plan(INPUTS, SITE, opts({ battery_days: 1 }));
  near(
    qty(one, "energy", "battery_kwh") * v("battery_autonomy_days"),
    qty(base, "energy", "battery_kwh"),
    1e-12,
    "battery in proportion to its days",
  );
  assert.ok(!one.inputs_used.includes("battery_autonomy_days"));
});

test("a null input is listed as unpriced until it is filled, and then priced", () => {
  const diesel = opts({ generator: "diesel" });
  assert.equal(INPUTS.genset_diesel_usd_per_kw?.value, null, "fixture: no generator price yet");
  const unpricedSet = plan(INPUTS, SITE, diesel);
  assert.ok(unpricedSet.unpriced.some((u) => u.what === "The diesel prime-power generator"));
  const priced = plan(withValue(INPUTS, "genset_diesel_usd_per_kw", 400), SITE, diesel);
  near(
    sys(priced, "energy").capex.value - sys(unpricedSet, "energy").capex.value,
    qty(unpricedSet, "energy", "generator_kw") * 400,
    1e-9,
    "the generator",
  );
  assert.ok(!priced.unpriced.some((u) => u.what === "The diesel prime-power generator"));

  // The test site has no measured wells: drilling is unpriced until the parcel's depth is given,
  // and the casing until its length is known too.
  assert.equal(INPUTS.well_depth_ft?.value, null, "fixture: no general well depth");
  assert.equal(INPUTS.well_casing_ft?.value, null, "fixture: no general casing length");
  assert.ok(base.unpriced.some((u) => u.what === "Drilling and casing the well"));
  const drilled = plan(INPUTS, SITE, opts({ well_depth_m: 60 }));
  near(
    sys(drilled, "water").capex.value - sys(base, "water").capex.value,
    60 * v("well_drilled_usd_per_m"),
    1e-9,
    "the well, uncased",
  );
  assert.ok(!drilled.unpriced.some((u) => u.what === "Drilling and casing the well"));
  assert.ok(drilled.unpriced.some((u) => u.what === "The well's casing"));
  const cased = plan(withValue(INPUTS, "well_casing_ft", 100), SITE, opts({ well_depth_m: 60 }));
  near(
    sys(cased, "water").capex.value - sys(drilled, "water").capex.value,
    100 * v("well_casing_steel_usd_per_ft"),
    1e-9,
    "100 ft of steel casing",
  );
  assert.ok(!cased.unpriced.some((u) => /drilling|casing/i.test(u.what)));
  // With no measured yield, wells beyond the first stay unpriced however deep the one is.
  assert.ok(cased.unpriced.some((u) => u.what === "Any wells beyond the first"));

  const { well_depth_ft: _, ...absent } = INPUTS;
  assert.throws(() => plan(absent, SITE, opts()), /well_depth_ft/);
});

test("a region's measured inputs stand in for the general ones, ranges and all", () => {
  const ft = 3.280839895;
  const ozark = site({
    id: "ozark-test",
    regional: {
      well_depth_ft: { value: 370, low: 306, high: 446, unit: "ft" },
      well_casing_ft: { value: 105, low: 84, high: 147, unit: "ft" },
    },
  });
  const p = plan(INPUTS, ozark, opts());
  assert.equal(qty(p, "water", "well_depth_m"), 370 / ft);
  assert.equal(qty(p, "water", "well_casing_m"), 105 / ft);
  near(
    sys(p, "water").capex.value - sys(base, "water").capex.value,
    (370 / ft) * v("well_drilled_usd_per_m") + 105 * v("well_casing_steel_usd_per_ft"),
    1e-9,
    "drilling and casing at the region's depths",
  );
  assert.ok(!p.unpriced.some((u) => /drilling|casing/i.test(u.what)));
  const depth = sys(p, "water").quantities.find((x) => x.id === "well_depth_m");
  assert.deepEqual(depth?.value, { low: 306 / ft, value: 370 / ft, high: 446 / ft });
  // The parcel's own depth still wins; the casing stays the region's.
  const parcel = plan(INPUTS, ozark, opts({ well_depth_m: 60 }));
  assert.equal(qty(parcel, "water", "well_depth_m"), 60);
  assert.equal(qty(parcel, "water", "well_casing_m"), 105 / ft);
  // A region's building price factor moves every building, whatever the method and builder.
  for (const o of [opts(), opts({ method: "straw_bale", builder: "owner" })]) {
    const dearer = plan(
      INPUTS,
      site({ regional: { build_cost_region_factor: { value: 1.09, unit: "ratio" } } }),
      o,
    );
    near(
      sys(dearer, "shelter").capex.value,
      1.09 * sys(plan(INPUTS, SITE, o), "shelter").capex.value,
      1e-9,
      `building at 1.09 times the base, ${o.method ?? "stick"}`,
    );
  }
  // Only the inputs a region may measure are taken from it.
  assert.deepEqual(
    [...REGIONAL_INPUTS],
    [
      "well_depth_ft",
      "well_casing_ft",
      "well_yield_m3_h",
      "build_cost_region_factor",
      "woodlot_cords_per_acre_year",
      "septic_site_acres_min",
      "septic_site_rule_min_sites",
    ],
  );
  assert.throws(
    () =>
      plan(INPUTS, site({ regional: { land_cost_usd_acre: { value: 1, unit: "USD" } } }), opts()),
    /not a regional input/,
  );
});

test("in Uruguay a well is priced at Lavalleja's tender: metres drilled, PVC casing and each well's fixed items, with IVA", () => {
  const ft = 3.280839895;
  const regional = {
    well_depth_ft: { value: 148, low: 102, high: 190, unit: "ft" },
    well_casing_ft: { value: 32.81, low: 32.81, high: 32.81, unit: "ft" },
  };
  const uy = plan(INPUTS, site({ id: "uy-test", country: "UY", regional }), opts());
  const depth = qty(uy, "water", "well_depth_m");
  const casing = qty(uy, "water", "well_casing_m");
  near(casing, 32.81 / ft, 1e-9, "casing at the region's length");
  const one =
    ((depth * v("uy_well_drill_uyu_per_m") +
      casing * v("uy_well_casing_pvc_uyu_per_m") +
      v("uy_well_per_well_uyu")) *
      (1 + v("uy_vat_pct") / 100)) /
    v("fx_uyu_per_usd");
  const free = (inputs: InputMap) =>
    plan(
      withValue(
        withValue(
          withValue(inputs, "uy_well_drill_uyu_per_m", 0),
          "uy_well_casing_pvc_uyu_per_m",
          0,
        ),
        "uy_well_per_well_uyu",
        0,
      ),
      site({ id: "uy-test", country: "UY", regional }),
      opts(),
    );
  near(
    sys(uy, "water").capex.value - sys(free(INPUTS), "water").capex.value,
    qty(uy, "water", "wells") * one,
    1e-9,
    "each well at the tender's prices",
  );
  // The United States' drilling and steel casing prices play no part in Uruguay.
  near(
    sys(
      plan(
        withValue(INPUTS, "well_drilled_usd_per_m", 0),
        site({ id: "uy-test", country: "UY", regional }),
        opts(),
      ),
      "water",
    ).capex.value,
    sys(uy, "water").capex.value,
    1e-9,
    "no US drilling price",
  );
  // The casing priced is the rule's least, so anything deeper is listed, not counted.
  assert.ok(!uy.unpriced.some((u) => /drilling|^the well's casing/i.test(u.what)));
  assert.ok(
    uy.unpriced.some((u) => u.what === "Any casing deeper than the construction rule's least"),
  );
});

test("in Uruguay the clinic's dressings follow WHO's emergency kit at public prices: a year's use and a stock for the closed months", () => {
  const uySite = site({ id: "uy-test", country: "UY" });
  const uy = plan(INPUTS, uySite, opts());
  const prices = [
    ["iehk_gauze_compress", "uy_gauze_compress_uyu"],
    ["iehk_gauze_bandage_rolls", "uy_gauze_bandage_uyu"],
    ["iehk_elastic_bandage_rolls", "uy_elastic_bandage_uyu"],
    ["iehk_tape_rolls", "uy_adhesive_tape_uyu"],
    ["iehk_cotton_wool_kg", "uy_cotton_wool_uyu_per_kg"],
  ] as const;
  // The kit's basic module serves its people for its months; the village uses it at that rate.
  const modulesYear = (uy.people * 12) / (v("iehk_basic_people") * v("iehk_basic_months"));
  const uyuPerModule = prices.reduce((s, [n, p]) => s + v(n) * v(p), 0);
  const year = (modulesYear * uyuPerModule * (1 + v("uy_vat_pct") / 100)) / v("fx_uyu_per_usd");
  assert.ok(year > 0);
  near(qty(uy, "health", "dressings_usd_year"), year, 1e-9, "a year of dressings");
  let free = INPUTS;
  for (const [, p] of prices) free = withValue(free, p, 0);
  const none = plan(free, uySite, opts());
  near(
    sys(uy, "health").opex_year.value - sys(none, "health").opex_year.value,
    year,
    1e-9,
    "the running cost is a year's use",
  );
  // The stock is a year's use scaled to the months the village can stay closed, here set apart
  // from the medicines' months.
  const closed = (inputs: InputMap) =>
    plan(withValue(inputs, "isolation_capability_months", 4), uySite, opts());
  near(
    sys(closed(INPUTS), "health").capex.value - sys(closed(free), "health").capex.value,
    (year * 4) / 12,
    1e-9,
    "the stock covers the months the village can stay closed",
  );
  // Twice the people, twice the dressings.
  near(
    qty(plan(INPUTS, uySite, opts({ people: uy.people * 2 })), "health", "dressings_usd_year"),
    2 * year,
    1e-9,
    "in proportion to the people",
  );
  const old = "Dressings and clinic supplies beyond protective gear";
  assert.ok(!uy.unpriced.some((u) => u.what === old));
  assert.ok(
    uy.unpriced.some((u) => u.what === "Clinic supplies beyond the emergency kit's dressings"),
  );
  // Elsewhere no seller's price was found: nothing is counted and the dressings stay listed.
  assert.ok(!sys(base, "health").quantities.some((x) => x.id === "dressings_usd_year"));
  assert.ok(base.unpriced.some((u) => u.what === old));
});

test("in Uruguay the lane and the survey are priced in pesos at public awards, in place of the US prices", () => {
  const uySite = site({ id: "uy-test", country: "UY" });
  const uy = plan(INPUTS, uySite, opts());
  const fx = v("fx_uyu_per_usd");
  near(qty(uy, "land", "survey_usd"), v("uy_survey_uyu") / fx, 1e-12, "the survey in pesos");
  // The lane's price per km at its length; the US prices play no part.
  const noUs = withValue(withValue(INPUTS, "road_usd_per_km_gravel", 0), "survey_parcel_usd", 0);
  near(
    sys(plan(noUs, uySite, opts()), "land").capex.value,
    sys(uy, "land").capex.value,
    1e-12,
    "no US price",
  );
  const free = withValue(withValue(INPUTS, "uy_road_uyu_per_km", 0), "uy_survey_uyu", 0);
  near(
    sys(uy, "land").capex.value - sys(plan(free, uySite, opts()), "land").capex.value,
    (qty(uy, "land", "road_km") * v("uy_road_uyu_per_km") + v("uy_survey_uyu")) / fx,
    1e-9,
    "lane and survey in pesos",
  );
  // A longer lane costs in proportion.
  const long = plan(INPUTS, uySite, opts({ road_km: 1 }));
  near(
    sys(long, "land").capex.value - sys(uy, "land").capex.value,
    ((1 - qty(uy, "land", "road_km")) * v("uy_road_uyu_per_km")) / fx,
    1e-9,
    "a kilometre of lane",
  );
  // Elsewhere the US prices stand.
  near(qty(base, "land", "survey_usd"), v("survey_parcel_usd"), 1e-12, "the US survey");
});

test("in Uruguay power reaches the homes on copper feeders in conduit, each sized by UTE's formula at the inverters' output, split until none needs more than a shared line may carry", () => {
  const uySite = site({ id: "uy-test", country: "UY" });
  const priced: Record<number, string> = {
    6: "uy_cable_cu_4x6_uyu_per_m",
    10: "uy_cable_cu_4x10_uyu_per_m",
    16: "uy_cable_cu_4x16_uyu_per_m",
  };
  const free = Object.values(priced)
    .concat("uy_conduit_pvc63_uyu_per_m")
    .reduce((inputs, id) => withValue(inputs, id, 0), INPUTS);
  const limit = v("ute_shared_line_max_mm2");
  const sections = [10, 30, 100].map((people) => {
    const p = plan(INPUTS, uySite, opts({ people }));
    const homes = qty(p, "shelter", "households");
    const lineM = qty(p, "water", "water_line_m");
    const feeders = qty(p, "energy", "power_feeders");
    const mm2 = qty(p, "energy", "power_cable_mm2");
    // S = LW/(KeV) at the far home of the fullest feeder, each home drawing an equal share.
    const need = (n: number) => {
      const per = Math.ceil(homes / n);
      const momentWm =
        (((qty(p, "energy", "pv_kwp") * 1000) / homes) * (lineM / homes) * per * (per + 1)) / 2;
      const volts = v("lv_three_phase_v");
      return (
        momentWm /
        (v("rbt_copper_conductivity") * (v("rbt_voltage_drop_lighting_pct") / 100) * volts * volts)
      );
    };
    assert.ok(need(feeders) <= limit, `${people} people: no feeder over the shared-line limit`);
    if (feeders > 2) assert.ok(need(feeders - 1) > limit, `${people} people: no spare feeder`);
    const carry = need(feeders);
    assert.ok(mm2 >= carry, `${people} people: the section carries the line`);
    for (const s of Object.keys(priced).map(Number))
      if (s < mm2) assert.ok(s < carry, `${people} people: ${s} mm2 would not carry it`);
    assert.equal(qty(p, "energy", "power_cable_m"), lineM);
    // Every metre of the water line's trench carries cable, with IVA, and its conduit.
    near(
      sys(p, "energy").capex.value -
        sys(plan(free, uySite, opts({ people })), "energy").capex.value,
      (lineM *
        (v(priced[mm2] ?? "") * (1 + v("uy_vat_pct") / 100) + v("uy_conduit_pvc63_uyu_per_m"))) /
        v("fx_uyu_per_usd"),
      1e-9,
      `${people} people's line`,
    );
    return mm2;
  });
  assert.deepEqual(
    sections,
    [...sections].sort((a, b) => a - b),
    "a bigger village never gets thinner copper",
  );
  assert.ok(new Set(sections).size > 1, "the section follows the village's size");
  // In Uruguay only the splices are listed; elsewhere the whole cable is, and nothing is sized.
  const uy = plan(INPUTS, uySite, opts());
  assert.ok(uy.unpriced.some((u) => u.what === "The splice where each home taps its feeder"));
  assert.ok(!uy.unpriced.some((u) => u.what === "Buried power cable to each home"));
  assert.ok(base.unpriced.some((u) => u.what === "Buried power cable to each home"));
  assert.ok(!sys(base, "energy").quantities.some((q) => q.id.startsWith("power_")));
});

test("wells are counted from the busiest day over the pumping hours at the region's yield, and each is priced", () => {
  const ft = 3.280839895;
  const hours = v("well_pumping_hours_per_day");
  const hills = (yieldM3h: InputMap[string]) =>
    site({
      id: "wells-test",
      regional: {
        well_depth_ft: { value: 148, unit: "ft" },
        well_casing_ft: { value: 40, unit: "ft" },
        well_yield_m3_h: yieldM3h,
      },
    });
  const at = (people: number, yieldM3h: number, inputs: InputMap = INPUTS) =>
    plan(inputs, hills({ value: yieldM3h, unit: "m3/h" }), opts({ people }));
  const peakOf = (p: Plan) =>
    qty(p, "water", "domestic_l_day") +
    qty(p, "water", "livestock_l_day") +
    qty(p, "water", "garden_peak_l_day");

  for (const people of [10, 30, 100])
    for (const y of [0.5, 1.4, 3.5, 5]) {
      const p = at(people, y);
      const need = peakOf(p) / 1000 / hours;
      near(qty(p, "water", "well_yield_needed_m3_h"), need, 1e-9, `need at ${people}`);
      assert.equal(qty(p, "water", "wells"), Math.max(1, Math.ceil(need / y)), `${people} at ${y}`);
      assert.ok(qty(p, "water", "solar_pumps") >= qty(p, "water", "wells"), "a pump in every well");
      assert.ok(!p.unpriced.some((u) => u.what === "Any wells beyond the first"));
    }

  // At 100 people the busiest day needs more than one well of 3.5 m3/h over the pumping hours;
  // each added well is drilled and cased at the region's depths.
  const big = at(100, 3.5);
  const poorer = at(100, 1.4);
  const added = qty(poorer, "water", "wells") - qty(big, "water", "wells");
  assert.ok(qty(big, "water", "wells") > 1 && added > 0);
  const oneWell = (148 / ft) * v("well_drilled_usd_per_m") + 40 * v("well_casing_steel_usd_per_ft");
  const morePumps = qty(poorer, "water", "solar_pumps") - qty(big, "water", "solar_pumps");
  near(
    sys(poorer, "water").capex.value - sys(big, "water").capex.value,
    added * oneWell + morePumps * v("pump_solar_kit_usd"),
    1e-9,
    "each added well and its pump",
  );
  // The plan names when the parcel's own test must beat a median well, and when it need not.
  assert.match(sys(big, "water").note, /more than a median well here gives/);
  assert.doesNotMatch(sys(at(10, 3.5), "water").note, /more than a median well/);
  assert.match(sys(at(10, 3.5), "water").note, /One median well here/);

  // The yield's range carries into the count of wells: a poorer well needs more of them.
  const ranged = plan(
    noRanges(),
    hills({ value: 3.5, low: 1.4, high: 5, unit: "m3/h" }),
    opts({ people: 100 }),
  );
  const wells = sys(ranged, "water").quantities.find((x) => x.id === "wells");
  assert.equal(wells?.value.value, qty(big, "water", "wells"));
  assert.equal(wells?.value.high, qty(poorer, "water", "wells"));
  assert.ok((wells?.value.low ?? 0) <= (wells?.value.value ?? 0));
  assert.ok(sys(ranged, "water").capex.high > sys(ranged, "water").capex.value);
  // Whatever every input's swing, a village on wells has at least one.
  const swung = plan(
    INPUTS,
    hills({ value: 3.5, low: 1.4, high: 5, unit: "m3/h" }),
    opts({ people: 100 }),
  );
  const swungWells = sys(swung, "water").quantities.find((x) => x.id === "wells");
  assert.ok((swungWells?.value.low ?? 0) >= 1, `wells low ${swungWells?.value.low}`);

  // Where the yield is unknown one well is counted and the rest are listed, not assumed.
  assert.equal(INPUTS.well_yield_m3_h?.value, null, "fixture: no general well yield");
  const unknown = plan(INPUTS, SITE, opts({ people: 100 }));
  assert.equal(qty(unknown, "water", "wells"), 1);
  assert.ok(unknown.unpriced.some((u) => u.what === "Any wells beyond the first"));
  assert.match(sys(unknown, "water").note, /only if the parcel's pumping test shows/);
  // A village on rain alone drills nothing.
  const rain = plan(INPUTS, SITE, opts({ water_source: "rain" }));
  assert.ok(!sys(rain, "water").quantities.some((x) => x.id === "wells"));
  assert.ok(!rain.unpriced.some((u) => u.what === "Any wells beyond the first"));
});

test("where a state sets a smallest septic home site, the home sites are bought from its number of sites up", () => {
  const M2_PER_ACRE = 4046.8564224;
  const rule = site({
    id: "septic-test",
    regional: {
      septic_site_acres_min: { value: 0.92, low: null, high: 3, unit: "acres/home site" },
      septic_site_rule_min_sites: { value: 7, low: null, high: null, unit: "home sites" },
    },
  });
  const p = plan(INPUTS, rule, opts());
  const households = qty(p, "shelter", "households");
  assert.ok(households >= 7, "fixture: thirty people make at least seven households");
  const extra = households * 0.92 - (30 * v("floor_m2_private_per_person")) / M2_PER_ACRE;
  near(qty(p, "land", "septic_site_acres"), extra, 1e-9, "each home site at 0.92 acre");
  near(p.land.built_acres.value, base.land.built_acres.value + extra, 1e-9, "in the built land");
  near(p.land.total_acres.value, base.land.total_acres.value + extra, 1e-9, "and in the total");
  // Bought, not graded: only the purchase and the tax on it move.
  near(
    sys(p, "land").capex.value - sys(base, "land").capex.value,
    extra * (SITE.land_cost_usd_acre as number),
    1e-9,
    "the extra ground at the land price",
  );
  // The rule's high (thin soil) widens the land's range upward.
  assert.ok(
    p.land.total_acres.high - p.land.total_acres.value >
      base.land.total_acres.high - base.land.total_acres.value,
  );
  assert.ok(!p.unpriced.some((u) => u.system === "land" && /septic/i.test(u.what)));
  // Below the rule's number of sites no minimum applies.
  const small = plan(INPUTS, rule, opts({ people: 10 }));
  assert.ok(qty(small, "shelter", "households") < 7, "fixture: ten people make fewer than seven");
  assert.equal(qty(small, "land", "septic_site_acres"), 0);
  // Without a rule in the inputs the ground is listed as unpriced, not silently zero.
  assert.ok(base.unpriced.some((u) => u.system === "land" && /septic/i.test(u.what)));
  assert.ok(!sys(base, "land").quantities.some((x) => x.id === "septic_site_acres"));
});

test("the escrow fee follows the published schedule: the amount picks the tier, never below its minimum", () => {
  // Outside the United States the escrow fee is the whole legal capital, so a land price that
  // makes the purchase a chosen sum reads the fee straight off the plan.
  const acres = base.land.total_acres.value;
  const fee = (held: number) =>
    sys(
      plan(noRanges(), site({ country: "NO", land_cost_usd_acre: held / acres }), opts()),
      "legal",
    ).capex.value;
  const tier = (n: number, held: number) =>
    Math.max(v(`escrow_fee_tier${n}_min_usd`), (held * v(`escrow_fee_tier${n}_pct`)) / 100);
  near(fee(100_000), tier(3, 100_000), 1e-9, "100,000 at the third tier's rate");
  near(fee(100_000), 1_900, 1e-9, "1.9 percent");
  near(fee(60_000), 1_200, 1e-9, "60,000 pays the third tier's minimum, not 1.9 percent of it");
  near(fee(400_000), 6_000, 1e-9, "400,000 at 1.5 percent");
  near(fee(600_000), 7_500, 1e-9, "600,000 pays the fifth tier's minimum");
  near(fee(2_000_000), 20_000, 1e-9, "2 million at 1 percent");
  near(fee(20_000_000), 140_000, 1e-9, "the top tier has no ceiling");
  // Each minimum is the largest fee of the tier below, so crossing a boundary never lowers the fee.
  near(fee(200_000), 3_800, 1e-9, "the top of the third tier");
  near(fee(200_001), 3_800, 1e-9, "the bottom of the fourth tier, held at its minimum");
  // No land price, nothing held, no fee.
  assert.equal(
    sys(plan(INPUTS, site({ country: "NO", land_cost_usd_acre: null }), opts()), "legal").capex
      .value,
    0,
  );
});

test("costs that were unpriced are now in capital, each moving with its own input", () => {
  const doubled = (id: string, o: Partial<PlanOptions> = {}) =>
    plan(withValue(INPUTS, id, 2 * v(id)), SITE, opts(o));
  const rise = (id: string, s: string, o: Partial<PlanOptions> = {}) =>
    sys(doubled(id, o), s).capex.value - sys(plan(INPUTS, SITE, opts(o)), s).capex.value;
  const households = qty(base, "shelter", "households");
  // A wood stove and chimney in every home and the common house.
  assert.equal(qty(base, "energy", "wood_stoves"), households + 1);
  near(
    rise("stove_wood_epa_usd", "energy"),
    (households + 1) * v("stove_wood_epa_usd"),
    1e-9,
    "stoves",
  );
  near(
    rise("chimney_stove_installed_usd", "energy"),
    (households + 1) * v("chimney_stove_installed_usd"),
    1e-9,
    "chimneys",
  );
  // The guardian dogs.
  near(
    rise("lgd_usd_acquire", "security"),
    qty(base, "security", "guardian_dogs") * v("lgd_usd_acquire"),
    1e-9,
    "dogs",
  );
  // Solar well pumps enough for the busiest day.
  const peak =
    qty(base, "water", "domestic_l_day") +
    qty(base, "water", "livestock_l_day") +
    qty(base, "water", "garden_peak_l_day");
  assert.equal(qty(base, "water", "solar_pumps"), Math.ceil(peak / v("pump_solar_kit_l_per_day")));
  near(
    rise("pump_solar_kit_usd", "water"),
    qty(base, "water", "solar_pumps") * v("pump_solar_kit_usd"),
    1e-9,
    "pumps",
  );
  // Emergency dentistry, priced in pounds.
  near(
    rise("course_dental_price_gbp", "health"),
    (v("staff_dental_trained_min") * v("course_dental_price_gbp")) / v("fx_gbp_per_usd"),
    1e-9,
    "dentistry course",
  );
  // The high tunnel, sized to the winter greens ration.
  const tunnelM2 = (30 * v("gh_winter_greens_kg_per_person")) / v("gh_winter_greens_yield_kg_m2");
  near(qty(base, "food", "tunnel_m2"), tunnelM2, 1e-12, "tunnel area");
  near(
    rise("gh_high_tunnel_kit_cost_usd_per_ft2", "food"),
    tunnelM2 * 10.7639104 * v("gh_high_tunnel_kit_cost_usd_per_ft2"),
    1e-6,
    "tunnel",
  );
  // The storage enclosure and the boundary survey.
  near(rise("compute_nas_4bay_usd", "compute"), v("compute_nas_4bay_usd"), 1e-9, "NAS");
  near(rise("survey_parcel_usd", "land"), v("survey_parcel_usd"), 1e-9, "survey");
  // None of them is still listed as left out.
  for (const gone of [
    /stove/i,
    /guardian dogs/i,
    /solar well pump/i,
    /dentistry/i,
    /tunnel/i,
    /storage enclosure/i,
    /upkeep/i,
    /road/i,
    /survey/i,
  ])
    assert.ok(!base.unpriced.some((u) => gone.test(u.what)), `${gone} is priced`);
});

test("the re-examined systems are priced, each from its own input", () => {
  const FT2 = 10.763910417;
  const at = (inputs: InputMap, o: Partial<PlanOptions> = {}, where: SiteClimate = SITE) =>
    plan(inputs, where, opts(o));
  const rise = (id: string, s: string, o: Partial<PlanOptions> = {}) =>
    sys(at(withValue(INPUTS, id, 2 * v(id)), o), s).capex.value - sys(at(INPUTS, o), s).capex.value;
  const households = qty(base, "shelter", "households");

  // Stores go in post-frame buildings at their own price, never dearer than a home.
  assert.equal(qty(base, "shelter", "storage_usd_ft2"), v("build_usd_per_ft2_outbuilding"));
  assert.ok(qty(base, "shelter", "build_usd_ft2") > v("build_usd_per_ft2_outbuilding"));
  near(
    rise("build_usd_per_ft2_outbuilding", "shelter"),
    qty(base, "shelter", "storage_m2") * FT2 * v("build_usd_per_ft2_outbuilding"),
    1e-9,
    "stores",
  );
  const dearBarn = at(withValue(INPUTS, "build_usd_per_ft2_outbuilding", 10_000));
  assert.equal(
    qty(dearBarn, "shelter", "storage_usd_ft2"),
    qty(dearBarn, "shelter", "build_usd_ft2"),
    "a barn dearer than a home is built as a home",
  );

  // One safe room for every safe_room_occupants people.
  assert.equal(qty(base, "shelter", "safe_rooms"), Math.ceil(30 / v("safe_room_occupants")));
  assert.equal(
    qty(at(INPUTS, { people: 100 }), "shelter", "safe_rooms"),
    Math.ceil(100 / v("safe_room_occupants")),
  );
  near(
    rise("safe_room_usd", "shelter"),
    qty(base, "shelter", "safe_rooms") * v("safe_room_usd"),
    1e-9,
    "safe room",
  );

  // A contractor installs the battery bank at the installed price; members buy modules.
  const kwh = qty(base, "energy", "battery_kwh");
  near(
    rise("battery_installed_usd_per_kwh", "energy"),
    kwh * v("battery_installed_usd_per_kwh"),
    1e-9,
    "installed bank",
  );
  assert.equal(rise("battery_installed_usd_per_kwh", "energy", { builder: "owner" }), 0);
  const ownerKwh = qty(at(INPUTS, { builder: "owner" }), "energy", "battery_kwh");
  assert.ok(
    rise("lfp_usd_per_kwh_retail", "energy", { builder: "owner" }) >=
      ownerKwh * v("lfp_usd_per_kwh_retail"),
  );
  // The modules are what wear out, whoever installed them.
  const opexRise = (id: string, o: Partial<PlanOptions>) =>
    sys(at(withValue(INPUTS, id, 2 * v(id)), o), "energy").opex_year.value -
    sys(at(INPUTS, o), "energy").opex_year.value;
  near(
    opexRise("lfp_usd_per_kwh_retail", {}),
    (kwh * v("lfp_usd_per_kwh_retail")) / v("lfp_calendar_life_years"),
    1e-9,
    "module replacement",
  );
  assert.equal(opexRise("battery_installed_usd_per_kwh", {}), 0);

  // A small heat pump in every home.
  assert.equal(qty(base, "energy", "heat_pumps"), households);
  near(
    rise("minisplit_usd_per_home", "energy"),
    households * v("minisplit_usd_per_home"),
    1e-9,
    "heat pumps",
  );

  // From 25 people, a United States supply is a public water system: an operator, testing, chlorine.
  const below = Math.floor(v("pws_people_threshold") - 1);
  const small = at(INPUTS, { people: below });
  const waterOpexRise = (id: string, people: number) =>
    sys(at(withValue(INPUTS, id, 2 * v(id)), { people }), "water").opex_year.value -
    sys(at(INPUTS, { people }), "water").opex_year.value;
  near(
    waterOpexRise("pws_operator_usd_per_year", 30),
    v("pws_operator_usd_per_year"),
    1e-9,
    "operator",
  );
  near(
    waterOpexRise("pws_sampling_usd_per_year", 30),
    v("pws_sampling_usd_per_year"),
    1e-9,
    "testing",
  );
  near(rise("chlorinator_usd", "water"), v("chlorinator_usd"), 1e-9, "chlorinator");
  assert.equal(
    waterOpexRise("pws_operator_usd_per_year", below),
    0,
    "no operator below the threshold",
  );
  assert.match(sys(base, "water").note, /public water system/);
  assert.doesNotMatch(sys(small, "water").note, /public water system/);
  // Its engineering for the state's construction approval is listed, not guessed.
  const engineered = (p: Plan) => p.unpriced.some((u) => /state's approval/.test(u.what));
  assert.ok(engineered(base) && !engineered(small));
  // Fifteen homes make one too, however few live in them.
  const homes = v("pws_connections_threshold");
  const onePerHome = withValue(INPUTS, "floor_cohousing_persons_per_unit", 1);
  const water = (inputs: InputMap, people: number) => sys(at(inputs, { people }), "water");
  assert.match(water(onePerHome, homes).note, /public water system/);
  assert.doesNotMatch(water(onePerHome, homes - 1).note, /public water system/);
  assert.ok(homes < v("pws_people_threshold"), "the homes rule binds first at one per home");
  // Elsewhere the rule is the country's own, and listed as unpriced rather than guessed.
  const shared = (p: Plan) => p.unpriced.some((u) => /shared drinking water/.test(u.what));
  assert.ok(shared(at(INPUTS, {}, ELSEWHERE)));
  assert.ok(!shared(base) && !shared(at(INPUTS, { people: below }, ELSEWHERE)));
  // In Uruguay, which sets no size, the laboratory tests are priced at every size and the rest of
  // what the law may ask is listed.
  const uy = { ...SITE, id: "uy-test", country: "UY" };
  for (const people of [below, 30]) {
    const p = at(INPUTS, { people }, uy);
    assert.ok(p.unpriced.some((u) => u.system === "water" && /law may ask/.test(u.what)));
    assert.ok(!shared(p));
    near(
      sys(p, "water").opex_year.value -
        sys(at(withValue(INPUTS, "uy_water_test_ur", 0), { people }, uy), "water").opex_year.value,
      ((v("uy_water_faecal_samples_per_year") + v("uy_water_chemistry_samples_per_year")) *
        v("uy_water_test_ur") *
        v("uyu_per_ur")) /
        v("fx_uyu_per_usd"),
      1e-9,
      "a year of drinking water tests",
    );
    // And chlorinated at every size, with UV behind it, but with no operator's fee to pay.
    const chlorine =
      sys(
        at(withValue(INPUTS, "chlorinator_usd", 2 * v("chlorinator_usd")), { people }, uy),
        "water",
      ).capex.value - sys(p, "water").capex.value;
    near(chlorine, v("chlorinator_usd"), 1e-9, `a chlorinator for ${people} in Uruguay`);
    assert.match(sys(p, "water").note, /chlorine residual carried to every tap/);
    const operator =
      sys(
        at(
          withValue(INPUTS, "pws_operator_usd_per_year", 2 * v("pws_operator_usd_per_year")),
          { people },
          uy,
        ),
        "water",
      ).opex_year.value - sys(p, "water").opex_year.value;
    assert.equal(operator, 0, "no operator's fee in Uruguay");
  }
  // Below the United States threshold elsewhere, UV alone.
  assert.equal(
    sys(
      at(withValue(INPUTS, "chlorinator_usd", 2 * v("chlorinator_usd")), { people: below }),
      "water",
    ).capex.value - sys(small, "water").capex.value,
    0,
  );
});

test("a region's own woodlot growth sizes its woodlot", () => {
  const slow = 0.25;
  const there = plan(
    INPUTS,
    {
      ...SITE,
      regional: {
        woodlot_cords_per_acre_year: { value: slow, low: null, high: null, unit: "cords/acre/yr" },
      },
    },
    opts(),
  );
  near(
    qty(there, "energy", "woodlot_acres"),
    qty(there, "energy", "firewood_cords") / slow,
    1e-12,
    "regional growth",
  );
  near(
    qty(base, "energy", "woodlot_acres"),
    qty(base, "energy", "firewood_cords") / v("woodlot_cords_per_acre_year"),
    1e-12,
    "general growth",
  );
});

test("the generator burns fuel only for what the sun and the stream leave", () => {
  const load = qty(base, "energy", "load_kwh_day");
  assert.equal(qty(base, "energy", "generator_kwh_year"), 0, "the array carries every month");
  assert.equal(qty(base, "energy", "fuel_bought_l_year"), 0, "propane keeps, so none is rotated");
  near(
    qty(base, "energy", "fuel_reserve_l"),
    v("emp_onsite_fuel_days_level1") * load * v("gen_fuel_l_per_kwh_propane"),
    1e-12,
    "a week of propane",
  );
  const dearPropane = plan(
    withValue(INPUTS, "propane_usd_per_l", 2 * v("propane_usd_per_l")),
    SITE,
    opts(),
  );
  near(
    sys(dearPropane, "energy").capex.value - sys(base, "energy").capex.value,
    qty(base, "energy", "fuel_reserve_l") * v("propane_usd_per_l"),
    1e-9,
    "the reserve is bought once",
  );
  const none = plan(INPUTS, SITE, opts({ pv_dark_month_share: 0 }));
  near(qty(none, "energy", "generator_kwh_year"), load * 365, 1e-9, "no array: all year");
  const half = plan(INPUTS, SITE, opts({ pv_dark_month_share: 0.5 }));
  const year = qty(half, "energy", "generator_kwh_year");
  assert.ok(year >= ((0.5 * load * 365) / 12) * (1 - 1e-12), "at least the darkest month");
  assert.ok(year < 0.5 * load * 365, "less than half the load all year");
  near(
    sys(half, "energy").opex_year.value - sys(base, "energy").opex_year.value,
    year * v("gen_fuel_l_per_kwh_propane") * v("propane_usd_per_l") -
      // half the array costs half the upkeep
      (qty(base, "energy", "pv_kwp") / 2) *
        (v("pv_om_usd_per_kwdc_year") +
          v("inverter_usd_per_kw") / v("inverter_expected_life_years")),
    1e-9,
    "propane for the generator",
  );
  const diesel = plan(INPUTS, SITE, opts({ generator: "diesel" }));
  near(
    qty(diesel, "energy", "fuel_bought_l_year"),
    qty(diesel, "energy", "fuel_reserve_l") / v("fuel_storage_life_years_diesel"),
    1e-12,
    "stale diesel is replaced",
  );
  assert.ok(diesel.unpriced.some((u) => u.what === "The diesel prime-power generator"));
  assert.ok(!base.unpriced.some((u) => u.what === "The diesel prime-power generator"));
});

test("a low or high that is a different case never swings a range", () => {
  // Every entry names a real input the model reads, on a side the data really has.
  const used = new Set(usedInputIds());
  for (const [id, { sides }] of Object.entries(NOT_A_SWING)) {
    assert.ok(used.has(id), `${id} is an input the model reads`);
    for (const side of sides)
      assert.ok(typeof INPUTS[id]?.[side] === "number", `${id} has a ${side}`);
  }
  // Removing those sides from the data changes nothing: they were never swung.
  const trimmed: InputMap = Object.fromEntries(
    Object.entries(INPUTS).map(([id, e]) => {
      const drop = NOT_A_SWING[id]?.sides ?? [];
      return [id, { ...e, ...Object.fromEntries(drop.map((side) => [side, null])) }];
    }),
  );
  for (const o of [opts(), opts({ water_source: "rain", diet: "meat", people: 10 })])
    assert.deepEqual(plan(trimmed, SITE, o), plan(INPUTS, SITE, o));
  // The Peters kcal basis is a constant: land per person has no swing from it.
  assert.ok(base.inputs_used.includes("land_peters2016_diet_kcal_basis"));
  assert.ok(!base.drivers.some((d) => d.id === "land_peters2016_diet_kcal_basis"));
  const onlyBasis = plan(noRanges(["land_peters2016_diet_kcal_basis"]), SITE, opts());
  assert.equal(onlyBasis.land.cropland_acres.high, onlyBasis.land.cropland_acres.value);
  // A well's storage does not swing to the rain-only rule; a side that is uncertainty still swings.
  const onlyStorage = plan(noRanges(["water_storage_days_autonomy"]), SITE, opts());
  const storage = sys(onlyStorage, "water").quantities.find((x) => x.id === "storage_l");
  assert.ok(storage && storage.value.high === storage.value.value);
  const onlyBattery = plan(noRanges(["battery_autonomy_days"]), SITE, opts());
  const battery = sys(onlyBattery, "energy").quantities.find((x) => x.id === "battery_kwh");
  assert.ok(battery && battery.value.low < battery.value.value, "3 days is a real low");
  assert.equal(battery?.value.high, battery?.value.value, "14 days is the no-generator case");
});

test("bad options and climates are refused at the edge", () => {
  assert.throws(() => plan(INPUTS, SITE, opts({ people: 0 })), /people/);
  assert.throws(() => plan(INPUTS, SITE, opts({ people: 2.5 })), /people/);
  assert.throws(() => plan(INPUTS, SITE, { people: 30, diet: "fish" as "plant" }), /diet/);
  assert.throws(() => plan(INPUTS, SITE, opts({ pv_dark_month_share: 2 })), /pv_dark_month_share/);
  assert.throws(() => plan(INPUTS, site({ gdd5: 0 }), opts()), /growing season/);
  assert.throws(() => plan(INPUTS, site({ hdd18: Number.NaN }), opts()), /hdd18/);
});

test("the yield reference is the mean of the reference regions, with their extremes", () => {
  const r = yieldReferenceGdd5([
    { id: "us-me-north", gdd5: 1600 },
    { id: "no-trondelag", gdd5: 900 },
    { id: "se-jamtland", gdd5: 800 },
    { id: "fi-savo", gdd5: 1300 },
    { id: "nz-west-coast", gdd5: 2200 },
  ]);
  assert.deepEqual(r, { value: 1150, low: 800, high: 1600, unit: "C-day/yr" });
  assert.throws(() => yieldReferenceGdd5([{ id: "us-me-north", gdd5: 1600 }]), /no-trondelag/);
});

test("sanitation: a septic system for each household where only that is priced, the shared design in Uruguay", () => {
  const households = qty(base, "shelter", "households");
  // In the United States (and elsewhere) each household's septic system at the contractor's price.
  for (const p of [base, plan(INPUTS, ELSEWHERE, opts())]) {
    near(
      sys(p, "sanitation").capex.value,
      households * v("septic_usd_per_household"),
      1e-9,
      "septic",
    );
    assert.equal(qty(p, "sanitation", "septic_tanks"), households);
    assert.ok(!sys(p, "sanitation").quantities.some((x) => x.id === "wetland_m2"));
    assert.ok(
      p.unpriced.some((u) => u.system === "sanitation" && /Emptying the septic/.test(u.what)),
    );
  }
  const UY = site({ id: "uy-test", country: "UY" });
  const uy = plan(INPUTS, UY, opts());
  const at = (inputs: InputMap, people = 30) => plan(inputs, UY, opts({ people }));
  assert.equal(qty(uy, "sanitation", "septic_tanks"), qty(uy, "shelter", "households"));
  assert.ok(!uy.unpriced.some((u) => /Emptying the septic/.test(u.what)));

  // Each home's tank never falls under the least size; above it, it follows the people it serves.
  assert.equal(qty(uy, "sanitation", "septic_tank_l"), v("septic_min_l"));
  const noFloor = at(withValue(INPUTS, "septic_min_l", 0));
  const perHome = 30 / qty(noFloor, "shelter", "households");
  near(
    qty(noFloor, "sanitation", "septic_tank_l"),
    perHome * v("septic_l_per_person"),
    1e-9,
    "tank by people",
  );

  // The bed is its area a person, unless the day's water over the most a bed may take is larger.
  near(
    qty(uy, "sanitation", "wetland_m2"),
    30 * v("vf_wetland_m2_per_person"),
    1e-9,
    "bed by people",
  );
  const thirsty = at(withValue(INPUTS, "water_domestic_l_per_person_day", 400));
  near(
    qty(thirsty, "sanitation", "wetland_m2"),
    (30 * 400) / v("vf_max_hydraulic_load_l_per_m2_day"),
    1e-9,
    "bed by water",
  );
  assert.ok(qty(thirsty, "sanitation", "wetland_m2") > qty(uy, "sanitation", "wetland_m2"));

  // The plot takes up the nitrogen left: it grows with the people, and halves when the trees take
  // up twice as much.
  const plot = qty(uy, "sanitation", "plot_ha");
  // EPA's design loading, Ln = U / (1 - f): the nitrogen applied over what the plot may take.
  const appliedKg =
    (30 * v("ww_n_g_per_person_day") * 365 * (1 - v("ww_n_removed_fraction"))) / 1000;
  near(
    plot,
    appliedKg / (v("plot_n_uptake_kg_ha_year") / (1 - v("plot_n_loss_fraction"))),
    1e-9,
    "plot at the design loading",
  );
  near(qty(at(INPUTS, 100), "sanitation", "plot_ha"), (plot * 100) / 30, 1e-9, "plot with people");
  const greedy = withValue(INPUTS, "plot_n_uptake_kg_ha_year", 2 * v("plot_n_uptake_kg_ha_year"));
  near(qty(at(greedy), "sanitation", "plot_ha"), plot / 2, 1e-9, "plot with uptake");
  // Removing more nitrogen ahead of the plot shrinks it.
  const cleaner = withValue(INPUTS, "ww_n_removed_fraction", 0.6);
  assert.ok(qty(at(cleaner), "sanitation", "plot_ha") < plot);
  // The plot fits inside the woodlot at every planned size.
  for (const people of [10, 30, 100]) {
    const p = at(INPUTS, people);
    assert.ok(
      qty(p, "sanitation", "plot_ha") * 10_000 < p.land.woodlot_acres.value * 4046.8564224,
      `plot inside the woodlot at ${people}`,
    );
  }

  // Septage pumped is the sludge the people make over the share a tank is pumped at: a bigger tank
  // waits longer but pumps no more.
  near(
    qty(uy, "sanitation", "pumped_m3_year"),
    qty(at(withValue(INPUTS, "septic_min_l", 4000)), "sanitation", "pumped_m3_year"),
    1e-9,
    "septage does not depend on the tank",
  );
  // A dearer tanker raises the yearly cost by its loads; a dearer test by the samples.
  const uyu = v("fx_uyu_per_usd");
  const opex = (inputs: InputMap) => sys(at(inputs), "sanitation").opex_year.value;
  near(
    opex(withValue(INPUTS, "tanker_uyu_per_trip", v("tanker_uyu_per_trip") + 1000)) - opex(INPUTS),
    (qty(uy, "sanitation", "tanker_trips_year") * 1000) / uyu,
    1e-9,
    "tanker",
  );
  near(
    opex(withValue(INPUTS, "effluent_sample_ur", v("effluent_sample_ur") + 1)) - opex(INPUTS),
    (v("effluent_samples_per_year") * v("uyu_per_ur")) / uyu,
    1e-9,
    "laboratory",
  );
  // The design fee is paid once, whatever the size, so it is the same at 10 and 100.
  const noFee = withValue(INPUTS, "sanitation_design_uyu", 0);
  for (const people of [10, 100])
    near(
      sys(at(INPUTS, people), "sanitation").capex.value -
        sys(at(noFee, people), "sanitation").capex.value,
      v("sanitation_design_uyu") / uyu,
      1e-9,
      `design at ${people}`,
    );

  // The liner covers the bed's floor and its walls, at the membrane's price a square metre.
  const linerM2 = qty(uy, "sanitation", "liner_m2");
  assert.ok(linerM2 > qty(uy, "sanitation", "wetland_m2"), "the liner covers the floor and more");
  assert.ok(!uy.unpriced.some((u) => /liner/i.test(u.what)));
  near(
    sys(uy, "sanitation").capex.value -
      sys(at(withValue(INPUTS, "liner_uyu_per_m2", 0)), "sanitation").capex.value,
    (linerM2 * v("liner_uyu_per_m2")) / uyu,
    1e-9,
    "liner",
  );
  // A price nobody published is listed, not counted; once found, it is priced.
  assert.equal(
    INPUTS.sanitation_professional_uyu_per_year?.value,
    null,
    "fixture: no yearly fee for the professional",
  );
  assert.ok(uy.unpriced.some((u) => u.system === "sanitation" && /professional/i.test(u.what)));
  const retained = withValue(INPUTS, "sanitation_professional_uyu_per_year", 1000);
  assert.ok(!at(retained).unpriced.some((u) => /professional/i.test(u.what)));
  near(opex(retained) - opex(INPUTS), 1000 / uyu, 1e-9, "the professional's yearly fee");

  // Household waste is the same everywhere: the national rate, split into compost and dry waste.
  for (const p of [base, uy])
    near(
      qty(p, "sanitation", "compost_t_year"),
      (30 * v("waste_kg_per_person_day") * 365 * v("waste_organic_fraction")) / 1000,
      1e-9,
      "compost",
    );
});

test("sanitation's ground: Uruguay buys the shared filter's bed and any plot beyond the woodlot, and has no home site rule", () => {
  const UY = site({ id: "uy-test", country: "UY" });
  const ACRE = 4046.8564224;
  const atUy = (inputs: InputMap) => plan(inputs, UY, opts());
  const uy = atUy(INPUTS);
  const noFilter = atUy(withValue(INPUTS, "vf_wetland_m2_per_person", 0));
  // The bed's area is bought with the land and counted under buildings and home sites.
  const bed = qty(uy, "sanitation", "wetland_m2") - qty(noFilter, "sanitation", "wetland_m2");
  assert.ok(bed > 0);
  near(
    uy.land.built_acres.value - noFilter.land.built_acres.value,
    bed / ACRE,
    1e-9,
    "bed in the built land",
  );
  // Where the plot fits in the woodlot it adds nothing; where it is larger, only the excess.
  const plotAcres = (p: Plan) => (qty(p, "sanitation", "plot_ha") * 10_000) / ACRE;
  assert.ok(plotAcres(uy) < uy.land.woodlot_acres.value);
  near(
    qty(uy, "land", "sanitation_acres"),
    qty(uy, "sanitation", "wetland_m2") / ACRE,
    1e-9,
    "bed only",
  );
  const hungry = atUy(withValue(INPUTS, "plot_n_uptake_kg_ha_year", 1));
  assert.ok(plotAcres(hungry) > hungry.land.woodlot_acres.value);
  near(
    qty(hungry, "land", "sanitation_acres"),
    qty(hungry, "sanitation", "wetland_m2") / ACRE +
      plotAcres(hungry) -
      hungry.land.woodlot_acres.value,
    1e-9,
    "plot beyond the woodlot",
  );
  // No septic home site is missing in Uruguay; elsewhere without a rule it still is.
  const siteItem = (p: Plan) =>
    p.unpriced.some((u) => /Ground for each home's septic/.test(u.what));
  assert.ok(!siteItem(uy));
  assert.ok(siteItem(plan(INPUTS, ELSEWHERE, opts())));
  assert.ok(
    !sys(plan(INPUTS, ELSEWHERE, opts()), "land").quantities.some(
      (x) => x.id === "sanitation_acres",
    ),
  );
  assert.deepEqual(
    [...regionalInputsFor(UY)].sort(),
    REGIONAL_INPUTS.filter((b) => !b.startsWith("septic_site_")).sort(),
  );
  assert.deepEqual(regionalInputsFor(ELSEWHERE), REGIONAL_INPUTS);
  assert.deepEqual(regionalInputsFor(SITE), REGIONAL_INPUTS);
});
