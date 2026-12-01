/**
 * The ground the site's 3D village stands on, for every region that could be chosen: a 2.4 km
 * square around a point in the region, its heights, the creek traced by flow accumulation, and the
 * flattest bench above the floodplain, where the scene places the village. The village drawn there
 * illustrates the plan's size; it is not a parcel anyone owns or is buying.
 *
 * Which regions: each one in the top five under any ranking variant in data/derived/sites.json, so
 * that whichever the owner or the rule chooses has its ground (check-data fails if one is missing).
 * Where: the Missouri Ozarks is centred on the USGS gauge on Bryant Creek near Tecumseh
 * (data/derived/parcel-facts.json), as before; every other region on its scored point.
 * Heights: in the United States, the USGS 3D Elevation Program (3DEP, bare earth, about 9 m cells)
 * through The National Map's image service; elsewhere, the Copernicus DEM GLO-30 (a surface model
 * at 30 m that includes trees and buildings, read as cloud-optimized GeoTIFF tiles from its public
 * bucket and resampled to the same grid).
 *
 * Writes site/public/terrain/<region id>.bin (heights, then flow) and .json, and index.json.
 *
 *   node scripts/geo-terrain.ts [--only id,id]
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fromArrayBuffer, fromUrl } from "geotiff";
import { CACHE, DERIVED, download, ROOT, regions, writeJson } from "./lib/repo.ts";

const N = 256; // cells a side
const SIDE_M = 2400;
const CELL_M = SIDE_M / N;
const M_PER_DEG_LAT = 111_320;
const EXPORT =
  "https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage";
const COP = "https://copernicus-dem-30m.s3.amazonaws.com";
// The bench: a square the size of the village at 30 (about 27 acres, 330 m a side), on a ridge or
// bench at least this far above the nearest creek, out of the floodplain (data/site-choice.json
// asks for "a ridge or bench above the hollow floors").
const BENCH_CELLS = Math.round(330 / CELL_M);
const ABOVE_CREEK_M = 12;
const OUT = join(ROOT, "site", "public", "terrain");
// The notice the Copernicus DEM licence asks for wherever GLO-30 data is adapted or modified
// (research/sources/parcel.json, copernicus2026glo30).
const COP_NOTICE =
  "produced using Copernicus WorldDEM-30 \u00a9 DLR e.V. 2010-2014 and \u00a9 Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved";

type Bbox = [number, number, number, number]; // west, south, east, north
type Dem = { heights: Float32Array; source: string };

/** The 3DEP bare-earth heights over `bbox`, N by N, row 0 north. Cached in data/raw/cache. */
async function usgs(bbox: Bbox, name: string): Promise<Dem> {
  const url = `${EXPORT}?bbox=${bbox.join(",")}&bboxSR=4326&imageSR=4326&size=${N},${N}&format=tiff&pixelType=F32&noData=-9999&interpolation=RSP_BilinearInterpolation&f=image`;
  const file = join(CACHE, `3dep-${name}-${N}.tif`);
  let buf: ArrayBuffer;
  try {
    buf = (await readFile(file)).buffer as ArrayBuffer;
  } catch {
    buf = await download(url, (r) => r.arrayBuffer());
    await mkdir(CACHE, { recursive: true });
    await writeFile(file, Buffer.from(buf));
  }
  const image = await (await fromArrayBuffer(buf)).getImage();
  const [raster] = (await image.readRasters()) as unknown as Float32Array[];
  if (!raster || raster.length !== N * N) throw new Error(`3DEP returned an unexpected raster`);
  return { heights: Float32Array.from(raster), source: "usgs2026_3dep" };
}

/** A Copernicus GLO-30 tile's name: the 1 degree square whose south-west corner holds the point. */
function copTile(lat: number, lon: number): string {
  const la = Math.floor(lat);
  const lo = Math.floor(lon);
  const ns = `${la < 0 ? "S" : "N"}${String(Math.abs(la)).padStart(2, "0")}_00`;
  const ew = `${lo < 0 ? "W" : "E"}${String(Math.abs(lo)).padStart(3, "0")}_00`;
  return `Copernicus_DSM_COG_10_${ns}_${ew}_DEM`;
}

