// The selective path's pure parts: the published steps read from data/pathway.json, how the portal
// knows each is done, who may apply and when, the application's state machine, and the answers and
// decisions parsed at the edge. The server (server/applications.ts) only gathers the evidence and
// stores what these functions allow; tools/site/apply.ts proves the rest end to end.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  ABOUT_MIN,
  ANSWER_IDS,
  Answers,
  acceptance,
  answersFrom,
  canApply,
  canReconsider,
  Decision,
  type Evidence,
  MOVES,
  type Move,
  nextQuest,
  nextStatus,
  type PastApplication,
  type Pathway,
  PathwayFile,
  parsePathway,
  profileMissing,
  questState,
  STATUSES,
  type Status,
  stageQuests,
  stewardDue,
  stewardMarks,
} from "../lib/pathway.ts";
import { CRITERION_IDS, STAGE_IDS } from "../lib/stages.ts";

const raw = JSON.parse(readFileSync(new URL("../../data/pathway.json", import.meta.url), "utf8"));
const pathway: Pathway = parsePathway(raw);
const migration = readFileSync(
  new URL("../db/migrations/0007_applications.sql", import.meta.url),
  "utf8",
);

const nothing: Evidence = { profile: false, signed: [], skills: 0, phase0: 0, keys: 0, marks: [] };
/** Everything the correspondent stage asks, read from the data so the test follows it. */
function enough(stage: string): Evidence {
  const e = { ...nothing, signed: [] as string[], marks: [] as string[] };
  for (const s of stageQuests(pathway, stage, nothing)) {
    const ev = s.quest.evidence;
    if (ev.kind === "profile") e.profile = true;
    if (ev.kind === "signed") e.signed.push(ev.doc);
    if (ev.kind === "skills") e.skills = ev.at_least;
    if (ev.kind === "phase0") e.phase0 = ev.at_least;
    if (ev.kind === "key") e.keys = 1;
    if (ev.kind === "steward") e.marks.push(ev.mark);
  }
  return e;
}
const now = new Date("2026-12-01T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

const good = {
  charter_accept: "on",
  charter_questions: "",
  hours_per_month: "12",
  availability: "yes",
  taking_part: "Joined the introductory call and started on water and first aid at home.",
  skills_note: "Market gardening, and learning to keep bees.",
  means: "work",
  relocate_window: "within_2y",
  anything_else: "",
};
const parse = (over: Record<string, unknown>) => {
  const all: Record<string, unknown> = { ...good, ...over };
  return Answers.safeParse(answersFrom((k) => all[k]));
};

// The published steps --------------------------------------------------------------------------

test("data/pathway.json parses: the stages in order, each step with its evidence and criteria", () => {
  assert.deepEqual(
    pathway.stages.map((s) => s.stage),
    STAGE_IDS.slice(0, pathway.stages.length),
  );
  assert.ok(pathway.stages.some((s) => s.advance === "application"));
  for (const s of pathway.stages) for (const q of s.quests) assert.ok(q.criteria.length > 0);
  assert.deepEqual(
    stewardMarks(pathway).map((m) => m.mark),
    ["intro-call", "visit"],
  );
});

test("the parser refuses a pathway out of order, a typed number, a twice-used id or an unworded question", () => {
  const broken = (edit: (p: typeof raw) => void) => {
    const p = structuredClone(raw);
    edit(p);
    return PathwayFile.safeParse(p).success;
  };
  assert.equal(
    broken(() => {}),
    true,
  );
  assert.equal(
    broken((p) => p.stages.reverse()),
    false,
  );
  assert.equal(
    broken((p) => {
      p.stages[0].stage = "alumni";
    }),
    false,
    "each entry is the stage its place in the path says",
  );
  assert.equal(
    broken((p) => {
      p.stages[1].quests[1].title = "Rate yourself on at least 3 skills";
    }),
    false,
    "a counted step must say {n}, not the number",
  );
  assert.equal(
    broken((p) => {
      p.stages[2].quests[0].id = p.stages[1].quests[0].id;
    }),
    false,
  );
  assert.equal(
    broken((p) => {
      p.stages[1].quests[0].criteria = ["fit"];
    }),
    false,
    "fit is never a criterion",
  );
  assert.equal(
    broken((p) => {
      p.questions.pop();
    }),
    false,
  );
  for (const key of ["fairness", "who_decides", "never", "accommodation"] as const)
    assert.equal(
      broken((p) => {
        p[key].sources.pop();
      }),
      false,
      `${key} lists what it cites`,
    );
});

test("each kind of step is done exactly when the member's records reach it", () => {
  const all = pathway.stages.flatMap((s) => s.quests);
  const kind = (k: string) => all.find((q) => q.evidence.kind === k);
  const skills = kind("skills");
  const phase0 = kind("phase0");
  assert.ok(skills && phase0 && skills.evidence.kind === "skills");
  const n = skills.evidence.at_least;
  assert.equal(questState(skills, { ...nothing, skills: n - 1 }).done, false);
  assert.equal(questState(skills, { ...nothing, skills: n }).done, true);
  assert.deepEqual(
    { have: questState(skills, { ...nothing, skills: 1 }).have, need: n },
    { have: 1, need: n },
  );
  assert.ok(phase0.evidence.kind === "phase0");
  assert.equal(
    questState(phase0, { ...nothing, phase0: phase0.evidence.at_least - 1 }).done,
    false,
  );
  assert.equal(questState(phase0, { ...nothing, phase0: phase0.evidence.at_least }).done, true);
  assert.equal(questState(skills, nothing).title.includes(String(n)), true);

  const profile = kind("profile");
  const key = kind("key");
  const signed = all.find((q) => q.evidence.kind === "signed" && q.evidence.doc === "charter");
  const mark = kind("steward");
  assert.ok(profile && key && signed && mark && mark.evidence.kind === "steward");
  assert.equal(questState(profile, nothing).done, false);
  assert.equal(questState(profile, { ...nothing, profile: true }).done, true);
  assert.equal(questState(key, nothing).done, false);
  assert.equal(questState(key, { ...nothing, keys: 2 }).done, true);
  assert.equal(questState(signed, { ...nothing, signed: ["letter-of-intent"] }).done, false);
  assert.equal(questState(signed, { ...nothing, signed: ["charter"] }).done, true);
  assert.equal(questState(mark, { ...nothing, marks: ["something-else"] }).done, false);
  assert.equal(questState(mark, { ...nothing, marks: [mark.evidence.mark] }).done, true);
});

// Who may apply ------------------------------------------------------------------------------------

test("the next step shown is one the member can do now; a step the stewards record comes last", () => {
  // A stage where a step only a steward ticks (a call, a visit) comes before one done on a page.
  const stage = pathway.stages.find((st) => {
    const k = st.quests.map((q) => q.evidence.kind);
    const at = k.indexOf("steward");
    return at >= 0 && k.slice(at + 1).some((kind) => kind !== "steward");
  });
  assert.ok(stage, "some stage has a steward step with a member's step after it");
  const all = stageQuests(pathway, stage.stage, nothing);
  const at = all.findIndex((q) => q.quest.evidence.kind === "steward");
  // Everything before the steward step done: it is the first not done, yet a later step is shown.
  const steps = all.map((q, i) => (i < at ? { ...q, done: true } : q));
  const first = nextQuest(steps);
  assert.equal(first?.stewards, false);
  assert.ok(first && steps.indexOf(first.step) > at);
  assert.notEqual(first?.step.quest.evidence.kind, "steward");
  // With only steward steps left, the first of them is shown, marked as waiting on the stewards.
  const rest = all.map((q) => (q.quest.evidence.kind === "steward" ? q : { ...q, done: true }));
  const waiting = nextQuest(rest);
  assert.equal(waiting?.stewards, true);
  assert.equal(waiting?.step, rest[at]);
  // Nothing left, nothing shown.
  assert.equal(nextQuest(all.map((q) => ({ ...q, done: true }))), null);
});

test("the stewards see who waits on them for a call or a visit, and who has nothing else left", () => {
  for (const st of pathway.stages) {
    const all = stageQuests(pathway, st.stage, nothing);
    const own = all.filter((q) => q.quest.evidence.kind === "steward");
    const due = stewardDue(all);
    if (!own.length) {
      // A stage with no call or visit never puts anyone on the stewards' list.
      assert.equal(due, null, st.stage);
      continue;
    }
    // Nothing done: the call or visit is due, with none of the rest done.
    assert.equal(due?.step, own[0], st.stage);
    assert.equal(due?.ready, false);
    assert.equal(due?.done, 0);
    assert.equal(due?.of, all.length - own.length);
    // Everything else done: ready, and it is what the member's own home says waits on the stewards.
    const rest = all.map((q) => (q.quest.evidence.kind === "steward" ? q : { ...q, done: true }));
    const ready = stewardDue(rest);
    assert.equal(ready?.ready, true);
    assert.equal(ready?.done, ready?.of);
    assert.equal(nextQuest(rest)?.stewards, true);
    assert.equal(nextQuest(rest)?.step, ready?.step);
    // Recorded: off the list.
    assert.equal(
      stewardDue(all.map((q) => ({ ...q, done: q.quest.evidence.kind === "steward" }))),
      null,
    );
  }
});

test("a saved profile names what it still lacks to count as an introduction", () => {
  const full = { display_name: "Ana", home_region: "Lavalleja", about: "x".repeat(ABOUT_MIN) };
  assert.deepEqual(profileMissing(full), []);
  assert.deepEqual(profileMissing({ ...full, display_name: "  " }), ["the name you go by"]);
  assert.deepEqual(profileMissing({ ...full, home_region: "" }), ["roughly where you live"]);
  assert.deepEqual(profileMissing({ ...full, about: "" }), ["a few sentences on why you are here"]);
  assert.deepEqual(profileMissing({ ...full, about: " Curious about resilience. " }), [
    `a little more on why you are here (25 of at least ${ABOUT_MIN} characters)`,
  ]);
});

test("a person whose steps are not done cannot apply, and is told which remain", () => {
  const full = enough("correspondent");
  const check = canApply(pathway, {
    stage: "correspondent",
    evidence: { ...full, marks: [] },
    applications: [],
    now,
  });
  assert.equal(check.ok, false);
  assert.ok(!check.ok && check.why === "steps");
  assert.deepEqual(check.why === "steps" ? check.missing.map((m) => m.quest.id) : [], [
    "intro-call",
  ]);
  const none = canApply(pathway, {
    stage: "correspondent",
    evidence: nothing,
    applications: [],
    now,
  });
  assert.ok(!none.ok && none.why === "steps" && none.missing.length === 4);
});

test("with every step done, a correspondent may apply to become a candidate, and a candidate to found", () => {
  assert.deepEqual(
    canApply(pathway, {
      stage: "correspondent",
      evidence: enough("correspondent"),
      applications: [],
      now,
    }),
    { ok: true, to: "candidate" },
  );
  assert.deepEqual(
    canApply(pathway, { stage: "candidate", evidence: enough("candidate"), applications: [], now }),
    { ok: true, to: "founding" },
  );
});

test("no one applies from a stage the portal or the stewards move on", () => {
  for (const stage of ["interested", "founding", "resident", "alumni"])
    assert.deepEqual(
      canApply(pathway, { stage, evidence: enough(stage), applications: [], now }),
      { ok: false, why: "none" },
      stage,
    );
});

test("one open application at a time", () => {
  for (const status of ["pending", "more_info"] as Status[]) {
    const check = canApply(pathway, {
      stage: "correspondent",
      evidence: enough("correspondent"),
      applications: [{ stage: "candidate", status, decided_at: null }],
      now,
    });
    assert.deepEqual(check, { ok: false, why: "open", to: "candidate" });
  }
});

test("after a decline, the same stage waits for the cooling period; a withdrawal does not", () => {
  const at = (applications: PastApplication[]) =>
    canApply(pathway, {
      stage: "correspondent",
      evidence: enough("correspondent"),
      applications,
      now,
    });
  const declined = (d: number): PastApplication => ({
    stage: "candidate",
    status: "declined",
    decided_at: daysAgo(d),
  });
  const cooling = at([declined(1)]);
  assert.ok(!cooling.ok && cooling.why === "cooling");
  assert.equal(
    cooling.why === "cooling" ? cooling.until.getTime() : 0,
    daysAgo(1).getTime() + pathway.cooling_days * 86_400_000,
  );
  assert.ok(!at([declined(pathway.cooling_days - 1)]).ok);
  assert.deepEqual(at([declined(pathway.cooling_days)]), { ok: true, to: "candidate" });
  // The latest decline counts, not the first.
  assert.ok(!at([declined(pathway.cooling_days * 3), declined(2)]).ok);
  assert.deepEqual(at([{ stage: "candidate", status: "withdrawn", decided_at: null }]), {
    ok: true,
    to: "candidate",
  });
  // A decline for another stage does not hold this one back.
  assert.deepEqual(at([{ ...declined(1), stage: "founding" }]), { ok: true, to: "candidate" });
  // Asking for a reconsideration never lengthens the wait: its decline counts from the first.
  assert.deepEqual(
    at([declined(pathway.cooling_days), { ...declined(1), reconsiders: "app_first" }]),
    { ok: true, to: "candidate" },
  );
});

// The state machine ---------------------------------------------------------------------------------

const steward = { applicant: false, decider: true };
const applicant = { applicant: true, decider: false };
const member = { applicant: false, decider: false };

test("the stewards ask, approve or decline; the applicant answers or withdraws", () => {
  assert.deepEqual(nextStatus("pending", "ask", steward), { ok: true, to: "more_info" });
  assert.deepEqual(nextStatus("more_info", "answer", applicant), { ok: true, to: "pending" });
  assert.deepEqual(nextStatus("pending", "approve", steward), { ok: true, to: "approved" });
  assert.deepEqual(nextStatus("more_info", "decline", steward), { ok: true, to: "declined" });
  assert.deepEqual(nextStatus("pending", "withdraw", applicant), { ok: true, to: "withdrawn" });
  assert.deepEqual(nextStatus("more_info", "withdraw", applicant), {
    ok: true,
    to: "withdrawn",
  });
});

test("no one decides their own application, and only the applicant answers or withdraws", () => {
  const both = { applicant: true, decider: true };
  for (const m of ["ask", "approve", "decline"] as Move[]) {
    assert.equal(nextStatus("pending", m, applicant).ok, false, m);
    assert.equal(nextStatus("pending", m, member).ok, false, m);
    assert.deepEqual(nextStatus("pending", m, both), {
      ok: false,
      reason: "No one decides their own application.",
    });
  }
  for (const m of ["answer", "withdraw"] as Move[]) {
    assert.equal(nextStatus("more_info", m, steward).ok, false, m);
    assert.equal(nextStatus("more_info", m, member).ok, false, m);
  }
});

test("a closed application stays closed, and nothing is answered that was not asked", () => {
  const every: Move[] = ["ask", "answer", "approve", "decline", "withdraw"];
  for (const s of ["approved", "declined", "withdrawn"] as Status[])
    for (const m of every) {
      const r = nextStatus(s, m, m === "answer" || m === "withdraw" ? applicant : steward);
      assert.deepEqual(
        r,
        { ok: false, reason: "This application is already closed." },
        `${s} ${m}`,
      );
    }
  assert.equal(nextStatus("pending", "answer", applicant).ok, false);
  assert.equal(nextStatus("more_info", "ask", steward).ok, false);
  // Every status the database allows has a row in the table, and every move lands on a status.
  assert.deepEqual(Object.keys(MOVES).sort(), [...STATUSES].sort());
  for (const moves of Object.values(MOVES))
    for (const to of Object.values(moves)) assert.ok(STATUSES.includes(to as Status));
});

// Parsing at the edge -----------------------------------------------------------------------------

test("a complete application parses, with its numbers as numbers", () => {
  const r = parse({});
  assert.ok(r.success);
  assert.equal(r.data.hours_per_month, 12);
  assert.equal(r.data.charter_accept, true);
  assert.deepEqual(Object.keys(r.data).sort(), [...ANSWER_IDS].sort());
});

test("bad answers are refused, each with words a person can act on", () => {
  const refused = (over: Record<string, unknown>, says: RegExp) => {
    const r = parse(over);
    assert.equal(r.success, false, JSON.stringify(over));
    assert.match(r.error?.issues[0]?.message ?? "", says);
  };
  refused({ charter_accept: undefined }, /Accept the charter/);
  refused({ charter_accept: "yes" }, /Accept the charter/);
  refused({ availability: "maybe" }, /calls and visits/);
  refused({ means: "investor" }, /meet the share/);
  refused({ relocate_window: "tomorrow" }, /could move/);
  refused({ hours_per_month: "lots" }, /number/);
  refused({ hours_per_month: "2.5" }, /whole number/);
  refused({ hours_per_month: "401" }, /400/);
  refused({ taking_part: `   ${"short".padEnd(20)}   ` }, /a few sentences/);
  refused({ skills_note: "Gardens." }, /the work you could do/);
  refused({ anything_else: "x".repeat(2001) }, /at most 2000/);
  refused({ charter_questions: "hello\u0000world" }, /can't be stored/);
  refused({ taking_part: 42 }, /as text/);
  const extra = Answers.safeParse({ ...parse({}).data, stage: "founding" });
  assert.equal(extra.success, false, "a field the form does not have is refused");
  const wealth = Answers.safeParse({ ...parse({}).data, capital_band: "250k_plus" });
  assert.equal(wealth.success, false, "nothing asks what a household owns beyond the share");
});

test("the questions ask only what the lawful criteria need, and every one is worded", () => {
  assert.deepEqual([...ANSWER_IDS].sort(), [
    "anything_else",
    "availability",
    "charter_accept",
    "charter_questions",
    "hours_per_month",
    "means",
    "relocate_window",
    "skills_note",
    "taking_part",
  ]);
  assert.deepEqual(pathway.questions.map((q) => q.id).sort(), [...ANSWER_IDS].sort());
});

test("an acceptance gives a place in the founding group, never membership of the co-operative", () => {
  assert.equal(acceptance("candidate"), "accepted as a candidate");
  assert.equal(
    acceptance("founding"),
    "accepted into the founding circle, and recommended for membership when the co-operative is formed",
  );
  for (const stage of STAGE_IDS)
    assert.doesNotMatch(acceptance(stage), /member of the co-operative/);
});

test("a decline may be reconsidered once, by asking while its cooling period lasts", () => {
  const declined = (days: number, reconsiders: string | null = null) => ({
    status: "declined" as Status,
    decided_at: daysAgo(days),
    reconsiders,
  });
  const ok = canReconsider(pathway, declined(1), false, now);
  assert.ok(ok.ok);
  assert.equal(
    ok.ok && ok.until.getTime(),
    daysAgo(1).getTime() + pathway.cooling_days * 86_400_000,
    "until the decline's own cooling period ends",
  );
  assert.deepEqual(canReconsider(pathway, declined(1), true, now), { ok: false, why: "once" });
  assert.deepEqual(
    canReconsider(pathway, declined(1, "app_first"), false, now),
    { ok: false, why: "once" },
    "a declined reconsidering is final",
  );
  assert.deepEqual(canReconsider(pathway, declined(pathway.cooling_days), false, now), {
    ok: false,
    why: "passed",
  });
  assert.ok(canReconsider(pathway, declined(pathway.cooling_days - 1), false, now).ok);
  for (const status of STATUSES.filter((x) => x !== "declined"))
    assert.deepEqual(
      canReconsider(pathway, { status, decided_at: daysAgo(1), reconsiders: null }, false, now),
      { ok: false, why: "status" },
    );
});

test("a decision names a written criterion and a note; a decline never rests on the person's own request", () => {
  assert.ok(
    Decision.safeParse({ move: "approve", criterion: "participation", note: "Steps done." })
      .success,
  );
  assert.equal(Decision.safeParse({ move: "approve", note: "Steps done." }).success, false);
  assert.equal(
    Decision.safeParse({ move: "approve", criterion: "fit", note: "Good fit." }).success,
    false,
  );
  assert.equal(Decision.safeParse({ move: "ask", note: "Why?" }).success, false);
  assert.ok(Decision.safeParse({ move: "ask", note: "When could you visit next?" }).success);
  assert.equal(
    Decision.safeParse({ move: "decline", criterion: "request", note: "Asked us to." }).success,
    false,
  );
  assert.equal(
    Decision.safeParse({ move: "decline", criterion: "means", note: "No." }).success,
    false,
    "the applicant reads the reason, so it is more than a word",
  );
  assert.equal(Decision.safeParse({ move: "promote", note: "Yes please." }).success, false);
});

// The database agrees with the code ------------------------------------------------------------------

const listed = (column: string) =>
  [
    ...(
      new RegExp(`${column}\\s+text[^,]*?check \\(${column} in \\(([^)]*)\\)`, "s").exec(
        migration,
      )?.[1] ?? ""
    ).matchAll(/'([a-z_]+)'/g),
  ]
    .map((m) => m[1])
    .sort();

test("the database accepts exactly the statuses, stages and criteria the code knows", () => {
  assert.deepEqual(listed("status"), [...STATUSES].sort());
  assert.deepEqual(listed("criterion"), [...CRITERION_IDS].sort());
  assert.deepEqual(listed("stage"), [...STAGE_IDS].sort());
  assert.deepEqual(listed("from_stage"), [...STAGE_IDS].sort());
});
