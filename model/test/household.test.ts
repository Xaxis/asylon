import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type InputMap, type Plan, plan, type SiteClimate } from "../src/capacity.ts";
import { type HouseholdFigureId, type HouseholdMoney, householdMoney } from "../src/household.ts";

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
const FIRST = plan(INPUTS, SITE, { people: 10, diet: "plant" });
const VILLAGE = plan(INPUTS, SITE, { people: 30, diet: "plant" });
const money = (founders: number, first: Plan = FIRST, village: Plan = VILLAGE) =>
  householdMoney({ first, village, founders });
const fig = (m: HouseholdMoney, id: HouseholdFigureId) => {
  const f = m.figures.find((x) => x.id === id);
  assert.ok(f, `the money has ${id}`);
  return f;
};
const qty = (p: Plan, system: string, id: string) => {
  const q = p.systems.find((s) => s.system === system)?.quantities.find((x) => x.id === id);
  assert.ok(q, `plan has ${system} ${id}`);
  return q.value.value;
};
const close = (a: number, b: number, what: string) =>
  assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);

test("the founders, the first cluster and the later households together pay the whole village", () => {
  const m = money(8);
  const later = m.village.households - m.first.households;
  assert.ok(later > 0, "the village has households beyond the first cluster");
  for (const end of ["low", "value", "high"] as const) {
    const paid =
      m.founders * (fig(m, "founding_fund").usd[end] + fig(m, "land").usd[end]) +
      m.first.households * fig(m, "build_first").usd[end] +
      later * fig(m, "build_later").usd[end];
    close(paid, VILLAGE.totals.capex[end], `the ${end} end`);
  }
});

test("the founding fund and the land are split among the founders: twice the circle, half the share", () => {
  const six = money(6);
  const twelve = money(12);
  for (const id of ["founding_fund", "land", "holding"] as const)
    close(fig(six, id).usd.value, 2 * fig(twelve, id).usd.value, id);
  // The build and the running costs do not depend on how many founded the village.
  for (const id of ["build_first", "build_later", "dues_first", "dues"] as const)
    close(fig(six, id).usd.value, fig(twelve, id).usd.value, id);
  // The land share is the price the escrow holds, divided among the founders.
  close(fig(six, "land").usd.value, qty(VILLAGE, "legal", "escrow_held_usd") / 6, "land share");
});

test("only the founding fund is at risk until closing; the land and then the build add to it", () => {
  const m = money(10);
  const f = fig(m, "founding_fund");
  const land = fig(m, "land");
  const build = fig(m, "build_first");
  assert.deepEqual(f.at_risk, f.usd);
  close(land.at_risk?.value ?? Number.NaN, f.usd.value + land.usd.value, "after closing");
  close(
    build.at_risk?.value ?? Number.NaN,
    f.usd.value + land.usd.value + build.usd.value,
    "after the build",
  );
  for (const id of ["holding", "dues_first", "dues"] as const)
    assert.equal(fig(m, id).at_risk, null, `${id} is spent as paid, not held`);
});

test("dues are each plan's running cost shared among its households, a month", () => {
  const m = money(6);
  close(
    fig(m, "dues").usd.value * 12 * m.village.households,
    VILLAGE.totals.opex_year.value,
    "dues",
  );
  close(
    fig(m, "dues_first").usd.value * 12 * m.first.households,
    FIRST.totals.opex_year.value,
    "the first cluster's dues",
  );
  assert.equal(m.first.households, qty(FIRST, "shelter", "households"));
  assert.equal(m.village.households, qty(VILLAGE, "shelter", "households"));
});