/**
 * The Copernicus GLO-30 heights over `bbox`, bilinear onto the N by N grid, row 0 north. Reads only
 * the window it needs from each tile the square touches; the result is cached in data/raw/cache.
 */
async function copernicus(bbox: Bbox, name: string): Promise<Dem> {
  const file = join(CACHE, `cop30-${name}-${N}.f32`);
  if (existsSync(file)) {
    const b = await readFile(file);
    return {
      heights: new Float32Array(b.buffer, b.byteOffset, N * N).slice(),
      source: "copernicus2026glo30",
    };
  }
  const [west, south, east, north] = bbox;
  type Window = {
    data: Float32Array;
    x0: number;
    y0: number;
    w: number;
    h: number;
    lon0: number;
    lat1: number;
    dx: number;
    dy: number;
  };
  const windows = new Map<string, Window | null>();
  for (const la of new Set([Math.floor(south), Math.floor(north)]))
    for (const lo of new Set([Math.floor(west), Math.floor(east)])) {
      const tile = copTile(la, lo);
      try {
        const tiff = await fromUrl(`${COP}/${tile}/${tile}.tif`);
        const image = await tiff.getImage();
        const [W, H] = [image.getWidth(), image.getHeight()];
        const [dx, dy] = [1 / W, 1 / H]; // degrees a pixel: each tile is one degree square
        const col = (lon: number) => Math.floor((lon - lo) / dx);
        const row = (lat: number) => Math.floor((la + 1 - lat) / dy);
        const x0 = Math.max(0, col(west) - 2);
        const x1 = Math.min(W, col(east) + 3);
        const y0 = Math.max(0, row(north) - 2);
        const y1 = Math.min(H, row(south) + 3);
        const [data] = (await image.readRasters({
          window: [x0, y0, x1, y1],
        })) as unknown as Float32Array[];
        if (!data) throw new Error(`${tile}: no raster`);
        windows.set(`${la},${lo}`, {
          data,
          x0,
          y0,
          w: x1 - x0,
          h: y1 - y0,
          lon0: lo,
          lat1: la + 1,
          dx,
          dy,
        });
      } catch (e) {
        // The bucket has no tile over open ocean, where the height is sea level.
        if (e instanceof Error && /404|403/.test(e.message)) windows.set(`${la},${lo}`, null);
        else throw e;
      }
    }
  const at = (lat: number, lon: number): number => {
    const w = windows.get(`${Math.floor(lat)},${Math.floor(lon)}`);
    if (!w) return 0;
    // Pixel centres sit half a pixel in from the tile's edges.
    const fx = (lon - w.lon0) / w.dx - 0.5 - w.x0;
    const fy = (w.lat1 - lat) / w.dy - 0.5 - w.y0;
    const x = Math.min(Math.max(fx, 0), w.w - 1.001);
    const y = Math.min(Math.max(fy, 0), w.h - 1.001);
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    const [tx, ty] = [x - ix, y - iy];
    const v = (xx: number, yy: number) => w.data[yy * w.w + xx] as number;
    return (
      v(ix, iy) * (1 - tx) * (1 - ty) +
      v(ix + 1, iy) * tx * (1 - ty) +
      v(ix, iy + 1) * (1 - tx) * ty +
      v(ix + 1, iy + 1) * tx * ty
    );
  };
  const heights = new Float32Array(N * N);
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const lat = north - ((r + 0.5) / N) * (north - south);
      const lon = west + ((c + 0.5) / N) * (east - west);
      heights[r * N + c] = at(lat, lon);
    }
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, Buffer.from(heights.buffer));
  return { heights, source: "copernicus2026glo30" };
}

