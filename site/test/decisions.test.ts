// Which version of each decision /village and /decisions show for the region in force, and what
// they say when it was argued for another country. The region comes from a simulated founder's pin
// run through the same pick() the pages use (as pick.test.ts does), so the test follows the data:
// the research's primary, each named backup, and a region in a country nothing was argued for.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { RegionToRank, ThreatForWeights } from "@asylon/model";
import {
  borrowedNote,
  choicesNote,
  type Decision,
  type Shown,
  shownFor,
} from "../lib/decision-country.ts";
import { pick } from "../lib/pick.ts";
import { countryName } from "../lib/proposals.ts";

const root = new URL("../../", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const sites = read("data/derived/sites.json") as {
  choice: { primary: string; backups: string[] };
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
const all = readdirSync(new URL("data/decisions/", root))
  .filter((f) => f.endsWith(".json"))
  .flatMap((f) => read(`data/decisions/${f}`) as Decision[]);
const systems = all.filter((d) => d.area === "systems");
const countryOf = (id: string) => sites.regions.find((r) => r.id === id)?.country as string;

/** The systems' decisions as a page shows them once the founder pins `primary`. */
function pinned(primary: string): { country: string; shown: Shown[] } {
  const [b1, b2] = sites.regions.map((r) => r.id).filter((id) => id !== primary);
  assert.ok(b1 && b2, "two other regions to back it up");
  const backups: [string, string] = [b1, b2];
  const p = pick(regions, threats, sites.choice, {
    "location.pin": { primary, backups, reason: "For the test." },
  });
  assert.equal(p.primary, primary);
  const country = countryOf(p.primary);
  return { country, shown: systems.map((d) => shownFor(d, country)) };
}

const home = countryOf(sites.choice.primary);

test("every systems decision is argued for the research's primary, so nothing is borrowed there", () => {
  assert.ok(systems.length >= 6);
  for (const d of systems) assert.equal(d.written_for?.country, home, d.id);
  const shown = systems.map((d) => shownFor(d, home));
  assert.ok(shown.every((d) => d.borrowed === null));
  assert.equal(choicesNote(shown, countryName(home) ?? home), null);
});

test("a backup with its own version gets it, with its own review and no note", () => {
  for (const backup of sites.choice.backups) {
    const { country, shown } = pinned(backup);
    for (const d of shown) {
      const raw = systems.find((x) => x.id === d.id) as Decision;
      const own = raw.by_country?.[country];
      const covered = own || (raw.written_for?.also ?? []).includes(country);
      if (covered) assert.equal(d.borrowed, null, `${d.id} in ${country}`);
      else assert.equal(d.borrowed, raw.written_for?.place, `${d.id} in ${country}`);
      if (own) {
        assert.equal(d.recommendation, own.recommendation);
        assert.equal(d.reviewed, own.reviewed);
        assert.equal(d.changed, own.changed);
        assert.ok(d.elsewhere.includes(raw.written_for?.place as string));
      }
    }
  }
});

test("the Ozarks backup keeps its Missouri arguments for every system but sanitation", () => {
  const ozarks = sites.choice.backups.find((b) => countryOf(b) === "US");
  assert.ok(ozarks, "the Missouri Ozarks is a named backup");
  const { shown } = pinned(ozarks);
  for (const d of shown) assert.equal(d.borrowed, null, d.id);
  const missouri = shown.filter((d) => d.elsewhere.length);
  assert.deepEqual(missouri.map((d) => d.id).sort(), [
    "systems-food",
    "systems-health",
    "systems-heat",
    "systems-power",
    "systems-shelter",
    "systems-water",
  ]);
});

test("a region in a country nothing was argued for says so on every system", () => {
  const argued = new Set(
    systems.flatMap((d) => [
      d.written_for?.country,
      ...(d.written_for?.also ?? []),
      ...Object.keys(d.by_country ?? {}),
    ]),
  );
  const other = sites.regions.find((r) => !argued.has(r.country));
  assert.ok(other, "some scored region lies in a country no decision was argued for");
  const { country, shown } = pinned(other.id);
  const name = countryName(country) ?? country;
  assert.ok(shown.every((d) => d.borrowed === "Lavalleja, Uruguay"));
  assert.equal(
    choicesNote(shown, name),
    `Every choice below was argued for Lavalleja, Uruguay, where the research chose, and not rewritten for ${name} yet.`,
  );
  assert.equal(
    borrowedNote("Lavalleja, Uruguay", name),
    `Argued for Lavalleja, Uruguay, where the research chose. It has not been rewritten for ${name} yet.`,
  );
});

test("the New Zealand backup reads the Uruguayan arguments with a note, except where they cover it", () => {
  const nz = sites.choice.backups.find((b) => countryOf(b) === "NZ");
  assert.ok(nz, "the West Coast is a named backup");
  const { shown } = pinned(nz);
  const borrowed = shown.filter((d) => d.borrowed);
  // The sanitation decisions argue New Zealand's rules in brief; the other six do not yet.
  assert.equal(borrowed.length, shown.length - 2);
  assert.equal(
    choicesNote(shown, "New Zealand"),
    `${borrowed.length} of the ${shown.length} choices below were argued for Lavalleja, Uruguay, where the research chose, and not rewritten for New Zealand yet.`,
  );
});

test("a version that stands says nothing changed, whatever the default says", () => {
  const d: Decision = {
    id: "x",
    area: "systems",
    question: "Q?",
    recommendation: "Here.",
    verdict: "changed",
    reviewed: "2026-12-02",
    why: [{ text: "Because.", sources: ["k"] }],
    alternative: { text: "Other.", sources: ["k"] },
    would_change: "Evidence.",
    changed: "It moved.",
    link: { href: "/village", label: "Village" },
    written_for: { country: "UY", place: "Lavalleja, Uruguay" },
    by_country: {
      US: {
        place: "the Missouri Ozarks",
        recommendation: "There.",
        verdict: "stands",
        reviewed: "2026-11-30",
        why: [{ text: "Because there.", sources: ["k"] }],
        alternative: { text: "Other there.", sources: ["k"] },
        would_change: "Evidence there.",
      },
    },
  };
  const us = shownFor(d, "US");
  assert.equal(us.recommendation, "There.");
  assert.equal(us.verdict, "stands");
  assert.equal(us.changed, undefined);
  assert.deepEqual(us.elsewhere, ["Lavalleja, Uruguay"]);
  const uy = shownFor(d, "UY");
  assert.equal(uy.changed, "It moved.");
  assert.deepEqual(uy.elsewhere, ["the Missouri Ozarks"]);
  assert.equal(shownFor(d, "NZ").borrowed, "Lavalleja, Uruguay");
  const { written_for: _, by_country: __, ...anywhere } = d;
  assert.equal(shownFor(anywhere, "NZ").borrowed, null);
});
