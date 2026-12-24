/**
 * The selective path: the published steps ("quests") each stage asks of everyone before they can
 * apply for the next, the questions an application asks, and the life of an application. Pure and
 * free of I/O: data/pathway.json is parsed here by the site and by scripts/check-data.ts alike, and
 * every function takes what it needs as arguments, so the tests can hold it to its word.
 *
 * Admission rests on the same written criteria for everyone (CRITERIA), the conditions that follow
 * from what the village is for (law-fair-housing in data/decisions/legal.json): nothing here scores,
 * ranks or compares people, and nothing asks what anyone believes or what they own beyond the share.
 */
import { z } from "zod";
import {
  CRITERION_IDS,
  type Criterion,
  RELOCATE,
  STAGE_IDS,
  type Stage,
  stageOf,
} from "./stages.ts";

const CriterionId = z.enum(CRITERION_IDS as [Criterion, ...Criterion[]]);
const StageId = z.enum(STAGE_IDS as [Stage, ...Stage[]]);
const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "an id is lowercase letters, digits and -");
const prose = z.string().trim().min(1, "must not be empty");

/** Control characters other than tab, newline and carriage return. */
const controlChar = (c: string) => {
  const n = c.charCodeAt(0);
  return (n < 32 && n !== 9 && n !== 10 && n !== 13) || n === 127;
};

/** Free text from a form: trimmed, bounded, and storable. */
const said = (label: string, min: number, max: number, short: string) =>
  z
    .string(`${label}: please write it as text.`)
    .trim()
    .min(min, short)
    .max(max, `${label} can be at most ${max} characters.`)
    .refine((s) => ![...s].some(controlChar), `${label} has characters that can't be stored.`);

// Answers ------------------------------------------------------------------------------------------

export const AVAILABILITY = {
  yes: "Yes",
  some: "Some of them",
  not_yet: "Not yet",
} as const;

/** How a household would meet the share at cost: paying it, or the mutual aid work valued into it. */
export const MEANS = {
  pay: "We could pay it",
  work: "We would pay it with mutual aid work",
  mix: "Partly paid, partly in mutual aid work",
  unsure: "Not sure yet",
} as const;

const keysOf = <T extends Record<string, string>>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

/**
 * What an application asks, parsed at the edge: a form that does not match is refused whole, with
 * the first problem in words. data/pathway.json words each question; this says what it accepts.
 * Only what the criteria need: no question asks for wealth beyond the share, or tests a belief.
 */
export const Answers = z.strictObject({
  charter_accept: z.literal(true, {
    error: "Accept the charter's rules as the basis for founding, or apply once you can.",
  }),
  charter_questions: said("Your questions about the charter", 0, 2000, ""),
  hours_per_month: z.coerce
    .number("Hours a month must be a number.")
    .int("Hours a month must be a whole number.")
    .min(0, "Hours can't be negative.")
    .max(400, "At most 400 hours a month."),
  availability: z.enum(keysOf(AVAILABILITY), "Say whether you could join calls and visits."),
  taking_part: said(
    "What you have done so far",
    40,
    2000,
    "Say a little more about what you have done and could take on: a few sentences.",
  ),
  skills_note: said(
    "The work you could do",
    20,
    2000,
    "Say a little more about the work you could do or would learn.",
  ),
  means: z.enum(keysOf(MEANS), "Say how your household would meet the share."),
  relocate_window: z.enum(keysOf(RELOCATE), "Say when your household could move."),
  anything_else: said("Anything else", 0, 2000, ""),
});
export type Answers = z.infer<typeof Answers>;
export type AnswerId = keyof Answers;
export const ANSWER_IDS = Object.keys(Answers.shape) as AnswerId[];

/** The form's fields as the parser expects them. A checkbox is "on" when ticked. */
export function answersFrom(get: (name: string) => unknown): Record<AnswerId, unknown> {
  const out = {} as Record<AnswerId, unknown>;
  for (const id of ANSWER_IDS) out[id] = get(id) ?? "";
  out.charter_accept = get("charter_accept") === "on";
  return out;
}

/** An application as stored: the answers, and the skills the applicant had rated when they sent it. */
export const StoredAnswers = Answers.extend({
  skills: z.array(z.strictObject({ id: z.string(), level: z.number().int().min(1).max(3) })),
});
export type StoredAnswers = z.infer<typeof StoredAnswers>;

