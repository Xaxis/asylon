// The contract lab's pure parts: test timelocks keep dates as dates when given the chain's median
// time, a dated path opens only once that time passes it (BIP-113), and every path note in
// data/contracts.json reads in words. tools/contracts/regtest.ts proves the same functions on a node.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { pathLock, pathSigners } from "../lib/keys.ts";
import { isOpen, LOCKTIME_THRESHOLD, paths, testLocks } from "../lib/lab/contract.ts";

const escrow = "or_d(multi(2,member,coop,agent),and_v(v:pkh(member_r),after(1822348800)))";
const MTP = 1_796_000_000;

test("given the median time, a date stays a date, in order; without it, a height", () => {
  const two = `or_d(${escrow},and_v(v:pkh(agent),after(1830297600)))`;
  const dated = testLocks(two, 300, MTP).locks.map((l) => l.test);
  assert.deepEqual(dated, [MTP + 1200, MTP + 2400]);
  assert.ok(dated.every((t) => t >= LOCKTIME_THRESHOLD));
  assert.deepEqual(
    testLocks(two, 300).locks.map((l) => l.test),
    [302, 304],
  );
  // A relative lock is an age in blocks either way.
  assert.deepEqual(testLocks("and_v(v:pk(a),older(4320))", 300, MTP).locks[0]?.test, 2);
});

test("a dated path opens only once the median time is past its date", () => {
  const { miniscript } = testLocks(escrow, 300, MTP);
  const refund = paths(miniscript).find((p) => p.after !== undefined);
  assert.ok(refund?.after === MTP + 1200);
  assert.equal(isOpen(refund, 301, 400), false, "no median time, never open");
  assert.equal(isOpen(refund, 301, 400, MTP + 1200), false, "not until past it");
  assert.equal(isOpen(refund, 301, 400, MTP + 1201), true);
  const together = paths(miniscript).find((p) => p.after === undefined);
  assert.ok(together && isOpen(together, 301, 301));
});

test("every path note in the contracts reads in words", () => {
  const contracts = JSON.parse(
    readFileSync(new URL("../../data/contracts.json", import.meta.url), "utf8"),
  ) as { onchain?: { paths?: { signers: string; timelock: string | null }[] } }[];
  const notes = contracts.flatMap((c) => c.onchain?.paths ?? []);
  assert.ok(notes.length > 20);
  for (const p of notes) {
    const words = `${pathSigners(p.signers)} ${p.timelock ? pathLock(p.timelock) : ""}`;
    assert.doesNotMatch(words, /\b[a-z]+_[a-z]\b|\b\d{9,10}\b|\b[A-Z]\d[a-z]?\b/, words);
  }
  assert.equal(pathSigners("member_r alone"), "Member's refund key alone");
  assert.equal(pathSigners("any 3 of C1..C5"), "any 3 of Council keys 1 to 5");
  assert.equal(
    pathLock("after 1822348800 (2027-10-01 00:00 UTC, median time past)"),
    "after 2027-10-01",
  );
});
