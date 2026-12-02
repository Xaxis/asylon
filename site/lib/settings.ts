/**
 * The founder's settings: what each one may hold, parsed at the edge, and how each is said in
 * words. A setting is the founder's choice, never research: every page that follows one says so,
 * beside what the research's own rule picks. No server imports, so the admin form, the public
 * pages and the tests share it. The database side is site/server/settings.ts.
 */
import {
  type ChoiceRule,
  CRITERIA,
  type LocationSettings,
  PUBLISHED_RULE,
  REACH_FLOORS,
  type ReachFloors,
  reaches,
  SEVERITY_STEP,
  SEVERITY_STEP_CHOICES,
  UNKNOWN_P_CHOICES,
} from "@asylon/model";
import { z } from "zod";
import { capitalise, inSentence, listText, numberWord, percent, timesWord } from "./text.ts";

export const SETTING_KEYS = ["location.ranking", "location.pin", "plan.people"] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

/** The founder's own choice of regions, overriding the rule. */
export interface Pin {
  primary: string;
  backups: [string, string];
  /** Why, in a sentence shown on the public pages. */
  reason: string;
}

/** Each setting's value. A key left out is at its published default. */
export interface Settings {
  "location.ranking"?: LocationSettings;
  "location.pin"?: Pin;
  "plan.people"?: number;
}

/** The version that put a setting in force. */
export interface Version {
  id: number;
  key: SettingKey;
  reason: string;
  /** ISO date and time. */
  setAt: string;
  /**
   * Who, in words a public page may show: "the founder", a steward's name, or "the founding circle"
   * for a binding vote's result (site/server/vote.ts). Never an address.
   */
  setBy: string;
}

export interface InForce {
  /**
   * Whether the settings were read from the database. When false, every value is the published
   * default and no page may say that a setting applies: it could not know.
   */
  held: boolean;
  values: Settings;
  /** The version behind each value in `values`, by key. */
  versions: Partial<Record<SettingKey, Version>>;
}

/** Nothing read: the published defaults, and nothing to say about settings. */
export const PUBLISHED: InForce = { held: false, values: {}, versions: {} };

/** What the schemas check values against: the scored regions and the published village size. */
export interface Context {
  /** With their scores, so a ranking that leaves too few regions open can be refused. */
  regions: readonly {
    id: string;
    country: string;
    name?: string;
    scores?: Record<string, number | null>;
  }[];
  /** `plan_people` in data/site-choice.json. */
  people: number;
}

export const BALANCE = { min: 0.2, max: 0.8, step: 0.05, published: 0.5 } as const;
export const SCALE = { min: 0, max: 3, step: 0.25 } as const;
export const PEOPLE = { min: 10, max: 100 } as const;
/** A floor is a whole score from 0 to 10. */
export const FLOOR = { min: 0, max: 10, step: 1 } as const;
export const RULES: readonly ChoiceRule[] = ["protection", "balanced"];
export const FLOOR_KEYS = Object.keys(REACH_FLOORS) as (keyof ReachFloors)[];
export const SEVERITY_STEPS = [
  SEVERITY_STEP_CHOICES.low,
  SEVERITY_STEP,
  SEVERITY_STEP_CHOICES.high,
];

/** A number from min to max, on one of the steps from min. */
const onStep = (min: number, max: number, step: number, what: string) =>
  z
    .number({ error: `${what} must be a number.` })
    .min(min, `${what} must be at least ${min}.`)
    .max(max, `${what} must be at most ${max}.`)
    .refine((v) => {
      const n = (v - min) / step;
      return Math.abs(n - Math.round(n)) < 1e-9;
    }, `${what} moves in steps of ${step}.`);

const CRITERION_IDS = CRITERIA.map((c) => c.id) as [string, ...string[]];

/**
 * Ranking settings with every field at its published default dropped, so a value in force is
 * exactly what differs from the research. Nothing left means the published ranking: undefined.
 */
