import "server-only";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** The repository root: research/ and data/ are read from it at build time. */
export const ROOT = path.join(/*turbopackIgnore: true*/ process.cwd(), "..");

export function readText(rel: string): string {
  return readFileSync(
    /*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ ROOT, rel),
    "utf8",
  );
}

export function readJson<T>(rel: string): T {
  return JSON.parse(readText(rel)) as T;
}

export function exists(rel: string): boolean {
  return existsSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ ROOT, rel));
}

export function list(rel: string, ext: string): string[] {
  const dir = path.join(/*turbopackIgnore: true*/ ROOT, rel);
  if (!existsSync(/*turbopackIgnore: true*/ dir)) return [];
  return readdirSync(/*turbopackIgnore: true*/ dir)
    .filter((f) => f.endsWith(ext))
    .sort();
}

export function dirs(rel: string): string[] {
  const dir = path.join(/*turbopackIgnore: true*/ ROOT, rel);
  if (!existsSync(/*turbopackIgnore: true*/ dir)) return [];
  return readdirSync(/*turbopackIgnore: true*/ dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}
