import "server-only";
import { list, readJson } from "./repo";

export interface Gate {
  text: string;
  basis: string;
  sources: string[];
}
/** A phase as data/roadmap.json writes it (see data/SCHEMA.md). */
interface PhaseData {
  id: string;
  label: string;
  title: string;
  people: string | null;
  /** The founding circle's size, fewest and most households. */
  households?: [number, number];
  plan_size: number | null;
  plan_size_full?: number;
  /** How long the phase takes once the one before it ends, shortest and longest, in months. */
  months: [number, number] | null;
  timing_note?: string;
  goal: string;
  checklist: string[];
  gates: Gate[];
}
export interface Phase extends PhaseData {
  /** Months from the day the founding circle forms, shortest and longest. Null for Phase 0. */
  start: [number, number] | null;
  end: [number, number] | null;
  /** The phase's length and, after the first, where it falls from the start, in words. */
  timing: string;
}
export interface Roadmap {
  note: string;
  phases: Phase[];
  /** The latest any phase could end, in months: how far the timeline must reach. */
  span: number;
}

const years = (m: number) => (m / 12).toLocaleString("en-US", { maximumFractionDigits: 1 });
const range = ([lo, hi]: [number, number]) =>
  lo === hi ? `${years(lo)} year${lo === 12 ? "" : "s"}` : `${years(lo)} to ${years(hi)} years`;

/** The model inputs a roadmap text may name as {input_id}, by id. */
function inputValues(): Map<string, number> {
  const out = new Map<string, number>();
  for (const f of list("data/inputs", ".json"))
    for (const e of readJson<{ id: string; value: number | null }[]>(`data/inputs/${f}`))
      if (typeof e.value === "number") out.set(e.id, e.value);
  return out;
}

/**
 * The roadmap with its timeline computed: each phase begins when the one before it ends, so a
 * phase's start and end are the sums of the lengths before it, shortest with shortest and longest
 * with longest. Phase 0 runs alongside everything and has no length. Any {input_id} in the text is
 * replaced by that input's value, so a threshold the model uses is written once.
 */
export function roadmap(): Roadmap {
  const file = readJson<{ note: string; phases: PhaseData[] }>("data/roadmap.json");
  const values = inputValues();
  const fill = (s: string) =>
    s.replace(/\{([a-z0-9_]+)\}/g, (_, id: string) => {
      const v = values.get(id);
      if (v === undefined) throw new Error(`data/roadmap.json names {${id}}, which has no value`);
      return v.toLocaleString("en-US");
    });
  let at: [number, number] = [0, 0];
  const phases = file.phases.map((p, i): Phase => {
    const gates = p.gates.map((g) => ({ ...g, text: fill(g.text), basis: fill(g.basis) }));
    const filled = { ...p, goal: fill(p.goal), checklist: p.checklist.map(fill), gates };
    if (!p.months) return { ...filled, start: null, end: null, timing: "Now, and ongoing" };
    const start = at;
    const end: [number, number] = [start[0] + p.months[0], start[1] + p.months[1]];
    at = end;
    const after = file.phases[i - 1]?.months ? `, ending ${range(end)} from the start` : "";
    const note = p.timing_note ? `. ${p.timing_note}` : "";
    return { ...filled, start, end, timing: `About ${range(p.months)}${after}${note}` };
  });
  return { note: file.note, phases, span: Math.max(0, ...phases.map((p) => p.end?.[1] ?? 0)) };
}
