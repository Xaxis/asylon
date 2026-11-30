/**
 * The path from interest to residence, before and after there is land. Stages are recorded with
 * their history; a member moves themselves from interested to correspondent, and the stewards
 * move everyone further, by consent, with a note.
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
    next: "Work through your own Phase 0, take part in calls, and when you are ready ask the stewards for a visit.",
  },
  {
    id: "candidate",
    label: "Candidate",
    short: "Invited to visit and to help plan the founding circle.",
    next: "Visit, meet the founders, and decide together whether to found the village.",
  },
  {
    id: "founding",
    label: "Founding member",
    short: "In the founding circle: signs the founding agreement and commits through escrow.",
    next: "Buy the land, form the land trust and the cooperative, build the first homes.",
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
