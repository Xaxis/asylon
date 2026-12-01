import "server-only";
import { list, readJson } from "./repo";

/** A claim with the sources that carry it (keys into research/sources/*.json). */
export interface Point {
  text: string;
  sources: string[];
}
export type Verdict = "stands" | "refined" | "changed";
export type Area = "place" | "law" | "money" | "systems" | "plan";

/** One recommendation of the plan, as last re-examined (data/decisions/*.json, see data/SCHEMA.md). */
export interface Decision {
  id: string;
  area: Area;
  question: string;
  recommendation: string;
  verdict: Verdict;
  reviewed: string;
  why: Point[];
  alternative: Point;
  would_change: string;
  /** What the last review changed; absent when it changed nothing. */
  changed?: string;
  link: { href: string; label: string };
}

export const AREAS: Record<Area, string> = {
  place: "Where",
  law: "The law",
  money: "Money and contracts",
  systems: "How the village runs",
  plan: "The path to it",
};

export const VERDICTS: Record<Verdict, { label: string; long: string }> = {
  stands: { label: "Stands", long: "Held up against its alternatives and the newest evidence." },
  refined: { label: "Stands, refined", long: "Still the recommendation, with details corrected." },
  changed: { label: "Changed", long: "The evidence pointed elsewhere, so the plan moved." },
};

/** Every track's decisions, in the order of AREAS, each track's own order kept within an area. */
export function decisions(): Decision[] {
  const all = list("data/decisions", ".json").flatMap((f) =>
    readJson<Decision[]>(`data/decisions/${f}`),
  );
  const order = Object.keys(AREAS);
  return all
    .map((d, i) => ({ d, i }))
    .sort((a, b) => order.indexOf(a.d.area) - order.indexOf(b.d.area) || a.i - b.i)
    .map(({ d }) => d);
}
