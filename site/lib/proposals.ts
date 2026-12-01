/**
 * Proposed places: what a proposal holds, the states it moves through and who may move it. Pure,
 * shared by the portal form, the admin panel, /api/mcp and the tests.
 *
 * A proposal is not a scored region. Featured, it is shown on /location for what it is: proposed,
 * with only what can be computed from its point. It is scored only once its research is written in
 * data/ with sources and the pipeline has scored it like every other region.
 */
import { z } from "zod";

export const STATUSES = [
  "proposed",
  "featured",
  "researching",
  "scored",
  "withdrawn",
  "declined",
] as const;
export type Status = (typeof STATUSES)[number];

/** The states shown on the public site and written to data/proposals.json. */
export const PUBLIC_STATUSES: readonly Status[] = ["featured", "researching", "scored"];
/** The states scripts/pull-proposals.ts writes to data/proposals.json for research. */
export const PULLED_STATUSES: readonly Status[] = ["featured", "researching"];

export const STATUS_LABEL: Record<Status, string> = {
  proposed: "Proposed",
  featured: "Featured on the site",
  researching: "Handed to research",
  scored: "Researched and scored",
  withdrawn: "Withdrawn",
  declined: "Declined",
};

export const DECISIONS = [
  "feature",
  "unfeature",
  "research",
  "score",
  "decline",
  "withdraw",
] as const;
export type Decision = (typeof DECISIONS)[number];

/** Each decision: the states it may be taken from, the state it leads to, and who takes it. */
export const TRANSITIONS: Record<
  Decision,
  { from: readonly Status[]; to: Status; by: "admin" | "proposer" }
> = {
  feature: { from: ["proposed", "declined"], to: "featured", by: "admin" },
  unfeature: { from: ["featured"], to: "proposed", by: "admin" },
  research: { from: ["featured"], to: "researching", by: "admin" },
  score: { from: ["researching"], to: "scored", by: "admin" },
  decline: { from: ["proposed", "featured", "researching"], to: "declined", by: "admin" },
  withdraw: { from: ["proposed", "featured"], to: "withdrawn", by: "proposer" },
};

export type Step = { ok: true; to: Status } | { ok: false; reason: string };

/** Where a decision takes a proposal from its current state, or why it cannot. */
export function nextStatus(from: Status, decision: Decision): Step {
  const t = TRANSITIONS[decision];
  if (t.from.includes(from)) return { ok: true, to: t.to };
  return {
    ok: false,
    reason: `A proposal that is ${STATUS_LABEL[from].toLowerCase()} cannot be ${PAST[decision]}; only one that is ${t.from.map((s) => STATUS_LABEL[s].toLowerCase()).join(" or ")}.`,
  };
}

const PAST: Record<Decision, string> = {
  feature: "featured",
  unfeature: "taken off the site",
  research: "handed to research",
  score: "marked scored",
  decline: "declined",
  withdraw: "withdrawn",
};

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

/** The country's English name, or undefined when the code names no country. */
export function countryName(code: string): string | undefined {
  if (!/^[A-Z]{2}$/.test(code)) return undefined;
  try {
    const name = regionNames.of(code);
    return name && name !== code ? name : undefined;
  } catch {
    return undefined;
  }
}

const trimmed = (min: number, max: number, what: string) =>
  z
    .string()
    .trim()
    .min(min, `${what} needs at least ${min} characters.`)
    .max(max, `${what} is at most ${max} characters.`);

export const countryCode = z
  .string()
  .trim()
  .toUpperCase()
  .refine(
    (c) => countryName(c) !== undefined,
    "Give the country as its two-letter ISO code, such as UY or NZ.",
  )
  .describe("The country, as its ISO 3166 two-letter code (UY, NZ, US).");

export const latitude = z
  .number()
  .min(-90)
  .max(90)
  .describe("Latitude in decimal degrees, -90 to 90.");
export const longitude = z
  .number()
  .min(-180)
  .max(180)
  .describe("Longitude in decimal degrees, -180 to 180.");

export const proposalSource = z.object({
  url: z.url({ protocol: /^https?$/, error: "A source is an http or https address." }).max(500),
  says: trimmed(3, 500, "What the source says"),
});

/** A new proposal, from the portal form or the propose_place tool. */
export const proposalInput = z.object({
  name: trimmed(3, 120, "The name").describe(
    "A short name for the place, such as 'Lavalleja hills, Uruguay'.",
  ),
  lat: latitude,
  lon: longitude,
  country: countryCode,
  why: trimmed(20, 4000, "Why").describe(
    "Why the place deserves research: what it might offer a village, in plain words.",
  ),
  sources: z
    .array(proposalSource)
    .max(10, "At most ten sources.")
    .default([])
    .describe(
      "Optional: pages that support the case, each with what it says. Leads for research, not citations.",
    ),
});
export type ProposalInput = z.infer<typeof proposalInput>;

/** A proposal id as the database makes them. */
export const proposalId = z
  .string()
  .regex(/^p_[A-Za-z0-9]{14}$/, "That is not a proposal id (p_ and 14 letters or digits).")
  .describe("The proposal's id, p_ and 14 letters or digits.");

/** A reason the founder gives; shown publicly when it is the reason for featuring. */
export const reason = trimmed(10, 1000, "The reason");

/** A region id as data/regions.csv writes them. */
export const regionId = z
  .string()
  .regex(/^[a-z]{2}(-[a-z0-9]+)+$/, "That is not a region id (such as uy-lavalleja).");

/**
 * The point as the public site and data/proposals.json show it: one decimal place, about 11 km.
 * A proposal names an area, never a home, and the published point should never single one out.
 */
export const publicPoint = (p: { lat: number; lon: number }) => ({
  lat: Math.round(p.lat * 10) / 10,
  lon: Math.round(p.lon * 10) / 10,
});
