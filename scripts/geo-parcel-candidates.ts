/**
 * Measures each farm for sale that data/parcel-candidates.json names in the primary region, as far
 * as public data allow, and writes data/derived/parcel-candidates.json.
 *
 * Where each one is: the padrón its listing states; else, when the listing states its area to the
 * square metre and exactly one rural padrón in the department has that cadastral area in MGAP's
 * CONEAT service (mgap2026coneatservice), that padrón's outline; else the listing's own map point or
 * the place it names, with the radius the data file gives for how far the land could be from it.
 * Padrón numbers found by their area are not written out, and every point written is rounded to
 * 0.01 degree (about 1 km): the listings themselves show only approximate places.
 *
 * What is measured there:
 * - Ground: inside a padrón, Uruguay's national terrain model (IDE Uruguay, bare earth, 2.5 m,
 *   ideuy2026mdt); over a radius, Copernicus GLO-30 (a 30 m surface model that includes trees,
 *   copernicus2026glo30). Elevation, slope by Horn's method, and the share of the ground facing each
 *   quarter of the compass, ground under FLAT_DEG counting as flat.
 * - Planning: whether the padrón lies on land its department's plan marks potentially
 *   transformable (Lavalleja's Decreto 3571 art. 35, listed in data/parcel-candidates.json).
 * - Soil: the padrón's CONEAT index; over a radius, the mean of the rural padrones within it,
 *   weighted by their whole cadastral areas.
 * - Streams on or beside a padrón (within NEAR_M): IDE Uruguay's consolidated hydrography
 *   (ideuy2026hidro), with each stream's length and fall inside the padrón from the terrain model.
 * - The road at a padrón: MTOP's road network (mtop2026camineria), its category and what the
 *   imagery shows of its surface; the nearest national route; and the nearest road OpenStreetMap
 *   tags as paved (osm2026overpassparcel).
 * - Services and distances, in a straight line: Minas, the nearest hospital OpenStreetMap marks with
 *   an emergency department, the nearest fire station, Montevideo, Carrasco airport, and the nearest
 *   tier 1 or 2 target and nearest listed target or city of any tier in data/targets.csv.
 * - Water around: the nearest open Dinagua flow gauge (dinagua2026catalogo), and the wells Dinagua
 *   has registered within WELLS_KM (dinagua2026pozosgs), counted with their permitted flow; the
 *   register's owner names are never read out.
 *
 *   node scripts/geo-parcel-candidates.ts
 */
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { dirname, join } from "node:path";
import { fromArrayBuffer } from "geotiff";
import { parseCsv } from "../model/src/csv.ts";
import { distanceKm, type LatLon } from "../model/src/geo.ts";
import type { Target } from "../model/src/scoring.ts";
import { nearestTarget } from "../model/src/sites.ts";
import { CONEAT, type Padron, padrones } from "./lib/coneat.ts";
import {
  COP,
  copTile,
  extent,
  ideDeliveries,
  ideSheet,
  ideSheetImage,
  tm,
  UTM21S,
  type Window,
  windowOf,
} from "./lib/dem.ts";
import { flowGauges, registeredWells } from "./lib/dinagua.ts";
import { CACHE, cached, DATA, DERIVED, download, round, writeJson } from "./lib/repo.ts";

// Servers in Uruguay answer slower than the default 250 ms a connection attempt is given.
setDefaultAutoSelectFamilyAttemptTimeout(5000);

/** Ground sloping less than this has no meaningful aspect and counts as flat. */
const FLAT_DEG = 2;
/** A stream this close to a padrón's edge is beside it. */
const NEAR_M = 500;
/** A padrón found by its area alone may lie this far beyond the radius the listing allows. */
const MATCH_SLACK_KM = 5;
/** Registered wells counted around each candidate. */
const WELLS_KM = 5;
/** Points written out are rounded to this many decimals of a degree (0.01 is about 1 km). */
const PLACES = 2;
const HIDRO = "https://mapas.ide.uy/geoserver-vectorial/ideuy/ows";
const MTOP = "https://geoservicios.mtop.gub.uy/geoserver/ows";
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
// The search region and the country around it, for the region-wide queries.
const REGION = { south: -34.95, west: -56.3, north: -33.9, east: -54.3 };
const PAVED = "^(asphalt|paved|concrete|concrete:plates|chipseal)$";
const COP_NOTICE =
  "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved";

interface Candidate {
  id: string;
  area_ha: number;
  /** The listing's area to the square metre, when it gives one: whole hectares and the rest. */
  cadastral: { ha: number; m2: number } | null;
  /** A padrón the listing itself states. */
  padron: { department: string; number: number } | null;
  /** The place the listing names, and how far from it the land could lie. */
  at: { near: string; lat: number; lon: number; radius_km: number };
}
interface File {
  region: string;
  /** The padrones a department's plan marks potentially transformable, whole or in part. */
  transformable: { department: string; rule: string; whole: number[]; part: number[] };
  candidates: Candidate[];
}
const spec = JSON.parse(readFileSync(join(DATA, "parcel-candidates.json"), "utf8")) as File;

