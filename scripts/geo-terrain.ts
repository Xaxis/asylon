/**
 * The ground the site's 3D village stands on, for every region that could be chosen: a 2.4 km
 * square around a point in the region, its heights, the creek traced by flow accumulation, and the
 * flattest bench above the floodplain, where the scene places the village. The village drawn there
 * illustrates the plan's size; it is not a parcel anyone owns or is buying.
 *
 * Which regions: each one chosen, or in the top five under any variant of either ranking rule in
 * data/derived/sites.json, so that whichever the owner or a rule chooses has its ground (check-data
 * fails if one is missing).
 * Where: the Missouri Ozarks is centred on the USGS gauge on Bryant Creek near Tecumseh
 * (data/derived/parcel-facts.json), as before; Uruguay's Lavalleja hills on Solís de Mataojo, the
 * parcel search area its write-up names; every other region on its scored point.
 * Heights: in the United States, the USGS 3D Elevation Program (3DEP, bare earth, about 9 m cells)
 * through The National Map's image service; in Uruguay, the national terrain model (IDE Uruguay,
 * bare earth, 2.5 m cells, by sheet, averaged onto the grid); elsewhere, the Copernicus DEM GLO-30 (a
 * surface model at 30 m that includes trees and buildings, read as cloud-optimized GeoTIFF tiles
 * from its public bucket and resampled to the same grid).
 *
 * Land cover: ESA WorldCover 10 m 2021 v200 everywhere, the class most of its pixels in each cell
 * have. The land around: a coarser ring about 18 km across, 150 m cells, centred on the square, its
 * heights from 3DEP in the United States and Copernicus GLO-30 elsewhere (each cell the mean of the
 * finer heights in it), and its land cover from WorldCover, so the scene can show the country the
 * village sits in.
 *
 * Writes site/public/terrain/<region id>.bin (heights, then flow), .land.bin (land cover, then the
 * ring's heights and land cover) and .json, and index.json.
 *
 *   node scripts/geo-terrain.ts [--only id,id]
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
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
// A village is drawn on open land: at most this share of the bench may be water or built-up in
// WorldCover (a road, a farmstead or a pond may be on it; a town or a shore may not).
const OPEN_MAX = 0.1;
const OUT = join(ROOT, "site", "public", "terrain");
// The notice the Copernicus DEM licence asks for wherever GLO-30 data is adapted or modified
// (research/sources/parcel.json, copernicus2026glo30).
const COP_NOTICE =
  "produced using Copernicus WorldDEM-30 \u00a9 DLR e.V. 2010-2014 and \u00a9 Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved";
// The land around the square: RING cells a side of RING_CELL_M, centred on the square, so the
// square's edges fall on ring cell centres (2400 m is 16 ring cells).
const RING = 121;
const RING_CELL_M = 150;
// ESA WorldCover 10 m 2021 v200 (research/sources/parcel.json, esa2026worldcover): 3 by 3 degree
// cloud-optimised tiles named by their south-west corner, under CC BY 4.0, with the attribution its
// user manual asks for wherever it is a layer in a published map.
const WC = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map";
const WC_NOTICE =
  "© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium";
/** WorldCover's class codes in the order the files store them, four bits a cell; 0 is no data. */
const WC_CLASSES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 100];

// Servers in Uruguay answer slower than the default 250 ms a connection attempt is given.
setDefaultAutoSelectFamilyAttemptTimeout(5000);

// Uruguay's national terrain model (research/sources/parcel.json, ideuy2026mdt). The licence asks
// that every use name the provider, the licence and the dataset, and say what was changed
// (ideuy2026licencia).
const IDE = "https://visualizador.ide.uy/descargas/datos";
const IDE_DELIVERIES = 12;
const ideNotice = (sheets: string[]) =>
  `Modelo Digital de Terreno, cobertura nacional, sheets ${sheets.join(" and ")}, from Infraestructura de Datos Espaciales de Uruguay under the Licencia de Datos Abiertos Uruguay, averaged from 2.5 m to ${CELL_M.toFixed(1)} m cells`;

type Bbox = [number, number, number, number]; // west, south, east, north
type Dem = { heights: Float32Array; source: string };

/**
 * The 3DEP bare-earth heights over `bbox`, n by n, row 0 north; -9999 where 3DEP has none (outside
 * the United States). Cached in data/raw/cache.
 */
