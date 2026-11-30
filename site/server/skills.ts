import "server-only";
import { readJson } from "@/lib/repo";

export interface Skill {
  id: string;
  label: string;
  why: string;
}
export interface SkillGroup {
  id: string;
  label: string;
  skills: Skill[];
}
interface SkillsFile {
  note: string;
  levels: Record<string, string>;
  groups: SkillGroup[];
}

let cache: SkillsFile | undefined;
export function skills(): SkillsFile {
  cache ??= readJson<SkillsFile>("data/skills.json");
  return cache;
}

export const SKILL_IDS = () => new Set(skills().groups.flatMap((g) => g.skills.map((s) => s.id)));

export function skillLabel(id: string): string {
  for (const g of skills().groups) for (const s of g.skills) if (s.id === id) return s.label;
  return id;
}
