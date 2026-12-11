import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Plan, SiteClimate } from "@asylon/model";
import {
  AREA_COSTS,
  currencyOf,
  type LocalPrices,
  pricedThere,
  pricesNote,
} from "../lib/regional.ts";

const root = new URL("../../", import.meta.url);
const planFile = JSON.parse(readFileSync(new URL("data/derived/plan.json", root), "utf8")) as {
  region: { id: string };
  plans: Plan[];
  climates: SiteClimate[];
  inputs: { id: string; unit?: string; kind?: string; area?: string }[];
};

test("a unit's currency is its leading code, and only a code", () => {
  assert.equal(currencyOf("UYU/m"), "UYU");
  assert.equal(currencyOf("UR"), "UR");
  assert.equal(currencyOf("NZD per hour"), "NZD");
  assert.equal(currencyOf("USD/ft2"), "USD");
  assert.equal(currencyOf("percent"), null);
  assert.equal(currencyOf("samples/year"), null);
  assert.equal(currencyOf(undefined), null);
});

test("a region names the costs it prices in its own currency, in the areas' order, and no other", () => {
  const prices: LocalPrices = {
    well: { area: "water", currency: "UYU" },
    fee: { area: "legal-intl", currency: "UR" },
    road: { area: "site", currency: "UYU" },
    course: { area: "health", currency: "GBP" },
    lawyer: { area: "legal-intl", currency: "NZD" },
    unread: { area: "energy", currency: "UYU" },
  };
  const used = ["course", "fee", "lawyer", "road", "well", "plain_usd_input"];
  const uy = { id: "uy-x", country: "UY" } as SiteClimate;
  // A pound price is no country's own here, and an input the plan did not read says nothing.
  assert.deepEqual(pricedThere(uy, used, prices), ["site work", "water", "legal"]);
  assert.deepEqual(pricedThere({ id: "nz-x", country: "NZ" } as SiteClimate, used, prices), [
    "legal",
  ]);
  assert.deepEqual(pricedThere({ id: "us-x", country: "US" } as SiteClimate, used, prices), []);
  assert.deepEqual(pricedThere(undefined, used, prices), []);
});

test("every price written in another currency has an area a reader can be told", () => {
  const foreign = planFile.inputs.filter((i) => {
    const c = currencyOf(i.unit);
    return i.kind === "price" && c && c !== "USD";
  });
  assert.ok(foreign.length > 0, "the plan reads prices in other currencies");
  for (const i of foreign) {
    assert.ok(i.area, `${i.id} has no area in data/derived/plan.json`);
    assert.ok(AREA_COSTS[i.area as string], `${i.id}: area ${i.area} has no plain name`);
  }
});

test("the plan's own region is told which costs it prices there", () => {
  const climate = planFile.climates.find((c) => c.id === planFile.region.id) as SiteClimate;
  const plan = planFile.plans.find((p) => p.region === climate.id) as Plan;
  const prices: LocalPrices = {};
  for (const i of planFile.inputs) {
    const currency = currencyOf(i.unit);
    if (i.kind === "price" && i.area && currency && currency !== "USD")
      prices[i.id] = { area: i.area, currency };
  }
  const there = pricedThere(climate, plan.inputs_used, prices);
  if (climate.country !== "UY") return;
  // Lavalleja's wells are drilled at its own tender's rates (model/src/capacity.ts).
  assert.ok(there.includes("water"), `water among ${there.join(", ")}`);
  const note = pricesNote(climate, {}, plan.inputs_used, prices);
  assert.match(
    note,
    /^At United States prices, .*\. Some .*water.* costs are priced in Uruguay\.$/,
  );
});
