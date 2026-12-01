/**
 * Facts about each searched region's land that the parcel checklist sets beside what a village
 * needs. For the Missouri Ozarks:
 *
 * - Creeks: how much water the gauged creeks carry in their driest months, from the USGS National
 *   Water Information System (the statistics service's monthly means of daily discharge over each
 *   gauge's record, and the site service's drainage area). Tells a buyer which month to measure in.
 * - Soils: the share of each search county's acres in each farmland class, from the USDA NRCS soil
 *   survey (SSURGO through Soil Data Access, map unit acres by farmland classification). Tells a
 *   buyer how scarce ground fit for crops is.
 *
 * For Uruguay's Lavalleja hills:
 *
 * - CONEAT: the productivity index of every rural padrón in the catastral sections that hold the
 *   search places, and in the whole department, from MGAP's public map service, as shares of the
 *   land at or above the national mean (100) and below 50, and the mean weighted by area.
 * - Flow gauges: the nearest of Dinagua's gauges that measure flow to each search place, from
 *   Dinagua's public station catalogue. Their records are not published openly, so the checklist
 *   names them for a buyer to ask Dinagua about; it shows no flows.
 *
 * Writes data/derived/parcel-facts.json.
 *
 *   node scripts/geo-parcel.ts
 */
import { join } from "node:path";
import { cached, DERIVED, round, writeJson } from "./lib/repo.ts";

// For each region with a parcel search (data/site-choice.json), what to read.
// The Ozarks: the long-record gauges on the creeks the search areas follow, Bryant Creek and the
// North Fork of the White River, both gauged near Tecumseh, and the soil survey areas of Ozark and
// Douglas counties (Howell is out of the search until its wells and septic are checked).
// Lavalleja: the search places of data/site-choice.json, where OpenStreetMap puts them
// (research/sources/uruguay-readiness.json, osm2026solisnominatim). The CONEAT sections are the
// catastral sections whose padrones lie under those points.
interface Place {
  name: string;
  lat: number;
  lon: number;
}
interface Region {
  sources: string[];
  usgs?: { gauges: string[]; soil_areas: string[] };
  uy?: { department: string; places: Place[] };
}
const REGIONS: Record<string, Region> = {
  "us-mo-ozarks": {
    sources: ["usgs2026nwis", "nrcs2026sdafarmland"],
    usgs: { gauges: ["07058000", "07057500"], soil_areas: ["MO153", "MO067"] },
  },
  "uy-sierras": {
    sources: [
      "mgap2026coneatservice",
      "mgap2026coneatuy",
      "dinagua2026catalogo",
      "osm2026solisnominatim",
    ],
    uy: {
      department: "LAVALLEJA",
      places: [
        { name: "Solís de Mataojo", lat: -34.5991619, lon: -55.4665676 },
        { name: "Estación Solís", lat: -34.3687359, lon: -55.4493674 },
      ],
    },
  },
};
const SDA = "https://sdmdataaccess.sc.egov.usda.gov/Tabular/post.rest";
const STAT = "https://waterservices.usgs.gov/nwis/stat/";
const SITE = "https://waterservices.usgs.gov/nwis/site/";
const CONEAT =
  "https://dgrn.mgap.gub.uy/arcgis/rest/services/CONEAT/IndicesConeat/MapServer/0/query";
const DINAGUA = "https://www.ambiente.gub.uy/dinagua-gs/ows";
const L_PER_CF = 28.316846592; // litres in a cubic foot, exact by definition of the foot
const KM2_PER_MI2 = 2.589988110336;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** CONEAT's national mean productivity (mgap2026coneatuy). */
const CONEAT_MEAN = 100;
/** Below this the ground is the shallow, stony hill land a village grazes at best. */
const CONEAT_LOW = 50;

/** NWIS tab-separated output: comment lines, a header, a column-format line, then rows. */
function rdb(text: string): Record<string, string>[] {
  const lines = text.split("\n").filter((l) => l && !l.startsWith("#"));
  const head = (lines[0] ?? "").split("\t");
  return lines.slice(2).map((l) => Object.fromEntries(l.split("\t").map((v, i) => [head[i], v])));
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
};
const lps = (cfs: number) => Math.round(cfs * L_PER_CF);

/** Great-circle distance in km. */
function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(r(b.lat - a.lat) / 2) ** 2 +
    Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Acres in each farmland class, per soil survey area, as shares of the area's mapped acres. */
