import "server-only";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./repo";
import { headingsOf } from "./slug";

export interface ResearchDoc {
  /** Path under research/ without .md, e.g. "threats/ai". */
  slug: string;
  group: string;
  title: string;
  /** The opening paragraph as plain text. */
  intro: string;
  /** The body without its title line. */
  body: string;
  headings: { id: string; text: string }[];
  words: number;
  citations: number;
  /** "Evidence as of", "Current as of" or similar, if the write-up states one. */
  asOf: string | null;
}

const GROUPS: [RegExp, string, number][] = [
  [/^threats\//, "Threats", 1],
  [/^sites?\b|^site-/, "Where", 2],
  [/^village|^infrastructure|^capacity|^costs/, "The village", 3],
  [/^legal|^bitcoin|^treasury|^finance/, "Law and money", 4],
  [/^precedents|^redteam|^method/, "Lessons and checks", 5],
];
export const groupOrder = (g: string) => GROUPS.find(([, name]) => name === g)?.[2] ?? 9;

/** What each write-up is for, in a sentence or two, for the research index. */
const SUMMARY: Record<string, string> = {
  "site-redteam":
    "An independent attempt to break the site ranking: the case against each leading region, the flaws it found in the method, and what was changed because of them.",
  "threats/ai":
    "What advanced AI, and the quantum computers arriving alongside it, could do to the world and to a village of 10 to 100 people, and which of those dangers are already measurable.",
  "threats/bio":
    "Natural and engineered pandemics, and why a small, well-run village that can close its doors has real leverage against disease.",
  "threats/natural-social":
    "Earthquakes, eruptions, fire, flood, a changing climate, failing harvests and the social strains that follow them, with how much each depends on where a village stands.",
  "sites/nae":
    "The candidate regions in the northeastern and Great Lakes United States and eastern Canada, scored on land, water, soil, law, climate and community.",
  "threats/nuclear-grid":
    "Nuclear war, its fallout and the winter that could follow, electromagnetic pulse, great solar storms and grid collapse: what each does at what distance, and why location is the main defence against the worst of them.",
  "sites/naw":
    "The candidate regions in Alaska, western Canada and the mountain and Pacific United States, scored on land, water, soil, law, climate and community.",
  "sites/south":
    "The candidate regions in New Zealand, Australia, South America and Japan, far from the northern targets, scored on land, water, soil, law, climate and residency.",
  "infrastructure-inputs":
    "Every number behind the village calculator and the cost model, from calories and acres to battery prices and build costs, with its range and where it came from.",
  "sites/eu":
    "The candidate regions across the Nordic countries, the British Isles, the Alps and Portugal, scored on land, water, soil, law, climate and residency.",
  "bitcoin-contracts":
    "Every financial arrangement the village needs, with Bitcoin at the centre, and an honest line between what Bitcoin script enforces and what only a court can.",
  "legal-governance":
    "For a site in the United States: a land trust that holds the land and cannot sell it without a supermajority of members and trustees, a cooperative that runs the village, and a charter both can be held to: the structure, its law, and where a lawyer must decide.",
  "legal-backups":
    "How the village would be held in Uruguay, now the first choice, and in New Zealand and New South Wales: which legal entities fit (in Uruguay an agrarian co-operative and a housing co-operative of users, in New Zealand a co-operative company), who may own rural land, how many homes planning allows, what Bitcoin agreements mean there, and what it costs.",
  "village-sanitation":
    "The village's sewage and household waste, off the grid and run by its members: the options weighed, the Uruguayan law that decides between them, the design chosen, what it costs and what the village does when it fails.",
  village:
    "The village's design system by system, for 10 to 100 people: how each is sized from people and climate, what was chosen and why, what fails first, and what changes as the village grows.",
  "sites/primary-review":
    "Which region should be the first village's home, looked at hard: the rule that picks the primary, the alternatives tried one change at a time, and why the Lavalleja hills in Uruguay now lead.",
  "sites/uruguay-parcel":
    "Every farm for sale in the Lavalleja search areas, measured from public data and set against the plan's parcel thresholds, with one farm to visit first and a runner up.",
  "sites/uruguay-readiness":
    "What it took to cost the plan in Uruguay rather than with United States stand-ins: what was found to replace each regional input, what was not, and the sewage and water rules a cluster of homes meets there.",
  precedents:
    "Earlier attempts at small self-reliant communities, from religious colonies to modern ecovillages, and what separated the ones that lasted from the ones that did not.",
};

const plain = (md: string) =>
  md
    .replace(/\[@[^\]]+\]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .trim();

function walk(dir: string): string[] {
  if (!existsSync(/*turbopackIgnore: true*/ dir)) return [];
  return readdirSync(/*turbopackIgnore: true*/ dir).flatMap((name) => {
    const p = path.join(/*turbopackIgnore: true*/ dir, name);
    if (name === "sources") return [];
    if (statSync(/*turbopackIgnore: true*/ p).isDirectory()) return walk(p);
    return name.endsWith(".md") ? [p] : [];
  });
}

function parse(file: string): ResearchDoc {
  const slug = path
    .relative(path.join(/*turbopackIgnore: true*/ ROOT, "research"), file)
    .replace(/\.md$/, "");
  const text = readFileSync(/*turbopackIgnore: true*/ file, "utf8");
  const title = /^#\s+(.+)$/m.exec(text)?.[1]?.trim() ?? slug;
  // Drop the title, and the provenance line under it: the page header says the same.
  const body = text
    .replace(/^#\s+.+\n/m, "")
    .replace(/^\s*\*?Research track:[^\n]*(\n[^\n]+)*\n/i, "");
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith("#") && !p.startsWith("|") && !p.startsWith("-"));
  // The first paragraph written for a reader: not the provenance line, not a note about files.
  const forReader = (p: string) =>
    !/^[*_>]/.test(p) &&
    !/^(Research track|This track)/i.test(p) &&
    !/data\/|research\/|SCHEMA|\.json|\.csv/.test(p);
  const prose = (p: string) =>
    p.length > 120 && /^[A-Z][a-z]/.test(p) && !/\n\s*(-|\d+\.)\s/.test(p);
  const intro =
    SUMMARY[slug] ?? plain(paragraphs.find((p) => forReader(p) && prose(p)) ?? paragraphs[0] ?? "");
  const headings = headingsOf(body);
  const asOf =
    /(?:as of|current as of|evidence as of)\s+(\d{4}-\d{2}(?:-\d{2})?)/i.exec(text)?.[1] ?? null;
  const citations = new Set([...text.matchAll(/@([a-z0-9][a-z0-9_-]*)/g)].map((m) => m[1])).size;
  return {
    slug,
    group: GROUPS.find(([re]) => re.test(slug))?.[1] ?? "Research",
    title,
    intro,
    body,
    headings,
    words: plain(body).split(" ").length,
    citations,
    asOf,
  };
}

let cache: ResearchDoc[] | undefined;
export function researchDocs(): ResearchDoc[] {
  cache ??= walk(path.join(/*turbopackIgnore: true*/ ROOT, "research"))
    .map(parse)
    .sort((a, b) => groupOrder(a.group) - groupOrder(b.group) || a.title.localeCompare(b.title));
  return cache;
}

export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 230));
