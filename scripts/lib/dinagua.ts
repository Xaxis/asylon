/**
 * Dinagua's public GeoServer (research/sources/uruguay-readiness.json, dinagua2026catalogo and
 * dinagua2026pozosgs): the hydrological station catalogue and the registered wells. Shared by
 * scripts/geo-parcel.ts and scripts/geo-parcel-candidates.ts, so both name gauges the same way.
 */
import { cached } from "./repo.ts";

export const DINAGUA = "https://www.ambiente.gub.uy/dinagua-gs/ows";

export interface Station {
  "ID Estación": number;
  Código: string;
  Nombre: string;
  Tipo: string | null;
  Curso: string | null;
  "Area (km2)": number | null;
  Inicio: string | null;
  Fin: string | null;
  LAT: number;
  LONG: number;
}

/** The catalogue's gauges that measure flow (Hidrométrica), still open and with a drainage area. */
export async function flowGauges(): Promise<Station[]> {
  const q = new URLSearchParams({
    service: "WFS",
    version: "1.0.0",
    request: "GetFeature",
    typeName: "dinagua:V_Catalogo_publica",
    outputFormat: "application/json",
  });
  const body = JSON.parse(await cached(`${DINAGUA}?${q}`, "dinagua/catalogo-estaciones.json")) as {
    features: { properties: Station }[];
  };
  const flow = body.features
    .map((f) => f.properties)
    .filter((s) => s.Tipo?.startsWith("Hidrométrica") && !s.Fin && s["Area (km2)"]);
  if (!flow.length) throw new Error("Dinagua's catalogue lists no open flow gauge");
  return flow;
}

/** A registered well's place and permitted flow; the register's owner names are never read out. */
export interface Well {
  lat: number;
  lon: number;
  kind: string;
  depth_m: number | null;
  m3_h: number | null;
}

/** The wells Dinagua has registered in a department (V_Pozos_publica), works of every kind. */
export async function registeredWells(department: string): Promise<Well[]> {
  if (!/^[A-Z ]+$/.test(department)) throw new Error(`not a department name: ${department}`);
  const q = new URLSearchParams({
    service: "WFS",
    version: "1.0.0",
    request: "GetFeature",
    typeName: "dinagua:V_Pozos_publica",
    outputFormat: "application/json",
    CQL_FILTER: `departamento='${department}'`,
  });
  const slug = department.toLowerCase().replace(/ /g, "-");
  const body = JSON.parse(await cached(`${DINAGUA}?${q}`, `dinagua/pozos-${slug}.json`)) as {
    features: { properties: Record<string, unknown> }[];
  };
  return body.features.map(({ properties: p }) => ({
    lat: Number(p.latitud),
    lon: Number(p.longitud),
    kind: String(p.tipo_pozo ?? ""),
    depth_m: typeof p["Profundidad (m)"] === "number" ? p["Profundidad (m)"] : null,
    m3_h: typeof p["Caudal (m3/h)"] === "number" ? p["Caudal (m3/h)"] : null,
  }));
}