async function soils(areas: string[]) {
  const list = areas.map((a) => {
    if (!/^[A-Z]{2}\d{3}$/.test(a)) throw new Error(`not a soil survey area symbol: ${a}`);
    return `'${a}'`;
  });
  const query = `SELECT l.areasymbol, l.areaname, mu.farmlndcl, SUM(mu.muacres) AS acres FROM legend l INNER JOIN mapunit mu ON mu.lkey = l.lkey WHERE l.areasymbol IN (${list.join(",")}) GROUP BY l.areasymbol, l.areaname, mu.farmlndcl`;
  const text = await cached(SDA, `sda-farmland-${areas.join("-")}.json`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ format: "JSON+COLUMNNAME", query }),
  });
  const [, ...rows] = (JSON.parse(text) as { Table: string[][] }).Table;
  return areas.map((area) => {
    const mine = rows.filter((r) => r[0] === area);
    if (!mine.length) throw new Error(`Soil Data Access has no ${area}`);
    const total = mine.reduce((a, r) => a + Number(r[3]), 0);
    const share = (cls: string) =>
      Math.round(
        (1000 * mine.filter((r) => r[2] === cls).reduce((a, r) => a + Number(r[3]), 0)) / total,
      ) / 10;
    return {
      area,
      name: mine[0]?.[1],
      acres: total,
      prime_pct: share("All areas are prime farmland"),
      prime_if_drained_pct: share("Prime farmland if drained"),
      statewide_pct: share("Farmland of statewide importance"),
      not_prime_pct: share("Not prime farmland"),
    };
  });
}

/** The USGS gauges' monthly flows. */
async function gauges(sites: string[]) {
  const ids = sites.join(",");
  const info = rdb(
    await cached(
      `${SITE}?format=rdb&sites=${ids}&siteOutput=expanded`,
      `nwis-site-${sites.join("-")}.rdb`,
    ),
  );
  const stats = rdb(
    await cached(
      `${STAT}?format=rdb&sites=${ids}&statReportType=monthly&statTypeCd=mean&parameterCd=00060`,
      `nwis-stat-monthly-${sites.join("-")}.rdb`,
    ),
  );
  return sites.map((site) => {
    const s = info.find((r) => r.site_no === site);
    if (!s) throw new Error(`NWIS has no site ${site}`);
    const rows = stats.filter((r) => r.site_no === site && r.mean_va);
    if (!rows.length) throw new Error(`NWIS has no monthly means for ${site}`);
    const years = rows.map((r) => Number(r.year_nu));
    const months = MONTHS.map((name, i) => {
      const v = rows.filter((r) => Number(r.month_nu) === i + 1).map((r) => Number(r.mean_va));
      return {
        month: name,
        years: v.length,
        median_lps: lps(median(v)),
        lowest_lps: lps(Math.min(...v)),
      };
    });
    const driest = months.reduce((a, b) => (b.median_lps < a.median_lps ? b : a));
    const lowest = months.reduce((a, b) => (b.lowest_lps < a.lowest_lps ? b : a));
    return {
      site,
      name: s.station_nm,
      lat: Number(s.dec_lat_va),
      lon: Number(s.dec_long_va),
      drainage_km2: Math.round(Number(s.drain_area_va) * KM2_PER_MI2),
      from_year: Math.min(...years),
      to_year: Math.max(...years),
      months,
      driest_month: driest.month,
      lowest_month: { month: lowest.month, lps: lowest.lowest_lps },
    };
  });
}

interface Padron {
  PADRON: number;
  IND_CONEAT: number | null;
  AREAHA: number | null;
  AREAMC: number | null;
  SECCAT: number | null;
}

