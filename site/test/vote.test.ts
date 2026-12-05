// The founding circle's vote at the edge (lib/vote.ts): what may be on a ballot, how the founder's
// form and a member's ballot are read, how a round is counted, when it binds, and the pin a binding
// result becomes. The count itself is tested against published examples in model/test/schulze.test.ts.
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { REACH_FLOORS, reaches, topCount } from "@asylon/model";
import { canonical } from "@asylon/model/canonical";
import { addressFromPrivateKey, signMessage, verifySignature } from "@orangecheck/bip322";
import { type Context, type Pin, parseValue } from "../lib/settings.ts";
import {
  ballotStatement,
  binds,
  type CastBallot,
  checkShortlist,
  checkWindow,
  countRound,
  defaultShortlist,
  eligibleRegions,
  isBallotSalt,
  parseBallot,
  pickWarnings,
  pickWords,
  pinReason,
  ranksOf,
  roundDates,
  roundState,
  SHORTLIST,
  shortlistWarning,
  tieWords,
  type VoteRegion,
} from "../lib/vote.ts";

const read = (p: string) =>
  JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));
const sites = read("data/derived/sites.json") as {
  regions: (VoteRegion & { name: string; reaches: boolean })[];
};
const ctx: Context = {
  regions: sites.regions.map(({ id, country, name, scores }) => ({ id, country, name, scores })),
  people: (read("data/site-choice.json") as { plan_people: number }).plan_people,
};
const known = new Set(sites.regions.map((r) => r.id));
const eligible = eligibleRegions(sites.regions);
const countryOf = (id: string) => sites.regions.find((r) => r.id === id)?.country ?? "";
const shut = sites.regions.find((r) => !reaches(r.scores, REACH_FLOORS));

test("only regions that pass the published floors may be on a ballot, in the research's order", () => {
  assert.ok(eligible.length >= SHORTLIST.min);
  assert.ok(shut, "the data has a region that fails a floor");
  for (const r of eligible) assert.ok(reaches(r.scores, REACH_FLOORS), r.id);
  // Exactly the regions the build marked as reaching the floors.
  assert.deepEqual(
    eligible.map((r) => r.id).sort(),
    sites.regions
      .filter((r) => r.reaches)
      .map((r) => r.id)
      .sort(),
  );
  // In the published rule's order: top-five count first, then protection rank.
  for (let i = 1; i < eligible.length; i++) {
    const a = eligible[i - 1] as VoteRegion;
    const b = eligible[i] as VoteRegion;
    const ta = topCount(a.protection_variant_ranks);
    const tb = topCount(b.protection_variant_ranks);
    assert.ok(
      ta > tb || (ta === tb && (a.protection_rank ?? 999) <= (b.protection_rank ?? 999)),
      `${a.id} before ${b.id}`,
    );
  }
});

test("the default shortlist is the top six, then a region from each new country up to three", () => {
  const list = defaultShortlist(eligible);
  const top = eligible.slice(0, SHORTLIST.default).map((r) => r.id);
  assert.deepEqual(list.slice(0, SHORTLIST.default), top);
  assert.ok(
    new Set(list.map(countryOf)).size >= Math.min(3, new Set(eligible.map((r) => r.country)).size),
  );
  // Synthetic: six in two countries, so the next from a third joins, and only one from it.
  const syn = [
    ...["a", "b", "c", "d", "e", "f"].map((id, i) => ({ id, country: i ? "US" : "UY" })),
    { id: "g", country: "US" },
    { id: "h", country: "PT" },
    { id: "i", country: "PT" },
    { id: "j", country: "NZ" },
  ];
  assert.deepEqual(defaultShortlist(syn), ["a", "b", "c", "d", "e", "f", "h"]);
  // Three countries already: nothing more.
  const three = syn.map((r) => (r.id === "f" ? { ...r, country: "NZ" } : r));
  assert.deepEqual(defaultShortlist(three), ["a", "b", "c", "d", "e", "f"]);
  // A scored proposal that passes the floors joins, in the research's order; one that does not, never.
  assert.deepEqual(defaultShortlist(syn, ["j", "zz"]), ["a", "b", "c", "d", "e", "f", "h", "j"]);
  assert.deepEqual(defaultShortlist(syn, ["g"]), ["a", "b", "c", "d", "e", "f", "g", "h"]);
});

