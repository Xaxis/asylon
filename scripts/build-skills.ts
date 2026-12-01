// Builds data/derived/skills.json, the skills matrix the roadmap's skills page shows: for every skill
// in data/skills.json, how many members a village needs at level 2 or 3 at each plan size and the
// phase it is first needed in (model/src/skills.ts). It reads the plans scripts/build-plan.ts wrote
// for the chosen region on the mostly plant diet, the model inputs, the roadmap's phases and the
// treasury's council from data/contracts.json, so run it after build-plan.
//
//   node scripts/build-skills.ts
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { InputMap, Plan, SiteClimate } from "../model/src/capacity.ts";
import {
  councilSigners,
  phasesFromRoadmap,
  type SkillCatalog,
  skillInputIds,
  skillMatrix,
} from "../model/src/skills.ts";
import { DATA, DERIVED, writeJson } from "./lib/repo.ts";

const DIET = "plant";
const json = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

interface InputEntry {
  id: string;
  value: number | null;
  low?: number | null;
  high?: number | null;
  unit: string;
  sources: string[];
}
const entries = new Map<string, InputEntry>();
for (const f of readdirSync(join(DATA, "inputs")).filter((f) => f.endsWith(".json"))) {
  if (f === "fallout.json") continue;
  for (const e of json<InputEntry[]>(join(DATA, "inputs", f))) entries.set(e.id, e);
}
const missing = skillInputIds().filter((id) => !entries.has(id));
if (missing.length) throw new Error(`the skills matrix reads inputs that do not exist: ${missing}`);
const inputs: InputMap = Object.fromEntries(
  [...entries].map(([id, e]) => [id, { value: e.value, low: e.low, high: e.high, unit: e.unit }]),
);

const planFile = json<{
  region: { id: string; name: string };
  plans: Plan[];
  climates: SiteClimate[];
}>(join(DERIVED, "plan.json"));
const plans = planFile.plans.filter((p) => p.diet === DIET);
if (!plans.length)
  throw new Error(`plan.json has no ${DIET} plans; run node scripts/build-plan.ts`);
const country = planFile.climates.find((c) => c.id === planFile.region.id)?.country;
if (!country) throw new Error(`plan.json has no climate for ${planFile.region.id}`);

const catalog = json<SkillCatalog & { levels: Record<string, string> }>(join(DATA, "skills.json"));
const roadmap = json<{
  phases: {
    id: string;
    label: string;
    title: string;
    plan_size: number | null;
    plan_size_full?: number;
  }[];
}>(join(DATA, "roadmap.json"));
const phases = phasesFromRoadmap(roadmap.phases);

const contracts = json<{ id: string; onchain?: { policy?: string }; sources?: string[] }[]>(
  join(DATA, "contracts.json"),
);
const treasury = contracts.find((c) => c.id === "treasury");
const signers = councilSigners(treasury?.onchain?.policy ?? "");
if (!signers) throw new Error("data/contracts.json: the treasury policy names no council signers");

const rows = skillMatrix(catalog, inputs, plans, phases, {
  region: { id: planFile.region.id, country },
  treasury_signers: signers,
}).map((r) => ({
  ...r,
  sources: [...new Set(r.inputs.flatMap((id) => entries.get(id)?.sources ?? []))].sort(),
}));

await writeJson(join(DERIVED, "skills.json"), {
  computed_by: "scripts/build-skills.ts",
  model: "model/src/skills.ts",
  built: new Date().toISOString().slice(0, 10),
  region: planFile.region,
  diet: DIET,
  sizes: plans.map((p) => p.people).sort((a, b) => a - b),
  levels: catalog.levels,
  phases: roadmap.phases.map((p) => ({
    id: p.id,
    label: p.label,
    title: p.title,
    sizes: phases.find((x) => x.id === p.id)?.sizes ?? [],
  })),
  notes: [
    "count is the fewest members needed at level 2 or 3 (competent on their own, or able to teach it); null means needed, not counted.",
    "A labour count is the yearly hours divided by a full-time work year, rounded up: the fewest members who could do the work if each gave it a full-time year.",
    "low and high take every input's low (or high) together with the plan quantity's, a wider range than the capacity model's root-sum-square.",
    "Counts are for different skills and are not summed: one member often holds several.",
  ],
  groups: catalog.groups.map((g) => ({ id: g.id, label: g.label })),
  rows,
  sources: [...new Set(rows.flatMap((r) => r.sources))].sort(),
});

const counted = rows.filter((r) => r.basis !== "not-counted");
for (const size of plans.map((p) => p.people).sort((a, b) => a - b))
  console.log(
    `skills: ${size} people: ${counted
      .map((r) => `${r.id} ${r.cells.find((c) => c.people === size)?.count ?? "needed"}`)
      .join(", ")}`,
  );
console.log(
  `build-skills: data/derived/skills.json (${rows.length} skills, ${counted.length} counted, ${rows.length - counted.length} needed but not counted)`,
);
