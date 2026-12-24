import "server-only";
import {
  type HouseholdFigure,
  type HouseholdFigureId,
  type HouseholdMoney,
  householdMoney,
  type Plan,
  type Range,
  type Unpriced,
} from "@asylon/model";
import { pricesNote } from "./regional";
import { readJson } from "./repo";
import { roadmap } from "./roadmap";
import { villageData } from "./village";

/** A step of data/money.json (see data/SCHEMA.md). */
export interface MoneyStep {
  id: string;
  phase: string;
  title: string;
  what: string;
  pays: "none" | "once" | "month";
  size: HouseholdFigureId[];
  risk_at: HouseholdFigureId | null;
  holds: string;
  refund: string;
  risk: string;
  contract: string | null;
  /** The Register document that governs the step, read at /charter/<id>. */
  agreement: string | null;
  decisions: string[];
  sources: string[];
}
export interface Term {
  term: string;
  means: string;
}

/** One household figure for a founding circle at its largest (`most`) and smallest (`fewest`). */
export interface Figure {
  id: HouseholdFigureId;
  per: HouseholdFigure["per"];
  /** Households sharing it, at each end of the circle (the same unless the founders share it). */
  households: [number, number];
  most: Range;
  fewest: Range;
  at_risk: { most: Range; fewest: Range } | null;
}

export interface MoneyPath {
  steps: MoneyStep[];
  terms: Term[];
  /** The founding circle, fewest and most households (data/roadmap.json). */
  circle: [number, number];
  first: HouseholdMoney["first"];
  village: HouseholdMoney["village"];
  region: string;
  /** The sentence on what prices the amounts rest on (site/lib/regional.ts). */
  prices: string;
  phases: Record<string, { label: string; title: string }>;
  figures: Partial<Record<HouseholdFigureId, Figure>>;
  unpriced: Unpriced[];
}

let cached: MoneyPath | null = null;

/**
 * The money path with each household figure from the capacity model: the plan's village (the
 * roadmap's last plan size) in the chosen region, on the plant diet the roadmap prices, with the
 * first cluster at Phase 2's size, for a founding circle at each end of its range. Read from the
 * plans data/derived/plan.json already holds, so a dynamic page pays nothing to show it.
 */
export function moneyPath(): MoneyPath {
  // Kept for the server's life in production; read fresh in development, where the data changes.
  if (cached && process.env.NODE_ENV === "production") return cached;
  const file = readJson<{ steps: MoneyStep[]; terms: Term[] }>("data/money.json");
  const r = roadmap();
  const circle = r.phases.find((p) => p.households)?.households;
  const sizes = r.phases.map((p) => p.plan_size).filter((n): n is number => typeof n === "number");
  const [firstSize, villageSize] = [Math.min(...sizes), Math.max(...sizes)];
  if (!circle || !sizes.length)
    throw new Error("data/roadmap.json has no founding circle or sizes");
  const v = villageData();
  const at = (people: number): Plan => {
    const p = v.plans.find((x) => x.people === people && x.diet === "plant");
    if (!p) throw new Error(`data/derived/plan.json has no plan for ${people} on the plant diet`);
    return p;
  };
  const [first, village] = [at(firstSize), at(villageSize)];
  const run = (founders: number) => householdMoney({ first, village, founders });
  const [fewest, most] = [run(circle[0]), run(circle[1])];
  const figures: MoneyPath["figures"] = {};
  for (const m of most.figures) {
    const f = fewest.figures.find((x) => x.id === m.id) as HouseholdFigure;
    figures[m.id] = {
      id: m.id,
      per: m.per,
      households: [f.households, m.households],
      most: m.usd,
      fewest: f.usd,
      at_risk: m.at_risk && f.at_risk ? { most: m.at_risk, fewest: f.at_risk } : null,
    };
  }
  cached = {
    steps: file.steps,
    terms: file.terms,
    circle,
    first: most.first,
    village: most.village,
    // The region the plan's numbers were computed for, which is not always the chosen one.
    region: v.region.name,
    prices: pricesNote(v.climates[v.region.id], v.inputs, village.inputs_used, v.prices),
    phases: Object.fromEntries(r.phases.map((p) => [p.id, { label: p.label, title: p.title }])),
    figures,
    unpriced: most.unpriced,
  };
  return cached;
}

/**
 * What a founding household in the first homes pays in all: its part of the founding fund and the
 * land, and its share of the build, for the largest circle and then the smallest (so most founders
 * give the lower figure). Null if the model left any of the three unpriced.
 */
export function householdTotal(m: MoneyPath = moneyPath()): [number, number] | null {
  const parts = (["founding_fund", "land", "build_first"] as const).map((id) => m.figures[id]);
  if (parts.some((f) => !f)) return null;
  return [
    parts.reduce((a, f) => a + (f?.most.value ?? 0), 0),
    parts.reduce((a, f) => a + (f?.fewest.value ?? 0), 0),
  ];
}

/**
 * The same three payments across the model's whole range: the low end for the largest circle to
 * the high end for the smallest. Null if the model left any of the three unpriced.
 */
export function householdSpan(m: MoneyPath = moneyPath()): [number, number] | null {
  const parts = (["founding_fund", "land", "build_first"] as const).map((id) => m.figures[id]);
  if (parts.some((f) => !f)) return null;
  return [
    parts.reduce((a, f) => a + (f?.most.low ?? 0), 0),
    parts.reduce((a, f) => a + (f?.fewest.high ?? 0), 0),
  ];
}

/** The Federal Reserve's medians for US families (data/inputs/economy.json, `scf_*`). */
export function scf(id: string): number {
  const e = readJson<{ id: string; value: number }[]>("data/inputs/economy.json").find(
    (x) => x.id === id,
  );
  if (typeof e?.value !== "number") throw new Error(`economy.json has no ${id}`);
  return e.value;
}