test("a shortlist is refused off the floors, unknown, repeated, too short or too long", () => {
  const ids = eligible.slice(0, 4).map((r) => r.id);
  const ok = checkShortlist([...ids].reverse(), eligible, known);
  assert.deepEqual(ok, { ok: true, shortlist: ids }, "comes back in the research's order");
  const off = checkShortlist([...ids, (shut as VoteRegion).id], eligible, known);
  assert.equal(off.ok, false);
  assert.match((off as { message: string }).message, /floors/);
  assert.match(
    (checkShortlist([...ids, "nowhere"], eligible, known) as { message: string }).message,
    /not one of the scored regions/,
  );
  assert.match(
    (checkShortlist([...ids, ids[0] as string], eligible, known) as { message: string }).message,
    /twice/,
  );
  assert.equal(checkShortlist(ids.slice(0, 2), eligible, known).ok, false);
  assert.equal(checkShortlist(ids.slice(0, 3), eligible, known).ok, true);
  const many = Array.from({ length: SHORTLIST.max + 1 }, (_, i) => ({ id: `r${i}` }));
  const big = checkShortlist(
    many.map((r) => r.id),
    many,
    new Set(many.map((r) => r.id)),
  );
  assert.equal(big.ok, false);
});

test("a shortlist in too few countries is warned about, never refused", () => {
  const c = (id: string) => ({ a: "UY", b: "US", c: "US", d: "PT" })[id] ?? "";
  assert.equal(shortlistWarning(["a", "b", "d"], c), null);
  assert.match(shortlistWarning(["a", "b", "c"], c) ?? "", /two countries/);
  assert.match(shortlistWarning(["b", "c"], c) ?? "", /one country/);
});

test("the founder's dates are read in UTC to the minute, and a blank opening is now", () => {
  assert.deepEqual(roundDates.parse({ opens: "", closes: "2027-01-02T03:04" }), {
    opens: null,
    closes: new Date("2027-01-02T03:04:00Z"),
  });
  assert.deepEqual(roundDates.parse({ opens: "2027-01-01T00:00", closes: "2027-01-02T00:00" }), {
    opens: new Date("2027-01-01T00:00:00Z"),
    closes: new Date("2027-01-02T00:00:00Z"),
  });
  for (const bad of [
    { opens: "", closes: "" },
    { opens: "", closes: "2027-01-02" },
    { opens: "tomorrow", closes: "2027-01-02T03:04" },
    { opens: "", closes: "2027-13-40T03:04" },
  ])
    assert.equal(roundDates.safeParse(bad).success, false, JSON.stringify(bad));
});

test("a round's window opens now or later, closes after it opens and in the future, at most 180 days", () => {
  const now = new Date("2027-01-01T00:00:00Z");
  const day = 86_400_000;
  const at = (d: number) => new Date(now.getTime() + d * day);
  assert.deepEqual(checkWindow(null, at(14), now), { ok: true, opensAt: now, closesAt: at(14) });
  assert.deepEqual(checkWindow(at(-3), at(14), now), { ok: true, opensAt: now, closesAt: at(14) });
  assert.deepEqual(checkWindow(at(2), at(14), now), { ok: true, opensAt: at(2), closesAt: at(14) });
  assert.equal(checkWindow(null, at(-1), now).ok, false);
  assert.equal(checkWindow(null, now, now).ok, false);
  assert.equal(checkWindow(at(5), at(4), now).ok, false);
  assert.equal(checkWindow(null, at(180), now).ok, true);
  assert.equal(checkWindow(null, at(181), now).ok, false);
});

test("a member's ballot: ranks in order, equal numbers level, blanks tied last, refusals", () => {
  const list = ["a", "b", "c", "d"];
  const form = (o: Record<string, string>) =>
    Object.entries(o).map(([k, v]) => [`rank:${k}`, v] as [string, string]);
  assert.deepEqual(parseBallot(form({ a: "2", b: "1", c: "", d: "2" }), list), {
    ok: true,
    ballot: [["b"], ["a", "d"]],
  });
  assert.deepEqual(parseBallot([["round", "1"], ...form({ c: "4" })], list), {
    ok: true,
    ballot: [["c"]],
  });
  // Gaps in the numbers do not matter: only the order does.
  assert.deepEqual(parseBallot(form({ a: "4", b: "1" }), list), {
    ok: true,
    ballot: [["b"], ["a"]],
  });
  for (const bad of [
    form({ a: "", b: "" }),
    [],
    form({ a: "0" }),
    form({ a: "5" }),
    form({ a: "1.5" }),
    form({ a: "one" }),
    form({ e: "1" }),
    form({ a: "1", e: "2" }),
  ])
    assert.equal(parseBallot(bad, list).ok, false, JSON.stringify(bad));
  assert.deepEqual(ranksOf([["b"], ["a", "d"]]), { b: 1, a: 2, d: 2 });
});