/** Every rural padrón of a department with its CONEAT index, section and cadastral area. */
async function padrones(department: string): Promise<Padron[]> {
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

/** The catastral section of the padrón under a point. */
async function sectionAt(department: string, p: Place): Promise<number> {
  const q = new URLSearchParams({
    geometry: `${p.lon},${p.lat}`,
    geometryType: "esriGeometryPoint",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    outFields: "DEPTO,SECCAT",
    returnGeometry: "false",
    f: "json",
  });
  const name = `coneat/at-${p.lat.toFixed(4)}_${p.lon.toFixed(4)}.json`;
  let body = JSON.parse(await cached(`${CONEAT}?${q}`, name)) as {
    features?: { attributes: { DEPTO: string; SECCAT: number } }[];
  };
  // A town's own point falls on urban land, which CONEAT does not rate; take the rural padrones
  // within 3 km instead and the section most of them are in.
  if (!body.features?.length) {
    q.set("distance", "3000");
    q.set("units", "esriSRUnit_Meter");
    body = JSON.parse(await cached(`${CONEAT}?${q}`, name.replace(".json", "-3km.json")));
  }
  const counts = new Map<number, number>();
  for (const f of body.features ?? [])
    if (f.attributes.DEPTO === department)
      counts.set(f.attributes.SECCAT, (counts.get(f.attributes.SECCAT) ?? 0) + 1);
  const best = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (!best) throw new Error(`CONEAT has no ${department} padrón near ${p.name}`);
  return best[0];
}

/** Area-weighted CONEAT summary of a set of padrones. */
function coneatSummary(area: string, name: string, ps: Padron[]) {
  const rated = ps
    .map((p) => ({ ha: (p.AREAHA ?? 0) + (p.AREAMC ?? 0) / 10_000, index: p.IND_CONEAT }))
    .filter((p): p is { ha: number; index: number } => p.ha > 0 && p.index !== null);
  const ha = rated.reduce((a, p) => a + p.ha, 0);
  const share = (keep: (i: number) => boolean) =>
    round((100 * rated.filter((p) => keep(p.index)).reduce((a, p) => a + p.ha, 0)) / ha);
  return {
    area,
    name,
    padrones: rated.length,
    hectares: Math.round(ha),
    mean_index: Math.round(rated.reduce((a, p) => a + p.ha * p.index, 0) / ha),
    at_or_above_mean_pct: share((i) => i >= CONEAT_MEAN),
    below_50_pct: share((i) => i < CONEAT_LOW),
  };
}

interface Station {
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

/** For each place, the nearest open Dinagua gauge that measures flow, from the station catalogue. */
async function dinaguaGauges(places: Place[]) {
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
  return places.map((place) => {
    const at = (s: Station) => km(place, { lat: s.LAT, lon: s.LONG });
    const s = flow.reduce((a, b) => (at(b) < at(a) ? b : a));
    return {
      near: place.name,
      km: Math.round(at(s)),
      station: s["ID Estación"],
      code: s.Código,
      name: s.Nombre,
      river: s.Curso,
      drainage_km2: Math.round(s["Area (km2)"] ?? 0),
      from_year: Number((s.Inicio ?? "").slice(0, 4)),
      lat: s.LAT,
      lon: s.LONG,
    };
  });
}

const out: Record<string, unknown> = {};
for (const [region, r] of Object.entries(REGIONS)) {
  if (r.usgs)
    out[region] = {
      sources: r.sources,
      gauges: await gauges(r.usgs.gauges),
      soils: await soils(r.usgs.soil_areas),
    };
  if (r.uy) {
    const { department, places } = r.uy;
    const all = await padrones(department);
    const sections: { section: number; places: string[] }[] = [];
    for (const p of places) {
      const section = await sectionAt(department, p);
      const known = sections.find((s) => s.section === section);
      if (known) known.places.push(p.name);
      else sections.push({ section, places: [p.name] });
    }
    const dept = department.charAt(0) + department.slice(1).toLowerCase();
    out[region] = {
      sources: r.sources,
      gauges: [],
      soils: [],
      coneat: [
        ...sections.map((s) =>
          coneatSummary(
            `${department}-${s.section}`,
            `Catastral section ${s.section} (${s.places.join(", ")})`,
            all.filter((p) => p.SECCAT === s.section),
          ),
        ),
        coneatSummary(department, `All of ${dept}`, all),
      ],
      flow_gauges: await dinaguaGauges(places),
    };
  }
}

await writeJson(join(DERIVED, "parcel-facts.json"), {
  computed_by: "scripts/geo-parcel.ts",
  notes: [
    "gauges: monthly means of daily discharge over each gauge's record, converted from cubic feet a second to litres a second. median_lps is the typical year's mean for that month; lowest_lps the lowest that month's mean has been in the record. A month's mean hides its lowest days.",
    "soils: shares of each soil survey area's mapped acres by farmland classification (SSURGO map unit acres). Prime farmland and farmland of statewide importance are the soils fit for crops; a map unit's class describes its dominant soils, not every acre in it.",
    `coneat: rural padrones in each catastral section that holds a search place, and in the whole department, weighted by cadastral area (AREAHA hectares plus AREAMC square metres). The CONEAT index rates a padrón's capacity to produce beef, mutton and wool against the national mean of ${CONEAT_MEAN}, as the area-weighted mean of its soil groups; it does not rate cropland directly. at_or_above_mean_pct is the share of the land in padrones rated ${CONEAT_MEAN} or more, below_50_pct the share rated under ${CONEAT_LOW}. Padrones with no index or no area are left out.`,
    "flow_gauges: for each search place, the nearest gauge in Dinagua's public station catalogue whose type measures flow (Hidrométrica), still open and with a drainage area, with the straight-line distance from the place. Their records are not in the open data catalogue; the checklist names them for a buyer to ask Dinagua about.",
  ],
  regions: out,
});
console.log(`parcel facts: ${Object.keys(out).length} region(s) written`);
