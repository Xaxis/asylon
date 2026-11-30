import "server-only";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** The repository root: research/ and data/ are read from it at build time. */
export const ROOT = path.join(process.cwd(), "..");

export function readText(rel: string): string {
  return readFileSync(path.join(ROOT, rel), "utf8");
}

export function readJson<T>(rel: string): T {
  return JSON.parse(readText(rel)) as T;
}

export function exists(rel: string): boolean {
  return existsSync(path.join(ROOT, rel));
}

export function list(rel: string, ext: string): string[] {
  const dir = path.join(ROOT, rel);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(ext))
    .sort();
}