test("a round binds only when more than half the roll votes", () => {
  assert.equal(binds(0, 0), false);
  assert.equal(binds(1, 1), true);
  assert.equal(binds(1, 2), false);
  assert.equal(binds(2, 3), true);
  assert.equal(binds(5, 10), false);
  assert.equal(binds(6, 10), true);
});

test("a round's count: advisory ballots apart, turnout from the roll, the pick by the choice rule", () => {
  const list = ["uy", "us1", "us2", "pt"];
  const c = (id: string) => ({ uy: "UY", us1: "US", us2: "US", pt: "PT" })[id] ?? "";
  const b = (ranking: string[][], leaf: string, onRoll = true): CastBallot => ({
    ranking,
    leaf,
    onRoll,
  });
  const ballots = [
    b([["us1"], ["us2"]], "c3"),
    b([["us1"], ["pt"]], "a1"),
    b([["us2"], ["us1"]], "b2"),
    // Ten advisory ballots for pt: they must change nothing in the count.
    ...Array.from({ length: 10 }, (_, i) => b([["pt"]], `z${i}`, false)),
  ];
  const r = countRound(list, ballots, 5, c);
  assert.equal(r.turnout, 3);
  assert.equal(r.roll, 5);
  assert.equal(r.binding, true);
  assert.equal(r.counted.ballots, 3);
  assert.deepEqual(r.counted.leaves, ["a1", "b2", "c3"]);
  assert.equal(r.counted.order[0], "us1");
  assert.equal(r.advisory.ballots, 10);
  assert.equal(r.advisory.order[0], "pt");
  // Backups from other countries than the first: pt and uy, not us2, though us2 came second.
  assert.deepEqual(r.pick, { primary: "us1", backups: ["pt", "uy"], fromOtherCountries: 2 });
  assert.deepEqual(r.candidates, list);
  // Only the ballots on the roll make it bind.
  assert.equal(countRound(list, ballots, 6, c).binding, false);
  // The same ballots always give the same result.
  assert.deepEqual(countRound(list, [...ballots].reverse(), 5, c), r);
});

test("a round with no ballot binds nothing and names its ties", () => {
  const list = ["a", "b", "c"];
  const r = countRound(list, [], 4, () => "X");
  assert.equal(r.binding, false);
  assert.equal(r.counted.ballots, 0);
  assert.deepEqual(r.counted.order, list);
  const names = { a: "Alpha", b: "Beta", c: "Gamma" };
  assert.deepEqual(tieWords(r.counted, names), [
    "Alpha and Beta are level in the count; the research's order puts Alpha first.",
    "Beta and Gamma are level in the count; the research's order puts Beta first.",
  ]);
});

test("a binding result becomes a pin the settings accept, naming the round and its turnout", () => {
  const ids = defaultShortlist(eligible);
  const r = countRound(
    ids,
    [{ ranking: [[ids[2] as string], [ids[0] as string]], leaf: "x", onRoll: true }],
    1,
    countryOf,
  );
  assert.equal(r.binding, true);
  const reason = pinReason(7, r.turnout, r.roll);
  assert.equal(
    reason,
    "The founding circle's vote, round 7: 1 of 1 member on the roll (100%) voted, counted by the Schulze method.",
  );
  const pin = parseValue(
    "location.pin",
    { primary: r.pick.primary, backups: r.pick.backups, reason },
    ctx,
  );
  assert.equal(pin.ok, true);
  assert.equal((pin as { value: Pin }).value.primary, ids[2]);
  // The longest reason a round could give still fits the setting's limit.
  assert.ok(pinReason(999_999, 999_999, 999_999).length <= 300);
});

test("a pick that has to name a backup in the first choice's country says so", () => {
  const regions = [
    { id: "a", country: "UY", name: "Alpha" },
    { id: "b", country: "UY", name: "Beta" },
    { id: "c", country: "US", name: "Gamma" },
  ];
  const p = { primary: "a", backups: ["c", "b"], fromOtherCountries: 1 };
  assert.deepEqual(pickWarnings(p, regions), [
    "Beta is in the same country as Alpha, so it can fail for the same national reasons; the rule picks backups from other countries.",
  ]);
  assert.deepEqual(pickWarnings({ ...p, backups: ["c"] }, regions), []);
  assert.equal(
    pickWords(p, { a: "Alpha", b: "Beta", c: "Gamma" }),
    "Alpha, with backups Gamma and Beta.",
  );
});

