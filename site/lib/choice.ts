import "server-only";
import { plan, type Range, topCount } from "@asylon/model";
import { type SiteRegion, siteData } from "./location";
import { readJson } from "./repo";
import { villageData } from "./village";

interface Claim {
  text: string;
  sources: string[];
}
export interface ChosenRegion {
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
  regions: ChosenRegion[];
}

export interface Choice {
  decided: string;
  people: number;
  regions: (ChosenRegion & {
    region: SiteRegion;
    /** Land the capacity model needs at the planned size, by diet, in acres. */
    land: { plant: Range; meat: Range } | null;
    /** In how many of the ranking variants the region finished in the top five. */
    topFive: number;
    /** Its protection scores below 5 of 10, those that cost the most weighted points first. */
    costliest: { id: string; label: string; score: number }[];
  })[];
  variants: number;
}

let cache: Choice | undefined;
/**
 * The chosen regions with their write-up (data/site-choice.json). The regions are picked by the
 * rule in the model; the write-up must name the same ones, or the build stops rather than publish
 * reasons for a choice the numbers no longer make.
 */
export function choice(): Choice {
  if (cache) return cache;
  const file = readJson<ChoiceFile>("data/site-choice.json");
  const data = siteData();
  const want = [data.choice.primary, ...data.choice.backups];
  const have = file.regions.map((r) => r.id);
  if (want.join() !== have.join())
    throw new Error(
      `data/site-choice.json covers ${have.join(", ")} but the rule now picks ${want.join(", ")}: update the write-up.`,
    );
  const v = villageData();
  const byId = new Map(data.regions.map((r) => [r.id, r]));
  const protection = data.criteria.filter((c) => c.axis === "resilience" && c.weight > 0);
  cache = {
    decided: file.decided,
    people: file.plan_people,
    regions: file.regions.map((c) => {
      const region = byId.get(c.id);
      if (!region) throw new Error(`data/site-choice.json: no scored region ${c.id}`);
      const climate = v.climates[c.id];
      const land = climate
        ? {
            plant: plan(v.inputs, climate, { people: file.plan_people, diet: "plant" }).land
              .total_acres,
            meat: plan(v.inputs, climate, { people: file.plan_people, diet: "meat" }).land
              .total_acres,
          }
        : null;
      const costliest = protection
        .flatMap((k) => {
          const score = region.scores[k.id];
          return score == null
            ? []
            : [{ id: k.id, label: k.label, score, lost: (10 - score) * k.weight }];
        })
        // A high score on a heavy criterion can lose more points than a low one; only a score
        // below the midpoint is a weakness worth naming.
        .filter((k) => k.score < 5)
        .sort((a, b) => b.lost - a.lost)
        .slice(0, 4)
        .map(({ id, label, score }) => ({ id, label, score }));
      return { ...c, region, land, topFive: topCount(region.variant_ranks), costliest };
    }),
    variants: data.variants.length,
  };
  return cache;
}
