/**
 * Decisions by consent, as the charter makes them (section 4, and section 15 for amendments): who
 * decides, what a proposal holds, how a response is read, when a round passes, what may follow a
 * round that did not, and how each is said in words. Pure and free of server imports, so the
 * portal's forms, the public pages and the tests share it; the database side is
 * site/server/consent.ts.
 *
 * A proposal passes by consent when no one on the roll has a reasoned objection: an objection says
 * how the proposal would harm the village's purpose. The portal reads an objection with a reason as
 * reasoned and never judges it; the circle answers it with a revised proposal. When consent cannot
 * be reached after two rounds, a vote of 75 percent of the roll decides (section 4.3).
 */
import { z } from "zod";
import { readTerms, termsHash } from "./terms.ts";
import { numberWord } from "./text.ts";

/** Members on these stages when a round opens are its roll: the founding circle, then residents. */
export const ROLL_STAGES = ["founding", "resident"] as const;

export const KINDS = ["decision", "amendment", "vote"] as const;
export type Kind = (typeof KINDS)[number];

/** What a member on the roll may answer, by the kind of round. */
export const RESPONSES = {
  decision: ["consent", "object"],
  amendment: ["consent", "object"],
  vote: ["yes", "no"],
} as const satisfies Record<Kind, readonly string[]>;
export type Response = "consent" | "object" | "yes" | "no";

/** How long a round runs, in whole days. An amendment is open for comment 30 days (section 15). */
export const WINDOW_DAYS = {
  decision: { min: 3, default: 7, max: 60 },
  amendment: { min: 30, default: 30, max: 90 },
  vote: { min: 3, default: 7, max: 30 },
} as const satisfies Record<Kind, { min: number; default: number; max: number }>;

/** The share of the whole roll a round needs, in percent, where the charter sets one. */
export const SHARE = { amendment: 75, protected: 90, vote: 75 } as const;

/** Limits on what a proposal and an objection hold, in characters. */
export const LIMITS = {
  title: { min: 5, max: 120 },
  body: { min: 20, max: 20_000 },
  reasons: { min: 20, max: 5_000 },
  objection: { min: 20, max: 2_000 },
  terms: { max: 5_000 },
} as const;

/** How many rounds one member may have open at once. */
export const OPEN_PER_MEMBER = 3;

export const OUTCOMES = ["adopted", "objected", "too-few", "rejected", "withdrawn"] as const;
export type Outcome = (typeof OUTCOMES)[number];

export const KIND_LABEL: Record<Kind, string> = {
  decision: "Decision",
  amendment: "Charter amendment",
  vote: `Vote of ${SHARE.vote} percent`,
};

/** An outcome in a few words, for a list of rounds. */
export const OUTCOME_SHORT: Record<Outcome, string> = {
  adopted: "adopted",
  objected: "objected",
  "too-few": "too few answered",
  rejected: "the vote fell short",
  withdrawn: "withdrawn",
};

export const OUTCOME_LABEL: Record<Outcome, string> = {
  adopted: "Adopted",
  objected: "Not adopted: objected",
  "too-few": "Not adopted: too few answered",
  rejected: "Not adopted: the vote fell short",
  withdrawn: "Withdrawn",
};

/** A round as the rules read it. */
export interface RoundRules {
  kind: Kind;
  /** An amendment to the purpose (section 1), leaving (section 8) or due process (section 9). */
  protected: boolean;
}

/** The count a round closes with, as stored, published and shown. */
export interface Tally {
  outcome: Exclude<Outcome, "withdrawn">;
  roll: number;
  answered: number;
  consents: number;
  objections: number;
  yes: number;
  no: number;
  /** How many of the roll the round needed: answers for a decision, consents or yes otherwise. */
  needed: number;
}

/** The fewest of the roll a round needs, by its rule. */
export function needed(r: RoundRules, roll: number): number {
  if (r.kind === "decision") return Math.floor(roll / 2) + 1;
  const share = r.kind === "vote" ? SHARE.vote : r.protected ? SHARE.protected : SHARE.amendment;
  return Math.ceil((roll * share) / 100);
}

/**
 * Counts a round at its close. Only answers from its roll are given here (the database takes no
 * others). A decision passes when no objection stands and more than half the roll answered; an
 * amendment when no objection stands and 75 percent of the roll consented, or 90 for sections 1, 8
 * and 9; a vote when 75 percent of the roll said yes. Shares are of the whole roll, never of those
 * who answered, so silence never carries a round.
 */
export function tally(r: RoundRules, roll: number, answers: readonly Response[]): Tally {
  const n = (x: Response) => answers.filter((a) => a === x).length;
  const t = {
    roll,
    answered: answers.length,
    consents: n("consent"),
    objections: n("object"),
    yes: n("yes"),
    no: n("no"),
    needed: needed(r, roll),
  };
  if (r.kind === "vote")
    return { ...t, outcome: t.yes >= t.needed && roll > 0 ? "adopted" : "rejected" };
  if (t.objections > 0) return { ...t, outcome: "objected" };
  const enough = r.kind === "decision" ? t.answered >= t.needed : t.consents >= t.needed;
  return { ...t, outcome: enough && roll > 0 ? "adopted" : "too-few" };
}

