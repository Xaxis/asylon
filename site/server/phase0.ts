import "server-only";
import type { InputMap, Phase0Group, Phase0Item, Phase0Spec } from "@asylon/model";
import { list, readJson } from "@/lib/repo";

/** A section of the page's household guidance: how to do the items that point at it. */
export interface Phase0Guide {
  id: string;
  title: string;
  /** Paragraphs, citing as they go with [@key]. */
  text: string[];
  links?: { href: string; label: string }[];
}
export interface Phase0Data extends Phase0Spec {
  note: string;
  target: Phase0Spec["target"] & { why: string; sources: string[] };
  household: Phase0Guide[];
}
export type { Phase0Group, Phase0Item };

let cache: Phase0Data | undefined;
/** The checklist, data/phase0.json. */
export function phase0(): Phase0Data {
  cache ??= readJson<Phase0Data>("data/phase0.json");
  return cache;
}
export const PHASE0_IDS = () => new Set(phase0().groups.flatMap((g) => g.items.map((i) => i.id)));

/** Where an item's "how" lives: its section of the household guidance, or a public page. */
export function phase0Href(item: { guide?: string | null; link?: string | null }): string | null {
  if (item.guide) return `/roadmap/phase-0#${item.guide}`;
  return item.link ?? null;
}

let inputs: InputMap | undefined;
/** Every model input in data/inputs/ (fallout.json is the site scoring's, not a price list). */
export function phase0Inputs(): InputMap {
  if (inputs) return inputs;
  const out: InputMap = {};
  for (const f of list("data/inputs", ".json")) {
    if (f === "fallout.json") continue;
    for (const e of readJson<({ id: string } & InputMap[string])[]>(`data/inputs/${f}`))
      out[e.id] = { value: e.value, low: e.low, high: e.high, unit: e.unit };
  }
  inputs = out;
  return out;
}

let sourcesOf: Map<string, string[]> | undefined;
/** The source keys behind each input, for citing a price where it is shown. */
export function inputSources(id: string): string[] {
  if (!sourcesOf) {
    sourcesOf = new Map();
    for (const f of list("data/inputs", ".json"))
      for (const e of readJson<{ id: string; sources?: string[] }[]>(`data/inputs/${f}`))
        sourcesOf.set(e.id, e.sources ?? []);
  }
  return sourcesOf.get(id) ?? [];
}
