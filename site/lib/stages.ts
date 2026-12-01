/**
 * The path from interest to residence, before and after there is land. Stages are recorded with
 * their history; a member moves themselves from interested to correspondent, then applies for each
 * stage once its published steps are done (data/pathway.json, lib/pathway.ts), and the stewards
 * decide, naming a written criterion and a note. Stewards can still move anyone directly.
 */
export const STAGES = [
  {
    id: "interested",
    label: "Interested",
    short: "Reading and getting to know the project.",
    next: "Fill in your profile and sign the letter of intent to become a correspondent.",
  },
  {
    id: "correspondent",
    label: "Correspondent",
    short: "Part of the conversation: a profile, skills shared, intent signed.",
    next: "Take the published steps for correspondents, then apply to become a candidate.",
  },
  {
    id: "candidate",
    label: "Candidate",
    short: "Invited to visit and to help plan the founding circle.",
    next: "Visit, meet the founders, take the published steps for candidates, then apply to be a founding member.",
  },
  {
    id: "founding",
    label: "Founding member",
    short:
      "In the founding circle: joins the cooperative, pays a part of the founding fund, then pledges a share of the land into an escrow of their own.",
    next: "At closing the body that will hold the land for good buys it (in Uruguay the agrarian co-operative, in New Zealand the co-operative company, in the United States a land trust that leases it to the cooperative); then the first homes are built.",
  },
  {
    id: "resident",
    label: "Resident",
    short: "Living in the village under the charter.",
    next: "",
  },
  {
    id: "alumni",
    label: "Alumni",
    short: "Left on good terms; always welcome to visit.",
    next: "",
  },
] as const;

/**
 * The written criteria a steward's move on someone's path must rest on, the same for everyone
 * (research/legal-governance.md 6.7): never "fit" or compatibility, which courts have rejected.
 * Recorded with every move a steward makes. db/migrations/0004_stage_criterion.sql lists the same ids.
 */
export const CRITERIA = {
  charter: "Accepts the charter and its agreements",
  participation: "Takes part as agreed: calls, Phase 0, visits, participation hours",
  skills: "Brings, or is learning, skills the village needs",
  means: "Can pay the share and dues, or has agreed a work-in-lieu path",
  provisional: "The provisional year, completed or ended by either side",
  safety: "Conduct that bears on others' safety, judged case by case",
  request: "At the member's own request",
} as const;
export type Criterion = keyof typeof CRITERIA;
export const CRITERION_IDS = Object.keys(CRITERIA) as Criterion[];

/** Each criterion in a word or two, where a step or a question names the ones it bears on. */
export const CRITERION_SHORT: Record<Criterion, string> = {
  charter: "The charter",
  participation: "Taking part",
  skills: "Skills",
  means: "Means",
  provisional: "The provisional year",
  safety: "Safety",
  request: "Own request",
};

export type Stage = (typeof STAGES)[number]["id"];
export const STAGE_IDS = STAGES.map((s) => s.id) as Stage[];
export const stageOf = (id: string) => STAGES.find((s) => s.id === id) ?? STAGES[0];

export const RELOCATE = {
  now: "As soon as there is a place",
  within_2y: "Within two years",
  within_5y: "Within five years",
  someday: "Someday",
  unsure: "Not sure yet",
} as const;

export const CAPITAL = {
  undisclosed: "Rather not say",
  none: "None at present",
  under_25k: "Under $25,000",
  "25k_100k": "$25,000 to $100,000",
  "100k_250k": "$100,000 to $250,000",
  "250k_plus": "Over $250,000",
} as const;

export const PHASES = {
  "0": "Phase 0: preparing my own household",
  "1": "Phase 1: founding circle and land",
  "2": "Phase 2: building the first homes",
  "3": "Phase 3: growing to 30, then 100",
} as const;