test("the founding fund is the plan's legal capital cost and its survey, at the region's price", () => {
  const legal = (p: Plan) => p.systems.find((s) => s.system === "legal")?.capex.value ?? 0;
  for (const [site, survey] of [
    [SITE, INPUTS.survey_parcel_usd?.value ?? 0],
    [
      { ...SITE, id: "uy-test", country: "UY" } as SiteClimate,
      (INPUTS.uy_survey_uyu?.value ?? 0) / (INPUTS.fx_uyu_per_usd?.value ?? 1),
    ],
  ] as const) {
    const first = plan(INPUTS, site, { people: 10, diet: "plant" });
    const village = plan(INPUTS, site, { people: 30, diet: "plant" });
    assert.ok(survey > 0);
    close(qty(village, "land", "survey_usd"), survey, `${site.country} survey`);
    close(
      fig(money(6, first, village), "founding_fund").usd.value,
      (legal(village) + survey) / 6,
      `${site.country} founding fund`,
    );
  }
});

test("holding the land is the entities' upkeep and property tax on the land alone", () => {
  const m = money(6);
  const legalYear = VILLAGE.systems.find((s) => s.system === "legal")?.opex_year.value ?? 0;
  const tax =
    (qty(VILLAGE, "legal", "escrow_held_usd") * (INPUTS.property_tax_pct_of_value?.value ?? 0)) /
    100;
  assert.ok(legalYear > 0 && tax > 0);
  close(fig(m, "holding").usd.value, (legalYear + tax) / 6 / 12, "holding");
  // Where the plan does not price property tax, holding is the entities' upkeep alone.
  const nz: SiteClimate = { ...SITE, id: "nz-test", country: "NZ" };
  const first = plan(INPUTS, nz, { people: 10, diet: "plant" });
  const village = plan(INPUTS, nz, { people: 30, diet: "plant" });
  const nzLegal = village.systems.find((s) => s.system === "legal")?.opex_year.value ?? 0;
  close(fig(money(6, first, village), "holding").usd.value, nzLegal / 6 / 12, "no property tax");
  // In Uruguay the land is taxed on its cadastral value, which the plan carries.
  const uy: SiteClimate = { ...SITE, id: "uy-test", country: "UY" };
  const uyVillage = plan(INPUTS, uy, { people: 30, diet: "plant" });
  const uyLegal = uyVillage.systems.find((s) => s.system === "legal")?.opex_year.value ?? 0;
  const uyTax = qty(uyVillage, "land", "land_tax_usd_year");
  assert.ok(uyTax > 0);
  close(
    fig(money(6, plan(INPUTS, uy, { people: 10, diet: "plant" }), uyVillage), "holding").usd.value,
    (uyLegal + uyTax) / 6 / 12,
    "the rural contribution",
  );
});

test("a dearer land price raises the founders' land share and the build share stays put", () => {
  const dear: SiteClimate = { ...SITE, land_cost_usd_acre: 10_000 };
  const m = money(6);
  const d = money(
    6,
    plan(INPUTS, dear, { people: 10, diet: "plant" }),
    plan(INPUTS, dear, { people: 30, diet: "plant" }),
  );
  close(fig(d, "land").usd.value, 2 * fig(m, "land").usd.value, "land doubles with its price");
  close(
    fig(d, "build_first").usd.value,
    fig(m, "build_first").usd.value,
    "the build is not the land",
  );
});

test("a circle too small for the first cluster, or mismatched plans, are refused", () => {
  assert.throws(() => money(2), /cannot fill a first cluster/);
  assert.throws(() => money(6, VILLAGE, FIRST), /cannot be larger/);
  const meat = plan(INPUTS, SITE, { people: 10, diet: "meat" });
  assert.throws(() => money(6, meat, VILLAGE), /share a region and a diet/);
});

test("a village no larger than its first cluster has no later households", () => {
  const m = money(6, FIRST, FIRST);
  assert.equal(
    m.figures.find((f) => f.id === "build_later"),
    undefined,
  );
  close(
    m.founders * (fig(m, "founding_fund").usd.value + fig(m, "land").usd.value) +
      m.first.households * fig(m, "build_first").usd.value,
    FIRST.totals.capex.value,
    "the first cluster is the whole village",
  );
});
