/**
 * MGAP's public CONEAT map service (research/sources/primary-review.json, mgap2026coneatservice):
 * every rural padrón with its productivity index, catastral section and cadastral area. Shared by
 * scripts/geo-parcel.ts and scripts/geo-parcel-candidates.ts.
 */
import { cached } from "./repo.ts";

export const CONEAT =
  "https://dgrn.mgap.gub.uy/arcgis/rest/services/CONEAT/IndicesConeat/MapServer/0/query";

export interface Padron {
  PADRON: number;
  IND_CONEAT: number | null;
  AREAHA: number | null;
  AREAMC: number | null;
  SECCAT: number | null;
}

/** Every rural padrón of a department with its CONEAT index, section and cadastral area. */
export async function padrones(department: string): Promise<Padron[]> {
  if (!/^[A-Z ]+$/.test(department)) throw new Error(`not a department name: ${department}`);
  const out: Padron[] = [];
  const page = 1000; // the service's maxRecordCount
  for (let offset = 0; ; offset += page) {
    const q = new URLSearchParams({
      where: `DEPTO='${department}'`,
      outFields: "PADRON,IND_CONEAT,AREAHA,AREAMC,SECCAT",
      returnGeometry: "false",
      orderByFields: "OBJECTID",
      resultOffset: String(offset),
      resultRecordCount: String(page),
      f: "json",
    });
    const slug = department.toLowerCase().replace(/ /g, "-");
    const text = await cached(`${CONEAT}?${q}`, `coneat/${slug}-${offset}.json`);
    const body = JSON.parse(text) as {
      features?: { attributes: Padron }[];
      error?: unknown;
      exceededTransferLimit?: boolean;
    };
    if (!body.features) throw new Error(`CONEAT service: ${JSON.stringify(body.error ?? body)}`);
    out.push(...body.features.map((f) => f.attributes));
    if (body.features.length < page) break;
  }
  return out;
}
