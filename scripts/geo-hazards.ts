/**
 * Volcanic and seismic exposure of each region, from two global catalogues:
 * - the Smithsonian Global Volcanism Program's Holocene volcano list (Volcanoes of the World), via
 *   its public WFS service: the nearest Holocene volcano, and how many lie within 100 and 300 km;
 * - the USGS ComCat earthquake catalogue, via its FDSN event service: counts of M6+ within 150 km and
 *   M7+ within 300 km since 1900, and the largest event within 300 km;
 * - Natural Earth's 1:10m coastline: the straight-line distance from the region's point to the
 *   nearest sea coast (lake shores are not coastline), and where that coast is.
 * Writes data/derived/hazards.json.
 *
 *   node scripts/geo-hazards.ts
 */
import { join } from "node:path";
import { distanceKm } from "../model/src/geo.ts";
import { cached, DERIVED, regions, round, writeJson } from "./lib/repo.ts";

const GVP =
  "https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows?service=WFS&version=2.0.0&request=GetFeature&typeName=GVP-VOTW:Smithsonian_VOTW_Holocene_Volcanoes&outputFormat=application%2Fjson";

interface Volcano {
  name: string;
  country: string;
  lat: number;
  lon: number;
  lastEruption: number | null;
  type: string;
}

const gvp = JSON.parse(await cached(GVP, "gvp-holocene-volcanoes.json")) as {
  features: {
    properties: Record<string, unknown>;
    geometry: { coordinates: [number, number] } | null;
  }[];
};
const volcanoes: Volcano[] = gvp.features
  .filter((f) => f.geometry)
  .map((f) => ({
    name: String(f.properties.Volcano_Name ?? ""),
    country: String(f.properties.Country ?? ""),
    lon: f.geometry?.coordinates[0] ?? 0,
    lat: f.geometry?.coordinates[1] ?? 0,
    lastEruption:
      typeof f.properties.Last_Eruption_Year === "number" ? f.properties.Last_Eruption_Year : null,
    type: String(f.properties.Primary_Volcano_Type ?? ""),
  }));

const NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson";
const coastline = JSON.parse(
  await cached(`${NE}/ne_10m_coastline.geojson`, "ne_10m_coastline.geojson"),
) as {
  features: { geometry: { type: string; coordinates: number[][] | number[][][] } }[];
};
const coastLines: number[][][] = coastline.features.flatMap((f) =>
  f.geometry.type === "MultiLineString"
    ? (f.geometry.coordinates as number[][][])
    : [f.geometry.coordinates as number[][]],
);

const EARTH_KM = 6371.0088;
const RAD = Math.PI / 180;
/**
 * The nearest point of the sea coast to `p`, measured on a plane tangent at `p`: exact enough for the
 * nearest coast, which is the only one that counts. Each segment is shifted across the antimeridian
 * as a whole, so a segment on the far side of the globe never seems to pass through `p`.
 */
function nearestCoast(p: { lat: number; lon: number }) {
  const kx = EARTH_KM * RAD * Math.cos(p.lat * RAD);
  const ky = EARTH_KM * RAD;
  let best = Number.POSITIVE_INFINITY;
  let at: [number, number] = [p.lat, p.lon];
  for (const line of coastLines)
    for (let i = 1; i < line.length; i++) {
      const [ax = 0, ay = 0] = line[i - 1] ?? [];
      const [bx = 0, by = 0] = line[i] ?? [];
      if (Math.abs(ay - p.lat) > 20 && Math.abs(by - p.lat) > 20) continue;
      let dax = ax - p.lon;
      if (dax > 180) dax -= 360;
      if (dax < -180) dax += 360;
      const dbx = dax + (bx - ax);
      const [x1, y1, x2, y2] = [dax * kx, (ay - p.lat) * ky, dbx * kx, (by - p.lat) * ky];
      const [dx, dy] = [x2 - x1, y2 - y1];
      const len = dx * dx + dy * dy;
      const s = len ? Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / len)) : 0;
      const d = Math.hypot(x1 + s * dx, y1 + s * dy);
      if (d < best) {
        best = d;
        at = [ay + s * (by - ay), ax + s * (bx - ax)];
      }
    }
  return { km: round(best, 0), lat: round(at[0], 2), lon: round(at[1], 2) };
}

const FDSN = "https://earthquake.usgs.gov/fdsnws/event/1";

async function quakeCount(
  id: string,
  lat: number,
  lon: number,
  km: number,
  minMag: number,
): Promise<number> {
  const url = `${FDSN}/count?format=geojson&starttime=1900-01-01&endtime=2026-11-01&latitude=${lat}&longitude=${lon}&maxradiuskm=${km}&minmagnitude=${minMag}`;
  const text = await cached(url, `usgs/${id}-m${minMag}-${km}km.json`);
  return Number((JSON.parse(text) as { count: number }).count);
}

async function largest(id: string, lat: number, lon: number, km: number) {
  const url = `${FDSN}/query?format=geojson&starttime=1900-01-01&endtime=2026-11-01&latitude=${lat}&longitude=${lon}&maxradiuskm=${km}&minmagnitude=5.5&orderby=magnitude&limit=1`;
  const text = await cached(url, `usgs/${id}-largest-${km}km.json`);
  const f = (
    JSON.parse(text) as { features: { properties: { mag: number; place: string; time: number } }[] }
  ).features[0];
  return f
    ? {
        mag: f.properties.mag,
        place: f.properties.place,
        year: new Date(f.properties.time).getUTCFullYear(),
      }
    : null;
}

const out: Record<string, unknown> = {};
for (const r of await regions()) {
  const p = { lat: r.lat, lon: r.lon };
  const near = volcanoes.map((v) => ({ ...v, km: distanceKm(p, v) })).sort((a, b) => a.km - b.km);
  const first = near[0];
  const recent = near.find((v) => v.lastEruption !== null && v.lastEruption >= 1900);
  out[r.id] = {
    volcano_nearest: first
      ? {
          name: first.name,
          country: first.country,
          km: round(first.km, 0),
          last_eruption: first.lastEruption,
          type: first.type,
        }
      : null,
    volcano_nearest_active_since_1900: recent
      ? { name: recent.name, km: round(recent.km, 0), last_eruption: recent.lastEruption }
      : null,
    volcanoes_within_100km: near.filter((v) => v.km <= 100).length,
    volcanoes_within_300km: near.filter((v) => v.km <= 300).length,
    quakes_m6_150km: await quakeCount(r.id, r.lat, r.lon, 150, 6),
    quakes_m7_300km: await quakeCount(r.id, r.lat, r.lon, 300, 7),
    quake_largest_300km: await largest(r.id, r.lat, r.lon, 300),
    coast: nearestCoast(p),
  };
  console.log(r.id, JSON.stringify(out[r.id]));
}

await writeJson(join(DERIVED, "hazards.json"), {
  sources: {
    volcanoes:
      "Global Volcanism Program, Smithsonian Institution, Volcanoes of the World (Holocene list), WFS https://webservices.volcano.si.edu/",
    earthquakes:
      "USGS ComCat via FDSN event web service, https://earthquake.usgs.gov/fdsnws/event/1/, events 1900-01-01 to 2026-11-01",
    coast: `Natural Earth 1:10m coastline v5.1.2, ${NE}/ne_10m_coastline.geojson: straight-line km from the region's point to the nearest sea coast`,
  },
  computed_by: "scripts/geo-hazards.ts",
  fetched: new Date().toISOString().slice(0, 10),
  volcanoes: volcanoes.length,
  regions: out,
});
