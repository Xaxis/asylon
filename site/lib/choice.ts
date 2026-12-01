import "server-only";
import { plan, type Range, topCount } from "@asylon/model";
import { type SiteRegion, siteData, weightThreats } from "./location";
import { type Notices, notices, type Picked, pick } from "./pick";
import { readJson } from "./repo";
import { type InForce, PUBLISHED } from "./settings";
import { villageData } from "./village";

interface Claim {
  text: string;
  sources: string[];
}
/** A region's write-up in data/site-choice.json. */
export interface WriteUp {
  id: string;
  role: "primary" | "backup";
  headline: string;
  why: Claim[];
  against: Claim[];
  parcel: { search: { name: string; why: string; sources: string[] }[]; conditions: Claim[] };
  next: string[];
}
interface ChoiceFile {
  decided: string;
  plan_people: number;
  regions: WriteUp[];
}

export interface ChosenRegion {
  id: string;
  role: "primary" | "backup";
  region: SiteRegion;
  /** Its write-up, or null when none is done yet: the page then shows the model's data alone. */
  writeUp: WriteUp | null;
  /** Land the capacity model needs at the planned size, by diet, in acres. */
  land: { plant: Range; meat: Range } | null;
  /** Rank, overall score, and top-five finishes under the ranking in force. */
  rank: number;
  overall: number;
  topFive: number;
  /** Its protection scores below 5 of 10, those that cost the most weighted points first. */
  costliest: { id: string; label: string; score: number }[];
}

export interface Choice {
  decided: string;
  /** The village size in force, and the research's. */
  people: number;
  publishedPeople: number;
  how: Picked["how"];
  regions: ChosenRegion[];
  /** The research's own choice: the rule's primary and the write-up's backups. */
  published: { primary: string; backups: string[] };
  /** The backups the rule alone would pick, for the page that explains the rule. */
  runnersUp: string[];
  /** True when ranks and scores are under the founder's ranking, not the published one. */
  weighted: boolean;
  settings: InForce;
  notices: Notices;
  names: Record<string, string>;
  variants: number;
}

const memo = new Map<string, Choice>();

/**
 * The research's own choice, checked: the rule picks the primary (data/derived/sites.json) and the
 * write-up must name the same one, or the build stops rather than publish reasons for a choice the
 * numbers no longer make. The backups are the write-up's, each a scored region in a country of its
 * own.
 */
function published(): { file: ChoiceFile; primary: string; backups: string[] } {
  const f = readJson<ChoiceFile>("data/site-choice.json");
  const data = siteData();
  const primary = f.regions.find((r) => r.role === "primary")?.id;
  if (primary !== data.choice.primary)
    throw new Error(
      `data/site-choice.json makes ${primary ?? "no region"} the primary but the rule now picks ${data.choice.primary}: update the write-up.`,
    );
  const backups = f.regions.filter((r) => r.role === "backup").map((r) => r.id);
  const country = new Map(data.regions.map((r) => [r.id, r.country]));
  const countries = [primary, ...backups].map((id) => {
    const c = country.get(id);
    if (!c) throw new Error(`data/site-choice.json: no scored region ${id}`);
    return c;
  });
  if (new Set(countries).size !== countries.length)
    throw new Error("data/site-choice.json: each chosen region must be in a country of its own.");
  return { file: f, primary, backups };
}

/**
 * The chosen regions under the settings in force (the published defaults when none are given or
 * the database could not be read), each with its write-up where one exists and the model's figures.
 */
export function choice(settings: InForce = PUBLISHED): Choice {
  const key = JSON.stringify([settings.held, settings.values, settings.versions]);
  const hit = memo.get(key);
  if (hit) return hit;
  const pub = published();
  const data = siteData();
  const v = villageData();
  const byId = new Map(data.regions.map((r) => [r.id, r]));
  const names = Object.fromEntries(data.regions.map((r) => [r.id, r.name]));
  const p = pick(
    data.regions.map((r) => ({ id: r.id, country: r.country, scores: r.scores })),
    weightThreats(),
    { primary: pub.primary, backups: pub.backups },
    settings.values,
  );
  const people = settings.values["plan.people"] ?? pub.file.plan_people;
  const under = p.under ? new Map(p.under.ranked.map((r) => [r.id, r])) : null;
  const weight = (id: string, published: number) => p.under?.weights[id] ?? published;
  const protection = data.criteria.filter((c) => c.axis === "resilience");
  const writeUps = new Map(pub.file.regions.map((w) => [w.id, w]));
  const view = (id: string, role: ChosenRegion["role"]): ChosenRegion => {
    const region = byId.get(id);
    if (!region) throw new Error(`no scored region ${id}`);
    const climate = v.climates[id];
    const land = climate
      ? {
          plant: plan(v.inputs, climate, { people, diet: "plant" }).land.total_acres,
          meat: plan(v.inputs, climate, { people, diet: "meat" }).land.total_acres,
        }
      : null;
    const costliest = protection
      .flatMap((k) => {
        const score = region.scores[k.id];
        const w = weight(k.id, k.weight);
        return score == null || w <= 0
          ? []
          : [{ id: k.id, label: k.label, score, lost: (10 - score) * w }];
      })
      // A high score on a heavy criterion can lose more points than a low one; only a score
      // below the midpoint is a weakness worth naming.
      .filter((k) => k.score < 5)
      .sort((a, b) => b.lost - a.lost)
      .slice(0, 4)
      .map(({ id, label, score }) => ({ id, label, score }));
    const u = under?.get(id);
    return {
      id,
      role,
      region,
      writeUp: writeUps.get(id) ?? null,
      land,
      rank: u?.rank ?? region.rank,
      overall: u?.overall ?? region.overall,
      topFive: topCount(u?.variant_ranks ?? region.variant_ranks),
      costliest,
    };
  };
  const out: Choice = {
    decided: pub.file.decided,
    people,
    publishedPeople: pub.file.plan_people,
    how: p.how,
    regions: [view(p.primary, "primary"), ...p.backups.map((id) => view(id, "backup"))],
    published: { primary: pub.primary, backups: pub.backups },
    runnersUp: data.choice.backups,
    weighted: p.under !== null,
    settings,
    notices: notices(p, settings, names, pub.file.plan_people),
    names,
    variants: data.variants.length,
  };
  memo.set(key, out);
  return out;
}
