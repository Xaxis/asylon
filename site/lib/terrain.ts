import "server-only";
import { exists, readJson } from "./repo";
import { sources } from "./sources";

/** A dataset the ground is drawn from, for a credit line. */
export interface Credit {
  key: string;
  label: string;
  url: string | undefined;
  /** The notice the dataset's licence asks for, when it asks for one. */
  notice: string | null;
}

/** A region's ground for the 3D village and the page heads' contour lines (scripts/geo-terrain.ts). */
export interface Ground {
  /** The region id; its files are /terrain/<id>.json, .bin and .land.bin. */
  id: string;
  /** Where the square is, in words: "a ridge above Bryant Creek, Ozark County, Missouri". */
  place: string;
  /** The elevation dataset, for the credit line. */
  source: { key: string; label: string; url: string | undefined };
  /** The notice the dataset's licence asks for, when it asks for one. */
  attribution: string | null;
  /** The heights of the land around the square, when they come from another dataset than its own. */
  around: Credit | null;
  /** The land cover the scene draws its woods, grass, crops, water and built land from. */
  cover: Credit;
}

interface TerrainFile {
  region: string;
  source: string;
  place: string;
  attribution: string | null;
  land: { source: string; attribution: string };
  ring: { sources: string[]; attribution: string | null };
}

const LABELS: Record<string, string> = {
  usgs2026_3dep: "USGS elevation data",
  copernicus2026glo30: "Copernicus elevation data",
  ideuy2026mdt: "Uruguay's national terrain model",
  linz2026westcoastdem: "the West Coast's 1 m LiDAR survey",
  esa2026worldcover: "ESA WorldCover",
};

const credit = (key: string, notice: string | null): Credit => ({
  key,
  label: LABELS[key] ?? "open data",
  url: sources().get(key)?.url,
  notice,
});

/** The ground built for a region, or null when scripts/geo-terrain.ts made none. */
export function ground(id: string): Ground | null {
  const rel = `site/public/terrain/${id}.json`;
  if (!/^[a-z0-9-]+$/.test(id) || !exists(rel)) return null;
  const f = readJson<TerrainFile>(rel);
  const other = f.ring.sources.find((s) => s !== f.source);
  return {
    id,
    place: f.place,
    source: {
      key: f.source,
      label: LABELS[f.source] ?? "elevation data",
      url: sources().get(f.source)?.url,
    },
    attribution: f.attribution,
    around: other ? credit(other, f.ring.attribution) : null,
    cover: credit(f.land.source, f.land.attribution),
  };
}

/** Every region with ground, by id. */
export function grounds(): Record<string, Ground> {
  const { regions } = readJson<{ regions: string[] }>("site/public/terrain/index.json");
  return Object.fromEntries(
    regions.flatMap((id) => {
      const g = ground(id);
      return g ? [[id, g]] : [];
    }),
  );
}
