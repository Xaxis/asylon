// The Schulze count against published worked examples, then the edge cases a round can reach: ties,
// an empty round, one ballot, regions left unranked, and the backups taken from the order.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type Ballot,
  ballotFromRanks,
  beats,
  compareStrength,
  normalBallot,
  pairwise,
  schulze,
} from "../src/schulze.ts";
import { pickFromOrder } from "../src/sites.ts";

/** `n` copies of a strict order written as letters, "ACBED". */
const voters = (n: number, order: string): Ballot[] =>
  Array.from({ length: n }, () => [...order].map((c) => [c]));

test("the 45-voter example: Wikipedia's 'Schulze method' worked example, E > A > C > B > D", () => {
  // en.wikipedia.org/wiki/Schulze_method, read 2026-12-02: its ballots, its matrix of pairwise
  // preferences d and its strongest paths p (winning votes), row X to column Y.
  const ballots = [
    ...voters(5, "ACBED"),
    ...voters(5, "ADECB"),
    ...voters(8, "BEDAC"),
    ...voters(3, "CABED"),
    ...voters(7, "CAEBD"),
    ...voters(2, "CBADE"),
    ...voters(7, "DCEBA"),
    ...voters(8, "EBADC"),
  ];
  const c = schulze(["A", "B", "C", "D", "E"], ballots);
  assert.equal(c.ballots, 45);
  assert.deepEqual(c.pairwise, [
    [0, 20, 26, 30, 22],
    [25, 0, 16, 33, 18],
    [19, 29, 0, 17, 24],
    [15, 12, 28, 0, 14],
    [23, 27, 21, 31, 0],
  ]);
  assert.deepEqual(
    c.paths.map((row) => row.map((s) => (s ? s[0] : null))),
    [
      [null, 28, 28, 30, 24],
      [25, null, 28, 33, 24],
      [25, 29, null, 29, 24],
      [25, 28, 28, null, 24],
      [25, 28, 28, 31, null],
    ],
  );
  assert.deepEqual(c.order, ["E", "A", "C", "B", "D"]);
  assert.deepEqual(c.winners, ["E"]);
  assert.deepEqual(c.decided, [true, true, true, true]);
});

test("Schulze's own Example 1 (arXiv:1804.02973 v19, section 3.1): 21 voters, d wins", () => {
  // The pairwise matrix N, the strongest paths PD as (support, opposition), the relation O =
  // {ab, ac, cb, da, db, dc} and the winner d, as the paper prints them.
  const ballots = [
    ...voters(8, "acdb"),
    ...voters(2, "badc"),
    ...voters(4, "cdba"),
    ...voters(4, "dbac"),
    ...voters(3, "dcba"),
  ];
  const cands = ["a", "b", "c", "d"];
  const c = schulze(cands, ballots);
  assert.deepEqual(c.pairwise, [
    [0, 8, 14, 10],
    [13, 0, 6, 2],
    [7, 15, 0, 12],
    [11, 19, 9, 0],
  ]);
  assert.deepEqual(c.paths, [
    [null, [14, 7], [14, 7], [12, 9]],
    [[13, 8], null, [13, 8], [12, 9]],
    [[13, 8], [15, 6], null, [12, 9]],
    [[13, 8], [19, 2], [13, 8], null],
  ]);
  const o = cands.flatMap((x, i) => cands.filter((_, j) => beats(c.paths, i, j)).map((y) => x + y));
  assert.deepEqual(o.sort(), ["ab", "ac", "cb", "da", "db", "dc"]);
  assert.deepEqual(c.winners, ["d"]);
  assert.deepEqual(c.order, ["d", "a", "c", "b"]);
});

test("winning votes: the paper's order of strengths, not support alone", () => {
  // A winning link beats a tie, a tie beats a losing link (conditions 1 and 2).
  assert.ok(compareStrength([3, 2], [3, 3]) > 0);
  assert.ok(compareStrength([3, 3], [2, 3]) > 0);
  // Two winning links: more support is stronger; on equal support, less opposition (3 and 4).
  assert.ok(compareStrength([10, 9], [9, 0]) > 0);
  assert.ok(compareStrength([10, 5], [10, 8]) > 0);
  // Two losing links: less opposition is stronger; on equal opposition, more support (5 and 6).
  assert.ok(compareStrength([0, 3], [2, 5]) > 0);
  assert.ok(compareStrength([1, 5], [0, 5]) > 0);
  // Every tie is as strong as every other.
  assert.equal(compareStrength([3, 3], [5, 5]), 0);
});

test("an empty round: nothing beats anything, the given order stands, every place a tie", () => {
  const c = schulze(["x", "y", "z"], []);
  assert.equal(c.ballots, 0);
  assert.deepEqual(c.pairwise, [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]);
  assert.deepEqual(c.order, ["x", "y", "z"]);
  assert.deepEqual(c.winners, ["x", "y", "z"]);
  assert.deepEqual(c.decided, [false, false]);
});

