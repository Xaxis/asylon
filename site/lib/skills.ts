import "server-only";
import type { SkillRow } from "@asylon/model";
import { readJson } from "./repo";

export interface SkillsMatrix {
  built: string;
  region: { id: string; name: string };
  diet: string;
  sizes: number[];
  levels: Record<string, string>;
  phases: { id: string; label: string; title: string; sizes: number[] }[];
  groups: { id: string; label: string }[];
  rows: (SkillRow & { sources: string[] })[];
  sources: string[];
}

/** The skills matrix scripts/build-skills.ts wrote (model/src/skills.ts). */
export const skillsMatrix = () => readJson<SkillsMatrix>("data/derived/skills.json");
