import "server-only";
import { list, readJson } from "./repo";

export interface Source {
  key: string;
  title: string;
  authors?: string;
  publisher?: string;
  date?: string;
  url?: string;
  doi?: string;
  type?: string;
  accessed?: string;
  note?: string;
  /** The name a citation goes by when its authors would not shorten well ("FRED", "Ready.gov"). */
  short?: string;
  /** Which research tracks cite it. */
  tracks: string[];
}

let cache: Map<string, Source> | undefined;

/** Every source in research/sources/*.json, merged by key. */
export function sources(): Map<string, Source> {
  if (cache) return cache;
  const out = new Map<string, Source>();
  for (const file of list("research/sources", ".json")) {
    const track = file.replace(/\.json$/, "");
    const rows = readJson<Omit<Source, "tracks">[]>(`research/sources/${file}`);
    for (const s of rows) {
      if (!s?.key) continue;
      const had = out.get(s.key);
      if (had) {
        if (!had.tracks.includes(track)) had.tracks.push(track);
      } else out.set(s.key, { ...s, tracks: [track] });
    }
  }
  cache = out;
  return out;
}

export function sourceUrl(s: Source): string | undefined {
  if (s.url) return s.url;
  if (s.doi) return `https://doi.org/${s.doi}`;
  return undefined;
}
