// The founder's settings at the edge: what each key may hold, what is refused, and the fallback
// when the database cannot be read. A page shows a setting only when the database validly holds it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  type Context,
  fromRows,
  loadSettings,
  type Pin,
  PUBLISHED,
  parseValue,
  pinWarnings,
  type Row,
  rankingSentence,
} from "../lib/settings.ts";

const read = (p: string) =>
  JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));
const sites = read("data/derived/sites.json") as {
  regions: {
    id: string;
    country: string;
    name: string;
    reaches: boolean;
    scores: Record<string, number | null>;
  }[];
};
const ctx: Context = {
  regions: sites.regions.map(({ id, country, name, scores }) => ({ id, country, name, scores })),
  people: (read("data/site-choice.json") as { plan_people: number }).plan_people,
};
const [a, b, c] = (() => {
  const seen = new Set<string>();
  return sites.regions.filter((r) => !seen.has(r.country) && seen.add(r.country)).slice(0, 3);
})() as [(typeof sites.regions)[0], (typeof sites.regions)[0], (typeof sites.regions)[0]];
const sameCountry = sites.regions.find((r) => r.country === a.country && r.id !== a.id);

const refused = (key: Parameters<typeof parseValue>[0], raw: unknown) => {
  const p = parseValue(key, raw, ctx);
  assert.equal(p.ok, false, `${key} ${JSON.stringify(raw)} should be refused`);
  return p.ok ? "" : p.message;
};
const accepted = (key: Parameters<typeof parseValue>[0], raw: unknown) => {
  const p = parseValue(key, raw, ctx);
  assert.ok(p.ok, `${key} ${JSON.stringify(raw)}: ${p.ok ? "" : p.message}`);
  return p.value;
};

test("ranking values off the published choices or steps are refused", () => {
  for (const raw of [
    { balance: 0.53 },
    { balance: 0.85 },
    { balance: 0.15 },
    { balance: "0.6" },
    { severityStep: 7 },
    { unknownP: 0.02 },
    { scale: { water: 3.25 } },
    { scale: { water: 0.1 } },
    { scale: { no_such_criterion: 2 } },
    { exclude: ["no-such-region"] },
    { exclude: sites.regions.map((r) => r.id) },
    { gate: "no" },
    { rule: "safest" },
    { floors: { residency: 6.5 } },
    { floors: { residency: 11 } },
    { floors: { water: 4 } },
    { floors: { residency: 10, foreign_land: 10, density_legal: 10 } },
    { surprise: true },
    [],
    "protection",
  ])
    refused("location.ranking", raw);
  assert.match(refused("location.ranking", { balance: 0.53 }), /steps of 0\.05/);
  assert.match(
    refused("location.ranking", { floors: { residency: 10, foreign_land: 10, density_legal: 10 } }),
    /can reach, less those left out, are in no countries; .*lower a floor/,
  );
  // Under the published floors every household can reach regions in only three countries, one of
  // them with a single region: leave that region out and the rule has two countries left.
  const reachable = new Map<string, string[]>();
  for (const r of sites.regions.filter((x) => x.reaches))
    reachable.set(r.country, [...(reachable.get(r.country) ?? []), r.id]);
  const alone = [...reachable.values()].find((ids) => ids.length === 1)?.[0];
  if (reachable.size === 3 && alone) {
    assert.match(
      refused("location.ranking", { exclude: [alone] }),
      /are in two countries; the rule needs three/,
    );
    assert.ok(accepted("location.ranking", { exclude: [alone], rule: "balanced" }));
  }
});

