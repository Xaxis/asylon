import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { chooseUnder, type RegionToRank, weightsUnder } from "../src/choose.ts";
import { DEFAULT_ASSUMPTIONS, type ThreatForWeights } from "../src/scoring.ts";

const DATA = join(import.meta.dirname, "..", "..", "data");
const sites = JSON.parse(readFileSync(join(DATA, "derived", "sites.json"), "utf8")) as {
  choice: { primary: string; backups: string[] };
  regions: (RegionToRank & { rank: number; variant_ranks: (number | null)[] })[];
};
const threats = readdirSync(join(DATA, "threats"))
  .filter((f) => f.endsWith(".json"))
  .flatMap((f) => JSON.parse(readFileSync(join(DATA, "threats", f), "utf8")) as ThreatForWeights[]);
const regions: RegionToRank[] = sites.regions.map(({ id, country, scores }) => ({
  id,
  country,
  scores,
}));

test("with no settings it reproduces the published ranking, variants and choice", () => {
  const r = chooseUnder(regions, threats);
  const published = new Map(sites.regions.map((x) => [x.id, x]));
  for (const x of r.ranked) {
    assert.equal(x.rank, published.get(x.id)?.rank, `${x.id} rank`);
    assert.deepEqual(x.variant_ranks, published.get(x.id)?.variant_ranks, `${x.id} variants`);
  }
  assert.deepEqual(r.choice, sites.choice);
  assert.deepEqual(r.assumptions, DEFAULT_ASSUMPTIONS);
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
