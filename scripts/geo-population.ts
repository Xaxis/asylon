/**
 * People living within 50, 100 and 200 km of each region's point, from the JRC Global Human
 * Settlement Layer population grid (GHS-POP R2023A, epoch 2025, 1 km cells in World Mollweide,
 * CC BY 4.0). One rule everywhere: every cell whose centre lies within the distance counts, so small
 * towns and farms are in, and no city is counted by its city limits in one country and its metro
 * area in the next. Epoch 2025 is JRC's projection from census-based GPWv4.11 counts, not a census.
 * Fetches only the 1000 km tiles that the 200 km discs touch. Writes data/derived/population.json.
 *
 *   node scripts/geo-population.ts                  every region
 *   node scripts/geo-population.ts --at LAT,LON ... any points, printed (to check against a census)
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { crc32, inflateRawSync } from "node:zlib";
import { fromArrayBuffer } from "geotiff";
import { destination, distanceKm, type LatLon } from "../model/src/geo.ts";
import { CACHE, cached, DERIVED, download, regions, writeJson } from "./lib/repo.ts";

const PRODUCT = "GHS_POP_E2025_GLOBE_R2023A_54009_1000_V1_0";
const TILES = `https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/GHS_POP_E2025_GLOBE_R2023A_54009_1000/V1-0/tiles`;
// The tile index behind the GHSL download page: each tile's id and its bounds in metres.
const INDEX =
  "https://human-settlement.emergency.copernicus.eu/data/tilesDLD/tilesDLD_POP_2025_1k_54009.json";
const RADII_KM = [50, 100, 200] as const;
const MAX_KM = 200;

// World Mollweide (ESRI:54009) is the spherical Mollweide on a sphere of the WGS84 semi-major axis:
// the GHSL grid spans x = +-18,041,000 m, which is 2 sqrt(2) R rounded up to the kilometre.
const R = 6378137;

function mollweide(p: LatLon): { x: number; y: number } {
  const phi = (p.lat * Math.PI) / 180;
  // Solve 2t + sin 2t = pi sin(phi) for the auxiliary angle t (Newton; the poles are exact).
  let t = phi;
  if (Math.abs(phi) < Math.PI / 2 - 1e-9) {
    for (let i = 0; i < 30; i++) {
      const f = 2 * t + Math.sin(2 * t) - Math.PI * Math.sin(phi);
      t -= f / (2 + 2 * Math.cos(2 * t));
      if (Math.abs(f) < 1e-13) break;
    }
  }
  return {
    x: ((R * 2 * Math.SQRT2) / Math.PI) * ((p.lon * Math.PI) / 180) * Math.cos(t),
    y: R * Math.SQRT2 * Math.sin(t),
  };
}

function inverseMollweide(x: number, y: number): LatLon | null {
  const s = y / (R * Math.SQRT2);
  if (Math.abs(s) > 1) return null;
  const t = Math.asin(s);
  const lon = (Math.PI * x) / (2 * Math.SQRT2 * R * Math.cos(t));
  if (Math.abs(lon) > Math.PI) return null;
  const lat = Math.asin(Math.max(-1, Math.min(1, (2 * t + Math.sin(2 * t)) / Math.PI)));
  return { lat: (lat * 180) / Math.PI, lon: (lon * 180) / Math.PI };
}

/** The bytes of one file in a zip archive (stored or deflated), checked against its CRC. */
function unzip(zip: Buffer, name: string): Buffer {
  const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error("not a zip archive");
  let p = zip.readUInt32LE(eocd + 16);
  for (let i = zip.readUInt16LE(eocd + 10); i > 0; i--) {
    if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error("bad zip central directory");
    const method = zip.readUInt16LE(p + 10);
    const crc = zip.readUInt32LE(p + 16);
    const size = zip.readUInt32LE(p + 20);
    const nameLen = zip.readUInt16LE(p + 28);
    const local = zip.readUInt32LE(p + 42);
    if (zip.toString("utf8", p + 46, p + 46 + nameLen) === name) {
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const raw = zip.subarray(start, start + size);
      if (method !== 0 && method !== 8) throw new Error(`zip method ${method} for ${name}`);
      const out = method === 8 ? inflateRawSync(raw) : raw;
      if (crc32(out) !== crc) throw new Error(`${name}: CRC mismatch`);
      return out;
    }
    p += 46 + nameLen + zip.readUInt16LE(p + 30) + zip.readUInt16LE(p + 32);
  }
  throw new Error(`${name} is not in the archive`);
}