/**
 * Whether a padrón lies on the land its department's plan marks potentially transformable: all of
 * it, part of it, or none. Null where the list is another department's, whose plan was not read.
 */
function transformable(department: string, padron: number): "whole" | "part" | "no" | null {
  const t = spec.transformable;
  if (department !== t.department) return null;
  if (t.whole.includes(padron)) return "whole";
  if (t.part.includes(padron)) return "part";
  return "no";
}

// Geometry -----------------------------------------------------------------------------------------

type Xy = [number, number];
const utm = (lon: number, lat: number): Xy => tm(lat, lon, UTM21S);

/** Even-odd point in polygon over every ring, in metres. */
function inside(p: Xy, rings: Xy[][]): boolean {
  let hit = false;
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i] as Xy;
      const [xj, yj] = ring[j] as Xy;
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
    }
  return hit;
}
function segDist(p: Xy, a: Xy, b: Xy): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
/** Metres from a point to a polygon: 0 inside, else to the nearest edge. */
function toPolygon(p: Xy, rings: Xy[][]): number {
  if (inside(p, rings)) return 0;
  let best = Number.POSITIVE_INFINITY;
  for (const ring of rings)
    for (let i = 1; i < ring.length; i++)
      best = Math.min(best, segDist(p, ring[i - 1] as Xy, ring[i] as Xy));
  return best;
}
/** A line's points every `step` metres along it, ends included. */
function densify(line: Xy[], step: number): Xy[] {
  const out: Xy[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1] as Xy, line[i] as Xy];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++)
      out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  const last = line[line.length - 1];
  if (last) out.push(last);
  return out;
}
/** Shoelace area and centroid of the rings, holes subtracting by their winding. */
function areaCentroid(rings: Xy[][]): { m2: number; c: Xy } {
  let [a, cx, cy] = [0, 0, 0];
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i] as Xy;
      const [xj, yj] = ring[j] as Xy;
      const f = xj * yi - xi * yj;
      a += f;
      cx += (xi + xj) * f;
      cy += (yi + yj) * f;
    }
  return { m2: Math.abs(a / 2), c: [cx / (3 * a), cy / (3 * a)] };
}
const pct = (n: number, d: number) => (d ? round((100 * n) / d) : 0);
/** The q quantile, interpolated between the two nearest values (the median of 1 and 8 is 4.5). */
function quantile(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b);
  const at = Math.min(s.length - 1, Math.max(0, q * (s.length - 1)));
  const lo = s[Math.floor(at)] as number;
  const hi = s[Math.ceil(at)] as number;
  return lo + (hi - lo) * (at - Math.floor(at));
}

// Ground ---------------------------------------------------------------------------------------------

/** Heights on a regular grid: row 0 north, `dx` and `dy` metres a cell, NaN where unknown. */
interface Grid {
  z: Float32Array;
  w: number;
  h: number;
  dx: number;
  dy: number;
}

/** Elevation, slope and aspect over the cells `keep` accepts. */
function ground(g: Grid, keep: (col: number, row: number) => boolean) {
  const zs: number[] = [];
  const slopes: number[] = [];
  const quarters = { flat: 0, north: 0, east: 0, south: 0, west: 0 };
  const at = (c: number, r: number) => g.z[r * g.w + c] as number;
  for (let r = 1; r < g.h - 1; r++)
    for (let c = 1; c < g.w - 1; c++) {
      if (!keep(c, r)) continue;
      const [a, b, cc, d, e, f, gg, hh, i] = [
        at(c - 1, r - 1),
        at(c, r - 1),
        at(c + 1, r - 1),
        at(c - 1, r),
        at(c, r),
        at(c + 1, r),
        at(c - 1, r + 1),
        at(c, r + 1),
        at(c + 1, r + 1),
      ];
      if (![a, b, cc, d, e, f, gg, hh, i].every(Number.isFinite)) continue;
      // Horn's method: rising eastward and rising northward (rows run southward).
      const east = (cc + 2 * f + i - (a + 2 * d + gg)) / (8 * g.dx);
      const north = (a + 2 * b + cc - (gg + 2 * hh + i)) / (8 * g.dy);
      const slope = (Math.atan(Math.hypot(east, north)) * 180) / Math.PI;
      zs.push(e);
      slopes.push(slope);
      if (slope < FLAT_DEG) {
        quarters.flat++;
        continue;
      }
      // The way the ground faces is downhill, clockwise from north.
      const facing = ((Math.atan2(-east, -north) * 180) / Math.PI + 360) % 360;
      if (facing >= 315 || facing < 45) quarters.north++;
      else if (facing < 135) quarters.east++;
      else if (facing < 225) quarters.south++;
      else quarters.west++;
    }
  if (!zs.length) throw new Error("no terrain cells inside the outline");
  const n = zs.length;
  return {
    elevation_m: {
      min: Math.round(quantile(zs, 0)),
      median: Math.round(quantile(zs, 0.5)),
      max: Math.round(quantile(zs, 1)),
    },
    slope_deg: { median: round(quantile(slopes, 0.5), 1), p90: round(quantile(slopes, 0.9), 1) },
    facing_pct: {
      flat: pct(quarters.flat, n),
      north: pct(quarters.north, n),
      east: pct(quarters.east, n),
      south: pct(quarters.south, n),
      west: pct(quarters.west, n),
    },
  };
}