/** Traces the creek, finds the bench, and writes the region's terrain files. */
async function build(
  id: string,
  lat: number,
  lon: number,
  us: boolean,
  point: string,
  place: string,
) {
  const dLat = SIDE_M / 2 / M_PER_DEG_LAT;
  const dLon = SIDE_M / 2 / (M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180));
  const bbox: Bbox = [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
  // The Ozarks keeps its cache name from before regions were generalised.
  const name = id === "us-mo-ozarks" ? "bryant" : id;
  const { heights: z, source } = us ? await usgs(bbox, name) : await copernicus(bbox, name);
  for (const v of z) if (!(v > -1000)) throw new Error(`${id}: the elevation raster has gaps`);

  // Flow accumulation (D8): every cell passes its water, and what it received, to its lowest
  // neighbour, highest cells first. Cells that gather the most are the creek and its hollows.
  const order = [...z.keys()].sort((a, b) => (z[b] as number) - (z[a] as number));
  const acc = new Float32Array(N * N).fill(1);
  for (const i of order) {
    const x = i % N;
    const y = (i - x) / N;
    let best = -1;
    let drop = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const j = ny * N + nx;
        const d = ((z[i] as number) - (z[j] as number)) / Math.hypot(dx, dy);
        if (d > drop) {
          drop = d;
          best = j;
        }
      }
    if (best >= 0) acc[best] = (acc[best] as number) + (acc[i] as number);
  }
  // Flow as 0 to 255 on a log scale, for the scene to draw water and damp hollows.
  const maxAcc = Math.max(...acc);
  const flow = Uint8Array.from(acc, (a) => Math.round((255 * Math.log(a)) / Math.log(maxAcc)));
  const creekCells = [...acc.keys()].filter((i) => (acc[i] as number) > maxAcc * 0.05);
  const creekZ = Math.min(...creekCells.map((i) => z[i] as number));

  // The bench: the flattest village-sized square standing high enough above its nearest creek.
  // Where no square stands that high (flat ground), the flattest square anywhere, and the file
  // says so.
  const slope = new Float32Array(N * N);
  for (let y = 1; y < N - 1; y++)
    for (let x = 1; x < N - 1; x++) {
      const i = y * N + x;
      const gx = ((z[i + 1] as number) - (z[i - 1] as number)) / (2 * CELL_M);
      const gy = ((z[i + N] as number) - (z[i - N] as number)) / (2 * CELL_M);
      slope[i] = Math.hypot(gx, gy);
    }
  const find = (minAbove: number) => {
    let bench = {
      x: 0,
      y: 0,
      slope: Number.POSITIVE_INFINITY,
      z: 0,
      above: 0,
      score: Number.POSITIVE_INFINITY,
    };
    const margin = 8;
    for (let y = margin; y < N - BENCH_CELLS - margin; y += 2)
      for (let x = margin; x < N - BENCH_CELLS - margin; x += 2) {
        let s = 0;
        let h = 0;
        for (let yy = y; yy < y + BENCH_CELLS; yy++)
          for (let xx = x; xx < x + BENCH_CELLS; xx++) {
            s += slope[yy * N + xx] as number;
            h += z[yy * N + xx] as number;
          }
        const k = BENCH_CELLS * BENCH_CELLS;
        // Height above the nearest stretch of creek: the creek falls across the square, so the
        // lowest point of the whole creek would put an upstream floodplain falsely high.
        const cx = x + BENCH_CELLS / 2;
        const cy = y + BENCH_CELLS / 2;
        let near = Number.POSITIVE_INFINITY;
        let localCreek = creekZ;
        for (const c of creekCells) {
          const d = (cx - (c % N)) ** 2 + (cy - Math.floor(c / N)) ** 2;
          if (d < near) {
            near = d;
            localCreek = z[c] as number;
          }
        }
        const above = h / k - localCreek;
        if (above < minAbove) continue;
        // Among near-equals, prefer the middle of the square, where the scene's camera looks.
        const off = Math.hypot(x + BENCH_CELLS / 2 - N / 2, y + BENCH_CELLS / 2 - N / 2) / N;
        const score = s / k + 0.02 * off;
        if (score < bench.score) bench = { x, y, slope: s / k, z: h / k, above, score };
      }
    return bench;
  };
  let bench = find(ABOVE_CREEK_M);
  const aboveCreek = Number.isFinite(bench.slope);
  if (!aboveCreek) bench = find(Number.NEGATIVE_INFINITY);

  const minZ = Math.min(...z);
  const maxZ = Math.max(...z);
  // Heights in decimetres above the lowest cell, as little-endian Uint16, then the flow bytes.
  const bin = Buffer.alloc(N * N * 3);
  for (let i = 0; i < N * N; i++)
    bin.writeUInt16LE(Math.round(((z[i] as number) - minZ) * 10), i * 2);
  Buffer.from(flow).copy(bin, N * N * 2);
  await writeFile(join(OUT, `${id}.bin`), bin);
  await writeJson(join(OUT, `${id}.json`), {
    computed_by: "scripts/geo-terrain.ts",
    region: id,
    source,
    attribution: source === "copernicus2026glo30" ? COP_NOTICE : null,
    point,
    place,
    note: `Heights in decimetres above min_m as Uint16 (row 0 is north), then one flow byte a cell (log of upstream cells, 0 to 255). The bench is the flattest village-sized square ${aboveCreek ? `at least ${ABOVE_CREEK_M} m above the creek` : "in the square (none stands well above a creek here)"}; the village drawn there is illustrative.${source === "copernicus2026glo30" ? " Copernicus GLO-30 is a surface model: heights include trees and buildings." : ""}`,
    n: N,
    cell_m: CELL_M,
    min_m: Math.round(minZ * 10) / 10,
    max_m: Math.round(maxZ * 10) / 10,
    creek_m: Math.round(creekZ * 10) / 10,
    bbox,
    bench: {
      x: bench.x,
      y: bench.y,
      cells: BENCH_CELLS,
      mean_m: Math.round(bench.z * 10) / 10,
      mean_slope: Math.round(bench.slope * 1000) / 1000,
      above_creek: aboveCreek,
    },
  });
  console.log(
    `terrain ${id}: ${source}, ${Math.round(minZ)} to ${Math.round(maxZ)} m, creek ${Math.round(creekZ)} m, bench ${Math.round(bench.z - creekZ)} m above it, slope ${bench.slope.toFixed(3)}`,
  );
}