export function normalRanking(s: LocationSettings): LocationSettings | undefined {
  const out: LocationSettings = {};
  if (s.rule !== undefined && s.rule !== PUBLISHED_RULE) out.rule = s.rule;
  const floors = Object.fromEntries(
    FLOOR_KEYS.flatMap((k) => {
      const v = s.floors?.[k];
      return v === undefined || v === REACH_FLOORS[k] ? [] : [[k, v]];
    }),
  );
  if (Object.keys(floors).length) out.floors = floors;
  if (s.balance !== undefined && Math.abs(s.balance - BALANCE.published) > 1e-9)
    out.balance = Math.round(s.balance * 100) / 100;
  if (s.gate === false) out.gate = false;
  if (s.severityStep !== undefined && s.severityStep !== SEVERITY_STEP)
    out.severityStep = s.severityStep;
  if (s.unknownP !== undefined && s.unknownP !== null) out.unknownP = s.unknownP;
  if (s.equalResilience) out.equalResilience = true;
  const scale = Object.fromEntries(
    CRITERIA.flatMap((c) => {
      const v = s.scale?.[c.id];
      return v === undefined || v === 1 ? [] : [[c.id, v]];
    }),
  );
  if (Object.keys(scale).length) out.scale = scale;
  if (s.exclude?.length) out.exclude = [...new Set(s.exclude)].sort();
  return Object.keys(out).length ? out : undefined;
}

/**
 * Why the rule could not choose under these settings, or null. It needs a first choice and two
 * backups, each from another country, among the regions it may pick: those not left out and, for
 * the protection rule, those that reach the floors. The regions every household can reach under
 * the published floors lie in only three countries, so leaving one of them out is refused here, and
 * in the explorer before a save, with what to change instead.
 */
export function rankingProblem(s: LocationSettings, regions: Context["regions"]): string | null {
  const out = new Set(s.exclude ?? []);
  const protection = (s.rule ?? PUBLISHED_RULE) === "protection";
  const floors = { ...REACH_FLOORS, ...(s.floors ?? {}) };
  const open = regions.filter(
    (r) => !out.has(r.id) && (!protection || !r.scores || reaches(r.scores, floors)),
  );
  const countries = new Set(open.map((r) => r.country)).size;
  if (countries >= 3) return null;
  return protection
    ? `The regions every founding household can reach, less those left out, are in ${countries ? numberWord(countries) : "no"} ${countries === 1 ? "country" : "countries"}; the rule needs three, for a first choice and two backups in other countries. Leave fewer regions out, lower a floor, or use the balanced rule.`
    : "Leave regions in at least three countries, or the rule cannot choose a first choice and two backups in other countries.";
}

/** The schema for each key's value, against the regions that exist. */
export function schemas(ctx: Context) {
  const ids = ctx.regions.map((r) => r.id) as [string, ...string[]];
  const country = new Map(ctx.regions.map((r) => [r.id, r.country]));
  const region = z.enum(ids, { error: "That is not one of the scored regions." });
  const ranking = z
    .strictObject({
      rule: z
        .enum(RULES as [ChoiceRule, ...ChoiceRule[]], {
          error: `The rule is one of ${RULES.join(", ")}.`,
        })
        .optional(),
      floors: z
        .partialRecord(
          z.enum(FLOOR_KEYS as [keyof ReachFloors, ...(keyof ReachFloors)[]], {
            error: "That is not one of the floors.",
          }),
          onStep(FLOOR.min, FLOOR.max, FLOOR.step, "A floor"),
        )
        .optional(),
      balance: onStep(BALANCE.min, BALANCE.max, BALANCE.step, "Protection's share").optional(),
      gate: z.boolean().optional(),
      severityStep: z
        .literal(SEVERITY_STEPS, {
          error: `The severity step is one of ${SEVERITY_STEPS.join(", ")}.`,
        })
        .optional(),
      unknownP: z
        .literal([...UNKNOWN_P_CHOICES], {
          error: `Unknown odds are left out or one of ${UNKNOWN_P_CHOICES.map(percent).join(", ")}.`,
        })
        .nullable()
        .optional(),
      equalResilience: z.boolean().optional(),
      scale: z
        .partialRecord(
          z.enum(CRITERION_IDS, { error: "That is not one of the criteria." }),
          onStep(SCALE.min, SCALE.max, SCALE.step, "A multiplier"),
        )
        .optional(),
      exclude: z.array(region).optional(),
    })
    .superRefine((s, check) => {
      const problem = rankingProblem(s as LocationSettings, ctx.regions);
      if (problem) check.addIssue({ code: "custom", message: problem });
    })
    .transform((s) => normalRanking(s as LocationSettings) ?? null);
  const pin = z
    .strictObject({
      primary: region,
      backups: z.tuple([region, region], { error: "Choose two backups." }),
      reason: z
        .string()
        .trim()
        .min(3, "Say why, in a sentence: it is shown beside the choice.")
        .max(300, "Keep the reason to 300 characters."),
    })
    .refine(
      (p) => new Set([p.primary, ...p.backups]).size === 3,
      "The primary and the two backups must be three different regions.",
    )
    .transform((p): Pin => p as Pin);
  const people = z
    .number({ error: "The village size must be a number." })
    .int("The village size is a whole number of people.")
    .min(PEOPLE.min, `The village is planned for ${PEOPLE.min} to ${PEOPLE.max} people.`)
    .max(PEOPLE.max, `The village is planned for ${PEOPLE.min} to ${PEOPLE.max} people.`)
    .transform((n) => (n === ctx.people ? null : n));
  return {
    "location.ranking": ranking,
    "location.pin": pin,
    "plan.people": people,
    country,
  } as const;
}