/** A window of the national terrain model as a grid, with its corner in UTM metres. */
function gridOf(w: Window): Grid & { e0: number; n1: number } {
  const z = new Float32Array(w.data.length);
  for (let k = 0; k < z.length; k++) {
    const v = w.data[k] as number;
    z[k] = (w.nodata !== null && v === w.nodata) || !(v > -1000) ? Number.NaN : v;
  }
  return { z, w: w.w, h: w.h, dx: w.res, dy: w.res, e0: w.e0, n1: w.n1 };
}

/** The national terrain model's windows over a padrón, from every sheet its corners fall on. */
async function ideWindows(rings: [number, number][][]) {
  const lons = rings.flat().map((p) => p[0]);
  const lats = rings.flat().map((p) => p[1]);
  const [west, east] = [Math.min(...lons), Math.max(...lons)];
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  const sheets = [
    ...new Set(
      [
        [north, west],
        [north, east],
        [south, west],
        [south, east],
      ].map(([la, lo]) => ideSheet(la as number, lo as number)),
    ),
  ].sort();
  const where = await ideDeliveries();
  const x = extent([west, south, east, north], UTM21S);
  const grids: ReturnType<typeof gridOf>[] = [];
  for (const sheet of sheets) {
    const w = await windowOf(await ideSheetImage(sheet, where), x, sheet);
    if (w) grids.push(gridOf(w));
  }
  return { sheets, grids };
}

const copTiles = new Map<string, Promise<Float32Array>>();
/** A whole Copernicus GLO-30 tile, downloaded once into data/raw/cache: 3600 by 3600 heights. */
function copHeights(la: number, lo: number): Promise<Float32Array> {
  const tile = copTile(la, lo);
  let heights = copTiles.get(tile);
  if (!heights) {
    heights = (async () => {
      const file = join(CACHE, `cop30-tile-${tile}.tif`);
      if (!existsSync(file)) {
        const buf = await download(`${COP}/${tile}/${tile}.tif`, (r) => r.arrayBuffer());
        await writeFile(file, Buffer.from(buf));
      }
      const raw = await readFile(file);
      const tiff = await fromArrayBuffer(
        raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer,
      );
      const image = await tiff.getImage();
      if (image.getWidth() !== 3600 || image.getHeight() !== 3600)
        throw new Error(`${tile}: ${image.getWidth()} by ${image.getHeight()}, not 3600 square`);
      const [data] = (await image.readRasters()) as unknown as Float32Array[];
      if (!data) throw new Error(`${tile}: no raster`);
      return data;
    })();
    copTiles.set(tile, heights);
  }
  return heights;
}

/** Elevation, slope and aspect from Copernicus GLO-30 over every cell within a disc. */
async function copernicusDisc(c: LatLon, radiusKm: number) {
  const step = 1 / 3600; // one arc-second, the tiles' cell
  const dLat = radiusKm / 111.32;
  const dLon = dLat / Math.cos((c.lat * Math.PI) / 180);
  const lon0 = Math.floor((c.lon - dLon) / step) * step - step;
  const lat1 = Math.ceil((c.lat + dLat) / step) * step + step;
  const w = Math.ceil((2 * dLon) / step) + 3;
  const h = Math.ceil((2 * dLat) / step) + 3;
  const z = new Float32Array(w * h).fill(Number.NaN);
  for (let row = 0; row < h; row++) {
    const lat = lat1 - (row + 0.5) * step;
    for (let col = 0; col < w; col++) {
      const lon = lon0 + (col + 0.5) * step;
      const [la, lo] = [Math.floor(lat), Math.floor(lon)];
      const data = await copHeights(la, lo);
      const y = Math.floor((la + 1 - lat) / step);
      const x = Math.floor((lon - lo) / step);
      const v = data[y * 3600 + x] as number;
      z[row * w + col] = v > -1000 ? v : Number.NaN;
    }
  }
  const mLat = 111_320 * step;
  const keep = (col: number, row: number) =>
    distanceKm(c, { lat: lat1 - (row + 0.5) * step, lon: lon0 + (col + 0.5) * step }) <= radiusKm;
  return ground({ z, w, h, dx: mLat * Math.cos((c.lat * Math.PI) / 180), dy: mLat }, keep);
}

/** A computed result cached in data/raw/cache under `name`, made by `make` the first time. */
async function cachedCompute(name: string, make: () => Promise<string>): Promise<string> {
  const file = join(CACHE, name);
  if (existsSync(file)) return readFile(file, "utf8");
  const text = await make();
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text);
  return text;
}

// Sources read once ---------------------------------------------------------------------------------

