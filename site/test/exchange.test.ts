// The exchange at the edge: how hours are read and shown, how a recorded entry is read, how the
// balances sum, when a limit refuses an entry, and when a waiting entry lapses (lib/exchange.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ANSWER_DAYS,
  balances,
  hours,
  parseEntry,
  readHours,
  statusOf,
  withinLimits,
} from "../lib/exchange.ts";

const form = (fields: Record<string, string>) => ({ get: (k: string) => fields[k] ?? null });
const TODAY = new Date("2026-12-05T15:00:00Z");
const good = {
  side: "gave",
  other: "m_AbCdEfGh123456",
  hours: "1.5",
  done_on: "2026-12-04",
  what: "Mended the north fence",
};

test("hours are read as members write them, and shown back the same way", () => {
  assert.equal(readHours("2"), 120);
  assert.equal(readHours("1.5"), 90);
  assert.equal(readHours("1,5"), 90);
  assert.equal(readHours("0.25"), 15);
  assert.equal(readHours("1:30"), 90);
  assert.equal(readHours("1:75"), null);
  assert.equal(readHours("two"), null);
  assert.equal(readHours("-1"), null);
  assert.equal(hours(120), "2 h");
  assert.equal(hours(90), "1.5 h");
  assert.equal(hours(15), "0.25 h");
  assert.equal(hours(-225), "-3.75 h");
  assert.equal(hours(0), "0 h");
});

test("a recorded entry is read at the edge, and each bad field says what to fix", () => {
  const ok = parseEntry(form(good), TODAY);
  assert.deepEqual(ok, {
    ok: true,
    entry: {
      side: "gave",
      other: good.other,
      minutes: 90,
      doneOn: "2026-12-04",
      what: "Mended the north fence",
    },
  });
  const bad = (change: Record<string, string>, says: RegExp) => {
    const r = parseEntry(form({ ...good, ...change }), TODAY);
    assert.equal(r.ok, false, JSON.stringify(change));
    if (!r.ok) assert.match(r.message, says);
  };
  bad({ side: "took" }, /gave the work or received/);
  bad({ other: "someone" }, /other member/);
  bad({ hours: "0" }, /number/);
  bad({ hours: "1.1" }, /quarter hours/);
  bad({ hours: "41" }, /at most 40 h/);
  bad({ done_on: "2026-02-30" }, /day the work was done/);
  bad({ done_on: "2026-12-07" }, /once it is done/);
  bad({ done_on: "2026-09-01" }, /within 60 days/);
  bad({ what: "fence" }, /at least 10/);
  bad({ what: "x".repeat(501) }, /under 500/);
  // A member a timezone ahead may record the work they did today, which is tomorrow in UTC.
  assert.equal(parseEntry(form({ ...good, done_on: "2026-12-06" }), TODAY).ok, true);
});

test("balances start at zero, move together, and always sum to zero, an erased side included", () => {
  const b = balances([
    { payer: "a", payee: "b", minutes: 120 },
    { payer: "b", payee: "c", minutes: 60 },
    { payer: null, payee: "a", minutes: 30 },
  ]);
  assert.equal(b.get("a"), -90);
  assert.equal(b.get("b"), 60);
  assert.equal(b.get("c"), 60);
  assert.equal(b.get(null), -30);
  assert.equal(
    [...b.values()].reduce((t, v) => t + v, 0),
    0,
  );
  assert.equal(balances([]).size, 0);
});

test("a limit refuses an entry that would carry either side past it, and names who and why", () => {
  const limits = { debit: 600, credit: 1200 };
  const names = { payer: "Ada", payee: "you" };
  assert.equal(
    withinLimits({ payerBalance: -540, payeeBalance: 0, minutes: 60 }, limits, names),
    null,
  );
  const low = withinLimits({ payerBalance: -540, payeeBalance: 0, minutes: 75 }, limits, names);
  assert.match(low ?? "", /take Ada below the limit of -10 h: their balance is -9 h/);
  assert.equal(
    withinLimits({ payerBalance: 0, payeeBalance: 1140, minutes: 60 }, limits, names),
    null,
  );
  const high = withinLimits({ payerBalance: 0, payeeBalance: 1140, minutes: 75 }, limits, names);
  assert.match(high ?? "", /take you above the limit of 20 h/);
});

test("a waiting entry lapses after its days, and an answered one never does", () => {
  const at = new Date("2026-11-01T00:00:00Z");
  const just = new Date(at.getTime() + ANSWER_DAYS * 86_400_000);
  const after = new Date(just.getTime() + 1);
  assert.equal(statusOf("pending", at, just), "pending");
  assert.equal(statusOf("pending", at, after), "lapsed");
  assert.equal(statusOf("confirmed", at, after), "confirmed");
  assert.equal(statusOf("declined", at, after), "declined");
});