export const reasonSchema = z
  .string()
  .trim()
  .min(3, "Give a reason, for the record: it is shown with the setting.")
  .max(500, "Keep the reason to 500 characters.");

/** A value as stored: null puts the key back to its published default. */
export type Parsed =
  | { ok: true; value: LocationSettings | Pin | number | null }
  | { ok: false; message: string };

/** One key's value, parsed. Anything the schema refuses is refused, never repaired. */
export function parseValue(key: SettingKey, raw: unknown, ctx: Context): Parsed {
  if (raw === null) return { ok: true, value: null };
  const r = schemas(ctx)[key].safeParse(raw);
  if (!r.success) return { ok: false, message: r.error.issues[0]?.message ?? "Not a valid value." };
  return { ok: true, value: r.data };
}

/** A row of asylon.settings_versions, the latest for its key. */
export interface Row {
  id: number;
  key: string;
  value: unknown;
  reason: string;
  set_at: Date | string;
  set_by: string;
}

/**
 * The settings in force from the latest row of each key. A row whose key or value the schema
 * refuses is left out (and named in `refused`), so a page never shows a setting the database does
 * not validly hold. A null value is the published default and is not "in force".
 */
export function fromRows(rows: readonly Row[], ctx: Context): InForce & { refused: string[] } {
  const values: Settings = {};
  const versions: InForce["versions"] = {};
  const refused: string[] = [];
  for (const row of rows) {
    if (!(SETTING_KEYS as readonly string[]).includes(row.key)) {
      refused.push(`${row.key}: not a setting`);
      continue;
    }
    const key = row.key as SettingKey;
    const p = parseValue(key, row.value, ctx);
    if (!p.ok) {
      refused.push(`${key} (version ${row.id}): ${p.message}`);
      continue;
    }
    if (p.value === null) continue;
    (values as Record<SettingKey, unknown>)[key] = p.value;
    versions[key] = {
      id: Number(row.id),
      key,
      reason: row.reason,
      setAt: new Date(row.set_at).toISOString(),
      setBy: row.set_by,
    };
  }
  return { held: true, values, versions, refused };
}

/**
 * Reads the settings with `query`, or falls back to the published defaults when it fails: the
 * database unreachable, or not configured. Never throws.
 */
export async function loadSettings(
  query: () => Promise<readonly Row[]>,
  ctx: Context,
  onError: (e: unknown) => void = () => {},
): Promise<InForce> {
  try {
    const { refused, ...inForce } = fromRows(await query(), ctx);
    if (refused.length) onError(new Error(`settings refused: ${refused.join("; ")}`));
    return inForce;
  } catch (e) {
    onError(e);
    return PUBLISHED;
  }
}

/** True when nothing differs from the published defaults, as far as anyone can say. */
export const isPublished = (s: InForce) => Object.keys(s.values).length === 0;

/** How each floor reads in a sentence. */
export const FLOOR_WORDS: Record<keyof ReachFloors, string> = {
  residency: "residency",
  foreign_land: "land ownership",
  density_legal: "a lawful cluster",
};

const MULTIPLIER: Record<number, string> = {
  0: "not counted",
  0.5: "counted half",
  2: "counted double",
};