/** An Overpass query, tried on each server in turn until one returns elements; cached. */
async function overpass(query: string, name: string): Promise<OsmElement[]> {
  const text = await cachedCompute(`osm/${name}.json`, async () => {
    let last: unknown;
    for (let attempt = 0; attempt < 6; attempt++)
      for (const url of OVERPASS) {
        try {
          const body = await download(url, (r) => r.text(), {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ data: query }).toString(),
          });
          const parsed = JSON.parse(body) as { elements?: unknown[]; remark?: string };
          if (!parsed.elements || parsed.remark?.includes("error"))
            throw new Error(`Overpass: ${parsed.remark ?? "no elements"}`);
          return body;
        } catch (e) {
          last = e;
          await new Promise((r) => setTimeout(r, 5000 * (attempt + 1)));
        }
      }
    throw last;
  });
  return (JSON.parse(text) as { elements: OsmElement[] }).elements;
}
interface OsmElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: LatLon;
  geometry?: LatLon[];
  tags?: Record<string, string>;
}
const bbox = `${REGION.south},${REGION.west},${REGION.north},${REGION.east}`;
const services = await overpass(
  `[out:json][timeout:120];(nwr["amenity"="hospital"](${bbox});nwr["amenity"="fire_station"](${bbox});node["place"~"^(city|town)$"]["name"~"^(Minas|Montevideo)$"](${bbox});nwr["aeroway"="aerodrome"]["iata"="MVD"](${bbox}););out center tags;`,
  "parcel-services",
);
const paved = await overpass(
  `[out:json][timeout:180];way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified)$"]["surface"~"${PAVED}"](${bbox});out geom tags;`,
  "parcel-paved",
);
const pointOf = (e: OsmElement): LatLon => e.center ?? { lat: e.lat ?? 0, lon: e.lon ?? 0 };
const one = (keep: (e: OsmElement) => boolean, what: string) => {
  const e = services.find(keep);
  if (!e) throw new Error(`OpenStreetMap has no ${what} in the region`);
  return pointOf(e);
};
const MINAS = one((e) => e.tags?.place === "city" && e.tags.name === "Minas", "Minas");
const MONTEVIDEO = one((e) => e.tags?.name === "Montevideo" && !!e.tags.place, "Montevideo");
const CARRASCO = one((e) => e.tags?.iata === "MVD", "Carrasco airport");
const hospitals = services.filter(
  (e) => e.tags?.amenity === "hospital" && e.tags.emergency === "yes" && e.tags.name,
);
const fireStations = services.filter((e) => e.tags?.amenity === "fire_station");
const nearest = (p: LatLon, es: OsmElement[], what: string) => {
  if (!es.length) throw new Error(`OpenStreetMap has no ${what}`);
  const best = es.reduce((a, b) => (distanceKm(p, pointOf(b)) < distanceKm(p, pointOf(a)) ? b : a));
  return { name: best.tags?.name ?? null, km: Math.round(distanceKm(p, pointOf(best))) };
};

const targets: Target[] = parseCsv(readFileSync(join(DATA, "targets.csv"), "utf8")).map((r) => ({
  id: r.id ?? "",
  name: r.name ?? "",
  country: r.country ?? "",
  lat: Number(r.lat),
  lon: Number(r.lon),
  kind: r.kind ?? "",
  tier: Number(r.tier),
  radius_km: Number(r.radius_km),
})) as Target[];
const gauges = await flowGauges();
const wells = [
  ...(await registeredWells("LAVALLEJA")),
  ...(await registeredWells("MALDONADO")),
].filter((w) => w.kind === "POZO" && Number.isFinite(w.lat) && Number.isFinite(w.lon));

// National routes across the region, from MTOP's network.
async function wfs(base: string, typeName: string, b: number[], name: string, filter?: string) {
  const q = new URLSearchParams({
    service: "WFS",
    version: "1.0.0",
    request: "GetFeature",
    typeName,
    outputFormat: "application/json",
    srsName: "EPSG:4326",
  });
  if (filter) q.set("CQL_FILTER", `${filter} AND BBOX(geom,${b.join(",")},'EPSG:4326')`);
  else q.set("bbox", `${b.join(",")},EPSG:4326`);
  const body = JSON.parse(await cached(`${base}?${q}`, name)) as {
    features: { properties: Record<string, unknown>; geometry: { coordinates: unknown } | null }[];
  };
  return body.features;
}
const lines = (geometry: { coordinates: unknown } | null): [number, number][][] => {
  const c = geometry?.coordinates as unknown[] | undefined;
  if (!c?.length) return [];
  return Array.isArray((c[0] as unknown[])[0])
    ? (c as [number, number][][])
    : [c as [number, number][]];
};
const routes = await wfs(
  MTOP,
  "vialidad:v_camineria_nacional_act",
  [REGION.west, REGION.south, REGION.east, REGION.north],
  "mtop/national-routes.json",
  "jurisdiccion='NACIONAL'",
);

// Each candidate --------------------------------------------------------------------------------------