// The published steps ------------------------------------------------------------------------------

/** How the portal knows a step is done: every kind is read from the member's own records. */
const Evidence = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("profile") }),
  z.strictObject({ kind: z.literal("signed"), doc: slug }),
  z.strictObject({ kind: z.literal("skills"), at_least: z.number().int().min(1) }),
  z.strictObject({ kind: z.literal("phase0"), at_least: z.number().int().min(1) }),
  z.strictObject({ kind: z.literal("key") }),
  z.strictObject({ kind: z.literal("steward"), mark: slug }),
]);
export type QuestEvidence = z.infer<typeof Evidence>;

const Quest = z.strictObject({
  id: slug,
  title: prose,
  why: prose,
  how: prose,
  evidence: Evidence,
  criteria: z.array(CriterionId).min(1, "names the written criteria it bears on"),
});
export type Quest = z.infer<typeof Quest>;

/** automatic: the portal moves the person on; application: they apply; stewards: stewards move. */
export const ADVANCE = ["automatic", "application", "stewards"] as const;

const Step = z.strictObject({
  stage: StageId,
  next: StageId,
  advance: z.enum(ADVANCE),
  summary: prose,
  quests: z.array(Quest),
});
export type Step = z.infer<typeof Step>;

const Question = z.strictObject({
  id: z.enum(ANSWER_IDS as [AnswerId, ...AnswerId[]]),
  criterion: CriterionId.nullable(),
  label: prose,
  hint: prose,
});
export type Question = z.infer<typeof Question>;

const Cited = z.strictObject({ text: prose, sources: z.array(z.string()).min(1) });

const CITE = /\[@([a-z0-9][a-z0-9_-]*)\]/g;

export const PathwayFile = z
  .strictObject({
    kind: z.literal("design"),
    note: prose,
    fairness: Cited,
    who_decides: Cited,
    never: Cited,
    accommodation: Cited,
    cooling_days: z.number().int().min(1).max(3650),
    cooling_why: prose,
    stages: z.array(Step).min(1),
    questions: z.array(Question),
  })
  .superRefine((p, ctx) => {
    const issue = (message: string, path: PropertyKey[]) =>
      ctx.addIssue({ code: "custom", message, path });
    // The stages read in the path's order from the first, each moving to the one after it, and a
    // person leaves the path (alumni) only by the stewards' hand.
    p.stages.forEach((s, i) => {
      if (s.stage !== STAGE_IDS[i])
        issue(`expected ${STAGE_IDS[i]} here: the stages follow the path in order`, [
          "stages",
          i,
          "stage",
        ]);
      if (s.next !== STAGE_IDS[i + 1] || s.next === "alumni")
        issue(`${s.stage} must lead to the stage after it`, ["stages", i, "next"]);
      if (s.advance !== "stewards" && s.quests.length === 0)
        issue(`${s.advance} needs at least one step to complete`, ["stages", i, "quests"]);
    });
    // Quest ids and steward marks are stored, so each names one thing only.
    const ids = new Set<string>();
    const marks = new Set<string>();
    p.stages.forEach((s, i) => {
      s.quests.forEach((q, j) => {
        const at = ["stages", i, "quests", j];
        if (ids.has(q.id)) issue(`quest id ${q.id} is used twice`, [...at, "id"]);
        ids.add(q.id);
        if (q.evidence.kind === "steward") {
          if (marks.has(q.evidence.mark))
            issue(`steward mark ${q.evidence.mark} is used twice`, [...at, "evidence"]);
          marks.add(q.evidence.mark);
        }
        const counted = q.evidence.kind === "skills" || q.evidence.kind === "phase0";
        if (counted !== q.title.includes("{n}"))
          issue(
            counted
              ? "a counted step says {n} in its title, so the number is typed once"
              : "only a counted step may say {n}",
            [...at, "title"],
          );
      });
    });
    // Every answer the form takes is worded once.
    const asked = p.questions.map((q) => q.id);
    for (const id of ANSWER_IDS)
      if (asked.filter((a) => a === id).length !== 1)
        issue(`question ${id} must be worded exactly once`, ["questions"]);
    // A cited text lists exactly the sources it cites.
    for (const key of ["fairness", "who_decides", "never", "accommodation"] as const) {
      const cited = [...new Set([...p[key].text.matchAll(CITE)].map((m) => m[1] as string))];
      const listed = p[key].sources;
      if (cited.sort().join() !== [...new Set(listed)].sort().join())
        issue("cites exactly the sources it lists", [key]);
    }
  });
