// Which regions the site shows as chosen under the founder's settings, and what it says about them:
// a pin wins, else the rule under the founder's ranking, else the research's decision; and nothing
// is said about a setting the database did not validly hold.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { RegionToRank, ThreatForWeights } from "@asylon/model";
import { NO_NOTICES, notices, pick } from "../lib/pick.ts";
import { type InForce, PUBLISHED, type Settings } from "../lib/settings.ts";

const root = new URL("../../", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
type Choice = { primary: string; backups: string[] };
const sites = read("data/derived/sites.json") as {
  choice: Choice;
  choices: { protection: Choice; balanced: Choice };
  regions: (RegionToRank & { name: string })[];
};
const threats = readdirSync(new URL("data/threats/", root))
  .filter((f) => f.endsWith(".json"))
  .flatMap((f) => read(`data/threats/${f}`) as ThreatForWeights[]);
const regions: RegionToRank[] = sites.regions.map(({ id, country, scores }) => ({
  id,
  country,
  scores,
}));
const names = Object.fromEntries(sites.regions.map((r) => [r.id, r.name]));
const published = sites.choice;
const run = (values: Settings) => pick(regions, threats, published, values);
const held = (values: Settings): InForce => ({ held: true, values, versions: {} });
// Three regions in three countries, none of them the research's.
const others = (() => {
  const taken = new Set([published.primary, ...published.backups]);
  const seen = new Set<string>();
  return sites.regions
    .filter((r) => !taken.has(r.id) && !seen.has(r.country) && seen.add(r.country))
    .slice(0, 3)
    .map((r) => r.id);
})();

test("with no settings the site shows the research's decision, its named backups included", () => {
  const p = run({});
  assert.equal(p.how, "published");
  assert.equal(p.primary, published.primary);
  assert.deepEqual(p.backups, published.backups);
  assert.equal(p.backupsFrom, "research");
  assert.equal(p.under, null);
  // The decision's backups are named, not the rule's next by rank.
  assert.notDeepEqual(p.backups, sites.choices.protection.backups);
});

test("a pin wins over a ranking", () => {
  const [primary, b1, b2] = others as [string, string, string];
  const p = run({
    "location.pin": { primary, backups: [b1, b2], reason: "For the test." },
    "location.ranking": { rule: "balanced" },
  });
  assert.equal(p.how, "pin");
  assert.equal(p.primary, primary);
  assert.deepEqual(p.backups, [b1, b2]);
  assert.equal(p.backupsFrom, "founder");
});

test("a ranking that moves the primary picks it and the rule's own backups", () => {
  const p = run({ "location.ranking": { exclude: [published.primary] } });
  assert.equal(p.how, "ranking");
  assert.notEqual(p.primary, published.primary);
  assert.equal(p.primary, p.under?.choice.primary);
  assert.deepEqual(p.backups, p.under?.choice.backups);
  assert.equal(p.backupsFrom, "rule");
  // Each backup is from another country, so the rule names as many, up to two, as the countries
  // left to it beside its first choice's allow: fewer when the regions that pass share countries.
  const country = new Map(sites.regions.map((r) => [r.id, r.country]));
  const left = new Set(
    p.under?.ranked
      .filter((r) => r.reaches && r.id !== published.primary)
      .map((r) => country.get(r.id)),
  );
  assert.equal(p.backups.length, Math.min(2, left.size - 1));
  assert.ok(p.backups.every((b) => country.get(b) !== country.get(p.primary)));

  const balanced = run({ "location.ranking": { rule: "balanced" } });
  assert.equal(balanced.primary, sites.choices.balanced.primary);
  assert.deepEqual(balanced.backups, sites.choices.balanced.backups);
});

test("a ranking that keeps the primary keeps the backups the research names for it", () => {
  // The protection rule ranks on protection alone: the balance moves nothing it picks.
  const p = run({ "location.ranking": { balance: 0.7 } });
  assert.equal(p.how, "ranking");
  assert.equal(p.primary, published.primary);
  assert.deepEqual(p.backups, published.backups);
  assert.equal(p.backupsFrom, "research");
  // Leave a named backup out and the rule's own backups take over.
  const out = published.backups[0] as string;
  const q = run({ "location.ranking": { exclude: [out] } });
  assert.equal(q.primary, published.primary);
  assert.equal(q.backupsFrom, "rule");
  assert.ok(!q.backups.includes(out));
});

test("the pages say whose choice it is, and nothing when no setting is held", () => {
  const [primary, b1, b2] = others as [string, string, string];
  const values: Settings = {
    "location.pin": { primary, backups: [b1, b2], reason: "closer to the founding families" },
    "plan.people": 50,
  };
  const said = notices(run(values), held(values), names, 30);
  assert.equal(said.choice, "Chosen by the founder: Closer to the founding families.");
  assert.equal(said.rule, `The research's own rule picks ${names[published.primary]}.`);
  assert.equal(
    said.people,
    "Planned for 50 people, the founder's choice; the research plans for 30.",
  );
  // Read nothing: the published defaults and no word about settings.
  assert.deepEqual(notices(run(PUBLISHED.values), PUBLISHED, names, 30), NO_NOTICES);
  // Held, but nothing set: still nothing to say.
  assert.deepEqual(notices(run({}), held({}), names, 30), NO_NOTICES);
});
