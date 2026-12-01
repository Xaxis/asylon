import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { InputMap } from "../src/capacity.ts";
import {
  daysInWords,
  fillTarget,
  PHASE0_WHEN,
  type Phase0Spec,
  phase0InputIds,
  phase0Plan,
} from "../src/phase0.ts";

// A small checklist with round numbers, so every expected figure can be worked by hand.
const INPUTS: InputMap = {
  gal_per_person_day: { value: 1, low: 1, high: 2, unit: "gal/person/day" },
  jug_gal: { value: 7, unit: "gal" },
  jug_usd: { value: 20, low: 15, high: 30, unit: "USD" },
  filter_usd: { value: 40, unit: "USD" },
  food_kg_year: { value: 365, unit: "kg/person/year" },
  food_usd_year: { value: 730, low: 365, high: 1095, unit: "USD/person/year" },
  masks_per_person: { value: 1.1, unit: "masks/person" },
  mask_usd: { value: 10, low: 8, high: 12, unit: "USD" },
  signer_usd: { value: 100, unit: "USD" },
  unpriced_usd: { value: null, unit: "USD" },
};
const SPEC: Phase0Spec = {
  target: { start_days: 14, goal_days: 90 },
  groups: [
    {
      id: "home",
      label: "Home",
      items: [
        {
          id: "water",
          label: "Store {start} of water",
          why: "",
          when: "month",
          lines: [
            {
              what: "Water",
              per: "person",
              amount: "gal_per_person_day",
              unit: "gallon",
              days: "start",
              pack: "jug_gal",
              pack_unit: "jug",
              price: "jug_usd",
            },
            { what: "Filter", per: "household", amount: 1, unit: "filter", price: "filter_usd" },
          ],
        },
        {
          id: "food-goal",
          label: "Food to {goal}",
          why: "",
          when: "quarter",
          lines: [
            {
              what: "Food",
              per: "person",
              amount: "food_kg_year",
              unit: "kg",
              units: "kg",
              days: "rest",
              yearly: true,
              rate: "food_usd_year",
            },
          ],
        },
        {
          id: "masks",
          label: "Masks",
          why: "",
          when: "month",
          lines: [
            {
              what: "Masks",
              per: "person",
              amount: "masks_per_person",
              unit: "mask",
              price: "mask_usd",
            },
            {
              what: "Not yet priced",
              per: "household",
              amount: 1,
              unit: "thing",
              price: "unpriced_usd",
            },
          ],
        },
        {
          id: "medicine",
          label: "Medicine",
          why: "",
          when: "month",
          lines: [
            {
              what: "Medicine",
              per: "household",
              amount: 1,
              unit: "day",
              days: "goal",
              unpriced: "Depends on the prescription.",
            },
          ],
        },
        { id: "plan", label: "Plan", why: "", when: "month", no_cost: true },
      ],
    },
    {
      id: "money",
      label: "Money",
      items: [
        {
          id: "keys",
          label: "Keys",
          why: "",
          when: "year",
          optional: "If you hold bitcoin",
          lines: [
            { what: "Signer", per: "household", amount: 1, unit: "signer", price: "signer_usd" },
          ],
        },
      ],
    },
  ],
};
const item = (p: ReturnType<typeof phase0Plan>, id: string) => {
  const it = p.items.find((i) => i.id === id);
  assert.ok(it, `no item ${id}`);
  return it;
};

test("water is a gallon a person a day for the start, bought in whole jugs", () => {
  const p = phase0Plan(SPEC, INPUTS, 3);
  const [water, filter] = item(p, "water").lines;
  assert.equal(water?.quantity, 42); // 1 x 3 people x 14 days
  assert.deepEqual(water?.packs, { count: 6, size: 7, unit: "jug" });
  assert.deepEqual(water?.cost, { low: 90, value: 120, high: 180 }); // 6 jugs at 15, 20, 30
  // One filter whatever the household size; no low or high, so the value on both sides.
  assert.equal(filter?.quantity, 1);
  assert.deepEqual(filter?.cost, { low: 40, value: 40, high: 40 });
  assert.deepEqual(item(p, "water").cost, { low: 130, value: 160, high: 220 });
});

