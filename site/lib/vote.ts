/**
 * The founding circle's vote on where the village goes: who votes, what may be on the ballot, how a
 * ballot is read, how a round is counted and when it binds, and how each is said in words. Pure and
 * free of server imports, so the portal's forms, the public pages and the tests share it; the
 * database side is site/server/vote.ts and the count is model/src/schulze.ts.
 *
 * A vote weighs values, never facts: only regions that pass the published floors (the research's
 * gate: residency, land ownership and a lawful village each at or above its floor) may be on a
 * ballot, whatever the founder adds.
 */
import {
  type Ballot,
  ballotFromRanks,
  type Count,
  normalBallot,
  pickFromOrder,
  REACH_FLOORS,
  reaches,
  schulze,
  topCount,
} from "@asylon/model";
import { z } from "zod";
import { CIRCLE, type Context, pinWarnings } from "./settings.ts";
import { capitalise, listText, numberWord } from "./text.ts";

export { CIRCLE };

/** Members on these stages when a round opens are on its roll: one equal ballot each. */
export const VOTER_STAGES = ["candidate", "founding", "resident"] as const;
/** Members who may not vote at all: they have left. Everyone else off the roll is advisory. */
export const NO_BALLOT_STAGES = ["alumni"] as const;

/** The shortlist: the model's top places by default, at least three, all passing the floors. */
export const SHORTLIST = { default: 6, min: 3, max: 60, countries: 3 } as const;
/** How long a round may run, in days. */
export const ROUND_DAYS = { default: 14, max: 180 } as const;

/** The counting method in a sentence, named plainly, with why it was chosen. */
export const METHOD =
  "Ballots are counted by the Schulze method, a ranked method in which a region that beats every other one head to head always wins, and several similar regions on the ballot cannot split the vote between them.";
/** Where the count leaves two regions level. */
export const TIE_BREAK =
  "Where the count leaves two regions level, the research's own order puts one first, and the result says so.";

/** What a region on the ballot needs from the research's data. */
export interface VoteRegion {
  id: string;
  country: string;
  scores: Record<string, number | null>;
  protection_rank: number | null;
  protection_variant_ranks: (number | null)[];
}

/**
 * The regions that may be on a ballot, in the research's order: those every founding household can
 * reach under the published floors, the one in the top five under the most ways of weighing
 * protection first, as the published rule orders them (model/src/sites.ts chooseSites).
 */
export function eligibleRegions<R extends VoteRegion>(regions: readonly R[]): R[] {
  return regions
    .filter((r) => reaches(r.scores, REACH_FLOORS))
    .sort(
      (a, b) =>
        topCount(b.protection_variant_ranks) - topCount(a.protection_variant_ranks) ||
        (a.protection_rank ?? 999) - (b.protection_rank ?? 999),
    );
}

/**
 * The shortlist a round starts from: the model's top six, then the next from each country not yet
 * on it until three countries are (so the result can name two backups abroad, as the choice rule
 * does), then any scored member proposal that passes the floors. In the research's order.
 */
export function defaultShortlist(
  eligible: readonly Pick<VoteRegion, "id" | "country">[],
  proposed: readonly string[] = [],
): string[] {
  const picked = eligible.slice(0, SHORTLIST.default).map((r) => r.id);
  const countries = new Set(eligible.slice(0, SHORTLIST.default).map((r) => r.country));
  for (const r of eligible.slice(SHORTLIST.default)) {
    if (countries.size >= SHORTLIST.countries) break;
    if (countries.has(r.country)) continue;
    countries.add(r.country);
    picked.push(r.id);
  }
  const ids = new Set([...picked, ...proposed]);
  return eligible.filter((r) => ids.has(r.id)).map((r) => r.id);
}

/** Why a shortlist cannot be put to a vote, or null. The ids come back in the research's order. */
export function checkShortlist(
  ids: readonly string[],
  eligible: readonly Pick<VoteRegion, "id">[],
  known: ReadonlySet<string>,
): { ok: true; shortlist: string[] } | { ok: false; message: string } {
  const unique = [...new Set(ids)];
  if (unique.length !== ids.length) return { ok: false, message: "A region is listed twice." };
  const open = new Set(eligible.map((r) => r.id));
  const unknown = unique.filter((id) => !known.has(id));
  if (unknown.length) return { ok: false, message: "That is not one of the scored regions." };
  const shut = unique.filter((id) => !open.has(id));
  if (shut.length)
    return {
      ok: false,
      message:
        "A region on a ballot must pass the published floors: a household of US citizens able to live there, own the land and build a village lawfully. A vote weighs values; it never overrules a floor.",
    };
  if (unique.length < SHORTLIST.min)
    return {
      ok: false,
      message: `Put at least ${numberWord(SHORTLIST.min)} regions on the ballot, so the result can name a first choice and two backups.`,
    };
  if (unique.length > SHORTLIST.max)
    return { ok: false, message: `Keep the ballot to ${SHORTLIST.max} regions.` };
  return { ok: true, shortlist: eligible.filter((r) => unique.includes(r.id)).map((r) => r.id) };
}

