/**
 * The location choice, by the published rule or under settings the owner can change from the admin
 * panel: which rule, the floors a region must reach, how much protection weighs against
 * practicality, the legal gate, how severity and unknown odds count, a multiplier on any
 * criterion's weight, and regions left out. With no settings it reproduces the published ranking
 * and the published choice (data/derived/sites.json) exactly; the site shows both whenever they
 * differ, so a changed setting is never passed off as the research's own result.
 *
 * Two rules (research/sites/primary-review.md):
 * - "protection", published since 2026-12-01: only regions every founding household can reach
 *   (residency, land ownership and a lawful cluster, each at or above its floor) are ranked, by
 *   protection alone, under every variant that changes only the protection weights; the primary is
 *   the one in the top five under the most of them. The project's aim is to be as safe as
 *   practical, so practicality decides whether a place is open to the group, not how safe it is.
 * - "balanced", published before: every region ranked by the geometric mean of protection and
 *   practicality, under every variant.
 */
import {
  type Assumptions,
  axisScore,
  CRITERIA,
  DEFAULT_ASSUMPTIONS,
  equalResilienceWeights,
  FEASIBILITY_WEIGHTS,
  type Ranked,
  rank,
  type Scores,
  type ThreatForWeights,
  threatWeights,
  VARIANTS,
} from "./scoring.ts";
import { chooseSites } from "./sites.ts";

export type ChoiceRule = "protection" | "balanced";
export const PUBLISHED_RULE: ChoiceRule = "protection";

/** The legal scores (0 to 10) a region must reach for every founding household to go there. */
export interface ReachFloors {
  residency: number;
  foreign_land: number;
  density_legal: number;
}
/**
 * The published floors: a household of US citizens can live there and own the land (6 of 10; the
 * residency criterion is scored for US citizens), and
 * a village is not barred (4 of 10: lawful, if only by a consent). research/sites/primary-review.md
 * tries 5 for the cluster and 4 for residency.
 */
export const REACH_FLOORS: ReachFloors = { residency: 6, foreign_land: 6, density_legal: 4 };

/** The variants that change only how protection is weighed: the ones the protection rule varies. */
export const PROTECTION_VARIANTS = VARIANTS.filter(
  (v) => !("balance" in v.change) && !("gate" in v.change),
);

/** Whether a region's legal scores all reach their floors. A missing score does not. */
export function reaches(scores: Scores, floors: ReachFloors = REACH_FLOORS): boolean {
  return (Object.keys(floors) as (keyof ReachFloors)[]).every((k) => {
    const v = scores[k];
    return v !== null && v !== undefined && v >= floors[k];
  });
}

/** What the owner may set. Each field left out keeps the published default. */
export interface LocationSettings {
  /** Which rule chooses. Published: "protection". */
  rule?: ChoiceRule;
  /** The protection rule's floors, any of them. Published: REACH_FLOORS. */
  floors?: Partial<ReachFloors>;
  /** Protection's share of the overall score, 0 to 1. Published: 0.5. */
  balance?: number;
  /** Cap practicality where a member could not stay, own land or build a village. Published: on. */
  gate?: boolean;
  /** How much each level of severity counts against the one below. Published: 10. */
  severityStep?: number;
  /** The odds over 25 years given to a threat with none published. Published: none (no weight). */
  unknownP?: number | null;
  /** Weigh every protection criterion the same instead of by the threats. Published: off. */
  equalResilience?: boolean;
  /** A multiplier on a criterion's weight after the threats set it: 0 drops it, 2 doubles it. */
  scale?: Record<string, number>;
  /** Regions that may not be chosen. They are still ranked and shown. */
  exclude?: string[];
}

export interface RegionToRank {
  id: string;
  country: string;
  scores: Scores;
}

export interface RankedUnder extends Ranked {
  /** Rank on the overall (balanced) score. */
  rank: number;
  /** The overall rank under each of VARIANTS, varied one at a time from these settings. */
  variant_ranks: (number | null)[];
  /** Whether every founding household can reach it (the protection rule's floors). */
  reaches: boolean;
  /** Rank on protection among the regions that reach the floors; null for the others. */
  protection_rank: number | null;
  /** That rank under each of PROTECTION_VARIANTS. */
  protection_variant_ranks: (number | null)[];
}

type Choice = { primary: string; backups: string[] };