/** The rule a round is counted by, in a sentence, with the numbers for its roll. */
export function ruleWords(r: RoundRules, roll: number): string {
  const need = needed(r, roll);
  if (r.kind === "decision")
    return `It is adopted when no one on the roll objects and more than half the roll answers: ${need} of ${roll}. Silence is not consent.`;
  if (r.kind === "vote")
    return `It is adopted when ${SHARE.vote} percent of the whole roll votes yes: ${need} of ${roll}, however many vote.`;
  return `It is adopted when no one on the roll objects and ${r.protected ? SHARE.protected : SHARE.amendment} percent of the whole roll consents: ${need} of ${roll}.${r.protected ? " Where the body that holds the land is separate, it must consent too, outside the portal." : ""}`;
}

/** What a closed round came to, in a sentence. */
export function outcomeWords(r: RoundRules, t: Tally): string {
  const of = `${t.answered} of the ${t.roll} ${t.roll === 1 ? "member" : "members"} on the roll answered`;
  switch (t.outcome) {
    case "adopted":
      return r.kind === "vote"
        ? `Adopted by vote: ${t.yes} of ${t.roll} said yes, and ${t.needed} were needed.`
        : `Adopted by consent: ${of}, ${t.consents} consented and no one objected.`;
    case "objected":
      return `Not adopted: ${of}, and ${t.objections === 1 ? "one member objected" : `${numberWord(t.objections)} members objected`}. A revised proposal can answer the ${t.objections === 1 ? "objection" : "objections"}.`;
    case "too-few":
      return r.kind === "decision"
        ? `Not adopted: no one objected, but only ${of}, and more than half the roll (${t.needed}) must answer.`
        : `Not adopted: no one objected, but ${t.consents} of ${t.roll} consented, and ${t.needed} were needed.`;
    case "rejected":
      return `Not adopted: ${t.yes} of ${t.roll} said yes, and ${SHARE.vote} percent of the roll (${t.needed}) was needed.`;
  }
}

/** A closed round in a chain, oldest first, as the follow rules read it. */
export interface ChainRound {
  kind: Kind;
  outcome: Outcome | null;
}

/**
 * Whether a round of `kind` may follow the chain whose last round is `chain.at(-1)`: only once that
 * round is closed and was not adopted. A revised proposal keeps the chain's kind. A vote may follow
 * a decision once two of the chain's decision rounds closed objected: consent could not be reached
 * after two rounds (section 4.3). An amendment has no vote: it needs consent (section 15).
 */
export function mayFollow(
  kind: Kind,
  chain: readonly ChainRound[],
): { ok: true } | { ok: false; message: string } {
  const last = chain.at(-1);
  if (!last) return { ok: false, message: "That round does not exist." };
  if (last.outcome === null)
    return {
      ok: false,
      message: "That round is still open: a revised proposal follows its close.",
    };
  if (last.outcome === "adopted")
    return { ok: false, message: "That proposal was adopted, so nothing follows it." };
  if (last.kind === "vote")
    return { ok: false, message: "A vote ends its chain: a new proposal starts a new one." };
  if (kind === "vote") {
    if (last.kind !== "decision")
      return { ok: false, message: "Only a decision goes to a vote; an amendment needs consent." };
    if (chain.filter((r) => r.kind === "decision" && r.outcome === "objected").length < 2)
      return {
        ok: false,
        message:
          "A vote decides only after two rounds on this proposal closed objected: bring a revised proposal first.",
      };
    return { ok: true };
  }
  if (kind !== last.kind)
    return { ok: false, message: "A revised proposal keeps its kind: a decision or an amendment." };
  return { ok: true };
}

/** Whether a vote may follow the chain now. */
export const voteOpen = (chain: readonly ChainRound[]) => mayFollow("vote", chain).ok;

const line = (label: string, l: { min: number; max: number }) =>
  z
    .string()
    .trim()
    .min(l.min, `${label} needs at least ${l.min} characters.`)
    .max(l.max, `${label} is at most ${l.max.toLocaleString("en-US")} characters.`);