/** Each way the ranking differs from the published one, in words. */
export function rankingWords(s: LocationSettings, names: Record<string, string> = {}): string[] {
  const label = new Map(CRITERIA.map((c) => [c.id, inSentence(c.label)]));
  const words: string[] = [];
  if (s.rule === "balanced")
    words.push("protection and practicality counted together, the earlier balanced rule");
  for (const k of FLOOR_KEYS) {
    const v = s.floors?.[k];
    if (v !== undefined)
      words.push(`${FLOOR_WORDS[k]} at least ${v} of 10, not ${REACH_FLOORS[k]}`);
  }
  if (s.balance !== undefined)
    words.push(
      `protection ${Math.round(s.balance * 100)}%, practicality ${Math.round((1 - s.balance) * 100)}%`,
    );
  if (s.gate === false) words.push("no legal gate on practicality");
  if (s.severityStep !== undefined)
    words.push(`each level of severity counting ${timesWord(s.severityStep)} the one below`);
  if (s.unknownP !== undefined && s.unknownP !== null)
    words.push(`threats with no published odds counted at ${percent(s.unknownP)}`);
  if (s.equalResilience) words.push("every protection criterion weighed the same");
  for (const [id, v] of Object.entries(s.scale ?? {}))
    words.push(`${label.get(id) ?? id} ${MULTIPLIER[v] ?? `counted ${v} times`}`);
  if (s.exclude?.length) words.push(`${listText(s.exclude.map((id) => names[id] ?? id))} left out`);
  return words;
}

/** "Ranked with the founder's weighting: protection 60%, practicality 40%." */
export const rankingSentence = (s: LocationSettings, names: Record<string, string> = {}) =>
  `Ranked with the founder's weighting: ${rankingWords(s, names).join("; ")}.`;

/** A reason as the end of a sentence: trimmed, with a full stop if it has no closing mark. */
export const asSentence = (s: string) => {
  const t = capitalise(s.trim());
  return /[.!?]$/.test(t) ? t : `${t}.`;
};

/** Who a binding vote of the founding circle credits, wherever a page names who chose. */
export const CIRCLE = "the founding circle";

/** Who chose the regions a pin holds: the founding circle by its vote, else the founder. */
export const pinChooser = (s: Pick<InForce, "versions">) =>
  s.versions["location.pin"]?.setBy === CIRCLE ? CIRCLE : "the founder";

/** "Chosen by the founder: <reason>", or by the founding circle. */
export const pinSentence = (p: Pin, by = "the founder") =>
  `Chosen by ${by}: ${asSentence(p.reason)}`;

/** "Planned for 50 people, the founder's choice; the research plans for 30." */
export const peopleSentence = (people: number, published: number) =>
  `Planned for ${people} people, the founder's choice; the research plans for ${published}.`;

/** A backup in the primary's country fails for the same national reasons: the rule avoids it. */
export function pinWarnings(
  p: { primary: string; backups: readonly string[] },
  ctx: Pick<Context, "regions">,
): string[] {
  const country = new Map(ctx.regions.map((r) => [r.id, r.country]));
  const name = new Map(ctx.regions.map((r) => [r.id, r.name ?? r.id]));
  const home = country.get(p.primary);
  return p.backups
    .filter((b) => country.get(b) === home)
    .map(
      (b) =>
        `${name.get(b)} is in the same country as ${name.get(p.primary)}, so it can fail for the same national reasons; the rule picks backups from other countries.`,
    );
}

/** Each setting's name, as the admin page and /location#settings list it. */
export const SETTING_LABELS: Record<SettingKey, string> = {
  "location.ranking": "How the regions are ranked",
  "location.pin": "The regions, chosen outright",
  "plan.people": "The planned village size",
};

/** A stored value in words. Null is the published default. */
export function valueWords(key: SettingKey, value: unknown, names: Record<string, string>): string {
  if (value === null || value === undefined) return "Back to the published default.";
  const name = (id: string) => names[id] ?? id;
  switch (key) {
    case "location.ranking":
      return `${capitalise(rankingWords(value as LocationSettings, names).join("; "))}.`;
    case "location.pin": {
      const p = value as Pin;
      return `${name(p.primary)}, with backups ${listText(p.backups.map(name))}.`;
    }
    case "plan.people":
      return `${String(value)} people.`;
  }
}
