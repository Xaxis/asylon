import "server-only";
import { type Pathway, parsePathway } from "./pathway.ts";
import { readJson } from "./repo";

let cache: Pathway | undefined;
/** The published steps and questions, data/pathway.json, parsed once. A bad file stops the build. */
export function pathway(): Pathway {
  cache ??= parsePathway(readJson("data/pathway.json"));
  return cache;
}
