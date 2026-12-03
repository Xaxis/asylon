/**
 * Reading terrain models: the transverse Mercator grids they are drawn on, windows of projected
 * GeoTIFFs, Uruguay's national terrain model by sheet (IDE Uruguay, research/sources/parcel.json,
 * ideuy2026mdt) and Copernicus GLO-30 tile names (copernicus2026glo30). Shared by
 * scripts/geo-terrain.ts and scripts/geo-parcel-candidates.ts.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fromArrayBuffer } from "geotiff";
import { CACHE, download } from "./repo.ts";

export const COP = "https://copernicus-dem-30m.s3.amazonaws.com";

// Uruguay's national terrain model (research/sources/parcel.json, ideuy2026mdt).
export const IDE = "https://visualizador.ide.uy/descargas/datos";
export const IDE_DELIVERIES = 12;

export type Bbox = [number, number, number, number]; // west, south, east, north

/** A Copernicus GLO-30 tile's name: the 1 degree square whose south-west corner holds the point. */
export function copTile(lat: number, lon: number): string {
  const la = Math.floor(lat);
  const lo = Math.floor(lon);
  const ns = `${la < 0 ? "S" : "N"}${String(Math.abs(la)).padStart(2, "0")}_00`;
  const ew = `${lo < 0 ? "W" : "E"}${String(Math.abs(lo)).padStart(3, "0")}_00`;
  return `Copernicus_DSM_COG_10_${ns}_${ew}_DEM`;
}

/** A transverse Mercator grid: the ellipsoid's flattening, central meridian and false origin. */
export type Tm = { f: number; lon0: number; fe: number; fn: number };
/** Uruguay's: SIRGAS-ROU98 / UTM zone 21 south (WGS84's ellipsoid). */
export const UTM21S: Tm = { f: 1 / 298.257223563, lon0: -57, fe: 500000, fn: 10000000 };

/** Latitude and longitude to easting and northing on a transverse Mercator grid (Kruger series). */
export function tm(lat: number, lon: number, p: Tm): [number, number] {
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
export type Window = {
  label: string;
  data: Float32Array;
  e0: number;
  n1: number;
  w: number;
  h: number;
  res: number;
  nodata: number | null;
};
export type Extent = { e0: number; e1: number; n0: number; n1: number };
export type Image = Awaited<ReturnType<Awaited<ReturnType<typeof fromArrayBuffer>>["getImage"]>>;

/** The corners of `bbox` on grid `p`: the projected extent to read. */
export function extent(bbox: Bbox, p: Tm): Extent {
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
export async function windowOf(image: Image, x: Extent, label: string): Promise<Window | null> {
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

/**
 * The national terrain model's sheet holding a point. Sheets are 0.36 degrees of longitude by 0.18
 * of latitude, lettered from F (55.08 to 54.72 W) one letter a sheet westward and numbered from 28
 * (34.56 to 34.74 S) one a sheet southward; each has quadrants A to D (north-west, north-east,
 * south-west, south-east), each of six sheets, 1 to 3 across the north half and 4 to 6 below.
 * Worked out from the bounds of the sheets around Minas and Solís de Mataojo, 2026-12-01.
 */
export function ideSheet(lat: number, lon: number): string {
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
export async function ideDeliveries(): Promise<Map<string, string>> {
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

/** A whole sheet of the national terrain model, downloaded once into data/raw/cache (about 20 MB). */
export async function ideSheetImage(sheet: string, where: Map<string, string>): Promise<Image> {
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
  return tiff.getImage();
}