export type Pathway = z.infer<typeof PathwayFile>;

/** Parses data/pathway.json, or throws naming every problem. */
export function parsePathway(raw: unknown): Pathway {
  const r = PathwayFile.safeParse(raw);
  if (r.success) return r.data;
  throw new Error(
    `data/pathway.json: ${r.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`,
  );
}

export const stepOf = (p: Pathway, stage: string): Step | undefined =>
  p.stages.find((s) => s.stage === stage);

/** Each document a step of the path asks members to sign: the stage of that step, and the next. */
export function signingSteps(p: Pathway): Map<string, { stage: string; next: string }> {
  const out = new Map<string, { stage: string; next: string }>();
  for (const step of p.stages)
    for (const q of step.quests)
      if (q.evidence.kind === "signed")
        out.set(q.evidence.doc, { stage: step.stage, next: step.next });
  return out;
}

/** A step's title with its number written in. */
export function questTitle(q: Quest): string {
  const e = q.evidence;
  return e.kind === "skills" || e.kind === "phase0"
    ? q.title.replace("{n}", String(e.at_least))
    : q.title;
}

/** Where in the portal a step is done, or null for a step a steward records. */
export function questHref(e: QuestEvidence): string | null {
  switch (e.kind) {
    case "profile":
      return "/members/profile";
    case "signed":
      return `/members/agreements/${e.doc}`;
    case "skills":
      return "/members/skills";
    case "phase0":
      return "/members/phase-0";
    case "key":
      return "/members/keys";
    case "steward":
      return null;
  }
}

/** Every steward-recorded step, for the stewards' page. */
export const stewardMarks = (p: Pathway) =>
  p.stages.flatMap((s) =>
    s.quests.flatMap((q) =>
      q.evidence.kind === "steward" ? [{ mark: q.evidence.mark, title: questTitle(q) }] : [],
    ),
  );

// Where a person stands -----------------------------------------------------------------------------

/** What the portal knows of a member, read from their own records. */
export interface Evidence {
  profile: boolean;
  /** Ids of documents signed and not withdrawn, any version. */
  signed: readonly string[];
  /** Skills self-assessed, at any level: learning counts. */
  skills: number;
  /** Phase 0 checklist items ticked. */
  phase0: number;
  /** Bitcoin keys proven and not revoked. */
  keys: number;
  /** Steps a steward has recorded. */
  marks: readonly string[];
}

export interface QuestState {
  quest: Quest;
  title: string;
  done: boolean;
  /** How far along, for a counted step ("2 of 3"); 0 or 1 otherwise. */
  have: number;
  need: number;
}

export function questState(quest: Quest, e: Evidence): QuestState {
  const ev = quest.evidence;
  const flag = (yes: boolean) => ({ have: yes ? 1 : 0, need: 1 });
  const counts =
    ev.kind === "profile"
      ? flag(e.profile)
      : ev.kind === "signed"
        ? flag(e.signed.includes(ev.doc))
        : ev.kind === "skills"
          ? { have: e.skills, need: ev.at_least }
          : ev.kind === "phase0"
            ? { have: e.phase0, need: ev.at_least }
            : ev.kind === "key"
              ? flag(e.keys > 0)
              : flag(e.marks.includes(ev.mark));
  return { quest, title: questTitle(quest), done: counts.have >= counts.need, ...counts };
}

/** The steps of a stage, each with whether it is done. Empty for a stage with none. */
export const stageQuests = (p: Pathway, stage: string, e: Evidence): QuestState[] =>
  (stepOf(p, stage)?.quests ?? []).map((q) => questState(q, e));

/**
 * The step to put first: the first not done that the member can do on a page, else the first not
 * done at all, which then waits on the stewards (a call, a visit). Leading with a step only a
 * steward ticks showed a member no button and hid what they could do that day.
 */
export function nextQuest(
  steps: readonly QuestState[],
): { step: QuestState; stewards: boolean } | null {
  const missing = steps.filter((q) => !q.done);
  const doable = missing.find((q) => questHref(q.quest.evidence) !== null);
  if (doable) return { step: doable, stewards: false };
  return missing[0] ? { step: missing[0], stewards: true } : null;
}

