/**
 * Terrain around each region's point, from the Copernicus 90 m DEM served by Open-Meteo's elevation
 * API: the point's elevation, and the relief (highest minus lowest) on a 9 x 9 grid spanning 20 km.
 * Relief within reach is what makes small hydro possible: head is free energy. Also the geomagnetic
 * latitude, from the IGRF dipole pole. Writes data/derived/relief.json.
 *
 *   node scripts/geo-relief.ts
 */
import { join } from "node:path";
import { destination, geomagneticLatitude } from "../model/src/geo.ts";
import { cached, DERIVED, regions, round, writeJson } from "./lib/repo.ts";

// The north geomagnetic (dipole) pole for 2025 from IGRF-14, as tabulated by the World Data Center
// for Geomagnetism, Kyoto: 80.8 N, 72.8 W (read 2026-11-30). It drifts about 0.05 degrees a year,
// which changes no region's latitude meaningfully.
const POLE = { lat: 80.8, lon: -72.8 };
const POLE_SOURCE =
  "IGRF-14 dipole pole, epoch 2025, WDC for Geomagnetism Kyoto, https://wdc.kugi.kyoto-u.ac.jp/poles/polesexp.html";

const STEPS = 9;
const SPAN_KM = 20;

const out: Record<string, unknown> = {};
for (const r of await regions()) {
  const pts: { lat: number; lon: number }[] = [];
  const half = SPAN_KM / 2;
  const step = SPAN_KM / (STEPS - 1);
  for (let i = 0; i < STEPS; i++) {
    for (let j = 0; j < STEPS; j++) {
      const north = -half + i * step;
      const east = -half + j * step;
      const a = destination({ lat: r.lat, lon: r.lon }, 0, north);
      pts.push(destination(a, 90, east));
    }
  }
  const all = [{ lat: r.lat, lon: r.lon }, ...pts];
  const url = `https://api.open-meteo.com/v1/elevation?latitude=${all.map((p) => p.lat.toFixed(5)).join(",")}&longitude=${all.map((p) => p.lon.toFixed(5)).join(",")}`;
  // Open-Meteo counts each coordinate as a call; a pause between regions keeps under its minute limit.
  const j = JSON.parse(
    await cached(url, `elevation/${r.id}.json`).catch(async () => {
      await new Promise((res) => setTimeout(res, 65_000));
      return cached(url, `elevation/${r.id}.json`);
    }),
  ) as { elevation: number[] };
  const [here = 0, ...grid] = j.elevation;
  // Sea cells come back as 0 or negative; relief is measured over land only.
  const land = grid.filter((e) => e > 0);
  const max = land.length ? Math.max(...land) : 0;
  const min = land.length ? Math.min(...land) : 0;
  const mean = land.length ? land.reduce((s, e) => s + e, 0) / land.length : 0;
  const sd = land.length
    ? Math.sqrt(land.reduce((s, e) => s + (e - mean) ** 2, 0) / land.length)
    : 0;
  out[r.id] = {
    elevation_m: round(here, 0),
    relief_20km_m: round(max - min, 0),
    relief_sd_m: round(sd, 0),
    land_fraction: round(land.length / grid.length, 2),
    geomagnetic_lat: round(geomagneticLatitude({ lat: r.lat, lon: r.lon }, POLE), 1),
  };
  console.log(r.id, JSON.stringify(out[r.id]));
}

await writeJson(join(DERIVED, "relief.json"), {
  sources: {
    elevation:
      "Copernicus DEM GLO-90 via Open-Meteo elevation API, https://open-meteo.com/en/docs/elevation-api",
    geomagnetic_pole: POLE_SOURCE,
  },
  computed_by: "scripts/geo-relief.ts",
  grid: `${STEPS} x ${STEPS} points spanning ${SPAN_KM} km, centred on the region point`,
  fetched: new Date().toISOString().slice(0, 10),
  regions: out,
});
