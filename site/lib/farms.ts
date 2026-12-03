// The farms for sale in the primary region set against the parcel thresholds. Pure: the page's
// server code reads the files (site/lib/parcel-candidates.ts) and hands them in, so a test can run
// it on the real data.
import {
  checkParcel,
  type InputMap,
  listedParcelFacts,
  M2_PER_ACRE,
  M2_PER_HA,
  type ParcelCheck,
  type ParcelNeedId,
  parcelSpec,
  plan,
  type SiteClimate,
} from "@asylon/model";

interface Claim {
  text: string;
  sources: string[];
}
/** A listing's own words, quoted in Spanish and translated. */
interface Stated {
  about: string;
  es: string;
  en: string;
  source: string;
}
interface Listing {
  source: string;
  site: string;
  price_usd: number | null;
  first_seen: string;
  updated: string | null;
}
export interface Candidate {
  id: string;
  name: string;
  place: string;
  area_ha: number;
  price_usd: number | null;
  flags: string[];
  listings: Listing[];
  stated: Stated[];
}
interface VisitCheck {
  check: ParcelNeedId | null;
  text: string;
  sources: string[];
}
interface Pick {
  id: string;
  why: Claim[];
  gaps: Claim[];
}
export interface CandidatesFile {
  region: string;
  as_of: string;
  /** The research note that explains the search and the choice, from the repository root. */
  research: string;
  search: Claim;
  counts: { gallito: number; infocasas: number; candidates: number; copies: number };
  /** The padrones a department's plan marks potentially transformable, and what that means. */
  transformable: Claim & { department: string; rule: string; whole: number[]; part: number[] };
  candidates: Candidate[];
  set_aside: (Claim & { what: string })[];
  choice: { summary: Claim; target: Pick; runner_up: Pick; visit: VisitCheck[] };
}
/** What scripts/geo-parcel-candidates.ts measured of one farm. */
export interface Measured {
  location: {
    basis: "padron-listed" | "padron-area" | "place";
    near: string;
    match_rejected: string | null;
    radius_km: number;
    section: number | null;
    outline_ha: number | null;
  };
  /** Whether the padrón lies on land its department's plan marks potentially transformable. */
  transformable: "whole" | "part" | "no" | null;
  coneat: { index: number; basis: "padron" | "around"; padrones?: number } | null;
  terrain: {
    source: string;
    elevation_m: { min: number; median: number; max: number };
    slope_deg: { median: number; p90: number };
    facing_pct: { flat: number; north: number; east: number; south: number; west: number };
  };
  streams: { inside_m: number; fall_m: number | null; named: { name: string; m: number }[] } | null;
  road: { m: number; category: string; seen: string; easement: boolean } | null;
  national_route: { km: number; route: number | null } | null;
  paved: { km: number; ref: string | null; name: string | null } | null;
  minas_km: number;
  montevideo_km: number;
  carrasco_km: number;
  hospital: { name: string | null; km: number };
  fire_station: { name: string | null; km: number };
  target: { name: string; tier: number; km: number } | null;
  nearest_listed: { name: string; tier: number; km: number };
  gauge: { name: string; river: string; drainage_km2: number; from_year: number; km: number };
  wells: { wells: number; with_flow: number; median_m3_h: number | null; within_km: number };
}
export interface MeasuredFile {
  sources: string[];
  attribution: string[];
  candidates: Record<string, Measured>;
}

export interface CandidateRow {
  c: Candidate;
  m: Measured;
  acres: number;
  /** The listing's area against the thresholds at the planned size and at full size. */
  now: ParcelCheck[];
  grown: ParcelCheck[];
  /** The whole land on the meat diet at the planned size, which the area may or may not hold. */
  meat: ParcelCheck | null;
  priceUsdHa: number | null;
  /** Asking price per hectare over the plan's land price per hectare. */
  vsPlan: number | null;
}
export interface Candidates {
  asOf: string;
  /** The research note's address on the site. */
  researchHref: string;
  people: number;
  grown: number;
  landUsdHa: number;
  search: CandidatesFile["search"];
  counts: CandidatesFile["counts"];
  /** The sizes the farms were gathered between: the land the plan needs, in hectares. */
  band: { from: number; to: number };
  /** The land the plan buys on its central figures, plant diet, and what it costs at its price. */
  planLand: { now: { ha: number; usd: number }; grown: { ha: number; usd: number } };
  setAside: CandidatesFile["set_aside"];
  /** What the planning mark on a farm means, and the rule that sets it. */
  transformable: Claim & { rule: string };
  rows: CandidateRow[];
  target: Pick & { row: CandidateRow };
  runnerUp: Pick & { row: CandidateRow };
  visit: VisitCheck[];
  /** Whether any farm is good enough, and how the two named were chosen. */
  summary: Claim;
  sources: string[];
  attribution: string[];
}

