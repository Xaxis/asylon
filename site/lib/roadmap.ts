import "server-only";
import { readJson } from "./repo";

export interface Gate {
  text: string;
  basis: string;
  sources: string[];
}
export interface Phase {
  id: string;
  label: string;
  title: string;
  people: string | null;
  plan_size: number | null;
  plan_size_full?: number;
  start_month: number;
  months: [number, number] | null;
  timing: string;
  goal: string;
  checklist: string[];
  gates: Gate[];
}
export interface Roadmap {
  note: string;
  phases: Phase[];
}
export const roadmap = () => readJson<Roadmap>("data/roadmap.json");
