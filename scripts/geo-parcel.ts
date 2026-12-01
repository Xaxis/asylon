/**
 * Facts about the chosen region's land that the parcel checklist sets beside what a village needs:
 *
 * - Creeks: how much water the gauged creeks carry in their driest months, from the USGS National
 *   Water Information System (the statistics service's monthly means of daily discharge over each
 *   gauge's record, and the site service's drainage area). Tells a buyer which month to measure in.
 * - Soils: the share of each search county's acres in each farmland class, from the USDA NRCS soil
 *   survey (SSURGO through Soil Data Access, map unit acres by farmland classification). Tells a
 *   buyer how scarce ground fit for crops is.
 *
 * Writes data/derived/parcel-facts.json.
 *
 *   node scripts/geo-parcel.ts
 */
import { join } from "node:path";
import { cached, DERIVED, writeJson } from "./lib/repo.ts";

// For each region with a parcel search (data/site-choice.json): the long-record gauges on the
// creeks the search areas follow, and the soil survey areas of the search counties. In the Ozarks,
// Bryant Creek and the North Fork of the White River, both gauged near Tecumseh, and Ozark and
// Douglas counties (Howell is out of the search until its wells and septic are checked).
const REGIONS: Record<string, { gauges: string[]; soil_areas: string[] }> = {
  "us-mo-ozarks": { gauges: ["07058000", "07057500"], soil_areas: ["MO153", "MO067"] },
};
const SDA = "https://sdmdataaccess.sc.egov.usda.gov/Tabular/post.rest";
const STAT = "https://waterservices.usgs.gov/nwis/stat/";
const SITE = "https://waterservices.usgs.gov/nwis/site/";
const L_PER_CF = 28.316846592; // litres in a cubic foot, exact by definition of the foot
const KM2_PER_MI2 = 2.589988110336;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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

const out: Record<string, { gauges: unknown[]; soils: unknown[] }> = {};
for (const [region, { gauges: sites, soil_areas }] of Object.entries(REGIONS)) {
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
  const gauges = sites.map((site) => {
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
  out[region] = { gauges, soils: await soils(soil_areas) };
}

await writeJson(join(DERIVED, "parcel-facts.json"), {
  computed_by: "scripts/geo-parcel.ts",
  sources: ["usgs2026nwis", "nrcs2026sdafarmland"],
  notes: [
    "gauges: monthly means of daily discharge over each gauge's record, converted from cubic feet a second to litres a second. median_lps is the typical year's mean for that month; lowest_lps the lowest that month's mean has been in the record. A month's mean hides its lowest days.",
    "soils: shares of each soil survey area's mapped acres by farmland classification (SSURGO map unit acres). Prime farmland and farmland of statewide importance are the soils fit for crops; a map unit's class describes its dominant soils, not every acre in it.",
  ],
  regions: out,
});
console.log(`parcel facts: ${Object.keys(out).length} region(s) written`);
