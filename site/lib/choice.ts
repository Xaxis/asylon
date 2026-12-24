import "server-only";
import { type ChoiceRule, plan, type Range, topCount } from "@asylon/model";
import { type SiteRegion, siteData, weightThreats } from "./location";
import { type Notices, notices, type Picked, pick } from "./pick";
import { readJson } from "./repo";
import { type InForce, PUBLISHED, pinChooser } from "./settings";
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
  /** What to settle before an offer, each step citing what it rests on (data/SCHEMA.md). */
  next: Claim[];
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
  /** Overall rank and score under the ranking in force. */
  rank: number;
  overall: number;
  /** Its protection and practicality scores under the ranking in force. */
  resilience: number;
  feasibility: number;
  /** In how many of the rule's variants it finished in the top five (protection rule: 0 if it does not reach the floors). */
  topFive: number;
  /** Whether every founding household can reach it: residency, land and a lawful cluster. */
  reaches: boolean;
  /** Its place on protection among all the scored regions, safest first. */
  protectionPlace: number;
  /** Its protection scores below 5 of 10, those that cost the most weighted points first. */
  costliest: { id: string; label: string; score: number }[];
}

export interface Choice {
  decided: string;
  /** The village size in force, and the research's. */
  people: number;
  publishedPeople: number;
  /** published: the research's decision; ranking: the rule under the founder's ranking; pin: the founder's own. */
  how: Picked["how"];
  /** Where the backups come from: the research's names, the rule's next picks, or the founder. */
  backupsFrom: Picked["backupsFrom"];
  /** Who chose the regions when a pin holds them: "the founder", or "the founding circle" by its vote. */
  chooser: string;
  regions: ChosenRegion[];
  /** The research's decision: the published rule's primary and the backups the write-up names. */
  published: { primary: string; backups: string[] };
  /** The rule in force (the published one unless the founder's ranking changes it). */
  rule: ChoiceRule;
  /** The published rule's own picks by rank, and the earlier balanced rule's, for the page that explains the rule. */
  rulePick: { primary: string; backups: string[] };
  balancedPick: { primary: string; backups: string[] };
  /** True when ranks and scores are under the founder's ranking, not the published one. */
  weighted: boolean;
  settings: InForce;
  notices: Notices;
  names: Record<string, string>;
  /** How many ways of weighing the rule in force tries. */
  variants: number;
  /** How many regions every founding household can reach, under the floors in force. */
  reachable: number;
  /** How many regions were scored. */
  scored: number;
}

const memo = new Map<string, Choice>();

/**
 * The research's decision, checked: data/derived/sites.json holds the published rule's primary and
 * the backups the research names (scripts/build-data.ts checks both), and the write-up must cover
 * exactly them, or the build stops rather than publish reasons for a choice the numbers no longer
 * make.
 */
function published(): ChoiceFile {
  const file = readJson<ChoiceFile>("data/site-choice.json");
  const data = siteData();
  const want = [data.choice.primary, ...data.choice.backups];
  const have = file.regions.map((r) => r.id);
  if (want.join() !== have.join())
    throw new Error(
      `data/site-choice.json covers ${have.join(", ")} but sites.json now chooses ${want.join(", ")}: rerun pnpm data or update the write-up.`,
    );
  return file;
}

/**
 * The chosen regions under the settings in force (the published defaults when none are given or
 * the database could not be read), each with its write-up where one exists and the model's figures.
 */
export function choice(settings: InForce = PUBLISHED): Choice {
  const key = JSON.stringify([settings.held, settings.values, settings.versions]);
  const hit = memo.get(key);
  if (hit) return hit;
  const file = published();
  const data = siteData();
  const v = villageData();
  const byId = new Map(data.regions.map((r) => [r.id, r]));
  const names = Object.fromEntries(data.regions.map((r) => [r.id, r.name]));
  const p = pick(
    data.regions.map((r) => ({ id: r.id, country: r.country, scores: r.scores })),
    weightThreats(),
    data.choice,
    settings.values,
  );
  const rule = p.under?.rule ?? data.rule;
  const people = settings.values["plan.people"] ?? file.plan_people;
  const under = p.under ? new Map(p.under.ranked.map((r) => [r.id, r])) : null;
  const rows = data.regions.map((r) => under?.get(r.id) ?? r);
  const bySafety = [...rows].sort((a, b) => b.resilience - a.resilience).map((r) => r.id);
  const weight = (id: string, published: number) => p.under?.weights[id] ?? published;
  const protection = data.criteria.filter((c) => c.axis === "resilience");
  const writeUps = new Map(file.regions.map((w) => [w.id, w]));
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
    const u = under?.get(id) ?? region;
    return {
      id,
      role,
      region,
      writeUp: writeUps.get(id) ?? null,
      land,
      rank: u.rank,
      overall: u.overall,
      resilience: u.resilience,
      feasibility: u.feasibility,
      topFive: topCount(rule === "protection" ? u.protection_variant_ranks : u.variant_ranks),
      reaches: u.reaches,
      protectionPlace: bySafety.indexOf(id) + 1,
      costliest,
    };
  };
  const out: Choice = {
    decided: file.decided,
    people,
    publishedPeople: file.plan_people,
    how: p.how,
    backupsFrom: p.backupsFrom,
    chooser: pinChooser(settings),
    regions: [view(p.primary, "primary"), ...p.backups.map((id) => view(id, "backup"))],
    published: data.choice,
    rule,
    rulePick: data.choices[data.rule],
    balancedPick: data.choices.balanced,
    weighted: p.under !== null,
    settings,
    notices: notices(p, settings, names, file.plan_people),
    names,
    variants: rule === "protection" ? data.protection_variants.length : data.variants.length,
    reachable: rows.filter((r) => r.reaches).length,
    scored: data.regions.length,
  };
  memo.set(key, out);
  return out;
}

/**
 * A chosen region's headline: its write-up's, with a word when the research wrote it for another
 * role than the one a setting gives the region now (a backup shown as the first choice), or `none`
 * when it has no write-up.
 */
export function headline(c: ChosenRegion, none = "Its full write-up is not done yet."): string {
  if (!c.writeUp) return none;
  if (c.writeUp.role === c.role) return c.writeUp.headline;
  return `${c.writeUp.headline} (The research wrote this for it as ${c.writeUp.role === "primary" ? "its first choice" : "a backup"}.)`;
}
