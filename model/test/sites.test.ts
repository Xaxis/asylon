import assert from "node:assert/strict";
import { test } from "node:test";
import { CRITERIA, feasibilityScore, over25, type Target, threatWeights } from "../src/scoring.ts";
import {
  chooseSites,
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
  // The geometric midpoint of the 20,000 to 20 million scale.
  pop_within_200km: Math.sqrt(20_000 * 20_000_000),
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

test("a gap is filled with the median of countries, each country counted once", () => {
  const all = [
    { id: "us1", country: "US", scores: { wildfire: 2 } },
    { id: "us2", country: "US", scores: { wildfire: 2 } },
    { id: "us3", country: "US", scores: { wildfire: 2 } },
    { id: "nz", country: "NZ", scores: { wildfire: 8 } },
    { id: "is", country: "IS", scores: { wildfire: 6 } },
    { id: "fo", country: "FO", scores: { wildfire: null } },
  ];
  const filled = fillGaps(all);
  // Regions alone would give 2 (three US regions); countries give the median of 2, 8 and 6.
  assert.equal(all[5]?.scores.wildfire, 6);
  assert.deepEqual(filled, { fo: ["wildfire"] });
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

test("a 50-year probability is restated over 25 years at a constant yearly rate", () => {
  close(over25(0.75, 50), 0.5, "1 - (1 - 0.75)^(25/50)");
  assert.equal(over25(0.3), 0.3);
  assert.equal(over25(null, 50), null);
});

test("a severity-4 threat outweighs a likelier severity-3 one at the default step", () => {
  const t = (id: string, p: number, severity: number, criterion: string) => ({
    id,
    likelihood: { p_low: p, p_high: p },
    severity,
    location_sensitivity: { level: 3, criteria: [criterion] },
  });
  // A 5% global catastrophe against a 50% national-scale one: 0.05 x 10^3 = 50 vs 0.5 x 10^2 = 50.
  const even = threatWeights([
    t("a", 0.05, 4, "fallout_upwind"),
    t("b", 0.5, 3, "seismic"),
  ]).weights;
  close(even.fallout_upwind ?? 0, even.seismic ?? 0, "equal at a tenfold step");
  const three = threatWeights([t("a", 0.05, 4, "fallout_upwind"), t("b", 0.5, 3, "seismic")], {
    severityStep: 3,
  }).weights;
  assert.ok((three.seismic ?? 0) > (three.fallout_upwind ?? 0), "the likelier one wins at 3x");
});

test("a threat with no probability carries no weight unless a value is assumed", () => {
  const known = {
    id: "known",
    likelihood: { p_low: 0.1, p_high: 0.3 },
    severity: 3,
    location_sensitivity: { level: 2, criteria: ["seismic"] },
  };
  const unknown = {
    id: "unknown",
    likelihood: { p_low: null, p_high: null },
    severity: 5,
    location_sensitivity: { level: 1, criteria: ["island"] },
  };
  const out = threatWeights([known, unknown]);
  assert.deepEqual(out.unweighted, ["unknown"]);
  assert.ok(!out.contributions.some((c) => c.threat === "unknown"), "no invented share");
  const assumed = threatWeights([known, unknown], { unknownP: 0.01 });
  assert.deepEqual(assumed.unweighted, []);
  assert.ok((assumed.weights.island ?? 0) > (out.weights.island ?? 0), "1% gives it weight");
});

test("a regional probability can be weighed as a severe hazard for the village", () => {
  const quake = {
    id: "quake",
    likelihood: { p_low: 0.3, p_high: 0.3, scope: "region" as const },
    severity: 2,
    location_sensitivity: { level: 2, criteria: ["seismic"] },
  };
  const war = {
    id: "war",
    likelihood: { p_low: 0.05, p_high: 0.05 },
    severity: 4,
    location_sensitivity: { level: 3, criteria: ["fallout_upwind"] },
  };
  const base = threatWeights([quake, war]).weights;
  const local = threatWeights([quake, war], { localSeverity: 4 }).weights;
  assert.ok((base.seismic ?? 0) < (base.fallout_upwind ?? 0), "as published, the war weighs more");
  assert.ok((local.seismic ?? 0) > (local.fallout_upwind ?? 0), "at severity 4 the quake does");
});

test("practicality is capped at twice the weakest legal criterion", () => {
  const scores = {
    residency: 10,
    foreign_land: 10,
    density_legal: 2,
    land_cost: 10,
    building: 10,
    water_rights: 10,
  };
  const w = {
    residency: 3,
    foreign_land: 3,
    density_legal: 3,
    land_cost: 2,
    building: 2,
    water_rights: 2,
  };
  const free = feasibilityScore(scores, w, false);
  const gated = feasibilityScore(scores, w);
  assert.ok(free.feasibility > 8, `averaged, a banned village still scores ${free.feasibility}`);
  close(gated.feasibility, 4, "capped at 2 x 2");
  assert.equal(gated.gated, "density_legal");
  assert.equal(feasibilityScore({ ...scores, density_legal: 9 }, w).gated, null);
});

test("the choice favours the region that holds up, and backups come from other countries", () => {
  const r = (id: string, country: string, rank: number, variant_ranks: number[]) => ({
    id,
    country,
    rank,
    variant_ranks,
  });
  const choice = chooseSites([
    r("fragile-first", "AA", 1, [1, 1, 9, 12, 8]),
    r("steady", "BB", 2, [2, 3, 2, 4, 5]),
    r("steady-twin", "BB", 3, [3, 2, 3, 3, 4]),
    r("other", "CC", 4, [4, 5, 4, 6, 3]),
    r("last", "DD", 5, [6, 7, 5, 5, 6]),
  ]);
  assert.equal(choice.primary, "steady", "top five in every variant beats first in two");
  assert.deepEqual(choice.backups, ["other", "fragile-first"], "the twin shares a country");
});