/** Uruguay's departments the search areas lie in. */
const DEPARTMENTS = ["LAVALLEJA", "MALDONADO"];
const table = new Map<string, Padron[]>();
async function padronsOf(department: string): Promise<Padron[]> {
  if (!table.has(department)) table.set(department, await padrones(department));
  return table.get(department) ?? [];
}
type Found = { p: Padron; department: string; basis: "padron-listed" | "padron-area" };
async function padronOf(c: Candidate): Promise<Found | null> {
  if (c.padron) {
    const { department, number } = c.padron;
    const p = (await padronsOf(department)).find((x) => x.PADRON === number);
    if (!p) throw new Error(`${c.id}: CONEAT has no padrón ${number} in ${department}`);
    return { p, department, basis: "padron-listed" };
  }
  // A match on whole hectares alone is too common to trust: only an area to the square metre.
  if (!c.cadastral?.m2) return null;
  const { ha, m2 } = c.cadastral;
  const hits: Found[] = [];
  for (const department of DEPARTMENTS)
    for (const p of await padronsOf(department))
      if (p.AREAHA === ha && Math.abs((p.AREAMC ?? 0) - m2) < 1)
        hits.push({ p, department, basis: "padron-area" });
  return hits.length === 1 ? (hits[0] as Found) : null;
}

async function outline(department: string, padron: number): Promise<[number, number][][]> {
  const q = new URLSearchParams({
    where: `PADRON=${padron} AND DEPTO='${department}'`,
    outFields: "PADRON",
    returnGeometry: "true",
    outSR: "4326",
    f: "json",
  });
  const body = JSON.parse(
    await cached(`${CONEAT}?${q}`, `coneat/outline-${department.toLowerCase()}-${padron}.json`),
  ) as { features?: { geometry: { rings: [number, number][][] } }[] };
  const rings = body.features?.flatMap((f) => f.geometry.rings) ?? [];
  if (!rings.length) throw new Error(`CONEAT has no outline for a padrón in ${department}`);
  return rings;
}

/** The area-weighted CONEAT index of the rural padrones within a radius of a point. */
async function coneatAround(p: LatLon, radiusKm: number) {
  const disc = `${p.lat.toFixed(4)}_${p.lon.toFixed(4)}_${radiusKm}km`;
  // The service drops rows when a distance query is paged, so take every id first, then the rows
  // a page of ids at a time.
  const near = new URLSearchParams({
    geometry: `${p.lon},${p.lat}`,
    geometryType: "esriGeometryPoint",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    distance: String(radiusKm * 1000),
    units: "esriSRUnit_Meter",
    returnIdsOnly: "true",
    f: "json",
  });
  const { objectIds } = JSON.parse(
    await cached(`${CONEAT}?${near}`, `coneat/around-${disc}-ids.json`),
  ) as { objectIds: number[] | null };
  const ids = [...(objectIds ?? [])].sort((a, b) => a - b);
  // A padrón cut into several outlines carries its whole area on each: count each padrón once.
  const all = new Map<string, Padron>();
  const page = 500;
  for (let i = 0; i < ids.length; i += page) {
    const q = new URLSearchParams({
      objectIds: ids.slice(i, i + page).join(","),
      outFields: "PADRON,DEPTO,IND_CONEAT,AREAHA,AREAMC",
      returnGeometry: "false",
      f: "json",
    });
    const body = JSON.parse(
      await cached(CONEAT, `coneat/around-${disc}-${i}.json`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: q.toString(),
      }),
    ) as { features?: { attributes: Padron & { DEPTO: string } }[] };
    for (const { attributes: a } of body.features ?? []) all.set(`${a.DEPTO} ${a.PADRON}`, a);
  }
  const rated = [...all.values()]
    .map((a) => ({ ha: (a.AREAHA ?? 0) + (a.AREAMC ?? 0) / 10_000, index: a.IND_CONEAT }))
    .filter((a): a is { ha: number; index: number } => a.ha > 0 && a.index !== null);
  if (!rated.length) return null;
  const ha = rated.reduce((s, a) => s + a.ha, 0);
  return {
    index: Math.round(rated.reduce((s, a) => s + a.ha * a.index, 0) / ha),
    basis: "around",
    padrones: rated.length,
  };
}

function distances(p: LatLon) {
  const t = nearestTarget(p, targets);
  const any = targets.reduce((a, b) =>
    distanceKm(p, b) - b.radius_km < distanceKm(p, a) - a.radius_km ? b : a,
  );
  return {
    minas_km: Math.round(distanceKm(p, MINAS)),
    montevideo_km: Math.round(distanceKm(p, MONTEVIDEO)),
    carrasco_km: Math.round(distanceKm(p, CARRASCO)),
    hospital: nearest(p, hospitals, "hospital with an emergency department"),
    fire_station: nearest(p, fireStations, "fire station"),
    target: t ? { name: t.target.name, tier: t.target.tier, km: Math.round(t.km) } : null,
    nearest_listed: {
      name: any.name,
      tier: any.tier,
      km: Math.round(Math.max(0, distanceKm(p, any) - any.radius_km)),
    },
  };
}

