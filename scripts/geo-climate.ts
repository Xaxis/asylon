/**
 * Climate of each region, from two free public services:
 * - NASA POWER's long-term monthly climatology at the region's point: temperature (mean, mean daily
 *   minimum and maximum), precipitation, and all-sky solar irradiance on a horizontal surface.
 *   From it: annual and worst-month solar, growing degree days above 5 C (from monthly means, an
 *   approximation), and frost-free months (months whose mean daily minimum stays above 0 C).
 * - Open-Meteo's climate API, which serves CMIP6 HighResMIP model output downscaled to about 10 km:
 *   the change in annual mean temperature and precipitation between 1991-2010 and 2031-2050, as the
 *   mean of three models. HighResMIP's future runs follow a high-emissions pathway (SSP5-8.5), so
 *   these deltas are an upper-middle estimate for 2050; IPCC AR6 ranges for 2075 are in the research.
 * Writes data/derived/climate.json.
 *
 * The scores need only POWER, which answers at once. The projections are context for the region
 * pages, and Open-Meteo weighs each 20-year request as hundreds of calls, so its free daily limit
 * covers about 16 regions a day. A plain run uses the projections already cached; --projections
 * also fetches the missing ones, waiting out the limits, and can take days.
 *
 *   node scripts/geo-climate.ts [--projections]
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { CACHE, cached, DERIVED, regions, round, writeJson } from "./lib/repo.ts";

const fetchProjections = process.argv.includes("--projections");

const MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
] as const;
const DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MODELS = ["EC_Earth3P_HR", "MRI_AGCM3_2_S", "CMCC_CM2_VHR4"];

type Monthly = Record<(typeof MONTHS)[number] | "ANN", number>;

async function power(id: string, lat: number, lon: number) {
  const params = "T2M,T2M_MIN,T2M_MAX,PRECTOTCORR,ALLSKY_SFC_SW_DWN";
  const url = `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=${params}&community=AG&longitude=${lon}&latitude=${lat}&format=JSON`;
  const j = JSON.parse(await cached(url, `power/${id}.json`)) as {
    header: { start?: string; end?: string };
    parameters: Record<string, { units: string }>;
    properties: { parameter: Record<string, Monthly> };
  };
  // The AG community reports irradiance in MJ/m2/day; everything here uses kWh/m2/day.
  const unit = j.parameters.ALLSKY_SFC_SW_DWN?.units;
  const toKwh = unit === "MJ/m^2/day" ? 1 / 3.6 : unit === "kW-hr/m^2/day" ? 1 : Number.NaN;
  if (!Number.isFinite(toKwh)) throw new Error(`Unexpected irradiance unit from POWER: ${unit}`);
  const sw = j.properties.parameter.ALLSKY_SFC_SW_DWN as Monthly;
  const solar = Object.fromEntries(Object.entries(sw).map(([k, v]) => [k, v * toKwh])) as Monthly;
  const p: Record<string, Monthly> = { ...j.properties.parameter, ALLSKY_SFC_SW_DWN: solar };
  return { header: j.header, p };
}

/**
 * Open-Meteo weighs a 20-year, three-model daily request as many calls, so the free tier's minute
 * and hour limits are reached quickly. On a 429 this waits and tries again, longer each time.
 */
async function patiently(url: string, name: string): Promise<string> {
  // A day's limit clears within a day: keep trying hourly for up to 26 hours.
  const waits = [65, 120, 300, 600, 900, 1800, ...Array(26).fill(3600)];
  for (let i = 0; ; i++) {
    try {
      return await cached(url, name);
    } catch (e) {
      const wait = waits[i];
      // A 429, or a dropped connection once the limit bites harder.
      if (!/429|fetch failed/.test(String(e)) || wait === undefined) throw e;
      console.log(`rate limited (${String(e).slice(0, 60)}), waiting ${wait} s`);
      await new Promise((r) => setTimeout(r, wait * 1000));
    }
  }
}

async function projection(id: string, lat: number, lon: number, start: string, end: string) {
  const url = `https://climate-api.open-meteo.com/v1/climate?latitude=${lat}&longitude=${lon}&start_date=${start}&end_date=${end}&models=${MODELS.join(",")}&daily=temperature_2m_mean,precipitation_sum`;
  const name = `openmeteo-climate/${id}-${start.slice(0, 4)}-${end.slice(0, 4)}.json`;
  if (!fetchProjections && !existsSync(join(CACHE, name))) return null;
  const j = JSON.parse(await patiently(url, name)) as {
    daily: Record<string, (number | null)[]>;
  };
  const mean = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => x !== null && Number.isFinite(x));
    return v.length ? v.reduce((s, x) => s + x, 0) / v.length : Number.NaN;
  };
  const years = Number(end.slice(0, 4)) - Number(start.slice(0, 4)) + 1;
  return MODELS.map((m) => ({
    model: m,
    t: mean(j.daily[`temperature_2m_mean_${m}`] ?? []),
    // Annual precipitation: total over the window divided by its years.
    p: (j.daily[`precipitation_sum_${m}`] ?? []).reduce<number>((s, x) => s + (x ?? 0), 0) / years,
  }));
}