async function usgs(bbox: Bbox, name: string, n = N): Promise<Dem> {
  const url = `${EXPORT}?bbox=${bbox.join(",")}&bboxSR=4326&imageSR=4326&size=${n},${n}&format=tiff&pixelType=F32&noData=-9999&interpolation=RSP_BilinearInterpolation&f=image`;
  const file = join(CACHE, `3dep-${name}-${n}.tif`);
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
  if (!raster || raster.length !== n * n) throw new Error(`3DEP returned an unexpected raster`);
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

/** A transverse Mercator grid: the ellipsoid's flattening, central meridian and false origin. */
type Tm = { f: number; lon0: number; fe: number; fn: number };
/** Uruguay's: SIRGAS-ROU98 / UTM zone 21 south (WGS84's ellipsoid). */
const UTM21S: Tm = { f: 1 / 298.257223563, lon0: -57, fe: 500000, fn: 10000000 };
/** New Zealand's: NZGD2000 / New Zealand Transverse Mercator 2000 (GRS80). */
const NZTM: Tm = { f: 1 / 298.257222101, lon0: 173, fe: 1600000, fn: 10000000 };

/** Latitude and longitude to easting and northing on a transverse Mercator grid (Kruger series). */
function tm(lat: number, lon: number, p: Tm): [number, number] {
  const a = 6378137;
  const k0 = 0.9996;
  const n = p.f / (2 - p.f);
  const A = (a / (1 + n)) * (1 + (n * n) / 4 + n ** 4 / 64);
  const alpha = [
    n / 2 - (2 * n * n) / 3 + (5 * n ** 3) / 16,
    (13 * n * n) / 48 - (3 * n ** 3) / 5,
    (61 * n ** 3) / 240,
  ];
  const e = Math.sqrt(p.f * (2 - p.f));
  const phi = (lat * Math.PI) / 180;
  const lam = ((lon - p.lon0) * Math.PI) / 180;
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e * Math.atanh(e * Math.sin(phi)));
  const xi = Math.atan(t / Math.cos(lam));
  const eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let E = eta;
  let N = xi;
  alpha.forEach((al, j) => {
    E += al * Math.cos(2 * (j + 1) * xi) * Math.sinh(2 * (j + 1) * eta);
    N += al * Math.sin(2 * (j + 1) * xi) * Math.cosh(2 * (j + 1) * eta);
  });
  return [p.fe + k0 * A * E, p.fn + k0 * A * N];
}

/** A block of a projected raster: its pixels, its north-west corner and pixel size, in metres. */
type Window = {
  label: string;
  data: Float32Array;
  e0: number;
  n1: number;
  w: number;
  h: number;
  res: number;
  nodata: number | null;
};
type Extent = { e0: number; e1: number; n0: number; n1: number };
type Image = Awaited<ReturnType<Awaited<ReturnType<typeof fromArrayBuffer>>["getImage"]>>;

/** The corners of `bbox` on grid `p`: the projected extent to read. */
function extent(bbox: Bbox, p: Tm): Extent {
  const [west, south, east, north] = bbox;
  const xy = [tm(north, west, p), tm(north, east, p), tm(south, west, p), tm(south, east, p)];
  return {
    e0: Math.min(...xy.map((u) => u[0])),
    e1: Math.max(...xy.map((u) => u[0])),
    n0: Math.min(...xy.map((u) => u[1])),
    n1: Math.max(...xy.map((u) => u[1])),
  };
}

/** The part of a projected GeoTIFF that covers an extent, with a small margin; null if none. */
async function windowOf(image: Image, x: Extent, label: string): Promise<Window | null> {
  const [bx0, , , by1] = image.getBoundingBox();
  const [res] = image.getResolution();
  if (bx0 === undefined || by1 === undefined || !res)
    throw new Error(`${label}: no georeferencing`);
  const [W, H] = [image.getWidth(), image.getHeight()];
  const x0 = Math.max(0, Math.floor((x.e0 - bx0) / res) - 4);
  const x1 = Math.min(W, Math.ceil((x.e1 - bx0) / res) + 4);
  const y0 = Math.max(0, Math.floor((by1 - x.n1) / res) - 4);
  const y1 = Math.min(H, Math.ceil((by1 - x.n0) / res) + 4);
  if (x1 <= x0 || y1 <= y0) return null;
  const [data] = (await image.readRasters({
    window: [x0, y0, x1, y1],
  })) as unknown as Float32Array[];
  if (!data) throw new Error(`${label}: no raster`);
  return {
    label,
    data,
    e0: bx0 + x0 * res,
    n1: by1 - y0 * res,
    w: x1 - x0,
    h: y1 - y0,
    res,
    nodata: image.getGDALNoData(),
  };
}