function gaugeNear(p: LatLon) {
  const s = gauges.reduce((a, b) =>
    distanceKm(p, { lat: b.LAT, lon: b.LONG }) < distanceKm(p, { lat: a.LAT, lon: a.LONG }) ? b : a,
  );
  return {
    station: s["ID Estación"],
    name: s.Nombre,
    river: s.Curso,
    drainage_km2: Math.round(s["Area (km2)"] ?? 0),
    from_year: Number((s.Inicio ?? "").slice(0, 4)),
    km: Math.round(distanceKm(p, { lat: s.LAT, lon: s.LONG })),
  };
}

function wellsNear(p: LatLon) {
  const near = wells.filter((w) => distanceKm(p, w) <= WELLS_KM);
  const flows = near.map((w) => w.m3_h).filter((v): v is number => v !== null && v > 0);
  return {
    within_km: WELLS_KM,
    wells: near.length,
    with_flow: flows.length,
    median_m3_h: flows.length ? round(quantile(flows, 0.5), 1) : null,
    min_m3_h: flows.length ? round(Math.min(...flows), 1) : null,
    max_m3_h: flows.length ? round(Math.max(...flows), 1) : null,
  };
}

/** The nearest paved road to a set of points in metres on the UTM grid, or to a padrón. */
function pavedNear(test: (p: Xy) => number) {
  let best: { m: number; e: OsmElement } | null = null;
  for (const e of paved) {
    const pts = (e.geometry ?? []).map((g) => utm(g.lon, g.lat));
    for (const p of densify(pts, 50)) {
      const m = test(p);
      if (!best || m < best.m) best = { m, e };
    }
  }
  if (!best) return null;
  return {
    km: round(best.m / 1000, 1),
    ref: best.e.tags?.ref ?? null,
    name: best.e.tags?.name ?? null,
    surface: best.e.tags?.surface ?? null,
  };
}

function routeNear(test: (p: Xy) => number) {
  let best: { m: number; props: Record<string, unknown> } | null = null;
  for (const f of routes)
    for (const line of lines(f.geometry))
      for (const p of densify(
        line.map(([lon, lat]) => utm(lon, lat)),
        50,
      )) {
        const m = test(p);
        if (!best || m < best.m) best = { m, props: f.properties };
      }
  if (!best) return null;
  return {
    km: round(best.m / 1000, 1),
    route: (best.props.numero as number | null) ?? null,
    category: String(best.props.categoria ?? ""),
  };
}

/** The centroid of a padrón's outline in degrees, and its area, from its rings in metres. */
function centroidOf(rings: [number, number][][]): { centre: LatLon; m2: number } {
  const { m2, c: cXy } = areaCentroid(rings.map((r) => r.map(([lon, lat]) => utm(lon, lat))));
  // Back to degrees across the outline's own box, which is small enough to treat as flat.
  const lons = rings.flat().map((p) => p[0]);
  const lats = rings.flat().map((p) => p[1]);
  const [lo0, lo1, la0, la1] = [
    Math.min(...lons),
    Math.max(...lons),
    Math.min(...lats),
    Math.max(...lats),
  ];
  const [e0, n0] = utm(lo0, la0);
  const [e1, n1] = utm(lo1, la1);
  return {
    m2,
    centre: {
      lat: la0 + ((cXy[1] - n0) / (n1 - n0)) * (la1 - la0),
      lon: lo0 + ((cXy[0] - e0) / (e1 - e0)) * (lo1 - lo0),
    },
  };
}

