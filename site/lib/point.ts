import "server-only";
import {
  type CountryRecord,
  CRITERION,
  modelPoint,
  type PointModel,
  parseCsv,
  parseRubrics,
  RESEARCHED_SCORES,
  type Target,
} from "@asylon/model";
import { siteData } from "./location";
import { countryName } from "./proposals";
import { list, readJson, readText } from "./repo";

let targetCache: Target[] | undefined;
/** The listed nuclear targets, data/targets.csv. */
export function targets(): Target[] {
  targetCache ??= parseCsv(readText("data/targets.csv")).map((t) => ({
    id: t.id ?? "",
    name: t.name ?? "",
    country: t.country ?? "",
    lat: Number(t.lat),
    lon: Number(t.lon),
    kind: t.kind ?? "",
    tier: Number(t.tier),
    radius_km: Number(t.radius_km || 0),
  }));
  return targetCache;
}

let countryCache: Map<string, CountryRecord> | undefined;
/** Every researched country, data/sites/countries-<group>.json, by ISO code. */
export function countries(): Map<string, CountryRecord> {
  countryCache ??= new Map(
    list("data/sites", ".json")
      .filter((f) => f.startsWith("countries-"))
      .flatMap((f) => readJson<CountryRecord[]>(`data/sites/${f}`).map((c) => [c.code, c])),
  );
  return countryCache;
}

let rubricCache: Record<string, string> | undefined;
/** The score rubrics written in data/SCHEMA.md, by research field. */
export function rubrics(): Record<string, string> {
  rubricCache ??= parseRubrics(readText("data/SCHEMA.md"));
  return rubricCache;
}

/** A region research field and how it is judged: the rubric, or the criterion rule that reads it. */
export interface ResearchField {
  field: string;
  rubric: string;
}

const RAW_FIELDS: Record<string, string> = {
  pop_density: "isolation",
  land_cost: "land_cost",
};

/** What a point is, what can be computed for it now, and the research it still needs. */
export interface PointReport extends PointModel {
  country_name: string;
  /** The country's research record as data/ holds it, notes and sources included, or null. */
  country_research: CountryRecord | null;
  /** Every region research field a listed region has, with how each is judged. */
  research_missing: ResearchField[];
  note: string;
}

/** Models a point for the MCP tool, the admin panel and the public page alike. */
export function pointReport(p: { lat: number; lon: number; country: string }): PointReport {
  const code = p.country.toUpperCase();
  const record = countries().get(code) ?? null;
  const m = modelPoint({ ...p, country: code }, record, targets(), siteData().fallout);
  const r = rubrics();
  const research_missing: ResearchField[] = [
    ...RESEARCHED_SCORES.map((f) => ({ field: f, rubric: r[f] ?? "" })),
    ...Object.entries(RAW_FIELDS).map(([f, c]) => ({
      field: f,
      rubric: `A measured value with its unit and sources; the ${CRITERION[c]?.label.toLowerCase() ?? c} rule reads it: ${CRITERION[c]?.rule ?? ""}`,
    })),
  ];
  return {
    ...m,
    country_name: record?.name ?? countryName(code) ?? code,
    country_research: record,
    research_missing,
    note: "A point is not a scored region. Only the criteria listed under computed can be scored from the point and the repository's own data; the rest need the region's research written in data/ with sources and the datasets the scripts fetch, after which `pnpm data` scores it like every other region. It has no overall score and no rank until then.",
  };
}