/** The mean of a window's pixels whose centres lie within the cell around (E, N); NaN if none. */
function cellMean(w: Window, E: number, Nn: number): number {
  const half = CELL_M / 2;
  const xa = Math.max(0, Math.ceil((E - half - w.e0) / w.res - 0.5));
  const xb = Math.min(w.w - 1, Math.floor((E + half - w.e0) / w.res - 0.5));
  const ya = Math.max(0, Math.ceil((w.n1 - (Nn + half)) / w.res - 0.5));
  const yb = Math.min(w.h - 1, Math.floor((w.n1 - (Nn - half)) / w.res - 0.5));
  let sum = 0;
  let count = 0;
  for (let y = ya; y <= yb; y++)
    for (let x = xa; x <= xb; x++) {
      const v = w.data[y * w.w + x] as number;
      if (w.nodata !== null && v === w.nodata) continue;
      if (!(v > -1000)) continue;
      sum += v;
      count++;
    }
  return count ? sum / count : Number.NaN;
}

/**
 * The N by N grid over `bbox`, row 0 north, each cell the mean of the fine pixels inside it. Where
 * tiles overlap, a cell takes the tile `owner` names for it (the sheet that holds it), else the
 * first with pixels there. A cell no window covers is NaN, which build() refuses as a gap.
 */
function cellMeans(
  bbox: Bbox,
  windows: Window[],
  p: Tm,
  owner?: (lat: number, lon: number) => string,
): Float32Array {
  const [west, south, east, north] = bbox;
  const heights = new Float32Array(N * N);
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const lat = north - ((r + 0.5) / N) * (north - south);
      const lon = west + ((c + 0.5) / N) * (east - west);
      const [E, Nn] = tm(lat, lon, p);
      let v = Number.NaN;
      const mine = owner?.(lat, lon);
      const order = mine
        ? [...windows].sort((a, b) => +(b.label === mine) - +(a.label === mine))
        : windows;
      for (const w of order) {
        if (E < w.e0 || E >= w.e0 + w.w * w.res || Nn > w.n1 || Nn <= w.n1 - w.h * w.res) continue;
        v = cellMean(w, E, Nn);
        if (!Number.isNaN(v)) break;
      }
      heights[r * N + c] = v;
    }
  return heights;
}

/** A grid cached in data/raw/cache, or null. */
async function cachedGrid(file: string): Promise<Float32Array | null> {
  if (!existsSync(file)) return null;
  const b = await readFile(file);
  return new Float32Array(b.buffer, b.byteOffset, N * N).slice();
}

/**
 * The national terrain model's sheet holding a point. Sheets are 0.36 degrees of longitude by 0.18
 * of latitude, lettered from F (55.08 to 54.72 W) one letter a sheet westward and numbered from 28
 * (34.56 to 34.74 S) one a sheet southward; each has quadrants A to D (north-west, north-east,
 * south-west, south-east), each of six sheets, 1 to 3 across the north half and 4 to 6 below.
 * Worked out from the bounds of the sheets around Minas and Solís de Mataojo, 2026-12-01.
 */
function ideSheet(lat: number, lon: number): string {
  const k = Math.floor((-54.72 - lon) / 0.36);
  const row = 28 + Math.floor((-34.56 - lat) / 0.18);
  const fx = (lon - (-54.72 - (k + 1) * 0.36)) / 0.36;
  const fy = (-34.56 - (row - 28) * 0.18 - lat) / 0.18;
  const quadrant = "ABCD"[(fy < 0.5 ? 0 : 2) + (fx < 0.5 ? 0 : 1)];
  const qx = ((fx % 0.5) / 0.5) * 3;
  const qy = ((fy % 0.5) / 0.5) * 2;
  return `${String.fromCharCode(70 + k)}${row}${quadrant}${Math.floor(qy) * 3 + Math.floor(qx) + 1}`;
}