test("one ballot decides what it ranks; what it leaves out ties last, in the given order", () => {
  const c = schulze(["x", "y", "z", "w"], [[["z"], ["x"]]]);
  assert.deepEqual(c.order, ["z", "x", "y", "w"]);
  assert.deepEqual(c.winners, ["z"]);
  assert.deepEqual(c.decided, [true, true, false]);
});

test("unranked regions count as tied last: above them all, level among themselves", () => {
  const d = pairwise(["x", "y", "z"], [[["x"]]]);
  assert.deepEqual(d, [
    [0, 1, 1],
    [0, 0, 0],
    [0, 0, 0],
  ]);
  // Ranking all three, or naming only the first, says the same about the first.
  const full = schulze(["x", "y", "z"], [[["x"], ["y"], ["z"]]]);
  assert.deepEqual(full.order, ["x", "y", "z"]);
  assert.deepEqual(full.decided, [true, true]);
});

test("ties: within a ballot, and between voters who disagree exactly", () => {
  // Equal ranks give neither a vote over the other.
  const d = pairwise(["x", "y", "z"], [[["x", "y"], ["z"]]]);
  assert.deepEqual(d, [
    [0, 0, 1],
    [0, 0, 1],
    [0, 0, 0],
  ]);
  // Two voters who disagree: a tie for first, broken by the given order and said to be.
  const tied = schulze(
    ["x", "y", "z"],
    [
      [["y"], ["x"], ["z"]],
      [["x"], ["y"], ["z"]],
    ],
  );
  assert.deepEqual(tied.winners, ["x", "y"]);
  assert.deepEqual(tied.order, ["x", "y", "z"]);
  assert.deepEqual(tied.decided, [false, true]);
  // Given the other way round, the tie goes the other way: the count itself never chose.
  assert.deepEqual(schulze(["y", "x", "z"], [[["x"]], [["y"]]]).order, ["y", "x", "z"]);
});

test("a cycle of majorities is broken at its weakest link, not by the order given", () => {
  // x beats y 5 to 2, y beats z 5 to 2, z beats x 4 to 3: the weakest link, z over x, gives way.
  const ballots = [...voters(3, "xyz"), ...voters(2, "yzx"), ...voters(2, "zxy")];
  const c = schulze(["z", "y", "x"], ballots);
  assert.deepEqual(c.pairwise, [
    [0, 2, 4],
    [5, 0, 2],
    [3, 5, 0],
  ]);
  assert.deepEqual(c.order, ["x", "y", "z"]);
  assert.deepEqual(c.winners, ["x"]);
  assert.deepEqual(c.decided, [true, true]);
});

test("a ballot is refused for a name that is not a candidate or one ranked twice", () => {
  assert.throws(() => schulze(["x", "y"], [[["q"]]]), /not a candidate/);
  assert.throws(() => schulze(["x", "y"], [[["x"], ["x"]]]), /twice/);
  assert.throws(() => schulze(["x", "x"], []), /twice/);
});

test("a ballot's one written form, and a ballot from a form's ranks", () => {
  assert.deepEqual(normalBallot(["x", "y", "z"], [[], ["z", "x"], [], ["y"]]), [["x", "z"], ["y"]]);
  assert.throws(() => normalBallot(["x"], [["y"]]), /not a candidate/);
  assert.deepEqual(ballotFromRanks({ x: 3, y: 1, z: null, w: 3 }), [["y"], ["w", "x"]]);
  assert.deepEqual(ballotFromRanks({ x: null }), []);
  assert.throws(() => ballotFromRanks({ x: 0 }), /whole number/);
  assert.throws(() => ballotFromRanks({ x: 1.5 }), /whole number/);
});

test("the backups follow the choice rule: the next from countries not yet chosen", () => {
  const country: Record<string, string> = { a: "UY", b: "US", c: "US", d: "PT", e: "NZ" };
  const of = (id: string) => country[id] ?? "";
  assert.deepEqual(pickFromOrder(["a", "b", "c", "d", "e"], of), {
    primary: "a",
    backups: ["b", "d"],
    fromOtherCountries: 2,
  });
  assert.deepEqual(pickFromOrder(["b", "c", "a", "d"], of), {
    primary: "b",
    backups: ["a", "d"],
    fromOtherCountries: 2,
  });
  // Two countries only: the second backup is the next outside the primary's country, said so.
  assert.deepEqual(pickFromOrder(["a", "b", "c"], of), {
    primary: "a",
    backups: ["b", "c"],
    fromOtherCountries: 1,
  });
  // The next outside the primary's country goes before the next inside it.
  assert.deepEqual(
    pickFromOrder(["a", "f", "b", "c"], (id) => (id === "f" ? "UY" : of(id))),
    {
      primary: "a",
      backups: ["b", "c"],
      fromOtherCountries: 1,
    },
  );
  // One country only: the next in the order.
  assert.deepEqual(
    pickFromOrder(["b", "c", "x"], (id) => (id === "x" ? "US" : of(id))),
    {
      primary: "b",
      backups: ["c", "x"],
      fromOtherCountries: 0,
    },
  );
});
