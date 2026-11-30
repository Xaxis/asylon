import { geoBounds, geoContains } from "d3-geo";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import land110 from "world-atlas/land-110m.json";

// Built once and served as a file: the 3D globe's land, as evenly spread points on land.
export const dynamic = "force-static";

const POINTS = 26000;

/**
 * Points on land, from Natural Earth 1:110m via world-atlas (the same land as the flat map):
 * a Fibonacci lattice spreads POINTS evenly over the sphere, and those on land are kept, as
 * [lat, lon] pairs rounded to 0.01 degree.
 */
export function GET() {
  const topo = land110 as unknown as Topology<{ land: GeometryCollection }>;
  const land = feature(topo, topo.objects.land) as FeatureCollection<Polygon | MultiPolygon>;
  // One feature per polygon, each with its bounds, so a point is tested only where it could fall.
  const parts = land.features.flatMap((f) =>
    f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates,
  );
  const polys = parts.map((coordinates) => {
    const f: Feature<Polygon> = {
      type: "Feature",
      properties: {},
      geometry: { type: "Polygon", coordinates },
    };
    const [[w, s], [e, n]] = geoBounds(f);
    return { f, w, s, e, n };
  });
  const inside = (lon: number, lat: number) =>
    polys.some(
      (p) =>
        lat >= p.s &&
        lat <= p.n &&
        (p.w <= p.e ? lon >= p.w && lon <= p.e : lon >= p.w || lon <= p.e) &&
        geoContains(p.f, [lon, lat]),
    );
  const golden = Math.PI * (3 - Math.sqrt(5));
  const out: number[] = [];
  for (let i = 0; i < POINTS; i++) {
    const y = 1 - (2 * (i + 0.5)) / POINTS;
    const lat = (Math.asin(y) * 180) / Math.PI;
    const lon = (((((i * golden * 180) / Math.PI) % 360) + 360) % 360) - 180;
    if (inside(lon, lat)) out.push(Math.round(lat * 100) / 100, Math.round(lon * 100) / 100);
  }
  return Response.json(out, { headers: { "Cache-Control": "public, max-age=86400" } });
}
