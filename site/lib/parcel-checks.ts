// Parcel checks (the roadmap's Phase 1), pure: the written checks a shortlisted farm needs beside the
// plan's thresholds, the forms read at the edge, and where a farm stands once its findings are set
// against the plan (model/src/parcel.ts checkParcel). server/parcel-checks.ts stores them.
import {
  checkParcel,
  listedParcelFacts,
  PARCEL_NEED_IDS,
  type ParcelCheck,
  type ParcelFact,
  type ParcelNeed,
  type ParcelNeedId,
} from "@asylon/model";

/** At most this many farms are checked at once: the roadmap shortlists two or three. */
export const SHORTLIST_MAX = 3;

export const LIMITS = { reason: { min: 10, max: 2000 }, note: { min: 10, max: 2000 } } as const;

/**
 * The checks a farm needs in writing, from the roadmap's Phase 1 steps: water, soil and title
 * tested on each, the rules that apply confirmed in writing, and in Uruguay the Intendencia's and
 * a lawyer's readings. `countries` limits a check to the countries whose law asks for it.
 */
export const WRITTEN = [
  {
    id: "title",
    label: "The title",
    ask: "A written study of the title by the circle's lawyer or notary, finding it clean.",
    countries: null,
  },
  {
    id: "water",
    label: "The water",
    ask: "A laboratory's test of the water from each well or spring the plan would rely on, read against the drinking water standard where the land lies.",
    countries: null,
  },
  {
    id: "soil",
    label: "The soil",
    ask: "A laboratory's test of the soil where the crops would grow.",
    countries: null,
  },
  {
    id: "rules",
    label: "The rules that apply",
    ask: "Written confirmation of which zoning, septic, water and building rules apply to the planned homes.",
    countries: null,
  },
  {
    id: "category",
    label: "The land category",
    ask: "The Intendencia's written reading of the farm's land category and of recategorising the home sites as suburban.",
    countries: ["UY"],
  },
  {
    id: "supply",
    label: "Supplying drinking water",
    ask: "A lawyer's written reading of how the village may supply its own drinking water.",
    countries: ["UY"],
  },
] as const satisfies readonly {
  id: string;
  label: string;
  ask: string;
  countries: readonly string[] | null;
}[];
export type WrittenId = (typeof WRITTEN)[number]["id"];
export type WrittenCheck = (typeof WRITTEN)[number];

/** The written checks for a farm in this country. */
export const writtenChecks = (country: string): WrittenCheck[] =>
  WRITTEN.filter(
    (w) => w.countries === null || (w.countries as readonly string[]).includes(country),
  );

export const OUTCOME_LABEL = { clear: "Clear", problem: "A problem to weigh" } as const;
export type Outcome = keyof typeof OUTCOME_LABEL;

/** One finding as the portal shows it: a measurement (value and unit) or a written check (outcome). */
export interface Finding {
  id: number;
  parcel: string;
  item: string;
  value: number | null;
  unit: string | null;
  outcome: Outcome | null;
  note: string;
  evidence_sha256: string;
  /** The recorder's display name; null once their account is erased. */
  recorded_by: string | null;
  recorded_at: Date;
  ledger_seq: number;
}

/** The latest finding on each item, by when it was recorded. */
function latest(findings: Finding[]): Map<string, Finding> {
  const out = new Map<string, Finding>();
  for (const f of [...findings].sort(
    (a, b) => a.recorded_at.getTime() - b.recorded_at.getTime() || a.id - b.id,
  ))
    out.set(f.item, f);
  return out;
}

export interface Standing {
  /** Each threshold against the latest measurement, else what the listed area alone says. */
  checks: (ParcelCheck & { measured: Finding | null })[];
  written: { check: WrittenCheck; finding: Finding | null }[];
  measuredCount: number;
  clearCount: number;
  /** Every threshold met at least at its central figure, and every written check clear. */
  ready: boolean;
}

/**
 * Where a farm stands: its latest measurement of each threshold (in that threshold's unit; one in
 * another unit is set aside) over what its listed area allows, and its latest written findings.
 */
export function standing(a: {
  needs: ParcelNeed[];
  areaHa: number;
  country: string;
  findings: Finding[];
}): Standing {
  const last = latest(a.findings);
  const facts: Partial<Record<ParcelNeedId, ParcelFact>> = listedParcelFacts(a.areaHa);
  const measured = new Map<ParcelNeedId, Finding>();
  for (const need of a.needs) {
    const f = last.get(need.id);
    if (f && f.value !== null && f.unit === need.unit) {
      facts[need.id] = { have: f.value };
      measured.set(need.id, f);
    }
  }
  const checks = checkParcel(a.needs, facts).map((k) => ({
    ...k,
    measured: measured.get(k.need.id) ?? null,
  }));
  const written = writtenChecks(a.country).map((check) => {
    const f = last.get(check.id);
    return { check, finding: f && f.outcome !== null ? f : null };
  });
  const clearCount = written.filter((w) => w.finding?.outcome === "clear").length;
  return {
    checks,
    written,
    measuredCount: measured.size,
    clearCount,
    ready:
      checks.every((k) => k.verdict === "meets" || k.verdict === "central") &&
      clearCount === written.length,
  };
}

