import "server-only";
import { readText } from "./repo";
import { sources } from "./sources";
import { threats } from "./threats";

/** A dataset the site offers whole, served at /data/<file> and listed on the research page. */
export interface Download {
  file: string;
  what: string;
  type: string;
  body: () => string;
}

const JSON_TYPE = "application/json; charset=utf-8";
const CSV_TYPE = "text/csv; charset=utf-8";
const asJson = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;

/** In the order the research page lists them. Repository files are served exactly as committed. */
export const DOWNLOADS: Download[] = [
  {
    file: "threats.json",
    what: "Every threat: likelihood, severity, what a village can do",
    type: JSON_TYPE,
    body: () => asJson(threats().map(({ track: _track, ...t }) => t)),
  },
  {
    file: "sources.json",
    what: "Every source cited, with links and the date it was read",
    type: JSON_TYPE,
    body: () => asJson([...sources().values()]),
  },
  {
    file: "regions.csv",
    what: "The candidate regions: name, country, coordinates and why each was considered",
    type: CSV_TYPE,
    body: () => readText("data/regions.csv"),
  },
  {
    file: "sites.json",
    what: "Every region scored: criteria, weights, ranks under each assumption, and the choice",
    type: JSON_TYPE,
    body: () => readText("data/derived/sites.json"),
  },
  {
    file: "targets.csv",
    what: "The likely nuclear targets the fallout score is measured from",
    type: CSV_TYPE,
    body: () => readText("data/targets.csv"),
  },
  {
    file: "plan.json",
    what: "The capacity model's plans: needs, land and costs with their ranges, and every input",
    type: JSON_TYPE,
    body: () => readText("data/derived/plan.json"),
  },
  {
    file: "costs.csv",
    what: "What each plan costs to build and run, by system, as a table",
    type: CSV_TYPE,
    body: () => readText("data/derived/costs.csv"),
  },
  {
    file: "contracts.json",
    what: "The Bitcoin agreements: who signs, how coins can move, and what can go wrong",
    type: JSON_TYPE,
    body: () => readText("data/contracts.json"),
  },
];
