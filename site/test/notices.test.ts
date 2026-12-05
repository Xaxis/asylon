import assert from "node:assert/strict";
import { test } from "node:test";
import { WINDOW_DAYS } from "../lib/consent.ts";
import { ANSWER_DAYS } from "../lib/exchange.ts";
import { noticesOn, noticeText, REMIND_HOURS, SETTLE_HOURS } from "../lib/notices.ts";

const ORIGIN = "https://asylon.space";
const closes = new Date("2026-12-12T13:14:00Z");
const all = (t: ReturnType<typeof noticeText>) => [t.subject, ...t.lines, t.link].join("\n");

test("a proposal's notice names its number, its close and where to answer", () => {
  const t = noticeText(
    "consent",
    "open",
    { id: 3, kind: "decision", closes_at: closes },
    "m1",
    ORIGIN,
  );
  assert.equal(t.subject, "Proposal 3 is open for your answer");
  assert.equal(t.link, "https://asylon.space/members/decisions/3");
  assert.match(
    t.lines[0] ?? "",
    /^Proposal 3 to the founding circle is open until December 12, 2026 at 1:14 PM UTC, and you are on its roll\.$/,
  );
  assert.match(all(t), /Silence is not consent/);
  assert.match(all(t), /Its words are in the portal only, never in email\./);
  assert.match(all(t), /One reminder follows/);
});

test("each kind says how it passes", () => {
  const of = (kind: "decision" | "amendment" | "vote") =>
    all(noticeText("consent", "open", { id: 1, kind, closes_at: closes }, "m1", ORIGIN));
  assert.match(
    of("amendment"),
    /75 percent of the roll, or 90 percent where it touches the purpose/,
  );
  assert.match(
    of("vote"),
    /75 percent of the whole roll votes yes, so a vote not cast weighs the same as a no/,
  );
  assert.equal(
    noticeText("consent", "open", { id: 4, kind: "vote", closes_at: closes }, "m1", ORIGIN).subject,
    "Proposal 4 goes to a vote of 75 percent",
  );
});

test("a reminder says the member has not answered, gives the date, and is the only one", () => {
  const t = noticeText(
    "consent",
    "remind",
    { id: 3, kind: "decision", closes_at: closes },
    "m1",
    ORIGIN,
  );
  assert.equal(t.subject, "Proposal 3 closes December 12, 2026");
  assert.match(t.lines[0] ?? "", /you have not answered yet\.$/);
  assert.match(all(t), /This is the only reminder\./);
  const v = noticeText("vote", "remind", { id: 2, kind: null, closes_at: closes }, "m1", ORIGIN);
  assert.equal(v.subject, "Round 2 of the vote on the location closes December 12, 2026");
  assert.match(v.lines[0] ?? "", /you have not voted yet\.$/);
});

test("the vote's notice sends members to their ballot and says when a round binds", () => {
  const t = noticeText("vote", "open", { id: 2, kind: null, closes_at: closes }, "m1", ORIGIN);
  assert.equal(t.subject, "Round 2 of the vote on the location is open");
  assert.equal(t.link, "https://asylon.space/members/vote");
  assert.match(all(t), /binds only when more than half the roll votes/);
  assert.match(all(t), /candidate, founding member or resident/);
});

test("one key a member, round, roll and notice, so a retry never sends twice", () => {
  const r = { id: 3, kind: "decision" as const, closes_at: closes };
  const keys = new Set([
    noticeText("consent", "open", r, "m1", ORIGIN).key,
    noticeText("consent", "remind", r, "m1", ORIGIN).key,
    noticeText("consent", "open", r, "m2", ORIGIN).key,
    noticeText("vote", "open", { ...r, kind: null }, "m1", ORIGIN).key,
    noticeText("consent", "open", { ...r, id: 4 }, "m1", ORIGIN).key,
  ]);
  assert.equal(keys.size, 5);
  assert.equal(
    noticeText("consent", "open", r, "m1", ORIGIN).key,
    noticeText("consent", "open", r, "m1", ORIGIN).key,
  );
});

test("even the shortest round leaves a whole day in which the daily run can remind", () => {
  const shortest = Math.min(...Object.values(WINDOW_DAYS).map((w) => w.min)) * 24;
  // Told at the opening, a member is due a reminder from the later of (close - REMIND_HOURS) and
  // (told + SETTLE_HOURS) until the close.
  assert.ok(Math.min(REMIND_HOURS, shortest - SETTLE_HOURS) >= 24);
});

test("only production, or a database on this machine, sends notices", () => {
  assert.equal(
    noticesOn({
      VERCEL_ENV: "production",
      DATABASE_URL: "postgres://u:p@pooler.example.com:6543/db",
    }),
    true,
  );
  assert.equal(noticesOn({ DATABASE_URL: "postgres://u:p@pooler.example.com:6543/db" }), false);
  assert.equal(
    noticesOn({ VERCEL_ENV: "preview", DATABASE_URL: "postgres://u:p@pooler.example.com:6543/db" }),
    false,
  );
  assert.equal(
    noticesOn({ DATABASE_URL: "postgres://postgres:postgres@127.0.0.1:54651/postgres" }),
    true,
  );
  assert.equal(
    noticesOn({ DATABASE_URL: "postgres://postgres:postgres@localhost:5432/postgres" }),
    true,
  );
  assert.equal(noticesOn({}), false);
});

test("an exchange entry's notice tells its one answerer, by number and lapse, never who or what", () => {
  const entry = { id: 12, kind: null, closes_at: closes };
  const open = noticeText("exchange", "open", entry, "m_ada", ORIGIN);
  const remind = noticeText("exchange", "remind", entry, "m_ada", ORIGIN);
  assert.equal(open.subject, "Entry 12 in the exchange waits for you");
  assert.equal(remind.subject, "Entry 12 in the exchange lapses December 12, 2026");
  assert.match(all(open), /lapses unconfirmed on December 12, 2026 at 1:14 PM UTC/);
  assert.match(all(remind), /This is the only reminder/);
  for (const t of [open, remind]) {
    assert.equal(t.link, `${ORIGIN}/members/exchange`);
    assert.match(all(t), /in the portal only, never in email/);
    assert.doesNotMatch(all(t), /\d+(\.\d+)? h\b|hours? of|m_ada/);
  }
  assert.equal(open.key, "notice-exchange-12-m_ada-open");
  assert.notEqual(open.key, remind.key);
  assert.notEqual(open.key, noticeText("consent", "open", entry, "m_ada", ORIGIN).key);
});

test("an entry waits long enough for its reminder to settle after its notice", () => {
  // Told when recorded, a member is due the reminder from the later of (lapse - REMIND_HOURS) and
  // (told + SETTLE_HOURS) until it lapses: at least a day for the daily run to find it.
  assert.ok(Math.min(REMIND_HOURS, ANSWER_DAYS * 24 - SETTLE_HOURS) >= 24);
});
