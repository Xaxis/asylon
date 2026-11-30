import "server-only";
import { geoEqualEarth, geoGraticule10, geoPath } from "d3-geo";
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
