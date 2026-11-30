import "server-only";
import { readJson } from "@/lib/repo";

export interface Phase0Item {
  id: string;
  label: string;
  why: string;
  link: string;
}
export interface Phase0Group {
  id: string;
  label: string;
  items: Phase0Item[];
}

let cache: { note: string; groups: Phase0Group[] } | undefined;
export function phase0() {
  cache ??= readJson<{ note: string; groups: Phase0Group[] }>("data/phase0.json");
  return cache;
}
export const PHASE0_IDS = () => new Set(phase0().groups.flatMap((g) => g.items.map((i) => i.id)));