/** How long "why you are here" must be before a profile counts as an introduction. */
/**
 * The step a steward records (a call, a visit) that a member's own stage still asks of them, with
 * how many of the stage's other steps they have done. `ready` when those are all done: then only
 * the stewards stand between them and applying, and their home tells them so.
 */
export function stewardDue(
  steps: readonly QuestState[],
): { step: QuestState; ready: boolean; done: number; of: number } | null {
  const step = steps.find((q) => !q.done && q.quest.evidence.kind === "steward");
  if (!step) return null;
  const others = steps.filter((q) => q.quest.evidence.kind !== "steward");
  const done = others.filter((q) => q.done).length;
  return { step, ready: done === others.length, done, of: others.length };
}

export const ABOUT_MIN = 40;

/** What a profile still needs to count as an introduction, in words for the member; empty when it counts. */
export function profileMissing(m: {
  display_name: string;
  home_region: string;
  about: string;
}): string[] {
  const missing: string[] = [];
  if (m.display_name.trim() === "") missing.push("the name you go by");
  if (m.home_region.trim() === "") missing.push("roughly where you live");
  const about = m.about.trim().length;
  if (about < ABOUT_MIN)
    missing.push(
      about === 0
        ? "a few sentences on why you are here"
        : `a little more on why you are here (${about} of at least ${ABOUT_MIN} characters)`,
    );
  return missing;
}

// Applications -------------------------------------------------------------------------------------

export const STATUSES = ["pending", "more_info", "approved", "declined", "withdrawn"] as const;
export type Status = (typeof STATUSES)[number];
export const isOpen = (s: Status) => s === "pending" || s === "more_info";

/** Who moved a member, in words: a move the portal makes itself is stored as "system". */
export const mover = (by: string | null | undefined) =>
  !by || by === "system" ? "the portal, on its own" : by;

/** "a candidate", "a founding member": a person at a stage. */
export const asStage = (stage: string) => `a ${stageOf(stage).label.toLowerCase()}`;
/** "become a candidate", "be a founding member": what an application to a stage asks for. */
export const applyFor = (to: string) =>
  to === "founding" ? `be ${asStage(to)}` : `become ${asStage(to)}`;

/**
 * What an accepted application gives, in words. Before the co-operative exists the stewards accept
 * people into the founding group only: membership of the co-operative is its elected board's to
 * decide once it is formed (law-fair-housing), so nothing here says anyone is admitted to it.
 */
export const acceptance = (to: string) =>
  to === "founding"
    ? "accepted into the founding circle, and recommended for membership when the co-operative is formed"
    : `accepted as ${asStage(to)}`;

/** What each status reads as, to the applicant and to the stewards. */
export const STATUS_LABEL: Record<Status, string> = {
  pending: "With the stewards",
  more_info: "The stewards asked for more",
  approved: "Accepted",
  declined: "Declined",
  withdrawn: "Withdrawn",
};

export type Move = "ask" | "answer" | "approve" | "decline" | "withdraw";

/**
 * The state machine. The stewards ask, accept ("approve") or decline; the applicant answers or
 * withdraws. Accepted, declined and withdrawn are final: a new application starts afresh, and asking
 * for a decline to be reconsidered is a new application too (canReconsider).
 */
export const MOVES: Record<Status, Partial<Record<Move, Status>>> = {
  pending: { ask: "more_info", approve: "approved", decline: "declined", withdraw: "withdrawn" },
  more_info: {
    answer: "pending",
    approve: "approved",
    decline: "declined",
    withdraw: "withdrawn",
  },
  approved: {},
  declined: {},
  withdrawn: {},
};
const DECIDERS: readonly Move[] = ["ask", "approve", "decline"];

export type Outcome = { ok: true; to: Status } | { ok: false; reason: string };

/** Where a move takes an application, or why it cannot be made by this person now. */
export function nextStatus(
  status: Status,
  move: Move,
  who: { applicant: boolean; decider: boolean },
): Outcome {
  if (DECIDERS.includes(move)) {
    if (who.applicant) return { ok: false, reason: "No one decides their own application." };
    if (!who.decider) return { ok: false, reason: "Only the stewards decide applications." };
  } else if (!who.applicant) {
    return { ok: false, reason: "Only the person who applied can do that." };
  }
  const to = MOVES[status][move];
  if (to) return { ok: true, to };
  if (!isOpen(status)) return { ok: false, reason: "This application is already closed." };
  return {
    ok: false,
    reason:
      move === "answer"
        ? "The stewards have not asked anything to answer."
        : "The stewards are waiting for an answer to their question.",
  };
}

