import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  chooseUnder,
  REACH_FLOORS,
  type RegionToRank,
  reaches,
  weightsUnder,
} from "../src/choose.ts";
import { DEFAULT_ASSUMPTIONS, type ThreatForWeights } from "../src/scoring.ts";

const DATA = join(import.meta.dirname, "..", "..", "data");
type Choice = { primary: string; backups: string[] };
const sites = JSON.parse(readFileSync(join(DATA, "derived", "sites.json"), "utf8")) as {
  choice: Choice;
  choices: { balanced: Choice; protection: Choice };
  regions: (RegionToRank & {
    rank: number;
    variant_ranks: (number | null)[];
    protection_rank: number | null;
    protection_variant_ranks: (number | null)[];
  })[];
};
const threats = readdirSync(join(DATA, "threats"))
  .filter((f) => f.endsWith(".json"))
  .flatMap((f) => JSON.parse(readFileSync(join(DATA, "threats", f), "utf8")) as ThreatForWeights[]);
const regions: RegionToRank[] = sites.regions.map(({ id, country, scores }) => ({
  id,
  country,
  scores,
}));

test("with no settings it reproduces the published ranking, variants and both rules' picks", () => {
  const r = chooseUnder(regions, threats);
  const published = new Map(sites.regions.map((x) => [x.id, x]));
  for (const x of r.ranked) {
    const p = published.get(x.id);
    assert.equal(x.rank, p?.rank, `${x.id} rank`);
    assert.deepEqual(x.variant_ranks, p?.variant_ranks, `${x.id} variants`);
    assert.equal(x.protection_rank, p?.protection_rank, `${x.id} protection rank`);
    assert.deepEqual(
      x.protection_variant_ranks,
      p?.protection_variant_ranks,
      `${x.id} protection variants`,
    );
  }
  assert.equal(r.rule, "protection");
  assert.deepEqual(r.choices, sites.choices);
  // The published decision keeps the rule's primary; its backups are the write-up's.
  assert.equal(r.choice.primary, sites.choice.primary);
  assert.deepEqual(r.assumptions, DEFAULT_ASSUMPTIONS);
});

test("the protection rule ranks only regions every household can reach, safest first", () => {
  const r = chooseUnder(regions, threats);
  const open = r.ranked.filter((x) => x.reaches);
  assert.ok(open.length > 5 && open.length < r.ranked.length);
  for (const x of r.ranked) {
    const scores = regions.find((y) => y.id === x.id)?.scores ?? {};
    assert.equal(x.reaches, reaches(scores, REACH_FLOORS), x.id);
  }
  const byRank = open.sort((a, b) => (a.protection_rank ?? 0) - (b.protection_rank ?? 0));
  for (let i = 1; i < byRank.length; i++)
    assert.ok((byRank[i - 1]?.resilience ?? 0) >= (byRank[i]?.resilience ?? 0), "protection order");
  // The best protected region of all fails a floor, so the rule cannot pick it.
  const safest = [...r.ranked].sort((a, b) => b.resilience - a.resilience)[0];
  assert.equal(safest?.reaches, false);
  assert.notEqual(r.choices.protection?.primary, safest?.id);
});

test("choosing the balanced rule, or lowering a floor, changes the pick", () => {
  const balanced = chooseUnder(regions, threats, { rule: "balanced" });
  assert.equal(balanced.choice.primary, sites.choices.balanced.primary);
  // Floors no region reaches leave the protection rule nothing to pick, which only matters when it
  // is the rule in force.
  const high = { residency: 10, foreign_land: 10, density_legal: 10 };
  const free = chooseUnder(regions, threats, { rule: "balanced", floors: high });
  assert.equal(free.choices.protection, null);
  assert.equal(free.choice.primary, sites.choices.balanced.primary);
  assert.throws(() => chooseUnder(regions, threats, { floors: high }), /no region left to pick/);
  assert.notEqual(balanced.choice.primary, sites.choices.protection.primary);
  const lower = chooseUnder(regions, threats, {
    floors: { residency: 0, foreign_land: 0, density_legal: 0 },
  });
  assert.ok(
    lower.ranked.filter((x) => x.reaches).length >
      chooseUnder(regions, threats).ranked.filter((x) => x.reaches).length,
  );
});

test("an excluded region is ranked but never chosen, and the rule picks again", () => {
  const r = chooseUnder(regions, threats, { exclude: [sites.choice.primary] });
  assert.ok(r.ranked.some((x) => x.id === sites.choice.primary));
  assert.notEqual(r.choice.primary, sites.choice.primary);
  assert.ok(![r.choice.primary, ...r.choice.backups].includes(sites.choice.primary));
  const countries = [r.choice.primary, ...r.choice.backups].map(
    (id) => regions.find((x) => x.id === id)?.country,
  );
  assert.equal(new Set(countries).size, countries.length, "backups come from other countries");
});

test("weighing protection more moves the most protected regions up", () => {
  const base = chooseUnder(regions, threats);
  const more = chooseUnder(regions, threats, { balance: 0.8 });
  const top = (list: typeof base.ranked) =>
    list.slice(0, 5).reduce((s, x) => s + x.resilience, 0) / 5;
  assert.ok(top(more.ranked) > top(base.ranked));
  assert.equal(more.assumptions.balance, 0.8);
});

test("a multiplier scales one criterion's weight and leaves the rest", () => {
  const a = weightsUnder(threats, DEFAULT_ASSUMPTIONS);
  const b = weightsUnder(threats, DEFAULT_ASSUMPTIONS, { water: 0, growing: 2 });
  assert.equal(b.water, 0);
  assert.equal(b.growing, (a.growing as number) * 2);
  assert.equal(b.island, a.island);
});
