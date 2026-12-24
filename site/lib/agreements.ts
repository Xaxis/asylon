import "server-only";
import { createHash } from "node:crypto";
import { parseRegisterDoc, type RegisterDoc } from "./register";
import { dirs, list, readJson, readText } from "./repo";

export type PublicDoc = RegisterDoc & { sha256: string; file: string };

/** Every version of a document the repository holds, oldest first. */
export const registerVersions = (id: string): number[] =>
  list(`agreements/${id}`, ".md")
    .map((f) => Number(/^v(\d+)\.md$/.exec(f)?.[1]))
    .filter((v) => Number.isInteger(v) && v > 0)
    .sort((a, b) => a - b);

/**
 * The Register's documents as the repository holds them, read at build time. The hash is the one
 * scripts/publish-documents.ts records and members sign: SHA-256 of the file with LF line endings.
 */
export function registerDocs(): PublicDoc[] {
  const out: PublicDoc[] = [];
  for (const id of dirs("agreements")) {
    const latest = registerVersions(id).at(-1);
    if (latest === undefined) continue;
    const file = `agreements/${id}/v${latest}.md`;
    const text = readText(file).replace(/\r\n/g, "\n");
    out.push({
      ...parseRegisterDoc(id, latest, text),
      sha256: createHash("sha256").update(text, "utf8").digest("hex"),
      file,
    });
  }
  return out;
}
export const registerDoc = (id: string) => registerDocs().find((d) => d.id === id);

/** The body without its title line, which the page shows as its heading. */
export const docBody = (d: PublicDoc) => d.body.replace(/^# .*\n+/, "");

export interface Contract {
  id: string;
  name: string;
  /** The name in plain words, for lists a household reads (data/SCHEMA.md). */
  short: string;
  /** One sentence in plain words, shown before anything technical. */
  plain: string;
  purpose: string;
  parties: string[];
  phase: number;
  maturity: "production" | "experimental" | string;
  onchain: {
    mechanism: string;
    policy?: string;
    miniscript?: string;
    enforces: string;
    descriptor_wsh?: string;
    taproot?: string;
    paths?: { signers: string; timelock: string | null }[];
    compile?: Record<string, unknown>;
  };
  /** When coins must be moved to keep a timelock closed, and when the portal warns (data/SCHEMA.md). */
  refresh?: { every_days: number; alert_days: number[]; older: number };
  legal: { document: string; clause: string; enforces: string };
  /** The Register document that governs it, read at /charter/<id>, if one is drafted. */
  agreement?: string;
  records: string[];
  failure_modes: string[];
  mitigations: string[];
  tools: string[];
  sources: string[];
}
export const contracts = () => readJson<Contract[]>("data/contracts.json");

/** The contracts the lab can build: those with a miniscript policy and more than one key. */
export const labContracts = () =>
  contracts().filter((c) => c.onchain.miniscript && c.onchain.miniscript !== "pk(member)");

/** The last run of tools/contracts/regtest.ts over every contract, on a private Bitcoin Core node. */
/** One form's run: paths spent, how many had a timelock, and how the node refused them early. */
export interface PathTests {
  paths: number;
  timelocked: number;
  refused_relative: number;
  refused_absolute: number;
  byContract: Record<string, number>;
}
/** The SegWit run at the top level, the Taproot run under `taproot`, and the pledge's own test. */
export interface ContractTests extends PathTests {
  tested: string;
  node: string;
  libraries: Record<string, string>;
  note: string;
  ok: boolean;
  taproot: PathTests;
  assurance: {
    form: "wsh" | "tr";
    pledges: number;
    short: string;
    altered: string;
    whole: string;
    ok: boolean;
  }[];
}
export const contractTests = () => readJson<ContractTests>("data/derived/contract-tests.json");

export interface Entity {
  id: string;
  name: string;
  jurisdictions: string[];
  holds_land: boolean | string;
  verdict: string;
  sources: string[];
  [k: string]: unknown;
}
export const entities = () => readJson<Entity[]>("data/entities.json");

/** Each phase as the roadmap names it (data/roadmap.json), so the treasury and the roadmap agree. */
export const PHASES: Record<number, { label: string; short: string }> = Object.fromEntries(
  readJson<{ phases: { id: string; title: string }[] }>("data/roadmap.json").phases.map((p) => [
    Number(p.id),
    {
      label: `Phase ${p.id}: ${p.title.charAt(0).toLowerCase()}${p.title.slice(1)}`,
      short: `Phase ${p.id}`,
    },
  ]),
);