/** Which delivery (remesa) holds each sheet, from the download directories. Cached. */
async function ideDeliveries(): Promise<Map<string, string>> {
  const file = join(CACHE, "ideuy-mdt-sheets.json");
  if (existsSync(file)) return new Map(JSON.parse(await readFile(file, "utf8")));
  const out = new Map<string, string>();
  for (let d = 1; d <= IDE_DELIVERIES; d++) {
    const r = String(d).padStart(2, "0");
    const html = await download(
      `${IDE}/CN_Remesa_${r}/01_MDT/02_MDT_GeoTIFF_Resolucion_250cm/`,
      (res) => res.text(),
    );
    for (const m of html.matchAll(/href="([A-Z]\d+[A-D][1-6])_MDT_Remesa_\d+\.tif"/g))
      out.set(m[1] as string, r);
  }
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, JSON.stringify([...out]));
  return out;
}

/**
 * Uruguay's national terrain model over `bbox`, its 2.5 m pixels averaged into each cell. Whole
 * sheets are downloaded and cached (about 20 MB each), since the server resets the many range reads
 * a window needs; the grid is cached too.
 */
async function ideuy(bbox: Bbox, name: string): Promise<Dem & { notice: string }> {
  const [west, south, east, north] = bbox;
  const corners: [number, number][] = [
    [north, west],
    [north, east],
    [south, west],
    [south, east],
  ];
  const sheets = [...new Set(corners.map(([la, lo]) => ideSheet(la, lo)))].sort();
  const notice = ideNotice(sheets);
  const file = join(CACHE, `ideuy-${name}-${N}.f32`);
  const hit = await cachedGrid(file);
  if (hit) return { heights: hit, source: "ideuy2026mdt", notice };
  const where = await ideDeliveries();
  const x = extent(bbox, UTM21S);
  const windows: Window[] = [];
  for (const sheet of sheets) {
    const r = where.get(sheet);
    if (!r) throw new Error(`IDE Uruguay has no terrain sheet ${sheet}`);
    const sheetFile = join(CACHE, `ideuy-${sheet}.tif`);
    if (!existsSync(sheetFile)) {
      const buf = await download(
        `${IDE}/CN_Remesa_${r}/01_MDT/02_MDT_GeoTIFF_Resolucion_250cm/${sheet}_MDT_Remesa_${r}.tif`,
        (res) => res.arrayBuffer(),
      );
      await mkdir(CACHE, { recursive: true });
      await writeFile(sheetFile, Buffer.from(buf));
    }
    const raw = await readFile(sheetFile);
    const tiff = await fromArrayBuffer(
      raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer,
    );
    const w = await windowOf(await tiff.getImage(), x, sheet);
    if (w) windows.push(w);
  }
  const heights = cellMeans(bbox, windows, UTM21S, ideSheet);
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, Buffer.from(heights.buffer));
  return { heights, source: "ideuy2026mdt", notice };
}

/**
 * New Zealand's 1 m LiDAR terrain models, one survey per region listed here, from the public
 * bucket Toitū Te Whenua Land Information New Zealand keeps (CC BY 4.0). Other New Zealand regions
 * use Copernicus.
 */
const LINZ = "https://nz-elevation.s3.ap-southeast-2.amazonaws.com";
const LINZ_SURVEYS: Record<string, { path: string; source: string; title: string; by: string }> = {
  "nz-west-coast": {
    path: "west-coast/west-coast_2020-2022/dem_1m/2193",
    source: "linz2026westcoastdem",
    title: "West Coast LiDAR 1m DEM (2020-2024)",
    by: "West Coast Regional Council (licensor), Aerial Surveys (producer) and Toitū Te Whenua Land Information New Zealand",
  },
};
type Tile = { id: string; bbox: Bbox; href: string };

/** A survey's tiles, each with its bounds in degrees and its file, from its STAC items. Cached. */
async function linzTiles(path: string): Promise<Tile[]> {
  const file = join(CACHE, `linz-${path.split("/")[1]}-tiles.json`);
  if (existsSync(file)) return JSON.parse(await readFile(file, "utf8")) as Tile[];
  const base = `${LINZ}/${path}`;
  const rel = (h: string) => `${base}/${h.replace(/^\.\//, "")}`;
  const collection = (await download(`${base}/collection.json`, (r) => r.json())) as {
    links: { rel: string; href: string }[];
  };
  const items = collection.links.filter((l) => l.rel === "item").map((l) => rel(l.href));
  const out: Tile[] = [];
  for (let i = 0; i < items.length; i += 32)
    out.push(
      ...(await Promise.all(
        items.slice(i, i + 32).map(async (url) => {
          const item = (await download(url, (r) => r.json())) as {
            id: string;
            bbox: Bbox;
            assets: Record<string, { href: string }>;
          };
          const asset = Object.values(item.assets)[0];
          if (!asset) throw new Error(`${path}: tile ${item.id} has no file`);
          return { id: item.id, bbox: item.bbox, href: rel(asset.href) };
        }),
      )),
    );
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, JSON.stringify(out));
  return out;
}

