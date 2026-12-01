import { locatorView } from "@/lib/location";

/** A small locator map for one point: the region pages' own close frame, about 2,000 km tall. */
export function PointMap({
  id,
  lat,
  lon,
  name,
}: {
  id: string;
  lat: number;
  lon: number;
  name: string;
}) {
  const view = locatorView({ id, lat, lon });
  const at = view.at[id];
  if (!at) return null;
  return (
    <figure className="plate-frame locator" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${view.width} ${view.height}`} role="img" aria-label={`Where ${name} is`}>
        <path className="map-land" d={view.land} />
        <path className="map-borders" d={view.borders} />
        <circle cx={at[0]} cy={at[1]} r={18} className="locator-halo" />
        <circle cx={at[0]} cy={at[1]} r={8} className="map-mark q0" />
      </svg>
    </figure>
  );
}
