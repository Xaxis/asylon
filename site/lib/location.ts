import "server-only";
import type { Criterion, ThreatForWeights } from "@asylon/model";
import { type MapView, mapView } from "./map";
import { exists, readJson } from "./repo";
import { threats } from "./threats";
import type { GlobeRegion } from "./three/globe-scene";

export interface SiteRegion {
  id: string;
  name: string;
  country: string;
  group: string;
  lat: number;
  lon: number;
  why_considered: string;
  rank: number;
  resilience: number;
  feasibility: number;
  overall: number;
  /** The legal criterion that capped practicality, when one did. */
  gated: string | null;
  /** Rank under each of `SiteData.variants`, in order. */
  variant_ranks: (number | null)[];
  /** Whether every founding household can reach it: the protection rule's floors. */
  reaches: boolean;
  /** Rank on protection among the regions that reach the floors; null for the others. */
  protection_rank: number | null;
  /** That rank under each of `SiteData.protection_variants`, in order. */
  protection_variant_ranks: (number | null)[];
  scores: Record<string, number | null>;
  filled: string[];
  facts: Record<string, unknown> & { researched: Record<string, number | null> };
  nearest_target: { id: string; name: string; km: number } | null;
  fallout_from: { id: string; name: string; km: number; share: number }[];
  // biome-ignore lint/suspicious/noExplicitAny: derived JSON written by scripts/build-data.ts
  context: Record<string, any>;
  confidence: "high" | "medium" | "low" | null;
  strengths: string[];
  weaknesses: string[];
}

export interface SiteData {
  built: string;
  missing_research: string[];
  fallout: { decay_km: number; half_angle_deg: number };
  criteria: (Criterion & { weight: number; drivers: { threat: string; share: number }[] })[];
  /** Threats left out of the weights for want of a probability. */
  unweighted: string[];
  variants: { id: string; label: string }[];
  /** The published rule (model/src/choose.ts): "protection" since 2026-12-01. */
  rule: "protection" | "balanced";
  /** The legal scores a region must reach for the protection rule to rank it. */
  reach_floors: { residency: number; foreign_land: number; density_legal: number };
  /** The variants the protection rule varies: those that change only the protection weights. */
  protection_variants: { id: string; label: string }[];
  /**
   * The published choice: the primary the rule picks, and the backups the research names in
   * data/site-choice.json for the ways the primary could fail (research/sites/primary-review.md).
   */
  choice: { primary: string; backups: string[] };
  /** Each rule's own pick, primary and backups by rank, as build-data computed them. */
  choices: Record<"protection" | "balanced", { primary: string; backups: string[] }>;
  regions: SiteRegion[];
}

let cache: SiteData | undefined;
/** Every region for the 3D globe, with the chosen one and its backups marked. */
export function globeRegions(choice: { primary: string; backups: string[] }): GlobeRegion[] {
  const { regions } = siteData();
  return regions.map((r) => ({
    id: r.id,
    name: r.name,
    lat: r.lat,
    lon: r.lon,
    overall: r.overall,
    rank: r.rank,
    role: r.id === choice.primary ? "primary" : choice.backups.includes(r.id) ? "backup" : null,
  }));
}

export function siteData(): SiteData {
  if (!exists("data/derived/sites.json"))
    throw new Error("data/derived/sites.json is missing: run `pnpm data`.");
  cache ??= readJson<SiteData>("data/derived/sites.json");
  return cache;
}

export const GROUPS: Record<string, string> = {
  naw: "Western North America",
  nae: "Eastern North America",
  eu: "Europe",
  south: "Southern hemisphere and Japan",
};

/** The threats as the weight explorer needs them: no prose, just what sets the weights. */
export function weightThreats(): ThreatForWeights[] {
  return threats().map((t) => ({
    id: t.id,
    likelihood: {
      p_low: t.likelihood.p_low,
      p_high: t.likelihood.p_high,
      horizon_years: t.likelihood.horizon_years,
      scope: t.likelihood.scope,
    },
    severity: t.severity,
    location_sensitivity: {
      level: t.location_sensitivity.level,
      criteria: t.location_sensitivity.criteria,
    },
  }));
}

let views: MapView[] | undefined;
/** The world, and closer views of the two regions where most candidates sit. */
export function mapViews(): MapView[] {
  if (views) return views;
  const all = siteData().regions.map((r) => ({ id: r.id, lon: r.lon, lat: r.lat }));
  const na = siteData()
    .regions.filter((r) => r.group === "naw" || r.group === "nae")
    .map((r) => ({ id: r.id, lon: r.lon, lat: r.lat }));
  const eu = siteData()
    .regions.filter((r) => r.group === "eu")
    .map((r) => ({ id: r.id, lon: r.lon, lat: r.lat }));
  views = [
    mapView({ id: "world", label: "World", points: all }),
    mapView({
      id: "north-america",
      label: "North America",
      points: na,
      conic: { lon: -105, parallels: [40, 62] },
      pad: 0.07,
    }),
    mapView({
      id: "europe",
      label: "Europe",
      points: eu,
      conic: { lon: 5, parallels: [45, 65] },
      pad: 0.08,
    }),
  ];
  return views;
}

/**
 * A close map for one region's page: a conic centred on it, framing about 2,000 km north to south,
 * enough to take in the nearest coasts and borders, so the dot sits in a place a reader can
 * recognise. One point cannot set a frame, so the frame's corners are passed as points too.
 */
export function locatorView(r: { id: string; lon: number; lat: number }): MapView {
  const halfLat = 9;
  const halfLon = Math.min(60, (halfLat * 2) / Math.cos((r.lat * Math.PI) / 180));
  const corners = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ].map(([x = 0, y = 0], i) => ({
    id: `frame-${i}`,
    lon: r.lon + x * halfLon,
    lat: Math.max(-85, Math.min(85, r.lat + y * halfLat)),
  }));
  return mapView({
    id: `locator-${r.id}`,
    label: "Locator",
    points: [{ id: r.id, lon: r.lon, lat: r.lat }, ...corners],
    conic: { lon: r.lon, parallels: [r.lat - halfLat / 2, r.lat + halfLat / 2] },
    pad: 0,
  });
}