/**
 * The farms for sale measured in the chosen primary region, each set against the parcel thresholds
 * at the village size in force and at full size, with the named target and runner up. Null when
 * the primary in force is not the region the farms were gathered in, so another region's page
 * never shows them. Throws if the measured file misses a farm or the choice names none of them.
 */
export function farms(a: {
  /** The primary region in force. */
  primary: string;
  people: number;
  publishedPeople: number;
  grownPeople: number;
  file: CandidatesFile;
  measured: MeasuredFile;
  inputs: InputMap;
  climate: SiteClimate | undefined;
}): Candidates | null {
  const { file, measured, inputs, climate, grownPeople } = a;
  if (file.region !== a.primary || !file.candidates.length) return null;
  if (!climate || climate.land_cost_usd_acre === null) return null;
  const spec = (people: number, diet: "plant" | "meat") =>
    parcelSpec(plan(inputs, climate, { people, diet }), inputs);
  const [now, grown, meat] = [
    spec(a.people, "plant"),
    spec(grownPeople, "plant"),
    spec(a.people, "meat"),
  ];
  const landUsdHa = (climate.land_cost_usd_acre * M2_PER_HA) / M2_PER_ACRE;
  const ha = (acres: number) => (acres * M2_PER_ACRE) / M2_PER_HA;
  const landOf = (people: number, diet: "plant" | "meat") =>
    spec(people, diet).find((n) => n.id === "land")?.value;
  // Gathered at the research's size: from its central land on a plant diet to the high end at full
  // size with more meat, so the band does not move with a founder's setting.
  const band = {
    from: ha(landOf(a.publishedPeople, "plant")?.value ?? 0),
    to: ha(landOf(grownPeople, "meat")?.high ?? 0),
  };
  const bought = (people: number) => {
    const h = ha(landOf(people, "plant")?.value ?? 0);
    return { ha: h, usd: h * landUsdHa };
  };
  const planLand = { now: bought(a.people), grown: bought(grownPeople) };
  const rows = file.candidates.map((cand): CandidateRow => {
    const m = measured.candidates[cand.id];
    if (!m)
      throw new Error(
        `the measured farms have no ${cand.id}; run node scripts/geo-parcel-candidates.ts`,
      );
    const facts = listedParcelFacts(cand.area_ha);
    const priceUsdHa = cand.price_usd === null ? null : cand.price_usd / cand.area_ha;
    return {
      c: cand,
      m,
      acres: (cand.area_ha * M2_PER_HA) / M2_PER_ACRE,
      now: checkParcel(now, facts),
      grown: checkParcel(grown, facts),
      meat: checkParcel(meat, facts).find((k) => k.need.id === "land") ?? null,
      priceUsdHa,
      vsPlan: priceUsdHa === null ? null : priceUsdHa / landUsdHa,
    };
  });
  const row = (id: string) => {
    const r = rows.find((x) => x.c.id === id);
    if (!r) throw new Error(`data/parcel-candidates.json: ${id} is not a candidate`);
    return r;
  };
  const { summary, target, runner_up, visit } = file.choice;
  return {
    asOf: file.as_of,
    researchHref: `/${file.research.replace(/\.md$/, "")}`,
    people: a.people,
    grown: grownPeople,
    landUsdHa,
    search: file.search,
    counts: file.counts,
    band,
    planLand,
    setAside: file.set_aside,
    transformable: {
      rule: file.transformable.rule,
      text: file.transformable.text,
      sources: file.transformable.sources,
    },
    rows,
    target: { ...target, row: row(target.id) },
    runnerUp: { ...runner_up, row: row(runner_up.id) },
    visit,
    summary,
    sources: [
      ...file.search.sources,
      ...file.candidates.flatMap((x) => [...x.listings.map((l) => l.source)]),
      ...[target, runner_up].flatMap((p) => [...p.why, ...p.gaps].flatMap((x) => x.sources)),
      ...visit.flatMap((x) => x.sources),
      ...summary.sources,
      ...file.set_aside.flatMap((x) => x.sources),
      ...file.transformable.sources,
      ...measured.sources,
    ],
    attribution: measured.attribution,
  };
}