test("ranking values are kept only where they differ from the published ranking", () => {
  assert.deepEqual(accepted("location.ranking", { balance: 0.6, gate: true }), { balance: 0.6 });
  assert.equal(
    accepted("location.ranking", {
      balance: 0.5,
      gate: true,
      severityStep: 10,
      unknownP: null,
      equalResilience: false,
      scale: { water: 1 },
      exclude: [],
    }),
    null,
    "every field at its default is the published ranking",
  );
  assert.equal(
    accepted("location.ranking", {
      rule: "protection",
      floors: { residency: 6, foreign_land: 6, density_legal: 4 },
    }),
    null,
    "the published rule and floors are the published ranking",
  );
  assert.deepEqual(
    accepted("location.ranking", { rule: "balanced", floors: { residency: 4, foreign_land: 6 } }),
    { rule: "balanced", floors: { residency: 4 } },
  );
  // The floors bind only the protection rule: under the balanced one, high floors leave it free.
  assert.ok(
    accepted("location.ranking", {
      rule: "balanced",
      floors: { residency: 10, foreign_land: 10, density_legal: 10 },
    }),
  );
  assert.deepEqual(accepted("location.ranking", { scale: { water: 2, growing: 0 } }), {
    scale: { water: 2, growing: 0 },
  });
  assert.equal(accepted("location.ranking", null), null);
});

test("a pin needs three different scored regions and a reason; a backup at home warns", () => {
  const ok: Pin = {
    primary: a.id,
    backups: [b.id, c.id],
    reason: "Closer to the founding families.",
  };
  assert.deepEqual(accepted("location.pin", ok), ok);
  refused("location.pin", { ...ok, backups: [a.id, c.id] });
  refused("location.pin", { ...ok, backups: [b.id] });
  refused("location.pin", { ...ok, primary: "no-such-region" });
  refused("location.pin", { ...ok, reason: " " });
  refused("location.pin", { primary: a.id, backups: [b.id, c.id] });
  assert.deepEqual(pinWarnings(ok, ctx), []);
  if (sameCountry) {
    const warned = pinWarnings({ ...ok, backups: [sameCountry.id, c.id] }, ctx);
    assert.equal(warned.length, 1);
    assert.match(warned[0] ?? "", /same country/);
  }
});

test("the village size is a whole number from 10 to 100; the published size is the default", () => {
  for (const raw of [9, 101, 30.5, "30", undefined]) refused("plan.people", raw);
  assert.equal(accepted("plan.people", 50), 50);
  assert.equal(accepted("plan.people", ctx.people), null);
});

const row = (id: number, key: string, value: unknown): Row => ({
  id,
  key,
  value,
  reason: "For the test.",
  set_at: "2026-12-01T10:00:00Z",
  set_by: "the founder",
});

test("only rows the schema accepts are in force; a null row is the default", () => {
  const s = fromRows(
    [
      row(3, "location.ranking", { balance: 0.95 }),
      row(4, "plan.people", null),
      row(5, "location.pin", { primary: a.id, backups: [b.id, c.id], reason: "Why not." }),
      row(6, "site.colour", "green"),
    ],
    ctx,
  );
  assert.equal(s.held, true);
  assert.deepEqual(Object.keys(s.values), ["location.pin"]);
  assert.equal(s.versions["location.pin"]?.id, 5);
  assert.equal(s.refused.length, 2);
});

test("when the database cannot be read, nothing is in force and nothing claims it is", async () => {
  let logged = "";
  const s = await loadSettings(
    async () => {
      throw new Error("connect ECONNREFUSED");
    },
    ctx,
    (e) => {
      logged = String(e);
    },
  );
  assert.deepEqual(s, PUBLISHED);
  assert.equal(s.held, false);
  assert.deepEqual(s.values, {});
  assert.match(logged, /ECONNREFUSED/);
});

test("the founder's weighting reads as a sentence", () => {
  assert.equal(
    rankingSentence({ balance: 0.6, scale: { water: 2 }, exclude: [a.id] }, { [a.id]: a.name }),
    `Ranked with the founder's weighting: protection 60%, practicality 40%; water abundance counted double; ${a.name} left out.`,
  );
  assert.equal(
    rankingSentence({ rule: "balanced", floors: { density_legal: 5 } }),
    "Ranked with the founder's weighting: protection and practicality counted together, the earlier balanced rule; a lawful cluster at least 5 of 10, not 4.",
  );
});