/** The settings as the ranking's assumptions, defaults filled in. */
export function assumptionsOf(s: LocationSettings = {}): Assumptions {
  return {
    ...DEFAULT_ASSUMPTIONS,
    ...(s.balance !== undefined ? { balance: s.balance } : {}),
    ...(s.gate !== undefined ? { gate: s.gate } : {}),
    ...(s.severityStep !== undefined ? { severityStep: s.severityStep } : {}),
    ...(s.unknownP !== undefined ? { unknownP: s.unknownP } : {}),
    ...(s.equalResilience ? { equalResilience: true } : {}),
  };
}

/** Every criterion's weight under a set of assumptions, each times its multiplier. */
export function weightsUnder(
  threats: ThreatForWeights[],
  a: Assumptions,
  scale: Record<string, number> = {},
): Record<string, number> {
  const resilience = a.equalResilience
    ? equalResilienceWeights()
    : threatWeights(threats, a).weights;
  const w: Record<string, number> = { ...resilience, ...FEASIBILITY_WEIGHTS };
  for (const c of CRITERIA)
    if (scale[c.id] !== undefined) w[c.id] = (w[c.id] ?? 0) * (scale[c.id] as number);
  return w;
}

/**
 * The ranking and the choice under the owner's settings. Each rule picks with chooseSites (the
 * region in the top five under the most of its variants, then backups from other countries), every
 * variant changing one assumption away from the owner's, not the published, starting point, and
 * excluded regions skipped. Both rules' picks are returned, each null when that rule has no region
 * left to pick (high floors leave the protection rule none, though the balanced rule may be in
 * force); `choice` is the one in force, and a rule in force with nothing to pick is an error the
 * settings refuse first (site/lib/settings.ts rankingProblem).
 */
export function chooseUnder(
  regions: RegionToRank[],
  threats: ThreatForWeights[],
  s: LocationSettings = {},
): {
  rule: ChoiceRule;
  floors: ReachFloors;
  assumptions: Assumptions;
  weights: Record<string, number>;
  ranked: RankedUnder[];
  choice: Choice;
  choices: Record<ChoiceRule, Choice | null>;
} {
  const rule = s.rule ?? PUBLISHED_RULE;
  const floors = { ...REACH_FLOORS, ...(s.floors ?? {}) };
  const base = assumptionsOf(s);
  const scale = s.scale ?? {};
  const excluded = new Set(s.exclude ?? []);
  const country = new Map(regions.map((r) => [r.id, r.country]));

  // Balanced: every region on the overall score.
  const under = (a: Assumptions) => rank(regions, weightsUnder(threats, a, scale), a);
  const ranked = under(base);
  const variantRanks = VARIANTS.map((v) => {
    const list = under({ ...base, ...v.change });
    return new Map(list.map((r, i) => [r.id, i + 1]));
  });

  // Protection: the regions that reach the floors, on protection alone.
  const open = regions.filter((r) => reaches(r.scores, floors));
  const byProtection = (a: Assumptions) => {
    const w = weightsUnder(threats, a, scale);
    return open
      .map((r) => ({ id: r.id, p: axisScore(r.scores, w, "resilience") }))
      .sort((x, y) => y.p - x.p)
      .map((r) => r.id);
  };
  const protectionRank = new Map(byProtection(base).map((id, i) => [id, i + 1]));
  const protectionVariantRanks = PROTECTION_VARIANTS.map(
    (v) => new Map(byProtection({ ...base, ...v.change }).map((id, i) => [id, i + 1])),
  );

  const out: RankedUnder[] = ranked.map((r, i) => ({
    ...r,
    rank: i + 1,
    variant_ranks: variantRanks.map((m) => m.get(r.id) ?? null),
    reaches: protectionRank.has(r.id),
    protection_rank: protectionRank.get(r.id) ?? null,
    protection_variant_ranks: protectionVariantRanks.map((m) => m.get(r.id) ?? null),
  }));
  const pick = (
    list: { id: string; rank: number | null; variant_ranks: (number | null)[] }[],
  ): Choice | null => {
    const left = list.filter((r) => !excluded.has(r.id));
    return left.length
      ? chooseSites(left.map((r) => ({ ...r, country: country.get(r.id) ?? "" })))
      : null;
  };
  const choices: Record<ChoiceRule, Choice | null> = {
    balanced: pick(out),
    protection: pick(
      out
        .filter((r) => r.reaches)
        .map((r) => ({
          id: r.id,
          rank: r.protection_rank,
          variant_ranks: r.protection_variant_ranks,
        })),
    ),
  };
  const choice = choices[rule];
  if (!choice) throw new Error(`chooseUnder: the ${rule} rule has no region left to pick`);
  return {
    rule,
    floors,
    assumptions: base,
    weights: weightsUnder(threats, base, scale),
    ranked: out,
    choice,
    choices,
  };
}
