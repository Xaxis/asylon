import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { parseCsv } from "../src/csv.ts";
import { type CountryRecord, modelPoint, POINT_SOURCES, parseRubrics } from "../src/point.ts";
import { CRITERIA, type Target } from "../src/scoring.ts";
import { ISLAND_COUNTRIES, RESEARCHED_SCORES } from "../src/sites.ts";

const repo = (p: string) => new URL(`../../${p}`, import.meta.url);
const targets: Target[] = parseCsv(readFileSync(repo("data/targets.csv"), "utf8")).map((t) => ({
  id: t.id ?? "",
  name: t.name ?? "",
  country: t.country ?? "",
  lat: Number(t.lat),
  lon: Number(t.lon),
  kind: t.kind ?? "",
  tier: Number(t.tier),
  radius_km: Number(t.radius_km || 0),
}));
const countries: CountryRecord[] = readdirSync(repo("data/sites"))
  .filter((f) => f.startsWith("countries-"))
  .flatMap((f) => JSON.parse(readFileSync(repo(`data/sites/${f}`), "utf8")) as CountryRecord[]);
const FALLOUT = { decay_km: 510, half_angle_deg: 45 };

/** The criteria a point may be scored on: what the point itself and its country's record hold. */
function mayCompute(country: string, record: CountryRecord | null): Set<string> {
  const ok = new Set(["nuclear_distance"]);
  if (ISLAND_COUNTRIES.has(country)) ok.add("island");
  const has = (k: string) => {
    const f = record?.[k] as { value?: unknown; score?: unknown } | undefined;
    return typeof (f?.value ?? f?.score) === "number";
  };
  for (const [c, src] of Object.entries(POINT_SOURCES))
    if (src.kind === "country" && src.fields.every(has)) ok.add(c);
  return ok;
}

test("a point is never scored on a criterion it cannot compute", () => {
  const cases: { code: string; record: CountryRecord | null }[] = [
    ...countries.map((c) => ({ code: c.code, record: c })),
    // Countries nobody has researched, one an island country.
    { code: "KE", record: null },
    { code: "IS", record: null },
    { code: "MN", record: null },
  ];
  let checked = 0;
  for (const { code, record } of cases)
    for (let lat = -60; lat <= 70; lat += 26)
      for (let lon = -170; lon <= 170; lon += 34) {
        const m = modelPoint({ lat, lon, country: code }, record, targets, FALLOUT);
        const allowed = mayCompute(code, record);
        for (const c of m.computed) {
          assert.ok(allowed.has(c.id), `${code} ${lat},${lon} scored ${c.id}`);
          assert.ok(c.score >= 0 && c.score <= 10, `${c.id} ${c.score}`);
        }
        const all = [...m.computed, ...m.missing].map((c) => c.id).sort();
        assert.deepEqual(all, CRITERIA.map((c) => c.id).sort(), "each criterion exactly once");
        assert.ok(!("overall" in m) && !("rank" in m), "a point has no overall score or rank");
        checked++;
      }
  assert.ok(checked > 100);
});

test("a mainland point gets no island score, though the rule would give it 0", () => {
  const us = countries.find((c) => c.code === "US") ?? null;
  const m = modelPoint({ lat: 44, lon: -110, country: "US" }, us, targets, FALLOUT);
  assert.ok(!m.computed.some((c) => c.id === "island"));
  const island = m.missing.find((c) => c.id === "island");
  assert.match(island?.needs ?? "", /island/);
  const nz = countries.find((c) => c.code === "NZ") ?? null;
  const n = modelPoint({ lat: -42, lon: 172, country: "NZ" }, nz, targets, FALLOUT);
  assert.equal(n.computed.find((c) => c.id === "island")?.score, 10);
});