/** A decision as a steward sends it, parsed at the edge. */
export const Decision = z.discriminatedUnion("move", [
  z.strictObject({
    move: z.literal("approve"),
    criterion: z.enum(CRITERION_IDS as [Criterion, ...Criterion[]], {
      error: "Name the written criterion this rests on.",
    }),
    note: said("The note", 3, 2000, "Say briefly why, for the record."),
  }),
  z.strictObject({
    move: z.literal("ask"),
    note: said("The question", 10, 2000, "Write the question you want answered."),
  }),
  z.strictObject({
    move: z.literal("decline"),
    // A decline rests on a criterion the applicant can work on, never on their own request.
    criterion: z.enum(CRITERION_IDS.filter((c) => c !== "request") as [Criterion, ...Criterion[]], {
      error: "Name the written criterion this rests on.",
    }),
    note: said("The reason", 10, 2000, "Give the reason the applicant will read."),
  }),
]);
export type Decision = z.infer<typeof Decision>;

export interface PastApplication {
  stage: string;
  status: Status;
  decided_at: Date | null;
  /** Set when it asked the stewards to reconsider a decline: its own decline adds no wait. */
  reconsiders?: string | null;
}

export type ApplyCheck =
  | { ok: true; to: Stage }
  /** This stage does not move on by application (the portal or the stewards move it). */
  | { ok: false; why: "none" }
  | { ok: false; why: "open"; to: Stage }
  | { ok: false; why: "steps"; to: Stage; missing: QuestState[] }
  | { ok: false; why: "cooling"; to: Stage; until: Date };

/** When a declined application's cooling period ends. */
export const coolingEnds = (p: Pathway, decidedAt: Date) =>
  new Date(decidedAt.getTime() + p.cooling_days * 86_400_000);

export type ReconsiderCheck =
  | { ok: true; until: Date }
  /** status: only a decline can be reconsidered; once: it has been, or is itself a reconsidering;
   * passed: the cooling period is over, so applying again is the way. */
  | { ok: false; why: "status" | "once" | "passed" };

/**
 * Whether the applicant may ask the stewards to look again at a decline: once for each decline, and
 * only while its cooling period lasts. A decline of a reconsidering is final until the period ends.
 */
export function canReconsider(
  p: Pathway,
  app: { status: Status; decided_at: Date | null; reconsiders: string | null },
  askedBefore: boolean,
  now: Date,
): ReconsiderCheck {
  if (app.status !== "declined" || !app.decided_at) return { ok: false, why: "status" };
  if (app.reconsiders !== null || askedBefore) return { ok: false, why: "once" };
  const until = coolingEnds(p, app.decided_at);
  return now < until ? { ok: true, until } : { ok: false, why: "passed" };
}

/**
 * Whether a person may apply now, and for what: only for the stage after their own, only when its
 * steps are done, never beside an open application, and not again for the same stage until the
 * cooling period after a decline has passed.
 */
export function canApply(
  p: Pathway,
  at: { stage: string; evidence: Evidence; applications: readonly PastApplication[]; now: Date },
): ApplyCheck {
  const step = stepOf(p, at.stage);
  if (step?.advance !== "application") return { ok: false, why: "none" };
  const to = step.next;
  if (at.applications.some((a) => isOpen(a.status))) return { ok: false, why: "open", to };
  const missing = stageQuests(p, at.stage, at.evidence).filter((q) => !q.done);
  if (missing.length) return { ok: false, why: "steps", to, missing };
  // A reconsidering that is declined too waits only as long as the decline it asked about.
  const declined = at.applications
    .filter((a) => a.stage === to && a.status === "declined" && a.decided_at && !a.reconsiders)
    .map((a) => coolingEnds(p, a.decided_at as Date))
    .sort((a, b) => b.getTime() - a.getTime())[0];
  if (declined && at.now < declined) return { ok: false, why: "cooling", to, until: declined };
  return { ok: true, to };
}