/** A New Zealand survey's 1 m heights over `bbox`, averaged into each cell. Cached. */
async function linz(bbox: Bbox, name: string, id: string): Promise<Dem & { notice: string }> {
  const survey = LINZ_SURVEYS[id];
  if (!survey) throw new Error(`no LINZ survey listed for ${id}`);
  const notice = `${survey.title}, from ${survey.by}, under CC BY 4.0; averaged from 1 m to ${CELL_M.toFixed(1)} m cells`;
  const file = join(CACHE, `linz-${name}-${N}.f32`);
  const hit = await cachedGrid(file);
  if (hit) return { heights: hit, source: survey.source, notice };
  const [west, south, east, north] = bbox;
  const tiles = (await linzTiles(survey.path)).filter(
    (t) => t.bbox[0] < east && t.bbox[2] > west && t.bbox[1] < north && t.bbox[3] > south,
  );
  if (!tiles.length) throw new Error(`${id}: the ${survey.title} has no tile over the square`);
  const x = extent(bbox, NZTM);
  const windows: Window[] = [];
  for (const t of tiles) {
    // Cloud-optimised tiles: only the window is read, by range requests.
    const w = await windowOf(await (await fromUrl(t.href)).getImage(), x, t.id);
    if (w) windows.push(w);
  }
  const heights = cellMeans(bbox, windows, NZTM);
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, Buffer.from(heights.buffer));
  return { heights, source: survey.source, notice };
}

/**
 * The Copernicus GLO-30 heights over `bbox`, bilinear onto the n by n grid, row 0 north; with `sub`
 * above 1, each cell is the mean of sub by sub points spread over it (about the mean of the 30 m
 * pixels in a coarse cell). Reads only the window it needs from each tile the square touches; the
 * result is cached in data/raw/cache.
 */
async function copernicus(bbox: Bbox, name: string, n = N, sub = 1): Promise<Dem> {
  const file = join(CACHE, `cop30-${name}-${n}.f32`);
  if (existsSync(file)) {
    const b = await readFile(file);
    return {
      heights: new Float32Array(b.buffer, b.byteOffset, n * n).slice(),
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
  const heights = new Float32Array(n * n);
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      let sum = 0;
      for (let sy = 0; sy < sub; sy++)
        for (let sx = 0; sx < sub; sx++) {
          const lat = north - ((r + (sy + 0.5) / sub) / n) * (north - south);
          const lon = west + ((c + (sx + 0.5) / sub) / n) * (east - west);
          sum += at(lat, lon);
        }
      heights[r * n + c] = sum / (sub * sub);
    }
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, Buffer.from(heights.buffer));
  return { heights, source: "copernicus2026glo30" };
}

/** The WorldCover tile holding a point: 3 degree squares named by their south-west corner. */
function wcTile(lat: number, lon: number): string {
  const la = Math.floor(lat / 3) * 3;
  const lo = Math.floor(lon / 3) * 3;
  const ns = `${la < 0 ? "S" : "N"}${String(Math.abs(la)).padStart(2, "0")}`;
  return `${ns}${lo < 0 ? "W" : "E"}${String(Math.abs(lo)).padStart(3, "0")}`;
}

/**
 * The land cover over `bbox` on an n by n grid, row 0 north, as WorldCover class codes: in each
 * cell, the class most of the 10 m pixels whose centres fall in it have (a tie goes to the lower
 * code). Reads only the window it needs from each tile the box touches. ESA publishes tiles only
 * over land, so a cell under a tile it did not publish is open water (80). Cached.
 */
