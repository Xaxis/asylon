/**
 * Distance from each region to the nearest major transport corridor: OpenStreetMap ways tagged
 * highway=motorway or highway=trunk, the classes OSM uses consistently worldwide for a country's
 * main through-routes. Queried through the Overpass API in widening rings. Writes
 * data/derived/corridors.json. OpenStreetMap data is (c) OpenStreetMap contributors, ODbL.
 *
 *   node scripts/geo-corridors.ts
 */
import { join } from "node:path";
import { distanceToSegmentKm } from "../model/src/geo.ts";
import { cached, DERIVED, regions, round, writeJson } from "./lib/repo.ts";

const OVERPASS = "https://overpass-api.de/api/interpreter";
const RINGS_KM = [25, 80, 250];

interface Way {
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
}

async function ways(lat: number, lon: number, km: number, id: string): Promise<Way[]> {
  const q = `[out:json][timeout:180];way["highway"~"^(motorway|trunk)$"](around:${km * 1000},${lat},${lon});out geom qt;`;
  const text = await cached(OVERPASS, `overpass/${id}-${km}km.json`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ data: q }).toString(),
  });
  return (JSON.parse(text) as { elements: Way[] }).elements;
}

const out: Record<string, unknown> = {};
for (const r of await regions()) {
  const p = { lat: r.lat, lon: r.lon };
  let found: { km: number; name: string; ref: string; kind: string } | null = null;
  for (const ring of RINGS_KM) {
    const list = await ways(r.lat, r.lon, ring, r.id);
    for (const w of list) {
      const g = w.geometry ?? [];
      for (let i = 1; i < g.length; i++) {
        const a = g[i - 1];
        const b = g[i];
        if (!a || !b) continue;
        const km = distanceToSegmentKm(p, a, b);
        if (!found || km < found.km) {
          found = { km, name: w.tags?.name ?? "", ref: w.tags?.ref ?? "", kind: w.tags?.highway ?? "" };
        }
      }
    }
    if (found) break;
  }
  out[r.id] = found
    ? { km: round(found.km, 0), name: found.name, ref: found.ref, kind: found.kind }
    : { km: null, note: `no motorway or trunk within ${RINGS_KM.at(-1)} km` };
  console.log(r.id, JSON.stringify(out[r.id]));
}

await writeJson(join(DERIVED, "corridors.json"), {
  source: "OpenStreetMap via the Overpass API, ways tagged highway=motorway or highway=trunk. (c) OpenStreetMap contributors, ODbL.",
  computed_by: "scripts/geo-corridors.ts",
  fetched: new Date().toISOString().slice(0, 10),
  regions: out,
});