const out: Record<string, unknown> = {};
const sheetsRead = new Set<string>();
let copernicus = false;
for (const c of spec.candidates) {
  let found = await padronOf(c);
  let rings = found ? await outline(found.department, found.p.PADRON) : null;
  // A padrón found by its area alone must lie where the listing says the farm is.
  let rejected: string | null = null;
  if (found?.basis === "padron-area" && rings) {
    const off = distanceKm(c.at, centroidOf(rings).centre);
    if (off > c.at.radius_km + MATCH_SLACK_KM) {
      rejected = `the one padrón with this area lies ${Math.round(off)} km from ${c.at.near}`;
      found = null;
      rings = null;
    }
  }
  if (found && rings) {
    const ringsXy = rings.map((r) => r.map(([lon, lat]) => utm(lon, lat)));
    const { centre, m2 } = centroidOf(rings);
    const lons = rings.flat().map((p) => p[0]);
    const lats = rings.flat().map((p) => p[1]);
    const [lo0, lo1, la0, la1] = [
      Math.min(...lons),
      Math.max(...lons),
      Math.min(...lats),
      Math.max(...lats),
    ];
    const { sheets, grids } = await ideWindows(rings);
    for (const sheet of sheets) sheetsRead.add(sheet);
    const joined = joinGrids(grids, ringsXy);
    const terrain = ground(joined, (col, row) => joined.keep[row * joined.w + col] === 1);
    // Streams on or beside the padrón, with their length and fall inside it.
    const pad = 0.01;
    const hidro = await wfs(
      HIDRO,
      "ideuy:hidro_cnsolidada_l",
      [lo0 - pad, la0 - pad, lo1 + pad, la1 + pad],
      `ideuy/hidro-${c.id}.json`,
    );
    const height = (p: Xy) => sampleGrids(grids, p);
    // Every stream line on the padrón or beside it, cut into 5 m steps.
    const traced = hidro.map((f) => {
      const pts = lines(f.geometry).flatMap((l) =>
        densify(
          l.map(([lon, lat]) => utm(lon, lat)),
          5,
        ),
      );
      const name = String(f.properties.nombre ?? "");
      return {
        name: name && name !== "S/D" ? name : null,
        m: Math.min(...pts.map((p) => toPolygon(p, ringsXy))),
        inside: pts.filter((p) => inside(p, ringsXy)),
      };
    });
    const onIt = traced.flatMap((t) => t.inside);
    const zs = onIt.map(height).filter(Number.isFinite);
    const named = new Map<string, number>();
    for (const t of traced)
      if (t.name && t.m <= NEAR_M) named.set(t.name, Math.min(named.get(t.name) ?? t.m, t.m));
    const streams = {
      inside_m: onIt.length * 5,
      fall_m: zs.length ? round(Math.max(...zs) - Math.min(...zs), 1) : null,
      named: [...named].map(([name, m]) => ({ name, m: Math.round(m) })).sort((a, b) => a.m - b.m),
    };
    // The road at the padrón and the nearest national route and paved road.
    const roadsHere = await wfs(
      MTOP,
      "vialidad:v_camineria_nacional_act",
      [lo0 - 0.02, la0 - 0.02, lo1 + 0.02, la1 + 0.02],
      `mtop/roads-${c.id}.json`,
    );
    const toEdge = (p: Xy) => toPolygon(p, ringsXy);
    let road: { m: number; props: Record<string, unknown> } | null = null;
    for (const f of roadsHere)
      for (const line of lines(f.geometry))
        for (const p of densify(
          line.map(([lon, lat]) => utm(lon, lat)),
          20,
        )) {
          const m = toEdge(p);
          if (!road || m < road.m) road = { m, props: f.properties };
        }
    const coneat = found.p.IND_CONEAT;
    out[c.id] = {
      location: {
        basis: found.basis,
        near: c.at.near,
        match_rejected: null,
        lat: round(centre.lat, PLACES),
        lon: round(centre.lon, PLACES),
        radius_km: 0,
        section: found.p.SECCAT,
        outline_ha: round(m2 / 10_000, 1),
      },
      transformable: transformable(found.department, found.p.PADRON),
      coneat: coneat === null ? null : { index: coneat, basis: "padron" },
      terrain: { source: "ideuy2026mdt", ...terrain },
      streams,
      road: road
        ? {
            m: Math.round(road.m),
            category: String(road.props.categoria ?? ""),
            seen: String(road.props.calzada ?? ""),
            route: (road.props.numero as number | null) ?? null,
            easement: road.props.nat_juridica === "SERVIDUMBRE DE PASO",
          }
        : null,
      national_route: routeNear(toEdge),
      paved: pavedNear(toEdge),
      ...distances(centre),
      gauge: gaugeNear(centre),
      wells: wellsNear(centre),
    };
  } else {
    const p: LatLon = { lat: c.at.lat, lon: c.at.lon };
    const r = c.at.radius_km;
    const terrain = await copernicusDisc(p, r);
    copernicus = true;
    const fromPoint = (q: Xy) => {
      const [e, n] = utm(p.lon, p.lat);
      return Math.hypot(q[0] - e, q[1] - n);
    };
    out[c.id] = {
      location: {
        basis: "place",
        near: c.at.near,
        match_rejected: rejected,
        lat: round(p.lat, PLACES),
        lon: round(p.lon, PLACES),
        radius_km: r,
        section: null,
        outline_ha: null,
      },
      transformable: null,
      coneat: await coneatAround(p, r),
      terrain: { source: "copernicus2026glo30", ...terrain },
      streams: null,
      road: null,
      national_route: routeNear(fromPoint),
      paved: pavedNear(fromPoint),
      ...distances(p),
      gauge: gaugeNear(p),
      wells: wellsNear(p),
    };
  }
}

/** One grid over a padrón's outline from the sheets' windows: 2.5 m cells, NaN outside it. */
function joinGrids(grids: ReturnType<typeof gridOf>[], rings: Xy[][]): Grid & { keep: Uint8Array } {
  const xs = rings.flat().map((p) => p[0]);
  const ys = rings.flat().map((p) => p[1]);
  const res = grids[0]?.dx ?? 2.5;
  // One cell of margin so Horn's method has neighbours at the edge.
  const e0 = Math.min(...xs) - 2 * res;
  const n1 = Math.max(...ys) + 2 * res;
  const w = Math.ceil((Math.max(...xs) + 2 * res - e0) / res);
  const h = Math.ceil((n1 - (Math.min(...ys) - 2 * res)) / res);
  const z = new Float32Array(w * h).fill(Number.NaN);
  const keep = new Uint8Array(w * h);
  for (let r = 0; r < h; r++)
    for (let col = 0; col < w; col++) {
      const p: Xy = [e0 + (col + 0.5) * res, n1 - (r + 0.5) * res];
      z[r * w + col] = sampleGrids(grids, p);
      keep[r * w + col] = inside(p, rings) ? 1 : 0;
    }
  // Cells outside the outline keep their heights for their neighbours' slopes, but are not counted.
  return { z, w, h, dx: res, dy: res, keep };
}