test("a part pack rounds up to a whole one", () => {
  // 2 people x 14 days = 28 gallons = exactly 4 jugs; 1 person = 14 = 2 jugs; 5 people = 70 = 10.
  const jugs = (n: number) => item(phase0Plan(SPEC, INPUTS, n), "water").lines[0]?.packs?.count;
  assert.equal(jugs(1), 2);
  assert.equal(jugs(2), 4);
  assert.equal(jugs(5), 10);
  // 15 days for one person is 15 gallons, which needs a third jug.
  const longer = phase0Plan(SPEC, INPUTS, 1, { start_days: 15, goal_days: 90 });
  assert.equal(item(longer, "water").lines[0]?.packs?.count, 3);
});

test("counted things round up to whole things", () => {
  // 1.1 masks a person: 2 people need 2.2, so 3 masks.
  const masks = item(phase0Plan(SPEC, INPUTS, 2), "masks").lines[0];
  assert.equal(masks?.quantity, 3);
  assert.deepEqual(masks?.cost, { low: 24, value: 30, high: 36 });
});

test("the pantry's goal line holds the goal less the start, priced per person-year", () => {
  const p = phase0Plan(SPEC, INPUTS, 2);
  const food = item(p, "food-goal").lines[0];
  // (90 - 14) days x 2 people x 365 kg / 365 days = 152 kg; at 730, 365 and 1095 USD a year.
  assert.equal(food?.quantity, 152);
  assert.deepEqual(food?.cost, { low: 152, value: 304, high: 456 });
});

test("the target sets the days", () => {
  const a = phase0Plan(SPEC, INPUTS, 2, { start_days: 14, goal_days: 90 });
  const b = phase0Plan(SPEC, INPUTS, 2, { start_days: 28, goal_days: 180 });
  assert.equal(item(b, "water").lines[0]?.quantity, 2 * (item(a, "water").lines[0]?.quantity ?? 0));
  assert.equal(item(b, "medicine").lines[0]?.quantity, 180);
  assert.equal(item(b, "food-goal").lines[0]?.quantity, 304); // (180 - 28) x 2
  assert.deepEqual(a.target, { start_days: 14, goal_days: 90 });
  assert.deepEqual(phase0Plan(SPEC, INPUTS, 2).target, SPEC.target);
});

test("totals add the priced items by when, and keep optional items out", () => {
  const p = phase0Plan(SPEC, INPUTS, 2);
  // Month: water 4 jugs (60, 80, 120) + filter 40 + masks 3 (24, 30, 36).
  assert.deepEqual(p.totals.month, { low: 124, value: 150, high: 196 });
  assert.deepEqual(p.totals.quarter, { low: 152, value: 304, high: 456 });
  assert.deepEqual(p.totals.year, { low: 0, value: 0, high: 0 });
  assert.deepEqual(p.totals.all, { low: 276, value: 454, high: 652 });
  assert.deepEqual(p.totals.optional, { low: 100, value: 100, high: 100 });
  assert.equal(item(p, "keys").optional, "If you hold bitcoin");
});

test("unpriced lines are listed with their reason and never counted as zero", () => {
  const p = phase0Plan(SPEC, INPUTS, 2);
  assert.deepEqual(
    p.unpriced.map((u) => u.id),
    ["masks", "medicine"],
  );
  assert.match(p.unpriced[0]?.why ?? "", /unpriced_usd/);
  assert.equal(p.unpriced[1]?.why, "Depends on the prescription.");
  assert.equal(item(p, "medicine").cost, null);
  assert.equal(item(p, "plan").cost, null);
  assert.equal(item(p, "plan").no_cost, true);
  // The masks item is priced by its one priced line.
  assert.deepEqual(item(p, "masks").cost, { low: 24, value: 30, high: 36 });
});