const FARM_ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const HEX64 = /^[0-9a-f]{64}$/;
type Parsed<T> = ({ ok: true } & T) | { ok: false; message: string };

const text = (form: Pick<FormData, "get">, name: string) =>
  String(form.get(name) ?? "")
    .replace(/\r\n?/g, "\n")
    .trim();

function farm(form: Pick<FormData, "get">): string | null {
  const id = text(form, "parcel");
  return FARM_ID.test(id) ? id : null;
}

function bounded(s: string, what: string, l: { min: number; max: number }): string | null {
  if (s.length < l.min) return `Write ${what}: at least ${l.min} characters.`;
  if (s.length > l.max) return `Keep ${what} under ${l.max.toLocaleString("en-US")} characters.`;
  return null;
}

/** Putting a farm on the shortlist: which farm, and why the circle should check it. */
export function parseShortlist(
  form: Pick<FormData, "get">,
): Parsed<{ parcel: string; reason: string }> {
  const parcel = farm(form);
  if (!parcel) return { ok: false, message: "Choose a farm from the list." };
  const reason = text(form, "reason");
  const bad = bounded(reason, "why the circle should check it", LIMITS.reason);
  return bad ? { ok: false, message: bad } : { ok: true, parcel, reason };
}

/** Taking a farm off: why, confirmed. */
export function parseDrop(form: Pick<FormData, "get">): Parsed<{ parcel: string; reason: string }> {
  const parcel = farm(form);
  if (!parcel) return { ok: false, message: "That farm is not on the shortlist." };
  const reason = text(form, "reason");
  const bad = bounded(reason, "why the circle drops it", LIMITS.reason);
  if (bad) return { ok: false, message: bad };
  if (form.get("confirm") !== "on")
    return { ok: false, message: "Tick the box to confirm the circle stops checking it." };
  return { ok: true, parcel, reason };
}

export type FindingInput =
  | {
      parcel: string;
      kind: "measure";
      item: ParcelNeedId;
      value: number;
      note: string;
      evidence: string;
    }
  | {
      parcel: string;
      kind: "written";
      item: WrittenId;
      outcome: Outcome;
      note: string;
      evidence: string;
    };

/**
 * A finding: a measurement of one threshold (`kind=measure`, a number in its unit) or a written
 * check (`kind=written`, clear or a problem), each with how it was found and its document's SHA-256.
 * Whether the item applies to this farm's plan and country is the server's to check.
 */
export function parseFinding(form: Pick<FormData, "get">): Parsed<{ finding: FindingInput }> {
  const parcel = farm(form);
  if (!parcel) return { ok: false, message: "That farm is not on the shortlist." };
  const kind = text(form, "kind");
  const item = text(form, "item");
  const note = text(form, "note");
  const bad = bounded(note, "how it was found: who, how and when", LIMITS.note);
  if (bad) return { ok: false, message: bad };
  // Taken in the browser from the file chosen, else typed by a member who took it themselves.
  const evidence = (text(form, "evidence_sha256") || text(form, "evidence_typed")).toLowerCase();
  if (!HEX64.test(evidence))
    return {
      ok: false,
      message:
        "Choose the report, letter or study it rests on, so its fingerprint is recorded with it.",
    };
  if (kind === "measure") {
    if (!(PARCEL_NEED_IDS as readonly string[]).includes(item))
      return { ok: false, message: "Choose what was measured." };
    const raw = text(form, "value").replace(/,/g, "");
    const value = Number(raw);
    if (!raw || !Number.isFinite(value) || value < 0 || value >= 1e12)
      return { ok: false, message: "Give the amount measured as a number, zero or more." };
    return {
      ok: true,
      finding: { parcel, kind, item: item as ParcelNeedId, value, note, evidence },
    };
  }
  if (kind === "written") {
    if (!WRITTEN.some((w) => w.id === item))
      return { ok: false, message: "Choose which written check this is." };
    const outcome = text(form, "outcome");
    if (outcome !== "clear" && outcome !== "problem")
      return { ok: false, message: "Say whether it is clear or a problem to weigh." };
    return {
      ok: true,
      finding: { parcel, kind, item: item as WrittenId, outcome, note, evidence },
    };
  }
  return { ok: false, message: "Choose a measurement or a written check." };
}