// The candidates: every region in the top five under any variant of the last ranking.
const sites = JSON.parse(await readFile(join(DERIVED, "sites.json"), "utf8")) as {
  regions: { id: string; variant_ranks: (number | null)[] }[];
};
const only = process.argv.includes("--only")
  ? process.argv[process.argv.indexOf("--only") + 1]?.split(",")
  : undefined;
const all = await regions();
const candidates = sites.regions
  .filter((r) => r.variant_ranks.some((v) => v !== null && v <= 5))
  .map((r) => r.id);
await mkdir(OUT, { recursive: true });
const facts = JSON.parse(await readFile(join(DERIVED, "parcel-facts.json"), "utf8")) as {
  regions: Record<string, { gauges: { site: string; lat: number; lon: number }[] }>;
};
for (const id of candidates) {
  if (only && !only.includes(id)) continue;
  const r = all.find((x) => x.id === id);
  if (!r) throw new Error(`data/regions.csv has no ${id}`);
  const gauge =
    id === "us-mo-ozarks"
      ? facts.regions[id]?.gauges.find((g) => g.site === "07058000")
      : undefined;
  if (id === "us-mo-ozarks" && !gauge)
    throw new Error("parcel-facts.json has no Bryant Creek gauge; run scripts/geo-parcel.ts");
  await build(
    id,
    gauge?.lat ?? r.lat,
    gauge?.lon ?? r.lon,
    r.country === "US",
    gauge
      ? "USGS gauge 07058000, Bryant Creek near Tecumseh"
      : `the region's scored point, ${r.lat}, ${r.lon}`,
    gauge
      ? "a ridge above Bryant Creek, Ozark County, Missouri"
      : `${r.name}, around the point the region is scored at`,
  );
}
await writeJson(join(OUT, "index.json"), {
  computed_by: "scripts/geo-terrain.ts",
  note: "Regions with terrain: every region in the top five under any ranking variant. Each has <id>.json and <id>.bin.",
  regions: candidates.filter((id) => existsSync(join(OUT, `${id}.json`))),
});
