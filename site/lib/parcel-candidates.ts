import "server-only";
import type { Choice } from "./choice";
import { type Candidates, type CandidatesFile, farms, type MeasuredFile } from "./farms";
import { exists, readJson } from "./repo";
import { villageData } from "./village";

const FILE = "data/parcel-candidates.json";
const MEASURED = "data/derived/parcel-candidates.json";

/** The farms for sale for the parcel page, from the data files, under the choice in force. */
export function parcelCandidates(c: Choice, grownPeople: number): Candidates | null {
  const primary = c.regions.find((r) => r.role === "primary");
  if (!primary || !exists(FILE)) return null;
  const file = readJson<CandidatesFile>(FILE);
  if (file.region !== primary.id) return null;
  if (!exists(MEASURED)) throw new Error(`${MEASURED} is missing; run pnpm data`);
  const v = villageData();
  return farms({
    primary: primary.id,
    people: c.people,
    publishedPeople: c.publishedPeople,
    grownPeople,
    file,
    measured: readJson<MeasuredFile>(MEASURED),
    inputs: v.inputs,
    climate: v.climates[primary.id],
  });
}
