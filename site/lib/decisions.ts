import "server-only";
import { type Area, type Decision, type Shown, shownFor, type Verdict } from "./decision-country";
import { list, readJson } from "./repo";

export type { Area, Decision, Point, Shown, Verdict } from "./decision-country";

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

/** Every decision as shown where the region in force lies in `country` (data/SCHEMA.md). */
export const decisionsFor = (country: string): Shown[] =>
  decisions().map((d) => shownFor(d, country));
