/** Paths, the region list, cached downloads and JSON output for the scripts. */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { parseCsv } from "../../model/src/csv.ts";

export const ROOT = join(import.meta.dirname, "..", "..");
export const DATA = join(ROOT, "data");
export const DERIVED = join(DATA, "derived");
export const CACHE = join(DATA, "raw", "cache");

export interface Region {
  id: string;
  name: string;
  country: string;
  group: string;
  lat: number;
  lon: number;
  why_considered: string;
}

export async function regions(): Promise<Region[]> {
  const rows = parseCsv(await readFile(join(DATA, "regions.csv"), "utf8"));
  return rows.map((r) => ({
    id: r.id ?? "",
    name: r.name ?? "",
    country: r.country ?? "",
    group: r.group ?? "",
    lat: Number(r.lat),
    lon: Number(r.lon),
    why_considered: r.why_considered ?? "",
  }));
}

// A generic client name: nothing about who runs the scripts goes to the services they call.
const UA = "asylon-research-scripts/1.0 (+https://asylon.space)";

/**
 * Downloads `url` once into data/raw/cache/<name> and returns its text. Re-runs read the cached copy;
 * delete the file to fetch again. Retries transient failures with backoff.
 */
export async function cached(url: string, name: string, init?: RequestInit): Promise<string> {
  const file = join(CACHE, name);
  if (existsSync(file)) return readFile(file, "utf8");
  await mkdir(dirname(file), { recursive: true });
  const text = await download(url, (res) => res.text(), init);
  await writeFile(file, text);
  return text;
}

/**
 * Fetches `url` and reads its body with `read`, retrying transient failures (a 429, a 5xx, a dropped
 * connection mid-body) with backoff. For downloads that are cached in some other form than as text.
 */
export async function download<T>(
  url: string,
  read: (res: Response) => Promise<T>,
  init?: RequestInit,
): Promise<T> {
  let last: unknown;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        headers: { "user-agent": UA, ...(init?.headers ?? {}) },
        signal: AbortSignal.timeout(120_000),
      });
      if (res.status === 429 || res.status >= 500) throw new Error(`${res.status} from ${url}`);
      if (!res.ok)
        throw new Error(
          `${res.status} ${res.statusText} from ${url}: ${(await res.text()).slice(0, 300)}`,
        );
      return await read(res);
    } catch (e) {
      last = e;
      if (e instanceof Error && /^4\d\d /.test(e.message) && !e.message.startsWith("429")) throw e;
      await new Promise((r) => setTimeout(r, 1500 * 2 ** attempt));
    }
  }
  throw last;
}

export async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

export async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

export const round = (x: number, digits = 1) => Math.round(x * 10 ** digits) / 10 ** digits;