async function worldcover(bbox: Bbox, n: number, file: string): Promise<Uint8Array> {
  if (existsSync(file)) return new Uint8Array(await readFile(file));
  const [west, south, east, north] = bbox;
  const K = WC_CLASSES.length;
  const slot = new Uint8Array(256);
  WC_CLASSES.forEach((code, k) => {
    slot[code] = k;
  });
  const counts = new Uint32Array(n * n * K);
  const missing = new Set<string>();
  for (let la = Math.floor(south / 3) * 3; la <= north; la += 3)
    for (let lo = Math.floor(west / 3) * 3; lo <= east; lo += 3) {
      const tile = wcTile(la, lo);
      let image: Image;
      try {
        const url = `${WC}/ESA_WorldCover_10m_2021_v200_${tile}_Map.tif`;
        image = await (await fromUrl(url)).getImage();
      } catch (e) {
        if (e instanceof Error && /404|403/.test(e.message)) {
          missing.add(tile);
          continue;
        }
        throw e;
      }
      const [bx0, , , by1] = image.getBoundingBox();
      const [res] = image.getResolution();
      if (bx0 === undefined || by1 === undefined || !res)
        throw new Error(`${tile}: no georeferencing`);
      const [W, H] = [image.getWidth(), image.getHeight()];
      const x0 = Math.max(0, Math.floor((west - bx0) / res));
      const x1 = Math.min(W, Math.ceil((east - bx0) / res));
      const y0 = Math.max(0, Math.floor((by1 - north) / res));
      const y1 = Math.min(H, Math.ceil((by1 - south) / res));
      if (x1 <= x0 || y1 <= y0) continue;
      const [data] = (await image.readRasters({
        window: [x0, y0, x1, y1],
      })) as unknown as Uint8Array[];
      if (!data) throw new Error(`${tile}: no raster`);
      const w = x1 - x0;
      for (let y = y0; y < y1; y++) {
        const r = Math.floor(((north - (by1 - (y + 0.5) * res)) / (north - south)) * n);
        if (r < 0 || r >= n) continue;
        for (let x = x0; x < x1; x++) {
          const c = Math.floor(((bx0 + (x + 0.5) * res - west) / (east - west)) * n);
          if (c < 0 || c >= n) continue;
          const k = (r * n + c) * K + (slot[data[(y - y0) * w + (x - x0)] as number] as number);
          counts[k] = (counts[k] as number) + 1;
        }
      }
    }
  const out = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) {
    let best = 0;
    let most = 0;
    for (let k = 1; k < K; k++) {
      const v = counts[i * K + k] as number;
      if (v > most) {
        most = v;
        best = k;
      }
    }
    if (most) {
      out[i] = WC_CLASSES[best] as number;
      continue;
    }
    const lat = north - ((Math.floor(i / n) + 0.5) / n) * (north - south);
    const lon = west + (((i % n) + 0.5) / n) * (east - west);
    if (!missing.has(wcTile(lat, lon)))
      throw new Error(`WorldCover has no class for cell ${i} of ${file}`);
    out[i] = 80;
  }
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, out);
  return out;
}

/** Each class's share of a grid of WorldCover codes, by code, to three decimals. */
function shares(codes: Uint8Array): Record<string, number> {
  const count = new Map<number, number>();
  for (const v of codes) count.set(v, (count.get(v) ?? 0) + 1);
  return Object.fromEntries(
    [...count].map(([code, k]) => [String(code), Math.round((k / codes.length) * 1000) / 1000]),
  );
}

/** Class codes packed two a byte, low half first, as indices into WC_CLASSES. */
function packClasses(codes: Uint8Array): Buffer {
  const out = Buffer.alloc(Math.ceil(codes.length / 2));
  codes.forEach((code, i) => {
    const k = WC_CLASSES.indexOf(code);
    if (k < 0) throw new Error(`unknown WorldCover class ${code}`);
    out[i >> 1] = (out[i >> 1] as number) | (k << ((i & 1) * 4));
  });
  return out;
}

