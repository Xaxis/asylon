import assert from "node:assert/strict";
import { test } from "node:test";
import { CRITERIA, type Target, threatWeights } from "../src/scoring.ts";
import {
  criterionScores,
  falloutExposure,
  fillGaps,
  nearestTarget,
  type RegionFacts,
} from "../src/sites.ts";

const field: Target = {
  id: "field",
  name: "Missile field",
  country: "XX",
  lat: 47,
  lon: -105,
  kind: "icbm_field",
  tier: 1,
  radius_km: 50,
};
const PARAMS = { decay_km: 510, half_angle_deg: 45 };

const facts = (over: Partial<RegionFacts> = {}): RegionFacts => ({
  id: "r",
  country: "US",
  lat: 47,
  lon: -100,
  city_500k_km: 175,
  pop_within_200km: 200_000,
  major_highway_km: 21,
  quakes_m6_150km: 0,
  quakes_m7_300km: 0,
  volcano_nearest_km: 300,
  volcanoes_within_100km: 0,
  geomagnetic_lat: 57.5,
  relief_20km_m: 500,
  precip_mm: 750,
  gdd5: 1400,
  solar_kwh_m2_day: 3.5,
  wind_from_deg: 270,
  pop_density: 20,
  land_cost_usd_acre: 5000,
  researched: { soil: 6, water: 8, tsunami: 10 },
  wjp_rule_of_law: 0.675,
  wgi_political_stability: 0.5,
  ipri_property_rights: 6.25,
  nuclear_winter_food_pct: -40,
  country_scores: { privacy: 4, residency: 10, foreign_land: 9 },
  island: "mainland",
  ...over,
});

const close = (a: number | null | undefined, b: number, what: string) =>
  assert.ok(typeof a === "number" && Math.abs(a - b) < 1e-9, `${what}: ${a} is not ${b}`);

test("each rule gives the score its words promise", () => {
  const s = criterionScores(facts(), [], PARAMS);
  close(s.city_distance, 5, "175 km is halfway from 50 to 300");
  close(s.corridor_distance, 5, "21 km is halfway from 2 to 40");
  close(s.seismic, 10, "no quakes");
  close(s.volcanic, 10, "300 km or more");
  close(s.geomagnetic, 5, "57.5 degrees is halfway from 70 to 45");
  close(s.solar, 5, "3.5 is halfway from 2.2 to 4.8");
  close(s.rule_of_law, 5, "rule_of_law");
  close(s.political_stability, 5, "political_stability");
  close(s.property_rights, 5, "property_rights");
  close(s.nuclear_winter_food, 6, "a 40% fall in calories");
  close(s.water, (8 + 5) / 2, "researched 8 with 750 mm (halfway from 300 to 1,200)");
  close(s.growing, (5 + 6) / 2, "1,400 GDD is halfway from 600 to 2,200, with soil 6");
  assert.equal(s.island, 0);
  assert.equal(s.nuclear_distance, null, "no targets, no score");
  assert.ok(Math.abs((s.isolation ?? 0) - 5) < 1e-9, "both log scales at their midpoints");
  assert.ok(Math.abs((s.land_cost ?? 0) - (10 * Math.log(6)) / Math.log(30)) < 1e-9);
  close(s.fallout_upwind, 10, "no targets, no fallout");
  assert.equal(criterionScores(facts({ island: "island_country" }), [], PARAMS).island, 10);
});

test("every criterion the model lists gets a score from the rules", () => {
  const s = criterionScores(facts(), [field], PARAMS);
  for (const c of CRITERIA) assert.ok(c.id in s, `${c.id} has a rule`);
});

test("distance to a dispersed target is measured to its edge", () => {
  const near = nearestTarget({ lat: 47, lon: -100 }, [field]);
  assert.ok(
    near && near.km > 320 && near.km < 330,
    `about 379 km to the centre, less 50: ${near?.km}`,
  );
});

test("fallout counts a target upwind, and barely one downwind", () => {
  // The site is east of the field; a west wind carries the field's fallout toward it.
  const site = { lat: 47, lon: -100 };
  const upwind = falloutExposure({ ...site, wind_from_deg: 270 }, [field], PARAMS).exposure;
  const downwind = falloutExposure({ ...site, wind_from_deg: 90 }, [field], PARAMS).exposure;
  const across = falloutExposure({ ...site, wind_from_deg: 0 }, [field], PARAMS).exposure;
  assert.ok(upwind > 0.5, `upwind exposure ${upwind}`);
  assert.ok(across < upwind * 0.2, "a crosswind puts the site well off the plume");
  assert.ok(downwind < upwind * 1e-3, "a target downwind contributes almost nothing");
  const s = criterionScores(facts({ wind_from_deg: 270 }), [field], PARAMS);
  assert.ok(
    (s.fallout_upwind ?? 10) < 7,
    `upwind of a missile field scores low: ${s.fallout_upwind}`,
  );
});

test("a gap is filled with the median, so it neither helps nor hurts", () => {
  const all = [
    { id: "a", scores: { wildfire: 2 } },
    { id: "b", scores: { wildfire: 8 } },
    { id: "c", scores: { wildfire: 4 } },
    { id: "d", scores: { wildfire: null } },
  ];
  const filled = fillGaps(all);
  assert.equal(all[3]?.scores.wildfire, 4);
  assert.deepEqual(filled, { d: ["wildfire"] });
});

test("threat weights flow to the island criterion now that it exists", () => {
  const { weights } = threatWeights([
    {
      id: "pandemic",
      likelihood: { p_low: 0.4, p_high: 0.8 },
      severity: 3,
      location_sensitivity: { level: 2, criteria: ["island", "isolation"] },
    },
  ]);
  assert.ok(
    (weights.island ?? 0) > 30,
    `island takes half the threat-driven weight: ${weights.island}`,
  );
  const total = Object.values(weights).reduce((s, x) => s + x, 0);
  assert.ok(Math.abs(total - 100) < 1e-9, "resilience weights sum to 100");
});
