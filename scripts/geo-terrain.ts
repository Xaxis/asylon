/**
 * The ground the site's 3D village stands on: a 2.4 km square of the Bryant Creek valley, centred
 * on the USGS gauge near Tecumseh (data/derived/parcel-facts.json), from the USGS 3D Elevation
 * Program (3DEP) through The National Map's elevation image service. Traces the creek by flow
 * accumulation and finds the flattest bench above the floodplain, where the scene places the
 * village. The village is an illustration of the plan's size, not a parcel anyone owns or is buying.
 *
 * Writes site/public/terrain/ozarks.bin (heights, then flow) and site/public/terrain/ozarks.json.
 *
 *   node scripts/geo-terrain.ts
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fromArrayBuffer } from "geotiff";
import { CACHE, DERIVED, download, ROOT, writeJson } from "./lib/repo.ts";

const N = 256; // cells a side
const SIDE_M = 2400;
const CELL_M = SIDE_M / N;
const M_PER_DEG_LAT = 111_320;
const EXPORT =
  "https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage";
// The bench: a square the size of the village at 30 (about 27 acres, 330 m a side), on a ridge or
// bench at least this far above the nearest creek, out of the floodplain (data/site-choice.json
// asks for "a ridge or bench above the hollow floors").
const BENCH_CELLS = Math.round(330 / CELL_M);
const ABOVE_CREEK_M = 12;

const facts = JSON.parse(await readFile(join(DERIVED, "parcel-facts.json"), "utf8")) as {
  regions: Record<string, { gauges: { site: string; lat: number; lon: number }[] }>;
};
const gauge = facts.regions["us-mo-ozarks"]?.gauges.find((g) => g.site === "07058000");
if (!gauge)
  throw new Error("parcel-facts.json has no Bryant Creek gauge; run scripts/geo-parcel.ts");
const dLat = SIDE_M / 2 / M_PER_DEG_LAT;
const dLon = SIDE_M / 2 / (M_PER_DEG_LAT * Math.cos((gauge.lat * Math.PI) / 180));
const bbox = [gauge.lon - dLon, gauge.lat - dLat, gauge.lon + dLon, gauge.lat + dLat];

const url = `${EXPORT}?bbox=${bbox.join(",")}&bboxSR=4326&imageSR=4326&size=${N},${N}&format=tiff&pixelType=F32&noData=-9999&interpolation=RSP_BilinearInterpolation&f=image`;
const file = join(CACHE, `3dep-bryant-${N}.tif`);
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
if (!raster || raster.length !== N * N) throw new Error("3DEP returned an unexpected raster");
const z = Float32Array.from(raster);
for (const v of z) if (!(v > -1000)) throw new Error("3DEP raster has gaps");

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
const slope = new Float32Array(N * N);
for (let y = 1; y < N - 1; y++)
  for (let x = 1; x < N - 1; x++) {
    const i = y * N + x;
    const gx = ((z[i + 1] as number) - (z[i - 1] as number)) / (2 * CELL_M);
    const gy = ((z[i + N] as number) - (z[i - N] as number)) / (2 * CELL_M);
    slope[i] = Math.hypot(gx, gy);
  }
let bench = { x: 0, y: 0, slope: Number.POSITIVE_INFINITY, z: 0, score: Number.POSITIVE_INFINITY };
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
    if (above < ABOVE_CREEK_M) continue;
    // Among near-equals, prefer the middle of the square, where the scene's camera looks.
    const off = Math.hypot(x + BENCH_CELLS / 2 - N / 2, y + BENCH_CELLS / 2 - N / 2) / N;
    const score = s / k + 0.02 * off;
    if (score < bench.score) bench = { x, y, slope: s / k, z: h / k, score };
  }
if (!Number.isFinite(bench.slope)) throw new Error("no bench above the creek");

const minZ = Math.min(...z);
const maxZ = Math.max(...z);
const out = join(ROOT, "site", "public", "terrain");
await mkdir(out, { recursive: true });
// Heights in decimetres above the lowest cell, as little-endian Uint16, then the flow bytes.
const bin = Buffer.alloc(N * N * 3);
for (let i = 0; i < N * N; i++)
  bin.writeUInt16LE(Math.round(((z[i] as number) - minZ) * 10), i * 2);
Buffer.from(flow).copy(bin, N * N * 2);
await writeFile(join(out, "ozarks.bin"), bin);
await writeJson(join(out, "ozarks.json"), {
  computed_by: "scripts/geo-terrain.ts",
  source: "usgs2026_3dep",
  note: "Heights in decimetres above min_m as Uint16 (row 0 is north), then one flow byte a cell (log of upstream cells, 0 to 255). The bench is the flattest village-sized square above the creek; the village drawn there is illustrative.",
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
  },
});
console.log(
  `terrain: ${N}x${N} at ${CELL_M} m, ${Math.round(minZ)} to ${Math.round(maxZ)} m, creek ${Math.round(creekZ)} m, bench at (${bench.x}, ${bench.y}) ${Math.round(bench.z - creekZ)} m above the creek, slope ${bench.slope.toFixed(3)}`,
);