/** Text as it is stored and hashed: Unix line ends, no trailing spaces, at most one blank line. */
export const tidy = (s: string) =>
  s
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** A proposal from the portal's form, parsed at the edge. */
export const proposalForm = z
  .object({
    kind: z.enum(KINDS, "Choose a decision, an amendment or a vote."),
    title: line("The title", LIMITS.title).refine((s) => !/\n/.test(s), "The title is one line."),
    body: line("The proposal", LIMITS.body),
    reasons: line("The reasons", LIMITS.reasons),
    protected: z.boolean(),
    days: z.coerce
      .number("The number of days is a whole number.")
      .int("The number of days is a whole number."),
    follows: z.number().int().positive().nullable(),
    terms: z
      .string()
      .max(
        LIMITS.terms.max,
        `The spend terms are at most ${LIMITS.terms.max.toLocaleString("en-US")} characters.`,
      ),
  })
  .transform((v, check) => {
    const w = WINDOW_DAYS[v.kind];
    if (v.days < w.min || v.days > w.max) {
      check.addIssue({
        code: "custom",
        message:
          v.kind === "amendment"
            ? `An amendment is open for comment at least ${w.min} days (charter section 15), and at most ${w.max}.`
            : `A round runs from ${w.min} to ${w.max} days.`,
      });
      return z.NEVER;
    }
    if (v.protected && v.kind !== "amendment") {
      check.addIssue({ code: "custom", message: "Only an amendment changes a protected section." });
      return z.NEVER;
    }
    if (v.kind === "vote" && v.follows === null) {
      check.addIssue({
        code: "custom",
        message: "A vote follows a proposal that two rounds could not reach consent on.",
      });
      return z.NEVER;
    }
    let terms: string | null = null;
    if (v.terms.trim()) {
      if (v.kind === "amendment") {
        check.addIssue({
          code: "custom",
          message: "An amendment moves no money: spend terms go on a decision.",
        });
        return z.NEVER;
      }
      const t = readTerms(v.terms);
      if (!t.ok) {
        check.addIssue({ code: "custom", message: `The spend terms: ${t.error}` });
        return z.NEVER;
      }
      terms = t.text;
    }
    return { ...v, body: tidy(v.body), reasons: tidy(v.reasons), terms };
  });
export type Proposal = z.output<typeof proposalForm>;

/** Reads the proposal form's fields. */
export function parseProposal(
  form: Pick<FormData, "get">,
): { ok: true; proposal: Proposal } | { ok: false; message: string } {
  const follows = String(form.get("follows") ?? "").trim();
  const parsed = proposalForm.safeParse({
    kind: String(form.get("kind") ?? ""),
    title: String(form.get("title") ?? ""),
    body: String(form.get("body") ?? ""),
    reasons: String(form.get("reasons") ?? ""),
    protected: form.get("protected") === "on",
    days: String(form.get("days") ?? ""),
    follows: /^\d+$/.test(follows) ? Number(follows) : null,
    terms: String(form.get("terms") ?? ""),
  });
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  return { ok: true, proposal: parsed.data };
}

/**
 * A response from the portal's form, for a round of `kind`. An objection carries its reason: how
 * the proposal would harm the village's purpose. Consent and a vote carry none.
 */
export function parseResponse(
  kind: Kind,
  form: Pick<FormData, "get">,
): { ok: true; response: Response; reason: string | null } | { ok: false; message: string } {
  const response = String(form.get("response") ?? "");
  if (!(RESPONSES[kind] as readonly string[]).includes(response))
    return {
      ok: false,
      message: kind === "vote" ? "Choose yes or no." : "Choose to consent or to object.",
    };
  if (response !== "object") return { ok: true, response: response as Response, reason: null };
  const reason = tidy(String(form.get("reason") ?? ""));
  if (reason.length < LIMITS.objection.min)
    return {
      ok: false,
      message: `An objection says how the proposal would harm the village's purpose, in at least ${LIMITS.objection.min} characters.`,
    };
  if (reason.length > LIMITS.objection.max)
    return {
      ok: false,
      message: `An objection is at most ${LIMITS.objection.max.toLocaleString("en-US")} characters.`,
    };
  return { ok: true, response: "object", reason };
}

/**
 * What a proposal's hash covers: the canonical JSON of this object is hashed with SHA-256. Spend
 * terms enter by their own hash, the one the checker shows, so the public record can name it while
 * the terms, with their addresses, stay in the portal.
 */
export const proposalRecord = (round: number, p: Omit<Proposal, "days">) => ({
  body: p.body,
  follows: p.follows,
  kind: p.kind,
  protected: p.protected,
  reasons: p.reasons,
  round,
  terms_sha256: p.terms === null ? null : termsHash(p.terms),
  title: p.title,
});

/** What a response's hash covers, likewise: the round, the answer, the objection's reason, the salt. */
export const responseRecord = (
  round: number,
  response: Response,
  reason: string | null,
  salt: string,
) => ({
  reason,
  response,
  round,
  salt,
});

/** Where a round stands at a moment. */
export function roundState(
  r: { closed_at: Date | null; closes_at: Date },
  now: Date,
): "open" | "due" | "closed" {
  if (r.closed_at) return "closed";
  return now < r.closes_at ? "open" : "due";
}

/** A response in words, for the member's own page and the circle's list. */
export const RESPONSE_LABEL: Record<Response, string> = {
  consent: "Consents",
  object: "Objects",
  yes: "Yes",
  no: "No",
};

/** Paragraphs of a stored text, for display: blank lines part them. */
export const paragraphs = (s: string) =>
  s
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
