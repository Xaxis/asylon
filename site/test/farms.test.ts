// The farms for sale on the parcel page: shown only under the region they were gathered in, each
// set against the thresholds at the size in force, with the target and runner up among them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { InputMap, SiteClimate } from "@asylon/model";
import { type CandidatesFile, farms, type MeasuredFile } from "../lib/farms.ts";

const root = new URL("../../", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const file = read("data/parcel-candidates.json") as CandidatesFile;
const measured = read("data/derived/parcel-candidates.json") as MeasuredFile;
const planFile = read("data/derived/plan.json") as {
  climates: SiteClimate[];
  inputs: ({ id: string } & InputMap[string])[];
};
const inputs: InputMap = Object.fromEntries(
  planFile.inputs.map(({ id, value, low, high, unit }) => [id, { value, low, high, unit }]),
);
const climateOf = (id: string) => planFile.climates.find((c) => c.id === id);
const run = (primary: string, people = 30, f: CandidatesFile = file) =>
  farms({
    primary,
    people,
    publishedPeople: 30,
    grownPeople: 100,
    file: f,
    measured,
    inputs,
    climate: climateOf(primary) ?? climateOf(file.region),
  });

test("the farms show only while their region is the primary in force", () => {
  assert.ok(run(file.region), `${file.region} shows its farms`);
  const other = planFile.climates.find((c) => c.id !== file.region)?.id ?? "nz-west-coast";
  assert.equal(run(other), null, "another pinned primary shows none of them");
  assert.equal(run(file.region, 30, { ...file, candidates: [] }), null, "no farms, no section");
});

test("every farm is set against the thresholds at the size in force and at full size", () => {
  const f = run(file.region);
  assert.ok(f);
  assert.equal(f.rows.length, file.candidates.length);
  for (const r of f.rows) {
    assert.equal(r.now.length > 0 && r.grown.length > 0, true);
    const land = r.now.find((k) => k.need.id === "land");
    assert.ok(land?.fact && "have" in land.fact, `${r.c.id} has its land`);
    assert.ok(Math.abs(land.fact.have - r.acres) < 1e-9);
  }
  // A farm big enough for 30 can be too small for 100: the full size asks more of the same area.
  const small = f.rows.find((r) => r.now.every((k) => k.verdict !== "short"));
  assert.ok(small, "some farm is big enough for the first village");
  const at10 = run(file.region, 10);
  const at100 = run(file.region, 100);
  assert.ok(at10 && at100);
  const shorts = (x: typeof f) => x.rows.filter((r) => r.now.some((k) => k.verdict === "short"));
  assert.ok(
    shorts(at100).length > shorts(at10).length,
    "more farms fall short for 100 than for 10",
  );
  // The band the farms were gathered in does not move with the size in force.
  assert.deepEqual(at10.band, at100.band);
  // The plan's own land, at its own price, is what each farm's price is set beside.
  assert.equal(f.planLand.now.ha, f.band.from, "the first village's land is the band's floor");
  assert.ok(Math.abs(f.planLand.now.usd - f.planLand.now.ha * f.landUsdHa) < 1e-6);
  assert.ok(f.planLand.grown.ha > f.planLand.now.ha);
  assert.ok(at10.planLand.now.ha < f.planLand.now.ha, "fewer people need less land");
});

test("the target and the runner up are two of the measured farms", () => {
  const f = run(file.region);
  assert.ok(f);
  assert.notEqual(f.target.id, f.runnerUp.id);
  assert.equal(f.target.row.c.id, f.target.id);
  assert.ok(measured.candidates[f.runnerUp.id]);
  assert.throws(
    () =>
      run(file.region, 30, {
        ...file,
        choice: { ...file.choice, target: { ...file.choice.target, id: "nowhere" } },
      }),
    /not a candidate/,
  );
});
