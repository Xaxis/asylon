/**
 * The location choice under settings the owner can change from the admin panel: how much protection
 * weighs against practicality, the legal gate, how severity and unknown odds count, a multiplier on
 * any criterion's weight, and regions left out. With no settings it reproduces the published
 * ranking and the published choice (data/derived/sites.json) exactly; the site shows both whenever
 * they differ, so a changed setting is never passed off as the research's own result.
 */
import {
  type Assumptions,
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

/** What the owner may set. Each field left out keeps the published default. */
export interface LocationSettings {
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
  rank: number;
  /** The region's rank under each of VARIANTS, varied one at a time from these settings. */
  variant_ranks: (number | null)[];
}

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
 * The ranking and the choice under the owner's settings. The choice applies the published rule
 * (chooseSites: the region in the top five under the most variants, then backups from other
 * countries), with every variant changing one assumption away from the owner's, not the published,
 * starting point, and excluded regions skipped.
 */
export function chooseUnder(
  regions: RegionToRank[],
  threats: ThreatForWeights[],
  s: LocationSettings = {},
): {
  assumptions: Assumptions;
  weights: Record<string, number>;
  ranked: RankedUnder[];
  choice: { primary: string; backups: string[] };
} {
  const base = assumptionsOf(s);
  const scale = s.scale ?? {};
  const under = (a: Assumptions) => rank(regions, weightsUnder(threats, a, scale), a);
  const ranked = under(base);
  const variantRanks = VARIANTS.map((v) => {
    const list = under({ ...base, ...v.change });
    return new Map(list.map((r, i) => [r.id, i + 1]));
  });
  const country = new Map(regions.map((r) => [r.id, r.country]));
  const out: RankedUnder[] = ranked.map((r, i) => ({
    ...r,
    rank: i + 1,
    variant_ranks: variantRanks.map((m) => m.get(r.id) ?? null),
  }));
  const excluded = new Set(s.exclude ?? []);
  const choice = chooseSites(
    out.filter((r) => !excluded.has(r.id)).map((r) => ({ ...r, country: country.get(r.id) ?? "" })),
  );
  return { assumptions: base, weights: weightsUnder(threats, base, scale), ranked: out, choice };
}
