import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type InputMap, type Plan, plan, type SiteClimate } from "../src/capacity.ts";
import {
  councilSigners,
  phasesFromRoadmap,
  type SkillCatalog,
  type SkillContext,
  type SkillRow,
  skillInputIds,
  skillMatrix,
} from "../src/skills.ts";

// The real inputs, catalog and roadmap, as the build script reads them.
const ROOT = join(import.meta.dirname, "..", "..");
const read = <T>(...path: string[]): T =>
  JSON.parse(readFileSync(join(ROOT, ...path), "utf8")) as T;
const INPUTS: InputMap = {};
for (const f of readdirSync(join(ROOT, "data", "inputs")).filter(
  (f) => f.endsWith(".json") && f !== "fallout.json",
))
  for (const e of read<({ id: string } & InputMap[string])[]>("data", "inputs", f))
    INPUTS[e.id] = e;
INPUTS.yield_reference_gdd5 = { value: 1200, low: 900, high: 1600, unit: "C-day/yr" };
const CATALOG = read<SkillCatalog>("data", "skills.json");
const PHASES = phasesFromRoadmap(
  read<{ phases: Parameters<typeof phasesFromRoadmap>[0] }>("data", "roadmap.json").phases,
);

const MISSOURI: SiteClimate = {
  id: "us-mo-test",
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
const SIZES = [10, 30, 100];
const plans = (inputs: InputMap = INPUTS, site: SiteClimate = MISSOURI): Plan[] =>
  SIZES.map((people) => plan(inputs, site, { people, diet: "plant" }));
const PLANS = plans();
const CTX: SkillContext = { region: { id: MISSOURI.id, country: "US" }, treasury_signers: 5 };
const matrix = (
  over: { catalog?: SkillCatalog; inputs?: InputMap; plans?: Plan[]; ctx?: SkillContext } = {},
) =>
  skillMatrix(
    over.catalog ?? CATALOG,
    over.inputs ?? INPUTS,
    over.plans ?? PLANS,
    PHASES,
    over.ctx ?? CTX,
  );
const BASE = matrix();
const row = (m: SkillRow[], id: string): SkillRow => {
  const r = m.find((x) => x.id === id);
  assert.ok(r, `the matrix has ${id}`);
  return r;
};
const counts = (r: SkillRow) => r.cells.map((c) => c.count);
const copy = <T>(x: T): T => structuredClone(x);
const withInput = (id: string, value: number): InputMap => ({
  ...INPUTS,
  [id]: { ...(INPUTS[id] ?? { value: null }), value, low: null, high: null },
});

test("every skill in the catalog has one row, in catalog order, with a cell for each plan size", () => {
  const ids = CATALOG.groups.flatMap((g) => g.skills.map((s) => s.id));
  assert.deepEqual(
    BASE.map((r) => r.id),
    ids,
  );
  for (const r of BASE) {
    assert.deepEqual(
      r.cells.map((c) => c.people),
      SIZES,
      r.id,
    );
    assert.ok(r.text.trim().length > 20, `${r.id} says where its number comes from`);
    if (r.basis === "not-counted") {
      assert.deepEqual(counts(r), [null, null, null], `${r.id} is not counted`);
      assert.equal(r.level, null);
    } else {
      for (const c of r.cells)
        if (c.count !== null) {
          assert.ok(Number.isInteger(c.count) && c.count >= 0, `${r.id} at ${c.people}`);
          assert.ok((c.low ?? 0) <= c.count && c.count <= (c.high ?? 0), `${r.id} range`);
        }
      assert.ok(r.level === 2 || r.level === 3, r.id);
    }
  }
  assert.ok(BASE.some((r) => r.basis === "plan"));
  assert.ok(BASE.some((r) => r.basis === "labour"));
  assert.ok(BASE.some((r) => r.basis === "law"));
  assert.ok(BASE.some((r) => r.basis === "not-counted"));
});

test("counts grow with the village where their basis scales with it", () => {
  const [wfr10, , wfr100] = counts(row(BASE, "first-aid"));
  assert.ok((wfr100 ?? 0) > (wfr10 ?? 0), "more first responders for 100 than for 10");
  /** Each number above the one before (strictly, or at least level); a missing one fails. */
  const rises = (xs: (number | null | undefined)[], strict: boolean) =>
    xs.every((x, i) => {
      if (typeof x !== "number") return false;
      const prev = xs[i - 1];
      return i === 0 || (typeof prev === "number" && (strict ? x > prev : x >= prev));
    });
  const radio = counts(row(BASE, "radio"));
  assert.ok(rises(radio, true), `a licence per household: ${radio}`);
  for (const r of BASE.filter((x) => x.basis === "labour")) {
    const h = r.cells.map((c) => c.hours?.value);
    assert.ok(rises(h, true), `${r.id} hours rise with people: ${h}`);
  }
  for (const r of BASE.filter((x) => x.basis === "plan" || x.basis === "labour"))
    assert.ok(rises(counts(r), false), `${r.id} never falls as the village grows: ${counts(r)}`);
});

test("a labour count is the hours over a full-time year, rounded up", () => {
  const year = INPUTS.work_hours_per_fte_year?.value as number;
  for (const r of BASE.filter((x) => x.basis === "labour"))
    for (const c of r.cells)
      assert.equal(c.count, Math.ceil((c.hours?.value ?? 0) / year), `${r.id} at ${c.people}`);
  // Ten times the hours an acre of garden takes: ten times the hours, and more members.
  const id = "labour_garden_hours_per_acre_year";
  const heavy = matrix({ inputs: withInput(id, (INPUTS[id]?.value as number) * 10) });
  const before = row(BASE, "market-gardening").cells[2];
  const after = row(heavy, "market-gardening").cells[2];
  assert.ok(before?.hours && after?.hours);
  assert.ok(Math.abs(after.hours.value / before.hours.value - 10) < 1e-9);
  assert.ok((after.count ?? 0) > (before.count ?? 0));
});

test("a certified water operator appears only once the supply is a public water system", () => {
  assert.deepEqual(counts(row(BASE, "water-treatment")), [null, 1, 1]);
  assert.match(row(BASE, "water-treatment").cells[0]?.note ?? "", /Not yet a public water system/);
  // Lower the federal threshold below ten people and the smallest village needs one too.
  const low = matrix({ inputs: withInput("pws_people_threshold", 5) });
  assert.deepEqual(counts(row(low, "water-treatment")), [1, 1, 1]);
  // Raise both thresholds past 100 people and their homes, and nobody is required.
  const high = matrix({
    inputs: {
      ...withInput("pws_people_threshold", 1000),
      pws_connections_threshold: { value: 1000, low: null, high: null, unit: "connections" },
    },
  });
  assert.deepEqual(counts(row(high, "water-treatment")), [null, null, null]);
  // The rule opened is Missouri's: elsewhere the skill is not counted, and says why, rather than
  // counted by another place's law.
  const elsewhere = row(
    matrix({ ctx: { ...CTX, region: { id: "no-test", country: "NO" } } }),
    "water-treatment",
  );
  assert.deepEqual(counts(elsewhere), [null, null, null]);
  assert.equal(elsewhere.basis, "not-counted");
  assert.equal(elsewhere.level, null);
  assert.match(elsewhere.text, /No Uruguayan rule found certifies/);
});

test("a registered wastewater professional is counted where Uruguay's decree governs, and only there", () => {
  const UY: SkillContext = { ...CTX, region: { id: "uy-test", country: "UY" } };
  const here = row(matrix({ ctx: UY }), "wastewater");
  assert.equal(here.basis, "law");
  assert.equal(here.level, 3);
  // A group of homes on their own septic systems needs one at every size.
  assert.deepEqual(counts(here), [1, 1, 1]);
  assert.deepEqual(here.inputs, ["wastewater_competent_professionals_min"]);
  assert.deepEqual(here.quantities, ["sanitation.septic_tanks"]);
  assert.match(here.cells[0]?.note ?? "", /^5 homes, each with its own septic tank/);
  // The count follows the input, not a number typed into the rule.
  const two = row(
    matrix({ ctx: UY, inputs: withInput("wastewater_competent_professionals_min", 2) }),
    "wastewater",
  );
  assert.deepEqual(counts(two), [2, 2, 2]);
  // In Missouri the decree does not govern: not counted, and the reason says so.
  const missouri = row(BASE, "wastewater");
  assert.equal(missouri.basis, "not-counted");
  assert.equal(missouri.level, null);
  assert.deepEqual(counts(missouri), [null, null, null]);
  assert.match(missouri.text, /Uruguay's effluent decree/);
  // Wastewater is named for Phase 1, when the approvals are sought, wherever the village is.
  assert.equal(here.phase, "1");
  assert.equal(missouri.phase, "1");
});

test("a skill is first needed in its group's phase, an earlier one it names, or where the plan first counts it", () => {
  assert.equal(row(BASE, "first-aid").phase, "2", "counted for ten, the size of Phase 2");
  assert.equal(row(BASE, "bitcoin-ops").phase, "1", "named earlier than its count");
  assert.equal(row(BASE, "law").phase, "1");
  assert.equal(row(BASE, "orchard").phase, "2", "the food group's phase");
  // Counted only from 30, but its group needs it from the first ten.
  assert.equal(row(BASE, "water-treatment").phase, "2");
  // Move health to Phase 3 and the plan's count for ten still pulls first aid back to Phase 2.
  const late = copy(CATALOG);
  const health = late.groups.find((g) => g.id === "health");
  assert.ok(health);
  health.phase = "3";
  const m = matrix({ catalog: late });
  assert.equal(row(m, "first-aid").phase, "2");
  assert.match(row(m, "first-aid").phase_why, /from 10 people/);
  assert.equal(row(m, "nursing").phase, "3", "not counted, so its group's phase");
});

test("the catalog and the counting rules must agree", () => {
  const without = copy(CATALOG);
  for (const g of without.groups) g.skills = g.skills.filter((s) => s.id !== "first-aid");
  assert.throws(() => matrix({ catalog: without }), /first-aid/);
  const both = copy(CATALOG);
  const firstAid = both.groups.flatMap((g) => g.skills).find((s) => s.id === "first-aid");
  assert.ok(firstAid);
  firstAid.not_counted = "No reason.";
  assert.throws(() => matrix({ catalog: both }), /counting rule and a reason/);
  const twice = copy(CATALOG);
  twice.groups[0]?.skills.push({ id: "radio", label: "Radio again", why: "Twice." });
  assert.throws(() => matrix({ catalog: twice }), /twice/);
  const unknown = copy(CATALOG);
  if (unknown.groups[0]) unknown.groups[0].phase = "9";
  assert.throws(() => matrix({ catalog: unknown }), /not on the roadmap/);
  const odd = [plan(INPUTS, MISSOURI, { people: 50, diet: "plant" })];
  assert.throws(() => matrix({ plans: odd }), /no roadmap phase covers a plan of 50/);
});

test("the treasury's council is counted from its policy, and every input the matrix reads exists", () => {
  assert.equal(councilSigners("or(thresh(2,pk(C1),pk(C2),pk(C3)),and(pk(C1d),pk(R1)))"), 3);
  assert.equal(councilSigners("pk(A)"), 0);
  assert.deepEqual(
    counts(row(matrix({ ctx: { ...CTX, treasury_signers: 7 } }), "bitcoin-ops")),
    [7, 7, 7],
  );
  for (const id of skillInputIds()) assert.ok(INPUTS[id], `data/inputs has ${id}`);
});
