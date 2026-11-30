import "server-only";
import {
  type GeoProjection,
  geoConicEqualArea,
  geoEqualEarth,
  geoGraticule,
  geoGraticule10,
  geoPath,
} from "d3-geo";
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import countries110 from "world-atlas/countries-110m.json";
import land110 from "world-atlas/land-110m.json";

export const MAP_W = 960;
export const MAP_H = 470;

export interface Projected {
  land: string;
  borders: string;
  graticule: string;
  sphere: string;
  project: (lon: number, lat: number) => [number, number];
}

let cached: Projected | undefined;

/**
 * The world in Equal Earth (areas true, shapes calm), from Natural Earth 1:110m via world-atlas.
 * Computed once at build time; the SVG paths go to the page as strings.
 */
export function world(): Projected {
  if (cached) return cached;
  const topo = land110 as unknown as Topology<{ land: GeometryCollection }>;
  const land = feature(topo, topo.objects.land) as unknown as FeatureCollection<
    Polygon | MultiPolygon
  >;
  const ctopo = countries110 as unknown as Topology<{ countries: GeometryCollection }>;
  const borders = mesh(ctopo, ctopo.objects.countries, (a, b) => a !== b);
  const projection = geoEqualEarth().fitExtent(
    [
      [8, 8],
      [MAP_W - 8, MAP_H - 8],
    ],
    { type: "Sphere" },
  );
  const path = geoPath(projection).digits(1);
  cached = {
    land: path(land) ?? "",
    borders: path(borders) ?? "",
    graticule: path(geoGraticule10()) ?? "",
    sphere: path({ type: "Sphere" }) ?? "",
    project: (lon, lat) => {
      const p = projection([lon, lat]);
      return p ? [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10] : [0, 0];
    },
  };
  return cached;
}

export interface MapView {
  id: string;
  label: string;
  width: number;
  height: number;
  land: string;
  borders: string;
  graticule: string;
  /** Projected positions of the points asked for, by id; null where off the map. */
  at: Record<string, [number, number] | null>;
}

/** Natural Earth 1:110m: about 6 km per pixel at the widest view, which is finer than it needs. */
function layers() {
  const landTopo = land110 as unknown as Topology<{ land: GeometryCollection }>;
  const countryTopo = countries110 as unknown as Topology<{ countries: GeometryCollection }>;
  return {
    land: feature(landTopo, landTopo.objects.land),
    borders: mesh(countryTopo, countryTopo.objects.countries, (a, b) => a !== b),
  };
}

/**
 * A map fitted to a set of points, drawn at build time: a world view in Equal Earth, and regional
 * views in equal-area conics centred on their regions, clipped so only what shows is sent.
 */
export function mapView(opts: {
  id: string;
  label: string;
  points: { id: string; lon: number; lat: number }[];
  width?: number;
  height?: number;
  /** Conic centre and standard parallels; omit for the world. */
  conic?: { lon: number; parallels: [number, number] };
  /** Extra margin around the points, as a share of the frame. */
  pad?: number;
}): MapView {
  const width = opts.width ?? MAP_W;
  const height = opts.height ?? MAP_H;
  const pad = opts.pad ?? 0.08;
  const fit = [
    [width * pad, height * pad],
    [width * (1 - pad), height * (1 - pad)],
  ] as [[number, number], [number, number]];
  let projection: GeoProjection;
  if (opts.conic) {
    projection = geoConicEqualArea()
      .parallels(opts.conic.parallels)
      .rotate([-opts.conic.lon, 0])
      .fitExtent(fit, {
        type: "MultiPoint",
        coordinates: opts.points.map((p) => [p.lon, p.lat]),
      })
      .clipExtent([
        [0, 0],
        [width, height],
      ]);
  } else {
    projection = geoEqualEarth().fitExtent(
      [
        [8, 8],
        [width - 8, height - 8],
      ],
      { type: "Sphere" },
    );
  }
  const { land, borders } = layers();
  // Whole pixels: the views are 960 wide, so a tenth of a pixel only adds bytes.
  const path = geoPath(projection).digits(0);
  const at: MapView["at"] = {};
  for (const p of opts.points) {
    const xy = projection([p.lon, p.lat]);
    at[p.id] =
      xy && xy[0] >= 0 && xy[0] <= width && xy[1] >= 0 && xy[1] <= height
        ? [Math.round(xy[0] * 10) / 10, Math.round(xy[1] * 10) / 10]
        : null;
  }
  return {
    id: opts.id,
    label: opts.label,
    width,
    height,
    land: path(land) ?? "",
    borders: path(borders) ?? "",
    graticule: path(geoGraticule().step(opts.conic ? [10, 10] : [30, 30])()) ?? "",
    at,
  };
}