/** Traces the creek, finds the bench, and writes the region's terrain files. */
async function build(
  id: string,
  lat: number,
  lon: number,
  country: string,
  point: string,
  place: string,
) {
  const box = (side: number): Bbox => {
    const dLat = side / 2 / M_PER_DEG_LAT;
    const dLon = side / 2 / (M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180));
    return [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
  };
  const bbox = box(SIDE_M);
  // The Ozarks keeps its cache name from before regions were generalised.
  const name = id === "us-mo-ozarks" ? "bryant" : id;
  const dem: Dem & { notice?: string } =
    country === "US"
      ? await usgs(bbox, name)
      : country === "UY"
        ? await ideuy(bbox, name)
        : LINZ_SURVEYS[id]
          ? await linz(bbox, name, id)
          : await copernicus(bbox, name);
  const { heights: z, source } = dem;
  const attribution = source === "copernicus2026glo30" ? COP_NOTICE : (dem.notice ?? null);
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

  // The land cover of every cell, from WorldCover: the bench keeps off water and built land.
  const cover = await worldcover(bbox, N, join(CACHE, `worldcover-${name}-${N}.u8`));
  const taken = (i: number) => cover[i] === 50 || cover[i] === 80;

  // The bench: the flattest village-sized square on open land (no more than OPEN_MAX of it water
  // or built-up) standing high enough above its nearest creek. Where no square stands that high
  // (flat ground), the flattest open square anywhere, and the file says so.
  const slope = new Float32Array(N * N);
  for (let y = 1; y < N - 1; y++)
    for (let x = 1; x < N - 1; x++) {
      const i = y * N + x;
      const gx = ((z[i + 1] as number) - (z[i - 1] as number)) / (2 * CELL_M);
      const gy = ((z[i + N] as number) - (z[i - N] as number)) / (2 * CELL_M);
      slope[i] = Math.hypot(gx, gy);
    }
  const find = (minAbove: number, open = true) => {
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
        let used = 0;
        for (let yy = y; yy < y + BENCH_CELLS; yy++)
          for (let xx = x; xx < x + BENCH_CELLS; xx++) {
            s += slope[yy * N + xx] as number;
            h += z[yy * N + xx] as number;
            if (taken(yy * N + xx)) used++;
          }
        const k = BENCH_CELLS * BENCH_CELLS;
        if (open && used > OPEN_MAX * k) continue;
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
  const open = Number.isFinite(bench.slope);
  if (!open) bench = find(Number.NEGATIVE_INFINITY, false);

  const minZ = Math.min(...z);
  const maxZ = Math.max(...z);
  // Heights in decimetres above the lowest cell, as little-endian Uint16, then the flow bytes.
  const bin = Buffer.alloc(N * N * 3);
  for (let i = 0; i < N * N; i++)
    bin.writeUInt16LE(Math.round(((z[i] as number) - minZ) * 10), i * 2);
  Buffer.from(flow).copy(bin, N * N * 2);
  await writeFile(join(OUT, `${id}.bin`), bin);

  // The land around the square: heights from the national source where it has them (3DEP), else
  // Copernicus GLO-30, each 150 m cell the mean of the heights in it, and WorldCover's classes.
  const ringBox = box(RING * RING_CELL_M);
  const ringName = `${name}-ring`;
  const ringZ = (
    country === "US"
      ? await usgs(ringBox, ringName, RING)
      : await copernicus(ringBox, ringName, RING, 5)
  ).heights;
  const ringSources = [country === "US" ? "usgs2026_3dep" : "copernicus2026glo30"];
  if (ringZ.some((v) => !(v > -1000))) {
    // 3DEP stops at the border and the shore; Copernicus fills the cells it has no height for.
    const cop = (await copernicus(ringBox, ringName, RING, 5)).heights;
    ringZ.forEach((v, i) => {
      if (!(v > -1000)) ringZ[i] = cop[i] as number;
    });
    ringSources.push("copernicus2026glo30");
  }
  const ringCover = await worldcover(
    ringBox,
    RING,
    join(CACHE, `worldcover-${ringName}-${RING}.u8`),
  );
  const ringMin = Math.min(...ringZ);
  const ringMax = Math.max(...ringZ);
  const ringH = Buffer.alloc(RING * RING * 2);
  for (let i = 0; i < RING * RING; i++)
    ringH.writeUInt16LE(Math.round(((ringZ[i] as number) - ringMin) * 10), i * 2);
  await writeFile(
    join(OUT, `${id}.land.bin`),
    Buffer.concat([packClasses(cover), ringH, packClasses(ringCover)]),
  );
  const land = shares(cover);
  const around = shares(ringCover);

  await writeJson(join(OUT, `${id}.json`), {
    computed_by: "scripts/geo-terrain.ts",
    region: id,
    source,
    attribution,
    point,
    place,
    note: `Heights in decimetres above min_m as Uint16 (row 0 is north), then one flow byte a cell (log of upstream cells, 0 to 255). The bench is the flattest village-sized square ${open ? `on open land (at most ${OPEN_MAX * 100}% of it water or built-up in WorldCover)` : "of any land (none here is open)"} ${aboveCreek ? `at least ${ABOVE_CREEK_M} m above the creek` : "in the square (none stands well above a creek here)"}; the village drawn there is illustrative.${source === "copernicus2026glo30" ? " Copernicus GLO-30 is a surface model: heights include trees and buildings." : ""}`,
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
      open_land: open,
    },
    land: {
      source: "esa2026worldcover",
      attribution: WC_NOTICE,
      note: `${id}.land.bin holds the square's land cover, a cell in four bits (two a byte, the low half first), each an index into classes, which are ESA WorldCover codes (0 no data, 10 tree cover, 20 shrubland, 30 grassland, 40 cropland, 50 built-up, 60 bare or sparse vegetation, 70 snow and ice, 80 permanent water, 90 herbaceous wetland, 95 mangroves, 100 moss and lichen): the class most of the 10 m pixels in the cell have. Then the ring's heights and its land cover in the same forms. share is each class's part of the square.`,
      classes: WC_CLASSES,
      share: land,
    },
    ring: {
      note: `The land around the square: ${RING} by ${RING} cells of ${RING_CELL_M} m centred on it, heights in decimetres above min_m as Uint16 (row 0 is north), each the mean of the finer heights in the cell, then the land cover as for the square. share is each class's part of the ring.`,
      n: RING,
      cell_m: RING_CELL_M,
      min_m: Math.round(ringMin * 10) / 10,
      max_m: Math.round(ringMax * 10) / 10,
      bbox: ringBox,
      sources: ringSources,
      attribution: ringSources.includes("copernicus2026glo30") ? COP_NOTICE : null,
      share: around,
    },
  });
  const top = (s: Record<string, number>) =>
    Object.entries(s)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k} ${Math.round(v * 100)}%`)
      .join(", ");
  console.log(
    `terrain ${id}: ${source}, ${Math.round(minZ)} to ${Math.round(maxZ)} m, creek ${Math.round(creekZ)} m, bench ${Math.round(bench.z - creekZ)} m above it, slope ${bench.slope.toFixed(3)}; cover ${top(land)}; ring ${ringSources.join(" and ")}, ${Math.round(ringMin)} to ${Math.round(ringMax)} m, cover ${top(around)}`,
  );
}

// The candidates: every region in the top five under any variant of the last ranking.
const sites = JSON.parse(await readFile(join(DERIVED, "sites.json"), "utf8")) as {
  choice: { primary: string; backups: string[] };
  regions: {
    id: string;
    variant_ranks: (number | null)[];
    protection_variant_ranks?: (number | null)[];
  }[];
};
const only = process.argv.includes("--only")
  ? process.argv[process.argv.indexOf("--only") + 1]?.split(",")
  : undefined;
const all = await regions();
const top5 = (ranks: (number | null)[] = []) => ranks.some((v) => v !== null && v <= 5);
const chosen = new Set([sites.choice.primary, ...sites.choice.backups]);
const candidates = sites.regions
  .filter((r) => chosen.has(r.id) || top5(r.variant_ranks) || top5(r.protection_variant_ranks))
  .map((r) => r.id);
// Solís de Mataojo, the parcel search area named in data/site-choice.json, at Wikipedia's
// coordinates (wikipedia2026solismataojo).
const SOLIS = { lat: -34.6, lon: -55.466667 };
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
  const solis = id === "uy-sierras";
  await build(
    id,
    gauge?.lat ?? (solis ? SOLIS.lat : r.lat),
    gauge?.lon ?? (solis ? SOLIS.lon : r.lon),
    r.country,
    gauge
      ? "USGS gauge 07058000, Bryant Creek near Tecumseh"
      : solis
        ? `Solís de Mataojo, ${SOLIS.lat}, ${SOLIS.lon}`
        : `the region's scored point, ${r.lat}, ${r.lon}`,
    gauge
      ? "a ridge above Bryant Creek, Ozark County, Missouri"
      : solis
        ? "the hills around Solís de Mataojo, Lavalleja, where the parcel search begins"
        : `${r.name}, around the point the region is scored at`,
  );
}
await writeJson(join(OUT, "index.json"), {
  computed_by: "scripts/geo-terrain.ts",
  note: "Regions with terrain: every chosen region, and every region in the top five under any variant of either ranking rule. Each has <id>.json, <id>.bin and <id>.land.bin.",
  regions: candidates.filter((id) => existsSync(join(OUT, `${id}.json`))),
});