test("nuclear distance is the published rule, measured to the nearest listed target", () => {
  const t = targets.find((x) => x.tier === 1 && x.radius_km === 0);
  assert.ok(t);
  const at = modelPoint({ lat: t.lat, lon: t.lon, country: "XX" }, null, targets, FALLOUT);
  const d = at.computed.find((c) => c.id === "nuclear_distance");
  assert.equal(d?.score, 0, "on a target scores 0");
  assert.equal(d?.nearest_target?.km, 0);
  const far = modelPoint({ lat: -45, lon: -140, country: "XX" }, null, targets, FALLOUT);
  assert.equal(far.computed.find((c) => c.id === "nuclear_distance")?.score, 10);
});

test("an unresearched country leaves its criteria missing, naming the fields", () => {
  const m = modelPoint({ lat: 0, lon: 37, country: "ke" }, null, targets, FALLOUT);
  assert.equal(m.country, "KE");
  assert.equal(m.country_researched, false);
  assert.deepEqual(
    m.computed.map((c) => c.id),
    ["nuclear_distance"],
  );
  const rol = m.missing.find((c) => c.id === "rule_of_law");
  assert.deepEqual(rol?.country_fields, ["wjp_rule_of_law"]);
  // Researched fields a region file holds are named for the criteria that read them.
  assert.deepEqual(m.missing.find((c) => c.id === "growing")?.research, ["soil"]);
});

test("a researched country gives its country criteria by the published rules", () => {
  const uy = countries.find((c) => c.code === "UY") ?? null;
  assert.ok(uy);
  const m = modelPoint({ lat: -34.4, lon: -55.2, country: "UY" }, uy, targets, FALLOUT);
  const got = new Set(m.computed.map((c) => c.id));
  for (const c of ["rule_of_law", "political_stability", "property_rights", "residency"])
    assert.ok(got.has(c), c);
  const rol = (uy.wjp_rule_of_law as { value: number }).value;
  const expected = Math.round(10 * Math.max(0, Math.min(1, (rol - 0.45) / 0.45)) * 100) / 100;
  assert.equal(m.computed.find((c) => c.id === "rule_of_law")?.score, expected);
});

test("data/SCHEMA.md gives a rubric for every researched score", () => {
  const rubrics = parseRubrics(readFileSync(repo("data/SCHEMA.md"), "utf8"));
  for (const f of RESEARCHED_SCORES) assert.ok(rubrics[f]?.length, `no rubric for ${f}`);
  assert.match(rubrics.tsunami ?? "", /sensibly sited parcel/);
  assert.match(rubrics.water ?? "", /abundant/);
});

test("each scored region's own point gets its published score on what a point can compute", () => {
  const sites = JSON.parse(readFileSync(repo("data/derived/sites.json"), "utf8")) as {
    fallout: { decay_km: number; half_angle_deg: number };
    regions: {
      id: string;
      country: string;
      lat: number;
      lon: number;
      scores: Record<string, number | null>;
      filled: string[];
    }[];
  };
  const research = new Map(
    readdirSync(repo("data/sites"))
      .filter((f) => !f.startsWith("countries-"))
      .flatMap(
        (f) =>
          JSON.parse(readFileSync(repo(`data/sites/${f}`), "utf8")) as {
            id: string;
            privacy_local?: unknown;
          }[],
      )
      .map((r) => [r.id, r]),
  );
  const byCode = new Map(countries.map((c) => [c.code, c]));
  let compared = 0;
  for (const r of sites.regions) {
    const m = modelPoint(r, byCode.get(r.country) ?? null, targets, sites.fallout);
    for (const c of m.computed) {
      // A region may record its own privacy score, which a bare point cannot know.
      if (c.id === "privacy" && research.get(r.id)?.privacy_local) continue;
      if (r.filled.includes(c.id)) continue;
      assert.equal(c.score, r.scores[c.id], `${r.id} ${c.id}`);
      compared++;
    }
  }
  assert.ok(compared > sites.regions.length * 3, `compared ${compared}`);
});