const out: Record<string, unknown> = {};
let header: unknown;
for (const r of await regions()) {
  const { header: h, p } = await power(r.id, r.lat, r.lon);
  header = h;
  const t = p.T2M as Monthly;
  const tmin = p.T2M_MIN as Monthly;
  const tmax = p.T2M_MAX as Monthly;
  const pr = p.PRECTOTCORR as Monthly; // mm/day
  const sw = p.ALLSKY_SFC_SW_DWN as Monthly; // kWh/m2/day
  const months = MONTHS.map((m, i) => ({
    t: t[m],
    tmin: tmin[m],
    tmax: tmax[m],
    precip: pr[m] * (DAYS[i] ?? 30),
    solar: sw[m],
    days: DAYS[i] ?? 30,
  }));
  const gdd5 = months.reduce((s, m) => s + Math.max(0, m.t - 5) * m.days, 0);
  // Heating degree days, base 18 C, from monthly means. Like gdd5 this undercounts: a month whose
  // mean is near or above 18 C still has cold nights and cold spells that a monthly mean averages away.
  const hdd18 = months.reduce((s, m) => s + Math.max(0, 18 - m.t) * m.days, 0);
  const frostFreeMonths = months.filter((m) => m.tmin > 0).length;
  const solarWorst = Math.min(...months.map((m) => m.solar));

  const base = await projection(r.id, r.lat, r.lon, "1991-01-01", "2010-12-31");
  const fut = base && (await projection(r.id, r.lat, r.lon, "2031-01-01", "2050-12-31"));
  const dT = (base ?? []).map((b, i) => (fut?.[i]?.t ?? Number.NaN) - b.t).filter(Number.isFinite);
  const dP = (base ?? [])
    .map((b, i) => (((fut?.[i]?.p ?? Number.NaN) - b.p) / b.p) * 100)
    .filter(Number.isFinite);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

  out[r.id] = {
    temp_mean_c: round(t.ANN, 1),
    temp_coldest_month_c: round(Math.min(...months.map((m) => m.t)), 1),
    temp_warmest_month_c: round(Math.max(...months.map((m) => m.t)), 1),
    temp_min_coldest_c: round(Math.min(...months.map((m) => m.tmin)), 1),
    temp_max_warmest_c: round(Math.max(...months.map((m) => m.tmax)), 1),
    precip_mm: round(
      months.reduce((s, m) => s + m.precip, 0),
      0,
    ),
    precip_driest_month_mm: round(Math.min(...months.map((m) => m.precip)), 0),
    solar_kwh_m2_day: round(sw.ANN, 2),
    solar_worst_month_kwh_m2_day: round(solarWorst, 2),
    gdd5: round(gdd5, 0),
    hdd18: round(hdd18, 0),
    frost_free_months: frostFreeMonths,
    proj_2050_dT_c: dT.length ? round(avg(dT) ?? 0, 2) : null,
    proj_2050_dT_spread_c: dT.length
      ? [round(Math.min(...dT), 2), round(Math.max(...dT), 2)]
      : null,
    proj_2050_dP_pct: dP.length ? round(avg(dP) ?? 0, 1) : null,
    proj_2050_dP_spread_pct: dP.length
      ? [round(Math.min(...dP), 1), round(Math.max(...dP), 1)]
      : null,
  };
  console.log(r.id, JSON.stringify(out[r.id]));
}
const projected = Object.values(out).filter(
  (c) => (c as Record<string, unknown>).proj_2050_dT_c !== null,
).length;
if (projected < Object.keys(out).length)
  console.log(
    `climate: projections for ${projected} of ${Object.keys(out).length} regions; run with --projections to fetch the rest`,
  );

await writeJson(join(DERIVED, "climate.json"), {
  sources: {
    normals: "NASA POWER climatology API (community AG), https://power.larc.nasa.gov/",
    normals_period: header,
    projection: `Open-Meteo climate API, CMIP6 HighResMIP models ${MODELS.join(", ")}, change from 1991-2010 to 2031-2050, https://open-meteo.com/en/docs/climate-api`,
  },
  computed_by: "scripts/geo-climate.ts",
  notes: [
    "Growing degree days above 5 C are computed from monthly mean temperatures, which undercounts in shoulder months.",
    "Heating degree days below 18 C are computed from monthly mean temperatures, which undercounts: cold nights and spells inside a mild month are averaged away.",
    "POWER's grid is about 0.5 degrees, so mountain valley precipitation and temperature are smoothed.",
    "HighResMIP future runs follow a high-emissions pathway; treat the 2050 change as a high-side estimate.",
  ],
  fetched: new Date().toISOString().slice(0, 10),
  regions: out,
});
