/**
 * Distance from each region to cities and major highways, from Natural Earth (public domain):
 * populated places (10m, POP_MAX is the metropolitan population) and roads (10m, "Major Highway").
 * Writes data/derived/cities.json.
 *
 *   node scripts/geo-cities.ts
 */
import { join } from "node:path";
import { distanceKm, distanceToSegmentKm, type LatLon } from "../model/src/geo.ts";
import { cached, DERIVED, regions, round, writeJson } from "./lib/repo.ts";

const NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson";

interface Place {
  name: string;
  country: string;
  pop: number;
  lat: number;
  lon: number;
}

type Geometry =
  | { type: "LineString"; coordinates: [number, number][] }
  | { type: "MultiLineString"; coordinates: [number, number][][] };

const placesJson = JSON.parse(
  await cached(
    `${NE}/ne_10m_populated_places_simple.geojson`,
    "ne_10m_populated_places_simple.geojson",
  ),
) as {
  features: { properties: Record<string, unknown>; geometry: { coordinates: [number, number] } }[];
};
const places: Place[] = placesJson.features.map((f) => ({
  name: String(f.properties.name ?? f.properties.nameascii),
  country: String(f.properties.adm0name ?? ""),
  pop: Number(f.properties.pop_max ?? 0),
  lon: f.geometry.coordinates[0],
  lat: f.geometry.coordinates[1],
}));

const roadsJson = JSON.parse(
  await cached(`${NE}/ne_10m_roads.geojson`, "ne_10m_roads.geojson"),
) as {
  features: { properties: Record<string, unknown>; geometry: Geometry | null }[];
};
// Highways: the corridors where traffic, and people on the move in a crisis, concentrate. Natural
// Earth classes roads unevenly between countries (Alaska's Parks Highway is "Secondary"), so both
// classes are measured and the corridor criterion uses the nearer.
const segments: [LatLon, LatLon][] = [];
const secondary: [LatLon, LatLon][] = [];
for (const f of roadsJson.features) {
  const type = f.properties.type;
  if (
    (type !== "Major Highway" && type !== "Beltway" && type !== "Secondary Highway") ||
    !f.geometry
  )
    continue;
  const into = type === "Secondary Highway" ? secondary : segments;
  const lines =
    f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1];
      const b = line[i];
      if (a && b)
        into.push([
          { lon: a[0], lat: a[1] },
          { lon: b[0], lat: b[1] },
        ]);
    }
  }
}

function nearest(p: LatLon, minPop: number) {
  let best: (Place & { km: number }) | undefined;
  for (const c of places) {
    if (c.pop < minPop) continue;
    const km = distanceKm(p, c);
    if (!best || km < best.km) best = { ...c, km };
  }
  return best
    ? { name: best.name, country: best.country, population: best.pop, km: round(best.km, 0) }
    : null;
}

const out: Record<string, unknown> = {};
for (const r of await regions()) {
  const p = { lat: r.lat, lon: r.lon };
  // Population of the places within 200 km: a rough measure of how many people could arrive on foot
  // or by car in a disorderly crisis. Natural Earth lists towns down to a few thousand people.
  const within = (km: number) =>
    places.filter((c) => distanceKm(p, c) <= km).reduce((s, c) => s + c.pop, 0);
  const nearestOf = (list: [LatLon, LatLon][]) => {
    let km = Number.POSITIVE_INFINITY;
    for (const [a, b] of list) {
      // Skip segments far away cheaply before the exact distance.
      if (Math.abs(a.lat - p.lat) > 6 && Math.abs(b.lat - p.lat) > 6) continue;
      km = Math.min(km, distanceToSegmentKm(p, a, b));
    }
    return Number.isFinite(km) ? round(km, 0) : null;
  };
  const highwayKm = nearestOf(segments);
  const secondaryKm = nearestOf(secondary);
  out[r.id] = {
    city_1m: nearest(p, 1_000_000),
    city_500k: nearest(p, 500_000),
    city_100k: nearest(p, 100_000),
    town_10k: nearest(p, 10_000),
    pop_within_100km: within(100),
    pop_within_200km: within(200),
    major_highway_km: highwayKm,
    secondary_highway_km: secondaryKm,
    corridor_km: Math.min(
      highwayKm ?? Number.POSITIVE_INFINITY,
      secondaryKm ?? Number.POSITIVE_INFINITY,
    ),
  };
}

await writeJson(join(DERIVED, "cities.json"), {
  source:
    "Natural Earth 10m populated places (pop_max) and 10m roads (Major Highway, Beltway, Secondary Highway), v5.1.2, public domain, https://www.naturalearthdata.com/",
  computed_by: "scripts/geo-cities.ts",
  places: places.length,
  highway_segments: segments.length + secondary.length,
  regions: out,
});
console.log(
  `cities.json: ${Object.keys(out).length} regions, ${places.length} places, ${segments.length + secondary.length} highway segments`,
);
