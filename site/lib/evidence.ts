import "server-only";
import type { SiteRegion } from "./location";
import { list, readJson } from "./repo";
import { ordinal } from "./text";

// biome-ignore lint/suspicious/noExplicitAny: research JSON, its shape checked by scripts/check-data.ts
type Any = Record<string, any>;

let research: Map<string, Any> | undefined;
let countries: Map<string, Any> | undefined;
function load() {
  if (research && countries) return { research, countries };
  research = new Map();
  countries = new Map();
  for (const f of list("data/sites", ".json")) {
    const rows = readJson<Any[]>(`data/sites/${f}`);
    for (const r of rows) {
      if (f.startsWith("countries-")) countries.set(r.code, r);
      else research.set(r.id, r);
    }
  }
  return { research, countries };
}

export const regionResearch = (id: string) => load().research.get(id);
export const countryResearch = (code: string) => load().countries.get(code);

export interface Evidence {
  text: string;
  sources: string[];
  computed: boolean;
}

const km = (n: unknown) =>
  typeof n === "number" ? `${Math.round(n).toLocaleString("en-US")} km` : "unknown";
const fmt = (n: unknown, digits = 0) =>
  typeof n === "number" ? n.toLocaleString("en-US", { maximumFractionDigits: digits }) : "unknown";
const note = (x: Any | null | undefined): Evidence | null =>
  x && (x.note || x.sources?.length)
    ? { text: String(x.note ?? ""), sources: x.sources ?? [], computed: false }
    : null;
const valued = (x: Any | null | undefined, label: string, digits = 2): Evidence | null =>
  x && typeof x.value === "number"
    ? {
        text: `${label}: ${fmt(x.value, digits)}${x.year ? ` (${x.year})` : ""}.${x.note ? ` ${x.note}` : ""}`,
        sources: x.sources ?? [],
        computed: false,
      }
    : null;
// A country's index, said in a sentence from its own fields. The data file's note is how the value
// was read, for whoever checks it; the page shows what the value says.
const indexed = (x: Any | null | undefined, text: (x: Any) => string): Evidence | null =>
  x && typeof x.value === "number"
    ? { text: text(x), sources: x.sources ?? [], computed: false }
    : null;
const ranked = (r: Any | undefined) =>
  r && typeof r.rank === "number" && typeof r.of === "number"
    ? `, ${ordinal(r.rank)} of ${fmt(r.of)} countries`
    : "";
const computed = (text: string): Evidence => ({ text, sources: [], computed: true });
// The price the model scores: the research's central value, else the middle of its low and high.
const landPrice = (lc: Any | undefined, usd: unknown): Evidence =>
  computed(
    typeof usd !== "number"
      ? ""
      : typeof lc?.value !== "number" && typeof lc?.low === "number" && typeof lc?.high === "number"
        ? `Scored on USD ${fmt(usd)} per acre, the middle of ${fmt(lc.low)} to ${fmt(lc.high)}.`
        : `Scored on USD ${fmt(usd)} per acre.`,
  );