/** The height at a UTM point from whichever sheet's window holds it; NaN if none. */
function sampleGrids(grids: ReturnType<typeof gridOf>[], p: Xy): number {
  for (const g of grids) {
    const col = Math.floor((p[0] - g.e0) / g.dx);
    const row = Math.floor((g.n1 - p[1]) / g.dy);
    if (col < 0 || row < 0 || col >= g.w || row >= g.h) continue;
    const v = g.z[row * g.w + col] as number;
    if (Number.isFinite(v)) return v;
  }
  return Number.NaN;
}

await writeJson(join(DERIVED, "parcel-candidates.json"), {
  computed_by: "scripts/geo-parcel-candidates.ts",
  region: spec.region,
  sources: [
    "mgap2026coneatservice",
    "lavalleja2019dec3571gubuy",
    "ideuy2026mdt",
    "ideuy2026licencia",
    "copernicus2026glo30",
    "ideuy2026hidro",
    "mtop2026camineria",
    "osm2026overpassparcel",
    "dinagua2026catalogo",
    "dinagua2026pozosgs",
    "dinagua2026pozosmaldonado",
    "osm2026parcelplacesuy",
  ],
  attribution: [
    ...(sheetsRead.size
      ? [
          `Modelo Digital de Terreno, cobertura nacional, sheets ${[...sheetsRead].sort().join(", ")}, from Infraestructura de Datos Espaciales de Uruguay under the Licencia de Datos Abiertos Uruguay, read at 2.5 m inside each padrón for elevation, slope and aspect`,
        ]
      : []),
    ...(copernicus ? [COP_NOTICE] : []),
    "road and service data © OpenStreetMap contributors, ODbL",
  ],
  notes: [
    `location: basis padron-listed is the padrón the listing states; padron-area the one rural padrón in Lavalleja or Maldonado whose cadastral area equals the listing's to the square metre and whose centroid lies within radius plus ${MATCH_SLACK_KM} km of the place the listing names (its number is not written); place the place the listing names (near), geocoded, when neither holds, with match_rejected saying why an area match was refused. lat and lon are rounded to ${PLACES} decimals of a degree; radius_km is how far the land could be from that point (0 for a padrón, whose centroid it is). outline_ha is the padrón outline's own area, to check against the cadastral area; CONEAT's outlines are drawn from old cartography and can differ from it by a tenth or more.`,
    `transformable: for a padrón in ${spec.transformable.department}, whether ${spec.transformable.rule} marks all of it (whole), part of it (part) or none of it (no) potentially transformable, from the list in data/parcel-candidates.json; null where the padrón is in another department, whose plan was not read, or is not known.`,
    `terrain: inside a padrón, every 2.5 m cell of the national terrain model; over a radius, every Copernicus GLO-30 cell (about 30 m, a surface model that includes trees) within it. Slope by Horn's method; facing_pct is the share of the ground facing each quarter of the compass (north is 315 to 45 degrees), ground under ${FLAT_DEG} degrees counting as flat.`,
    `streams: IDE Uruguay's consolidated hydrography (ideuy2026hidro). inside_m is the length of stream lines inside the padrón, most of them unnamed headwater courses that may run only after rain; fall_m the difference between the highest and lowest terrain heights along them there, the most fall a turbine on the padrón could use, though flow is least where the fall is most; named lists the named streams on it or within ${NEAR_M} m of it, m 0 where one crosses it. No flows are measured, and no map says which courses run all year.`,
    "road: the nearest way in MTOP's road network to the padrón (m 0 where one crosses it), its category and what the imagery shows of its surface (calzada); easement is true where MTOP records it as a servidumbre de paso. national_route is the nearest national route in the same network; paved the nearest road OpenStreetMap tags with a paved surface. Straight-line distances.",
    "distances: straight lines from the padrón's centroid, or from the point when the land is only known to lie within radius_km of it, so those figures can be off by that much. hospital is the nearest OpenStreetMap hospital tagged with an emergency department; target the nearest tier 1 or 2 target in data/targets.csv less its radius (model/src/sites.ts nearestTarget); nearest_listed the nearest row of any tier.",
    `gauge: the nearest open Dinagua gauge that measures flow, as on the parcel checklist. wells: the wells (tipo_pozo POZO) Dinagua has registered in Lavalleja and Maldonado within ${WELLS_KM} km of the centroid or point, and their permitted flow in m3 an hour; the registers record no dry holes.`,
  ],
  candidates: out,
});
console.log(`parcel candidates: ${Object.keys(out).length} measured`);