test("where a round stands: upcoming, open, due to be counted, closed", () => {
  const r = {
    opens_at: "2027-01-02T00:00:00Z",
    closes_at: "2027-01-03T00:00:00Z",
    closed_at: null,
  };
  assert.equal(roundState(r, new Date("2027-01-01T23:59:59Z")), "upcoming");
  assert.equal(roundState(r, new Date("2027-01-02T00:00:00Z")), "open");
  assert.equal(roundState(r, new Date("2027-01-03T00:00:00Z")), "due");
  assert.equal(
    roundState({ ...r, closed_at: "2027-01-03T00:00:01Z" }, new Date("2027-01-02T00:00:00Z")),
    "closed",
  );
});

// A ballot signed with a member's key (server/vote.ts castBallot builds the same text again).
const signedBallot = {
  origin: "https://asylon.space",
  round: 2,
  shortlist: ["uy-sierras", "nz-west-coast", "ie-west", "us-me-north"],
  ballot: [["nz-west-coast"], ["ie-west", "uy-sierras"]],
  names: {
    "uy-sierras": "Uruguay interior hills (Lavalleja)",
    "nz-west-coast": "West Coast, New Zealand (Grey Valley)",
    "ie-west": "West of Ireland (Mayo and Galway)",
    "us-me-north": "Northern Maine (Piscataquis to Aroostook)",
  },
  salt: "ab".repeat(32),
};

test("the text a member signs says what it is first, then every region in order with ids, and the salt", () => {
  assert.equal(
    ballotStatement(signedBallot),
    [
      "Asylon ballot: round 2 at https://asylon.space",
      "1. West Coast, New Zealand (Grey Valley) [nz-west-coast]",
      "2. West of Ireland (Mayo and Galway) [ie-west]",
      "2. Uruguay interior hills (Lavalleja) [uy-sierras]",
      "Tied last: Northern Maine (Piscataquis to Aroostook) [us-me-north]",
      `Salt: ${"ab".repeat(32)}`,
    ].join("\n"),
  );
  assert.ok(isBallotSalt(randomBytes(32).toString("hex")));
  assert.ok(!isBallotSalt("AB".repeat(32)) && !isBallotSalt("ab".repeat(31)));
});

test("the signed text alone rebuilds the fingerprint the ledger holds", () => {
  const text = ballotStatement(signedBallot);
  const groups = new Map<number, string[]>();
  for (const m of text.matchAll(/^(\d+)\. .* \[([a-z0-9-]+)\]$/gm))
    groups.set(Number(m[1]), [...(groups.get(Number(m[1])) ?? []), String(m[2])]);
  const ranking = [...groups.entries()].sort(([a], [b]) => a - b).map(([, g]) => g.sort());
  const salt = /^Salt: ([0-9a-f]{64})$/m.exec(text)?.[1];
  const round = Number(/^Asylon ballot: round (\d+) at /.exec(text)?.[1]);
  const fingerprint = (r: unknown) =>
    createHash("sha256")
      .update(canonical({ ranking: r, round, salt }))
      .digest("hex");
  assert.deepEqual(ranking, signedBallot.ballot);
  assert.equal(
    fingerprint(ranking),
    createHash("sha256")
      .update(canonical({ ranking: signedBallot.ballot, round: 2, salt: signedBallot.salt }))
      .digest("hex"),
  );
});

test("a ballot's signature counts for exactly that ranking, salt, round and site", () => {
  const key = randomBytes(32);
  const address = addressFromPrivateKey(key, "p2wpkh");
  const text = ballotStatement(signedBallot);
  const sig = signMessage(address, text, key);
  assert.ok(verifySignature(address, text, sig));
  for (const other of [
    { ...signedBallot, ballot: [["ie-west"], ["nz-west-coast", "uy-sierras"]] },
    { ...signedBallot, salt: "cd".repeat(32) },
    { ...signedBallot, round: 3 },
    { ...signedBallot, origin: "https://example.com" },
  ])
    assert.ok(!verifySignature(address, ballotStatement(other), sig));
  const stranger = addressFromPrivateKey(randomBytes(32), "p2wpkh");
  assert.ok(!verifySignature(stranger, text, sig), "another key's address");
});
