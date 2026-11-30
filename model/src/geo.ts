/** Spherical geometry on a mean-radius Earth. Accurate to well under 1% at the distances used here. */

export const EARTH_RADIUS_KM = 6371.0088;

export interface LatLon {
  lat: number;
  lon: number;
}

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Great-circle distance in km (haversine). */
export function distanceKm(a: LatLon, b: LatLon): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing from a to b, degrees clockwise from true north, 0 to 360. */
export function bearingDeg(a: LatLon, b: LatLon): number {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

/** Smallest angle between two bearings, 0 to 180. */
export function angleBetween(a: number, b: number): number {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return d > 180 ? 360 - d : d;
}

/**
 * Distance in km from p to the segment a-b. Uses a local equirectangular projection centred on p,
 * which is accurate for the short segments of a road polyline (Natural Earth vertices are a few km
 * apart).
 */
export function distanceToSegmentKm(p: LatLon, a: LatLon, b: LatLon): number {
  const k = Math.cos(rad(p.lat));
  const ax = rad(wrap(a.lon - p.lon)) * k * EARTH_RADIUS_KM;
  const ay = rad(a.lat - p.lat) * EARTH_RADIUS_KM;
  const bx = rad(wrap(b.lon - p.lon)) * k * EARTH_RADIUS_KM;
  const by = rad(b.lat - p.lat) * EARTH_RADIUS_KM;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
  const x = ax + t * dx;
  const y = ay + t * dy;
  return Math.hypot(x, y);
}

function wrap(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

/** A point at `km` along `bearing` from `from`. */
export function destination(from: LatLon, bearing: number, km: number): LatLon {
  const d = km / EARTH_RADIUS_KM;
  const b = rad(bearing);
  const lat1 = rad(from.lat);
  const lon1 = rad(from.lon);
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(b) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
    );
  return { lat: deg(lat2), lon: wrap(deg(lon2)) };
}

/**
 * Geomagnetic (dipole) latitude of a point, given the north geomagnetic pole. Induced currents in
 * long conductors during geomagnetic storms grow sharply above about 50 to 55 degrees geomagnetic
 * latitude, which is why it is a site criterion.
 */
export function geomagneticLatitude(p: LatLon, pole: LatLon): number {
  const s =
    Math.sin(rad(p.lat)) * Math.sin(rad(pole.lat)) +
    Math.cos(rad(p.lat)) * Math.cos(rad(pole.lat)) * Math.cos(rad(p.lon - pole.lon));
  return deg(Math.asin(Math.max(-1, Math.min(1, s))));
}
