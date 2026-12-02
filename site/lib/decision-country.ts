/**
 * Which version of a decision the site shows for the region in force, and what it says when the
 * one it shows was argued for another country (data/SCHEMA.md, Decisions). Pure and free of server
 * imports, so the tests hold the pages to it; site/lib/decisions.ts reads the files.
 */

/** A claim with the sources that carry it (keys into research/sources/*.json). */
export interface Point {
  text: string;
  sources: string[];
}
export type Verdict = "stands" | "refined" | "changed";
export type Area = "place" | "law" | "money" | "systems" | "plan";

/** What a decision argues, for the country it was argued for. */
export interface Argued {
  recommendation: string;
  verdict: Verdict;
  reviewed: string;
  why: Point[];
  alternative: Point;
  would_change: string;
  /** What the last review changed; absent when it changed nothing. */
  changed?: string;
}

/** One recommendation of the plan, as last re-examined (data/decisions/*.json). */
export interface Decision extends Argued {
  id: string;
  area: Area;
  question: string;
  link: { href: string; label: string };
  /** The country whose climate, law and prices the default text argues from, and others it covers in brief. */
  written_for?: { country: string; place: string; also?: string[] };
  /** The same decision argued for another candidate country, by ISO code. */
  by_country?: Record<string, Argued & { place: string }>;
}

/** A decision as shown where the region in force lies in one country. */
export interface Shown extends Decision {
  /** Where the text shown was argued, when it was not argued for this country: the page says so. */
  borrowed: string | null;
  /** The other places this decision was argued for on their own facts. */
  elsewhere: string[];
}

/**
 * The decision for a region in `country`: its `by_country` version there, else the default, which
 * is `borrowed` when it was argued for another country. A decision with no `written_for` holds
 * anywhere.
 */
export function shownFor(d: Decision, country: string): Shown {
  const w = d.written_for;
  if (!w) return { ...d, borrowed: null, elsewhere: [] };
  const own = d.by_country?.[country];
  const others = Object.entries(d.by_country ?? {})
    .filter(([code]) => code !== country)
    .map(([, v]) => v.place);
  if (own) {
    // Its own review in full: a version that stands says nothing changed, whatever the default says.
    const { place: _, changed, ...argued } = own;
    const { changed: __, ...rest } = d;
    return {
      ...rest,
      ...argued,
      ...(changed === undefined ? {} : { changed }),
      borrowed: null,
      elsewhere: [w.place, ...others],
    };
  }
  const home = country === w.country || (w.also ?? []).includes(country);
  return { ...d, borrowed: home ? null : w.place, elsewhere: others };
}

/** The line under a decision argued for elsewhere: where, and that this country's is not written. */
export const borrowedNote = (place: string, countryName: string) =>
  `Argued for ${place}, where the research chose. It has not been rewritten for ${countryName} yet.`;

/**
 * The note for a page of decisions when some were argued for another country than the region in
 * force's (`countryName`), or null when every one was argued for it.
 */
export function choicesNote(shown: readonly Shown[], countryName: string): string | null {
  const borrowed = shown.filter((d) => d.borrowed);
  if (!borrowed.length) return null;
  const places = [...new Set(borrowed.map((d) => d.borrowed))];
  const which =
    borrowed.length === shown.length
      ? "Every choice below was"
      : `${borrowed.length} of the ${shown.length} choices below were`;
  return `${which} argued for ${places.join(" and ")}, where the research chose, and not rewritten for ${countryName} yet.`;
}