/** Said, never refused, when a shortlist is in too few countries for two backups abroad. */
export function shortlistWarning(
  ids: readonly string[],
  countryOf: (id: string) => string,
): string | null {
  const n = new Set(ids.map(countryOf)).size;
  return n >= SHORTLIST.countries
    ? null
    : `These regions are in ${numberWord(n)} ${n === 1 ? "country" : "countries"}, so the result cannot name two backups in other countries than the first choice, as the choice rule does; it will say so.`;
}

/** When a round opens and closes, from the admin's form: UTC, to the minute. */
export const roundDates = z
  .object({
    opens: z.string().trim(),
    closes: z.string().trim(),
  })
  .transform((v, check) => {
    const at = (s: string) =>
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) ? new Date(`${s}:00Z`) : null;
    const opens = v.opens === "" ? null : at(v.opens);
    const closes = at(v.closes);
    if (v.opens !== "" && (!opens || Number.isNaN(opens.getTime()))) {
      check.addIssue({ code: "custom", message: "The opening is a date and time, in UTC." });
      return z.NEVER;
    }
    if (!closes || Number.isNaN(closes.getTime())) {
      check.addIssue({ code: "custom", message: "The closing is a date and time, in UTC." });
      return z.NEVER;
    }
    return { opens, closes };
  });

/**
 * The window a round runs, checked against now: it opens at the time given or now, whichever is
 * later, closes after it opens and after now, and runs no longer than ROUND_DAYS.max.
 */
export function checkWindow(
  opens: Date | null,
  closes: Date,
  now: Date,
): { ok: true; opensAt: Date; closesAt: Date } | { ok: false; message: string } {
  const opensAt = opens && opens > now ? opens : now;
  if (closes <= now) return { ok: false, message: "The closing must be in the future." };
  if (closes <= opensAt) return { ok: false, message: "The round must close after it opens." };
  if (closes.getTime() - opensAt.getTime() > ROUND_DAYS.max * 86_400_000)
    return { ok: false, message: `A round runs at most ${ROUND_DAYS.max} days.` };
  return { ok: true, opensAt, closesAt: closes };
}

/**
 * A ballot from the portal's form: a rank for each region on the shortlist ("rank:<id>", 1 first,
 * equal numbers ranked equal, blank left out, so tied last). Refused, never repaired: a rank on a
 * region not on the ballot, a rank that is not a whole number from 1 to the shortlist's length, or a
 * ballot that ranks nothing.
 */
export function parseBallot(
  entries: Iterable<[string, unknown]>,
  shortlist: readonly string[],
): { ok: true; ballot: string[][] } | { ok: false; message: string } {
  const ranks: Record<string, number | null> = {};
  for (const [name, raw] of entries) {
    if (!name.startsWith("rank:")) continue;
    const id = name.slice(5);
    if (!shortlist.includes(id))
      return { ok: false, message: "That region is not on this ballot." };
    const s = String(raw ?? "").trim();
    if (s === "") {
      ranks[id] = null;
      continue;
    }
    const n = Number(s);
    if (!Number.isInteger(n) || n < 1 || n > shortlist.length)
      return {
        ok: false,
        message: `A rank is a whole number from 1 to ${shortlist.length}, or left blank.`,
      };
    ranks[id] = n;
  }
  const ballot = normalBallot(shortlist, ballotFromRanks(ranks));
  if (!ballot.length)
    return {
      ok: false,
      message: "Rank at least one region. Regions you leave blank count as tied last.",
    };
  return { ok: true, ballot };
}

/** A ballot as each region's place, 1 first, for the form to show what was cast. */
export function ranksOf(ballot: Ballot): Record<string, number> {
  const out: Record<string, number> = {};
  ballot.forEach((g, i) => {
    for (const id of g) out[id] = i + 1;
  });
  return out;
}

/**
 * The text a member signs to cast a ballot with one of their proven Bitcoin keys as well (charter
 * section 14: a record signed with a registered key is their signature). Its first line says what it
 * is, the round and the site, so it can never pass for another text a wallet signs (an OC Attest
 * attestation, a sign-in challenge, an agreement). Then every region on the ballot in the member's
 * order with its id, and the ballot's own salt,
 * so the text alone rebuilds the fingerprint the ledger holds (server/vote.ts ballotHash), and
 * nobody who holds the signature but not the salt can test guesses at the ranking against it. The
 * form shows it as the member ranks, and the server builds it again from what it receives.
 */
export function ballotStatement(b: {
  origin: string;
  round: number;
  shortlist: readonly string[];
  /** The ballot as normalBallot gives it. */
  ballot: readonly (readonly string[])[];
  names: Readonly<Record<string, string>>;
  salt: string;
}): string {
  const line = (id: string) => `${b.names[id] ?? id} [${id}]`;
  const ranked = new Set(b.ballot.flat());
  return [
    `Asylon ballot: round ${b.round} at ${b.origin}`,
    ...b.ballot.flatMap((g, i) => g.map((id) => `${i + 1}. ${line(id)}`)),
    ...b.shortlist.filter((id) => !ranked.has(id)).map((id) => `Tied last: ${line(id)}`),
    `Salt: ${b.salt}`,
  ].join("\n");
}

