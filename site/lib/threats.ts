import "server-only";
import { over25 } from "@asylon/model";
import { list, readJson } from "./repo";
import { inSentence } from "./text";

export { over25 };

export interface Threat {
  id: string;
  category: string;
  name: string;
  summary: string;
  mechanism: string;
  likelihood: {
    p_low: number | null;
    p_high: number | null;
    horizon_years: number;
    scope?: "world" | "region";
    annual_rate?: number | null;
    basis: string;
    /** The high end's basis, where it differs from the low end's (data/SCHEMA.md). */
    high_basis?: string;
    note: string;
    sources: string[];
  };
  horizon: "near" | "mid" | "long";
  severity: number;
  /** Observable signs a village could watch for. */
  warning_signs: string[];
  /** What reduces the harm, most effective first. */
  defenses: string[];
  defensibility: {
    level: number;
    village_can_defend: string;
    village_can_soften: string;
    village_cannot_touch: string;
  };
  location_sensitivity: { level: number; criteria: string[]; note: string };
  infrastructure: string[];
  sources: string[];
  /** The research file it came from, for linking. */
  track: string;
}

export const CATEGORY: Record<string, { label: string; order: number }> = {
  ai: { label: "Advanced AI", order: 1 },
  bio: { label: "Pandemics and biology", order: 2 },
  war: { label: "Nuclear war", order: 3 },
  grid: { label: "Grid and space weather", order: 4 },
  natural: { label: "Natural hazards", order: 5 },
  climate: { label: "Climate", order: 6 },
  social: { label: "Social and economic", order: 7 },
};
export const categoryLabel = (c: string) => CATEGORY[c]?.label ?? c;

/** The scales as data/SCHEMA.md defines them. */
export const SEVERITY: Record<number, string> = {
  1: "Local or brief disruption",
  2: "Regional disruption for weeks to months",
  3: "National disruption with many deaths",
  4: "Global catastrophe or lasting setback",
  5: "Existential or near-total",
};

export const DEFENSIBILITY: Record<number, { label: string; short: string; tag: string }> = {
  0: {
    label: "A village cannot change the harm to its members",
    short: "Cannot touch",
    tag: "cannot",
  },
  1: { label: "A village can soften the harm to its members", short: "Can soften", tag: "soften" },
  2: { label: "A village can largely defend its members", short: "Largely defends", tag: "defend" },
  3: { label: "A village can fully defend its members", short: "Fully defends", tag: "defend" },
};

export const HORIZON: Record<string, string> = {
  near: "Now to 2036",
  mid: "2036 to 2051",
  long: "2051 to 2076",
};

export const BASIS: Record<string, string> = {
  forecast: "Forecasting platforms",
  survey: "Expert survey",
  register: "Government risk register",
  "historical-rate": "Historical rate",
  model: "Published model",
  // No published forecast exists, so the range is the project's own, from the evidence it cites.
  "expert-judgment": "Our judgment, from the evidence cited",
  none: "No credible estimate",
};

/** The village systems a threat's `infrastructure` names, as the village write-up heads them. */
export const INFRASTRUCTURE: Record<string, string> = {
  water: "Water",
  food: "Food",
  energy: "Energy",
  shelter: "Shelter",
  health: "Health",
  comms: "Communications",
  knowledge: "Knowledge",
  compute: "Compute",
  economy: "Economy",
  security: "Security",
  governance: "Governance",
};

/** The threats before and after this one in its own field, in the order the threats page lists them. */
export function neighbours(t: Threat): { prev: Threat | null; next: Threat | null } {
  const field = threats().filter((x) => x.category === t.category);
  const i = field.findIndex((x) => x.id === t.id);
  return { prev: field[i - 1] ?? null, next: field[i + 1] ?? null };
}

let cache: Threat[] | undefined;
export function threats(): Threat[] {
  if (cache) return cache;
  const out: Threat[] = [];
  for (const file of list("data/threats", ".json")) {
    const track = file.replace(/\.json$/, "");
    for (const t of readJson<Omit<Threat, "track">[]>(`data/threats/${file}`))
      out.push({ ...t, track });
  }
  out.sort(
    (a, b) =>
      (CATEGORY[a.category]?.order ?? 99) - (CATEGORY[b.category]?.order ?? 99) ||
      b.severity - a.severity ||
      a.name.localeCompare(b.name),
  );
  cache = out;
  return out;
}

export function pct(p: number | null): string {
  if (p === null) return "unknown";
  if (p >= 0.995) return "near certain";
  if (p >= 0.1) return `${Math.round(p * 100)}%`;
  if (p >= 0.01) return `${(p * 100).toFixed(1).replace(/\.0$/, "")}%`;
  if (p >= 0.001) return `${(p * 100).toFixed(2).replace(/0$/, "")}%`;
  return `1 in ${Math.round(1 / p).toLocaleString("en-US")}`;
}

/**
 * What a reader must know before comparing a threat's chance with another's, in a few words; or
 * null. A chance for the most exposed candidate region is not the chance everywhere, and a range
 * that is the project's own judgment is not a published estimate.
 */
export function qualifier(t: Threat): string | null {
  if (t.likelihood.scope === "region") return "most exposed region";
  if (t.likelihood.basis === "expert-judgment") return "our judgment";
  return null;
}

/** Where the range comes from, in words: its basis, and the high end's where that differs. */
export function basisText(t: Threat): string {
  const low = BASIS[t.likelihood.basis] ?? t.likelihood.basis;
  const high = t.likelihood.high_basis;
  if (!high) return low;
  return `${low}; the high end is ${high === "expert-judgment" ? "our judgment" : inSentence(BASIS[high] ?? high)}`;
}

/** The range as its source gives it, when that is over another period than 25 years; or null. */
export function sourceRangeText(t: Threat): string | null {
  const { p_low, p_high, horizon_years } = t.likelihood;
  if (horizon_years === 25 || (p_low === null && p_high === null)) return null;
  const range =
    p_low === null
      ? `up to ${pct(p_high)}`
      : p_high === null
        ? `at least ${pct(p_low)}`
        : p_low === p_high
          ? pct(p_low)
          : `${pct(p_low)} to ${pct(p_high)}`;
  return `The source gives ${range} over ${horizon_years} years; restated over 25 assuming a constant yearly rate.`;
}

export function rangeText(t: Threat): string {
  const lo = over25(t.likelihood.p_low, t.likelihood.horizon_years);
  const hi = over25(t.likelihood.p_high, t.likelihood.horizon_years);
  if (lo === null && hi === null) return "No credible estimate";
  if (hi === null) return `At least ${pct(lo)}`;
  if (lo === null) return `Up to ${pct(hi)}`;
  if (Math.abs(lo - hi) < 1e-9) return pct(lo);
  return `${pct(lo)} to ${pct(hi)}`;
}

/** The research write-up for a threat track. */
export const trackDoc = (track: string) => `/research/threats/${track}`;