test("items come in the order they are done", () => {
  const p = phase0Plan(SPEC, INPUTS, 2);
  const order = p.items.map((i) => PHASE0_WHEN.indexOf(i.when));
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
  assert.deepEqual(
    p.items.map((i) => i.id),
    ["water", "masks", "medicine", "plan", "food-goal", "keys"],
  );
});

test("a missing input or an impossible household throws", () => {
  const { jug_gal: _, ...noPack } = INPUTS;
  assert.throws(() => phase0Plan(SPEC, noPack, 2), /jug_gal/);
  assert.throws(
    () => phase0Plan(SPEC, { ...INPUTS, gal_per_person_day: { value: null, unit: "gal" } }, 2),
    /gal_per_person_day/,
  );
  assert.throws(() => phase0Plan(SPEC, INPUTS, 0), /people/);
  assert.throws(() => phase0Plan(SPEC, INPUTS, 2.5), /people/);
  assert.throws(() => phase0Plan(SPEC, INPUTS, 2, { start_days: 100, goal_days: 90 }), /start/);
});

test("days read as a person says them", () => {
  assert.equal(daysInWords(14), "two weeks");
  assert.equal(daysInWords(7), "one week");
  assert.equal(daysInWords(90), "three months");
  assert.equal(daysInWords(30), "one month");
  assert.equal(daysInWords(365), "a year");
  assert.equal(daysInWords(10), "ten days");
  assert.equal(daysInWords(1), "one day");
  assert.equal(
    fillTarget("{start} to start, {goal} as the goal", SPEC.target),
    "two weeks to start, three months as the goal",
  );
});

// The real checklist against the real inputs ---------------------------------------------------------

const ROOT = join(import.meta.dirname, "..", "..");
const REAL: Phase0Spec = JSON.parse(readFileSync(join(ROOT, "data", "phase0.json"), "utf8"));
const REAL_INPUTS: InputMap = {};
for (const f of readdirSync(join(ROOT, "data", "inputs")).filter((f) => f.endsWith(".json")))
  for (const e of JSON.parse(readFileSync(join(ROOT, "data", "inputs", f), "utf8")) as ({
    id: string;
  } & InputMap[string])[])
    REAL_INPUTS[e.id] = e;

test("the checklist's target is two weeks to start and three months as the goal", () => {
  assert.deepEqual(REAL.target.start_days, 14);
  assert.deepEqual(REAL.target.goal_days, 90);
});

test("every input the checklist reads exists", () => {
  const ids = phase0InputIds(REAL);
  assert.ok(ids.length > 10);
  for (const id of ids) assert.ok(REAL_INPUTS[id], `no input ${id}`);
});

test("the real checklist prices a household, and a larger one costs more", () => {
  const two = phase0Plan(REAL, REAL_INPUTS, 2);
  const four = phase0Plan(REAL, REAL_INPUTS, 4);
  for (const p of [two, four]) {
    const { month, quarter, year, all } = p.totals;
    assert.ok(month.value > 0 && all.value > month.value);
    assert.ok(Math.abs(all.value - (month.value + quarter.value + year.value)) < 1e-6);
    for (const it of p.items)
      if (it.cost) assert.ok(it.cost.low <= it.cost.value && it.cost.value <= it.cost.high, it.id);
  }
  assert.ok(four.totals.all.value > two.totals.all.value);
  assert.ok(four.totals.month.value > two.totals.month.value);
  // Stored water is per person: twice the people, twice the gallons.
  const gallons = (p: typeof two) =>
    p.items.find((i) => i.id === "water-store")?.lines[0]?.quantity ?? 0;
  assert.equal(gallons(four), 2 * gallons(two));
  assert.equal(
    gallons(two),
    (REAL_INPUTS.household_water_gal_per_person_day?.value ?? 0) * 2 * REAL.target.start_days,
  );
});