/** What each criterion's score for a region rests on, in a sentence, with its sources. */
export function evidence(r: SiteRegion & { context: Any }): Record<string, Evidence | null> {
  const site = regionResearch(r.id) ?? {};
  const country = countryResearch(r.country) ?? {};
  const { cities = {}, hazards = {}, relief = {}, climate = {}, population } = r.context ?? {};
  const f = r.facts as Any;
  const both = (a: Evidence, b: Evidence | null): Evidence =>
    b ? { text: `${a.text} ${b.text}`, sources: b.sources, computed: false } : a;
  return {
    nuclear_distance: r.nearest_target
      ? computed(
          `${km(r.nearest_target.km)} to ${r.nearest_target.name}, the nearest likely target in a large exchange.`,
        )
      : null,
    fallout_upwind:
      f.wind_from_deg === null
        ? null
        : computed(
            `The upper-level wind comes from ${fmt(f.wind_from_deg)} degrees on average. ${
              r.fallout_from.length
                ? `Largest upwind sources: ${r.fallout_from
                    .slice(0, 3)
                    .map((t) => `${t.name} (${km(t.km)})`)
                    .join("; ")}.`
                : "No likely target sits meaningfully upwind."
            }`,
          ),
    city_distance: cities.city_500k
      ? computed(
          `${km(cities.city_500k.km)} to ${cities.city_500k.name}, the nearest metropolitan area over 500,000.`,
        )
      : null,
    isolation: both(
      computed(
        population
          ? `About ${fmt(population.pop_200km)} people live within 200 km, ${fmt(population.pop_100km)} within 100 km and ${fmt(population.pop_50km)} within 50 km (GHS-POP, 2025).`
          : "No population count.",
      ),
      valued(site.pop_density, "Local density, people per km2", 1),
    ),
    seismic: computed(
      `${fmt(hazards.quakes_m6_150km)} earthquakes of magnitude 6 or more within 150 km since 1900, and ${fmt(hazards.quakes_m7_300km)} of 7 or more within 300 km.${
        hazards.quake_largest_300km
          ? ` The largest: ${hazards.quake_largest_300km.place}, M${hazards.quake_largest_300km.mag}, ${hazards.quake_largest_300km.year}.`
          : ""
      }${site.seismic_note ? ` ${site.seismic_note}` : ""}`,
    ),
    volcanic: hazards.volcano_nearest
      ? computed(
          `${km(hazards.volcano_nearest.km)} to ${hazards.volcano_nearest.name}, the nearest Holocene volcano; ${fmt(hazards.volcanoes_within_100km)} within 100 km.${site.volcanic_note ? ` ${site.volcanic_note}` : ""}`,
        )
      : null,
    tsunami: hazards.coast
      ? both(
          computed(
            `${hazards.coast.km < 1 ? "Under 1 km" : km(hazards.coast.km)} in a straight line to the nearest sea coast (lake shores not counted).`,
          ),
          note(site.tsunami),
        )
      : note(site.tsunami),
    flood_landslide: note(site.flood_landslide),
    wildfire: note(site.wildfire),
    island: computed(
      {
        island_country: "A country whose only borders are the sea.",
        island_in_country: "An island reached only by sea, in a country with land borders.",
        linked_island: "An island with a land border or a fixed link to a continent.",
        mainland: "On a continent.",
      }[f.island as string] ?? "",
    ),
    geomagnetic: computed(`Geomagnetic latitude ${fmt(relief.geomagnetic_lat, 1)} degrees.`),
    climate_2075: both(
      computed(
        climate.proj_2050_dT_c !== undefined && climate.proj_2050_dT_c !== null
          ? `Models project ${fmt(climate.proj_2050_dT_c, 1)} C warmer and ${fmt(climate.proj_2050_dP_pct, 0)}% change in rain by 2031 to 2050.`
          : "",
      ),
      note(site.climate_2075),
    ),
    nuclear_winter_food: indexed(
      country.nuclear_winter_food,
      (x) =>
        `In the second year after a large nuclear war that lofts 150 Tg of soot (a teragram is a million tonnes), the country's calorie production from its staple crops and fish changes by ${fmt(x.value, 1)}%${typeof x.value_47tg === "number" ? `, and by ${fmt(x.value_47tg, 1)}% after a smaller war lofting 47 Tg` : ""}.`,
    ),
    water: both(
      computed(
        climate.precip_mm ? `About ${fmt(climate.precip_mm)} mm of precipitation a year.` : "",
      ),
      note(site.water),
    ),
    growing: both(
      computed(climate.gdd5 ? `About ${fmt(climate.gdd5)} growing degree days above 5 C.` : ""),
      note(site.soil),
    ),
    hydro: both(
      computed(`${fmt(relief.relief_20km_m)} m of relief within 20 km.`),
      note(site.micro_hydro_note),
    ),
    solar: climate.solar_kwh_m2_day
      ? computed(
          `${fmt(climate.solar_kwh_m2_day, 1)} kWh per m2 per day on average; ${fmt(climate.solar_worst_month_kwh_m2_day, 1)} in the darkest month.`,
        )
      : null,
    rule_of_law: indexed(
      country.wjp_rule_of_law,
      (x) =>
        `World Justice Project Rule of Law Index${x.year ? `, ${x.year}` : ""}: ${fmt(x.value, 2)} out of 1${ranked(x)}.${x.edition_2026 ? ` The 2026 edition gives ${fmt(x.edition_2026.value, 2)}${ranked(x.edition_2026)}.` : ""}`,
    ),
    political_stability: indexed(
      country.wgi_political_stability,
      (x) =>
        `World Bank estimate of political stability and absence of violence${x.year ? `, ${x.year}` : ""}: ${fmt(x.value, 2)}, on a scale of about -2.5 to 2.5${typeof x.score_0_100 === "number" ? ` (${fmt(x.score_0_100, 1)} out of 100)` : ""}.`,
    ),
    privacy: note(site.privacy_local) ?? note(country.privacy),
    residency: note(country.residency),
    foreign_land: note(country.foreign_land),
    land_cost: both(landPrice(site.land_cost, f.land_cost_usd_acre), note(site.land_cost)),
    building: note(site.building),
    density_legal: note(site.density_legal),
    water_rights: note(site.water_rights),
    hydro_permit: note(site.hydro_permit),
    property_rights: indexed(
      country.property_rights,
      (x) =>
        `International Property Rights Index${x.year ? `, ${x.year}` : ""}: ${fmt(x.value, 1)} out of 10${ranked(x)}.`,
    ),
    tax: note(site.tax),
    community: note(site.community),
    healthcare: both(note(site.healthcare) ?? computed(""), note(site.hospital)),
    resupply: note(site.resupply),
    firearms: note(site.firearms),
  };
}