interface Tile {
  id: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const index = JSON.parse(await cached(INDEX, "ghs-pop/tiles.json")) as {
  grid: (string | { tileID: string; BBox: string[] })[];
};
const tiles: Tile[] = index.grid.flatMap((g) => {
  if (typeof g === "string") return [];
  // Left, top, right, bottom, written with spaces between thousands: "-6 041 000".
  const [x0, y1, x1, y0] = g.BBox.map((s) => Number(s.replace(/\s/g, "")));
  if (
    x0 === undefined ||
    y1 === undefined ||
    x1 === undefined ||
    y0 === undefined ||
    ![x0, y1, x1, y0].every(Number.isFinite)
  )
    throw new Error(`tile ${g.tileID}: bad bounds ${g.BBox.join(", ")}`);
  return [{ id: g.tileID, x0, y0, x1, y1 }];
});

/** One tile's grid: cached as the GeoTIFF from the tile's zip (the zips also carry a 1.5 MB PDF). */
async function readTile(id: string) {
  const name = `${PRODUCT}_${id}.tif`;
  const file = join(CACHE, "ghs-pop", name);
  if (!existsSync(file)) {
    const zip = await download(`${TILES}/${PRODUCT}_${id}.zip`, async (res) =>
      Buffer.from(await res.arrayBuffer()),
    );
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, unzip(zip, name));
  }
  const bytes = await readFile(file);
  const tiff = await fromArrayBuffer(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  );
  const image = await tiff.getImage();
  const [ox, oy] = image.getOrigin();
  const [rx, ry] = image.getResolution();
  const [values] = (await image.readRasters()) as unknown as [ArrayLike<number>];
  if (ox === undefined || oy === undefined || rx === undefined || ry === undefined || !values)
    throw new Error(`${name}: no georeferencing or no band`);
  // North-up rows (a negative y step) are what the window arithmetic below assumes.
  if (!(rx > 0 && ry < 0)) throw new Error(`${name}: unexpected pixel size ${rx}, ${ry}`);
  return { width: image.getWidth(), height: image.getHeight(), ox, oy, rx, ry, values };
}

/** Where a 200 km disc lies on the grid: its bounding box in metres, from 360 points on its edge. */
function footprint(p: LatLon) {
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (let bearing = 0; bearing < 360; bearing++) {
    const { x, y } = mollweide(destination(p, bearing, MAX_KM));
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  // A few km of margin: the edge between sampled bearings bows out by metres, cells are 1 km.
  const pad = 5_000;
  return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
}

interface Job {
  id: string;
  point: LatLon;
  box: ReturnType<typeof footprint>;
  sums: number[];
}

/** Sums the population of the points' discs, reading each tile once. */
async function sumAll(
  points: { id: string; point: LatLon }[],
): Promise<{ jobs: Job[]; used: number }> {
  const jobs: Job[] = points.map(({ id, point }) => ({
    id,
    point,
    box: footprint(point),
    sums: RADII_KM.map(() => 0),
  }));
  const byTile = new Map<string, Job[]>();
  for (const job of jobs) {
    const { box } = job;
    for (const t of tiles) {
      if (t.x1 <= box.x0 || t.x0 >= box.x1 || t.y1 <= box.y0 || t.y0 >= box.y1) continue;
      byTile.set(t.id, [...(byTile.get(t.id) ?? []), job]);
    }
  }
  for (const [id, list] of byTile) {
    const g = await readTile(id);
    for (const { box, point, sums } of list) {
      // The tile's columns and rows that fall inside the job's box.
      const c0 = Math.max(0, Math.floor((box.x0 - g.ox) / g.rx));
      const c1 = Math.min(g.width - 1, Math.floor((box.x1 - g.ox) / g.rx));
      const r0 = Math.max(0, Math.floor((box.y1 - g.oy) / g.ry));
      const r1 = Math.min(g.height - 1, Math.floor((box.y0 - g.oy) / g.ry));
      for (let r = r0; r <= r1; r++) {
        const y = g.oy + (r + 0.5) * g.ry;
        for (let c = c0; c <= c1; c++) {
          const v = g.values[r * g.width + c] ?? 0;
          // NoData is -200; a populated cell holds a positive, fractional count.
          if (!(v > 0)) continue;
          const at = inverseMollweide(g.ox + (c + 0.5) * g.rx, y);
          if (!at) continue;
          const km = distanceKm(point, at);
          RADII_KM.forEach((limit, i) => {
            if (km <= limit) sums[i] = (sums[i] ?? 0) + v;
          });
        }
      }
    }
  }
  return { jobs, used: byTile.size };
}

const record = (sums: number[]) => ({
  pop_50km: Math.round(sums[0] ?? 0),
  pop_100km: Math.round(sums[1] ?? 0),
  pop_200km: Math.round(sums[2] ?? 0),
});

const at = process.argv.indexOf("--at");
if (at >= 0) {
  const points = process.argv.slice(at + 1).map((s) => {
    const [lat, lon] = s.split(",").map(Number);
    if (lat === undefined || lon === undefined || !Number.isFinite(lat) || !Number.isFinite(lon))
      throw new Error(`--at wants LAT,LON pairs, got ${s}`);
    return { id: s, point: { lat, lon } };
  });
  for (const job of (await sumAll(points)).jobs)
    console.log(job.id, JSON.stringify(record(job.sums)));
} else {
  const { jobs, used } = await sumAll(
    (await regions()).map((r) => ({ id: r.id, point: { lat: r.lat, lon: r.lon } })),
  );
  const out: Record<string, ReturnType<typeof record>> = {};
  for (const job of jobs) out[job.id] = record(job.sums);
  await writeJson(join(DERIVED, "population.json"), {
    source:
      "JRC GHS-POP R2023A, epoch 2025, 1 km World Mollweide tiles, CC BY 4.0: Schiavina, Freire, Carioli, MacManus (2023), doi:10.2905/2FF68A52-5B5B-4A22-8F40-C41DA8332CFE, https://human-settlement.emergency.copernicus.eu/ghs_pop2023.php",
    source_key: "jrc2023ghspop",
    computed_by: "scripts/geo-population.ts",
    built: new Date().toISOString().slice(0, 10),
    method:
      "Sum of the grid cells whose centres lie within 50, 100 and 200 km (great circle) of the region point.",
    tiles: used,
    regions: out,
  });
  console.log(`population.json: ${jobs.length} regions from ${used} tiles`);
}
