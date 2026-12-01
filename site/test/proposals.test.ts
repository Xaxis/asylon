import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  DECISIONS,
  type Decision,
  nextStatus,
  PUBLIC_STATUSES,
  PULLED_STATUSES,
  publicPoint,
  STATUSES,
  type Status,
} from "../lib/proposals.ts";

/** Every move a proposal may make, written out by hand: anything not here is refused. */
const ALLOWED: [Status, Decision, Status][] = [
  ["proposed", "feature", "featured"],
  ["declined", "feature", "featured"],
  ["featured", "unfeature", "proposed"],
  ["featured", "research", "researching"],
  ["researching", "score", "scored"],
  ["proposed", "decline", "declined"],
  ["featured", "decline", "declined"],
  ["researching", "decline", "declined"],
  ["proposed", "withdraw", "withdrawn"],
  ["featured", "withdraw", "withdrawn"],
];

test("a proposal moves only along the written transitions", () => {
  for (const from of STATUSES)
    for (const d of DECISIONS) {
      const want = ALLOWED.find(([f, dd]) => f === from && dd === d)?.[2];
      const got = nextStatus(from, d);
      if (want) assert.deepEqual(got, { ok: true, to: want }, `${from} ${d}`);
      else {
        assert.equal(got.ok, false, `${from} ${d} should be refused`);
        if (!got.ok) assert.match(got.reason, /cannot be/);
      }
    }
});

test("nothing leaves withdrawn or scored, and research never skips featuring", () => {
  for (const d of DECISIONS) {
    assert.equal(nextStatus("withdrawn", d).ok, false, `withdrawn ${d}`);
    assert.equal(nextStatus("scored", d).ok, false, `scored ${d}`);
  }
  assert.equal(nextStatus("proposed", "research").ok, false);
  assert.equal(nextStatus("proposed", "score").ok, false);
  assert.equal(nextStatus("researching", "withdraw").ok, false, "research is the founder's now");
});

test("the public sees featured, researching and scored places; research pulls the first two", () => {
  assert.deepEqual([...PUBLIC_STATUSES], ["featured", "researching", "scored"]);
  assert.deepEqual([...PULLED_STATUSES], ["featured", "researching"]);
});

test("the database accepts exactly the statuses the code knows", () => {
  const sql = readFileSync(
    new URL("../db/migrations/0008_tokens_proposals.sql", import.meta.url),
    "utf8",
  );
  const listed = /status in \(('proposed'[^)]*)\)/.exec(sql)?.[1] ?? "";
  assert.deepEqual(
    [...listed.matchAll(/'([a-z]+)'/g)].map((m) => m[1]),
    [...STATUSES],
  );
});

test("a published point is rounded to about 11 km", () => {
  assert.deepEqual(publicPoint({ lat: -34.4567, lon: -55.2049 }), { lat: -34.5, lon: -55.2 });
  assert.deepEqual(publicPoint({ lat: 45.04, lon: -122.96 }), { lat: 45, lon: -123 });
});