/** A ballot's salt: 32 random bytes as lowercase hex, as asylon.vote_ballots holds it. */
export const isBallotSalt = (s: string) => /^[0-9a-f]{64}$/.test(s);

/** A round binds when more than half the members on its roll cast a ballot. */
export const binds = (turnout: number, roll: number) => roll > 0 && turnout * 2 > roll;

/** One side of the count: the Schulze count, and each ballot's ledger leaf so a voter can find theirs. */
export type Tally = Omit<Count, "candidates"> & { leaves: string[] };

/** A round's count as published when it closes. */
export interface RoundResult {
  method: "schulze, winning votes";
  /** The shortlist, in the research's order, which breaks a tie. */
  candidates: string[];
  /** Members on the roll when the round closed, and how many of them cast a ballot. */
  roll: number;
  turnout: number;
  binding: boolean;
  counted: Tally;
  /** Ballots from members not on the roll: shown apart, never in the result. */
  advisory: Tally;
  /** The first choice and backups the counted order gives, by the choice rule. */
  pick: { primary: string; backups: string[]; fromOtherCountries: number };
}

/** A ballot as the count reads it: its ranking, its ledger leaf, and whether it counts. */
export interface CastBallot {
  ranking: Ballot;
  leaf: string;
  onRoll: boolean;
}

/** The count of a closed round. Pure: the same ballots always give the same result. */
export function countRound(
  shortlist: readonly string[],
  ballots: readonly CastBallot[],
  roll: number,
  countryOf: (id: string) => string,
): RoundResult {
  const tally = (bs: readonly CastBallot[]): Tally => {
    const { candidates: _, ...c } = schulze(
      shortlist,
      bs.map((b) => b.ranking),
    );
    return { ...c, leaves: bs.map((b) => b.leaf).sort() };
  };
  const counted = tally(ballots.filter((b) => b.onRoll));
  const turnout = counted.ballots;
  return {
    method: "schulze, winning votes",
    candidates: [...shortlist],
    roll,
    turnout,
    binding: binds(turnout, roll),
    counted,
    advisory: tally(ballots.filter((b) => !b.onRoll)),
    pick: pickFromOrder(counted.order, countryOf),
  };
}

/** "7 of 9 members on the roll (78%)". */
export function turnoutWords(turnout: number, roll: number): string {
  const share = roll ? Math.round((turnout / roll) * 100) : 0;
  return `${turnout} of ${roll} ${roll === 1 ? "member" : "members"} on the roll (${share}%)`;
}

/** The reason a binding result's pin carries: the round and its turnout. At most 300 characters. */
export const pinReason = (round: number, turnout: number, roll: number) =>
  `The founding circle's vote, round ${round}: ${turnoutWords(turnout, roll)} voted, counted by the Schulze method.`;

/** Whether a round's result binds, in a sentence a page shows. */
export function bindingWords(r: Pick<RoundResult, "binding" | "turnout" | "roll">): string {
  return r.binding
    ? `Binding: ${turnoutWords(r.turnout, r.roll)} voted, more than half, so the result was adopted as the choice when the round closed.`
    : `Advisory only: ${turnoutWords(r.turnout, r.roll)} voted, not more than half, so the result binds nothing and the choice stays as it was.`;
}

/** Where a round stands at `now`. "due": past its closing, not yet counted. */
export type RoundState = "upcoming" | "open" | "due" | "closed";
export function roundState(
  r: { opens_at: Date | string; closes_at: Date | string; closed_at: Date | string | null },
  now: Date,
): RoundState {
  if (r.closed_at) return "closed";
  if (now < new Date(r.opens_at)) return "upcoming";
  if (now < new Date(r.closes_at)) return "open";
  return "due";
}

/** The pick in words: "Uruguay interior hills, with backups X and Y." */
export function pickWords(p: RoundResult["pick"], names: Record<string, string>): string {
  const name = (id: string) => names[id] ?? id;
  return `${capitalise(name(p.primary))}, with backups ${listText(p.backups.map(name))}.`;
}

/**
 * What the pick cannot do, as a pin's warning says it: each backup in the first choice's country,
 * which the result names only when the ballot has too few regions elsewhere.
 */
export const pickWarnings = (p: RoundResult["pick"], regions: Context["regions"]): string[] =>
  pinWarnings(p, { regions });

/** The places in the order the count settled by a tie break, in words; empty when none was. */
export function tieWords(
  t: Pick<Tally, "order" | "decided" | "ballots">,
  names: Record<string, string>,
): string[] {
  const name = (id: string) => names[id] ?? id;
  return t.decided.flatMap((d, i) =>
    d
      ? []
      : [
          `${name(t.order[i] as string)} and ${name(t.order[i + 1] as string)} are level in the count; the research's order puts ${name(t.order[i] as string)} first.`,
        ],
  );
}
