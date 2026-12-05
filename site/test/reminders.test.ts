// Refresh reminders at the edge: how a reminder is read, when each falls due on the treasury's rule
// scaled to the lock, which one a run sends, and what the email says and never says
// (lib/reminders.ts).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  BLOCK_MS,
  LIMITS,
  parseRefreshed,
  parseReminder,
  reminderMail,
  ruleShares,
  schedule,
  stateOf,
  toSend,
} from "../lib/reminders.ts";
import type { Refresh } from "../lib/watch.ts";

const contracts = JSON.parse(
  readFileSync(new URL("../../data/contracts.json", import.meta.url), "utf8"),
) as {
  id: string;
  refresh?: Refresh;
}[];
const RULE = contracts.find((c) => c.id === "treasury")?.refresh as Refresh;
const form = (fields: Record<string, string>) => ({ get: (k: string) => fields[k] ?? null });
const TODAY = new Date("2026-12-05T15:00:00Z");
const good = { label: "Inheritance wallet", lock: "52560", moved_on: "2026-06-01" };
const DAY = 86_400_000;

test("a reminder is read at the edge, and each bad field says what to fix", () => {
  assert.deepEqual(parseReminder(form(good), TODAY), {
    ok: true,
    reminder: { label: "Inheritance wallet", lockBlocks: 52560, movedOn: "2026-06-01" },
  });
  const other = parseReminder(form({ ...good, lock: "other", blocks: "4,320" }), TODAY);
  assert.equal(other.ok && other.reminder.lockBlocks, 4320);
  const bad = (change: Record<string, string>, says: RegExp) => {
    const r = parseReminder(form({ ...good, ...change }), TODAY);
    assert.equal(r.ok, false, JSON.stringify(change));
    if (!r.ok) assert.match(r.message, says);
  };
  bad({ label: "ab" }, /at least 3/);
  bad({ label: "x".repeat(61) }, /under 60/);
  bad({ lock: "a year" }, /in blocks/);
  bad({ lock: "other", blocks: "" }, /in blocks/);
  bad({ lock: String(LIMITS.blocks.min - 1) }, /a week to about 455 days/);
  bad({ lock: "65536" }, /a week to about 455 days/);
  bad({ moved_on: "2026-02-30" }, /day the coins last moved/);
  bad({ moved_on: "2026-12-07" }, /cannot have moved yet/);
  bad({ moved_on: "2008-12-31" }, /since Bitcoin began/);
  // A member a timezone ahead may give today, which is tomorrow in UTC.
  assert.equal(parseReminder(form({ ...good, moved_on: "2026-12-06" }), TODAY).ok, true);
});

test("a refresh is on or after the day the coins last moved", () => {
  assert.deepEqual(parseRefreshed(form({ moved_on: "2026-12-05" }), TODAY, "2026-06-01"), {
    ok: true,
    movedOn: "2026-12-05",
  });
  const early = parseRefreshed(form({ moved_on: "2026-05-31" }), TODAY, "2026-06-01");
  assert.equal(early.ok, false);
  if (!early.ok) assert.match(early.message, /on or after 2026-06-01/);
});

test("the treasury's own lock gets its own rule's days, and a longer lock the same shares of it", () => {
  const own = schedule(RULE.older, "2026-01-01", RULE);
  const start = Date.parse("2026-01-01T00:00:00Z");
  assert.deepEqual(
    own.map((d) => [d.kind, Math.round((d.at.getTime() - start) / DAY)]),
    [
      ["planned", RULE.every_days],
      ...RULE.alert_days.map((a) => ["alert", a]),
      ["open", RULE.older / 144],
    ],
  );
  const year = schedule(52560, "2026-01-01", RULE);
  const shares = ruleShares(RULE);
  assert.equal(year.length, 2 + RULE.alert_days.length);
  for (const [i, share] of [shares.planned, ...shares.alerts].entries())
    assert.ok(Math.abs((year[i]?.at.getTime() ?? 0) - start - share * 52560 * BLOCK_MS) < BLOCK_MS);
  assert.equal(year.at(-1)?.at.getTime(), start + 52560 * BLOCK_MS);
  assert.ok(year.every((d, i) => i === 0 || d.at > (year[i - 1] as { at: Date }).at));
});

test("a run sends the latest reminder due and never one missed before it", () => {
  const s = schedule(52560, "2026-01-01", RULE);
  const at = (i: number) => new Date((s[i] as { at: Date }).at.getTime() + 1);
  assert.equal(toSend(s, 0, new Date("2026-01-02T00:00:00Z")), null);
  assert.equal(toSend(s, 0, at(0)), 0);
  assert.equal(toSend(s, 1, at(0)), null);
  assert.equal(toSend(s, 0, at(2)), 2);
  assert.equal(toSend(s, 0, at(s.length - 1)), s.length - 1);
  assert.equal(toSend(s, s.length, at(s.length - 1)), null);
  assert.equal(stateOf(s, new Date("2026-01-02T00:00:00Z")), "fine");
  assert.equal(stateOf(s, at(0)), "planned");
  assert.equal(stateOf(s, at(1)), "alert");
  assert.equal(stateOf(s, at(s.length - 1)), "open");
});

test("each email names the day the coins moved and when the lock opens, never the wallet's name", () => {
  const s = schedule(52560, "2026-01-01", RULE);
  const r = { id: 7, movedOn: "2026-01-01" };
  const mails = s.map((_, i) =>
    reminderMail(r, s, i, (s[i] as { at: Date }).at, "https://asylon.space"),
  );
  assert.equal(mails[0]?.subject, "Time to refresh a timelocked wallet");
  assert.match(
    mails[1]?.subject ?? "",
    /^Refresh a timelocked wallet: its lock opens about January 1, 2027$/,
  );
  assert.equal(mails.at(-1)?.subject, "A timelocked wallet's lock may now be open");
  assert.match(mails[0]?.lines.join(" ") ?? "", /4 more reminders follow/);
  for (const m of mails) {
    const all = [m.subject, ...m.lines, m.link].join("\n");
    assert.match(all, /January 1, 2026/);
    assert.match(all, /in the portal only, never in email/);
    assert.doesNotMatch(all, /Inheritance wallet|bc1|tb1|\bsats\b|\bBTC\b/);
    assert.equal(m.link, "https://asylon.space/members/reminders#reminder-7");
  }
  assert.deepEqual(
    mails.map((m) => m.key),
    s.map((_, i) => `reminder-7-2026-01-01-${i}`),
  );
});
