/**
 * The skills matrix: for each plan the capacity model computes (a village of N people), how many
 * members need each skill in data/skills.json at level 2 or 3 ("competent on my own" or better),
 * and the phase each skill is first needed in. Pure, no I/O, so the build script, the tests and the
 * site all read the same rules.
 *
 * A number is given only where something honest supplies it. Each skill has one basis:
 *  - plan: a quantity the capacity model already computes (the Wilderness First Responders, the
 *    teachers, one ham licence per household), or a number in another design file the caller reads
 *    for us (the treasury's council signers, data/contracts.json);
 *  - labour: a plan quantity times the hours an opened, dated source measured or budgeted for it,
 *    divided by a full-time work year and rounded up. That is the fewest members who could do the
 *    work if each gave it a full-time year; seasonal peaks need more hands, at any level;
 *  - law: a rule that requires a certified or registered person once the plan crosses the rule's
 *    threshold, counted only where the rule governs;
 *  - not counted: needed, but no source we opened gives a number. The catalog says why, skill by
 *    skill or with its general reason, and the count stays null rather than a guess.
 *
 * Ranges. A count's low takes the plan quantity's low with every input's low, its high the highs
 * together. That is wider than the capacity model's root-sum-square, and says so where it is shown.
 *
 * Phases. Each group in the catalog names the phase its skills are first needed in, and a skill may
 * name an earlier one with its reason. Where a count appears at a size whose phase comes earlier
 * still, that phase wins: a skill the plan counts for ten people is needed when ten live there.
 */
import type { InputMap, Plan, Range, System } from "./capacity.ts";

export type SkillLevel = 2 | 3;
export type BasisKind = "plan" | "labour" | "law" | "not-counted";

export interface SkillDef {
  id: string;
  label: string;
  why: string;
  /** An earlier phase than the group's, with its reason. */
  phase?: string;
  phase_why?: string;
  /** Why no number is given, where the catalog's general reason is not the whole story. */
  not_counted?: string;
}
export interface SkillGroupDef {
  id: string;
  label: string;
  phase: string;
  phase_why: string;
  skills: SkillDef[];
}
export interface SkillCatalog {
  /** The reason a skill with no rule and no reason of its own is not counted. */
  not_counted: string;
  groups: SkillGroupDef[];
}
/** A roadmap phase and the plan sizes it covers (`phasesFromRoadmap`). */
export interface PhaseSizes {
  id: string;
  label: string;
  sizes: number[];
}
export interface SkillContext {
  /** The region the plans are for: each law rule governs only the places whose law was read. */
  region: { id: string; country: string };
  /** Signers on the treasury's council (`councilSigners` of its policy in data/contracts.json). */
  treasury_signers: number;
}

export interface SkillCell {
  people: number;
  /** Members needed at level 2 or 3; null where nothing honest gives a number at this size. */
  count: number | null;
  low: number | null;
  high: number | null;
  /** Hours of work a year, for a labour basis. */
  hours: Range | null;
  /** What the count is at this size, in a sentence; empty when the row's text says it all. */
  note: string;
}
export interface SkillRow {
  group: string;
  id: string;
  label: string;
  why: string;
  /** The level the basis calls for; null when not counted. */
  level: SkillLevel | null;
  basis: BasisKind;
  /** Where the number comes from, in a sentence or two that holds at every size. */
  text: string;
  /** Inputs the rule itself reads: their sources are the count's own. */
  inputs: string[];
  /** Where the count reads the plan: `system.id` for the capacity model's quantities, or a design file. */
  quantities: string[];
  /** The inputs behind those plan quantities, sourced on the plan's own pages. */
  quantity_inputs: string[];
  phase: string;
  phase_why: string;
  cells: SkillCell[];
}

// Unit definitions, not model numbers.
const M2_PER_ACRE = 4046.8564224;
const M3_PER_FT3 = 0.0283168466;
const MIN_PER_HOUR = 60;

interface Ctx {
  get: (id: string) => number;
  /** An input's low or high, or its value where it has none. */
  side: (id: string, s: "low" | "high") => number;
  ctx: SkillContext;
}
type Cell = Omit<SkillCell, "people">;
interface Rule {
  basis: Exclude<BasisKind, "not-counted">;
  level: SkillLevel;
  inputs: string[];
  quantities: [System, string][];
  /** Where the number is read, when it is not a capacity quantity. */
  reads?: string;
  text: (c: Ctx) => string;
  cell: (p: Plan, c: Ctx) => Cell;
  /**
   * For a law: whether the rule that was read governs this region. Where it does not, the skill is
   * not counted, for the reason `elsewhere` gives, rather than counted by another place's law.
   */
  governs?: (ctx: SkillContext) => boolean;
  elsewhere?: string;
}

function quantity(p: Plan, system: System, id: string): Range {
  const q = p.systems.find((s) => s.system === system)?.quantities.find((x) => x.id === id);
  if (!q) throw new Error(`skills: the ${p.people}-person plan has no ${system}.${id}`);
  return q.value;
}
/** Whole people, without a float's 2.0000000001 becoming 3. */
const whole = (x: number) => Math.max(0, Math.ceil(x - 1e-9));
const fmt = (x: number, digits = 0) =>
  x.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
/** Two significant figures, for hours that are estimates. */
const about = (x: number) => fmt(x >= 100 ? Number(x.toPrecision(2)) : Math.round(x));

/** A count the plan already computes, taken as it is. */
function fromPlan(
  system: System,
  id: string,
  level: SkillLevel,
  inputs: string[],
  text: (c: Ctx) => string,
): Rule {
  return {
    basis: "plan",
    level,
    inputs,
    quantities: [[system, id]],
    text,
    cell: (p) => {
      const r = quantity(p, system, id);
      return {
        count: whole(r.value),
        low: whole(r.low),
        high: whole(r.high),
        hours: null,
        note: "",
      };
    },
  };
}

/** Hours of work from plan quantities times sourced hours per unit, as full-time members. */
function fromLabour(
  quantities: [System, string][],
  inputs: string[],
  hours: (q: Range[], c: Ctx, s: "low" | "value" | "high") => number,
  note: (q: Range[], h: Range, fte: number) => string,
  text: (c: Ctx) => string,
): Rule {
  return {
    basis: "labour",
    level: 2,
    inputs: [...inputs, "work_hours_per_fte_year"],
    quantities,
    text,
    cell: (p, c) => {
      const q = quantities.map(([s, id]) => quantity(p, s, id));
      const h: Range = {
        low: hours(q, c, "low"),
        value: hours(q, c, "value"),
        high: hours(q, c, "high"),
      };
      const year = c.get("work_hours_per_fte_year");
      return {
        count: whole(h.value / year),
        low: whole(h.low / year),
        high: whole(h.high / year),
        hours: h,
        note: note(q, h, h.value / year),
      };
    },
  };
}

const at = (r: Range | undefined, s: "low" | "value" | "high") => (r ? r[s] : 0);
const input = (c: Ctx, id: string, s: "low" | "value" | "high") =>
  s === "value" ? c.get(id) : c.side(id, s);
/** Hours rounded for reading: "under 1" for a small amount, never "0" unless it is none at all. */
const hoursAbout = (x: number) => (x > 0 && about(x) === "0" ? "under 1" : about(x));
const fteNote = (hours: Range, fte: number) => {
  const n = fte < 0.01 ? "less than 0.01" : fmt(fte, fte < 0.1 ? 2 : 1);
  const c = hoursAbout(hours.value);
  const central =
    c === "under 1" ? "under an hour" : c === "1" ? "about 1 hour" : `about ${c} hours`;
  const span =
    hoursAbout(hours.low) === hoursAbout(hours.high)
      ? ""
      : ` (${hoursAbout(hours.low)} to ${hoursAbout(hours.high)})`;
  return `${central} a year${span}, the work of ${n} full-time ${n === "1" ? "member" : "members"}`;
};
const plural = (n: string, one: string, many: string) => `${n} ${n === "1" ? one : many}`;

/** The skills that have a count, by skill id. Every other skill in the catalog is not counted. */
const RULES: Record<string, Rule> = {
  "first-aid": fromPlan(
    "health",
    "wfr",
    2,
    ["staff_people_per_wfr"],
    (c) =>
      `The plan's Wilderness First Responders: one for every ${fmt(c.get("staff_people_per_wfr"))} members, so that one is always on site. Every adult also learns to stop bleeding and give CPR.`,
  ),
  "emergency-medicine": fromPlan(
    "health",
    "emt",
    3,
    ["staff_people_per_emt"],
    (c) =>
      `The plan's EMTs: one for every ${fmt(c.get("staff_people_per_emt"))} members, and at least one from the first ten.`,
  ),
  midwifery: fromPlan(
    "health",
    "midwives",
    3,
    ["staff_midwifery_min"],
    () =>
      "The plan's trained midwife, backed by an obstetric unit within transfer distance. The training priced is a US one (a certified professional midwife, or a member who is a nurse-midwife); the route to practise in Uruguay is not yet researched.",
  ),
  dentistry: fromPlan(
    "health",
    "dental",
    2,
    ["staff_dental_trained_min"],
    () =>
      "The plan's members trained in emergency dentistry, more than one so that one can be away. They are trained for emergencies, not as dentists.",
  ),
  radio: fromPlan(
    "comms",
    "ham_handhelds",
    2,
    [],
    () =>
      "The plan's amateur radio licence for every household, so each can reach the region when other networks are down.",
  ),
  teaching: fromPlan(
    "knowledge",
    "teachers",
    3,
    ["school_students_per_teacher"],
    (c) =>
      `The plan's teachers: one for every ${fmt(c.get("school_students_per_teacher"))} school-age children, in a school that mixes ages.`,
  ),
  firefighting: fromPlan(
    "security",
    "fire_brigade_members",
    2,
    ["neighbor_vfd_members"],
    () =>
      "The plan's members in the local volunteer fire brigade, so the village adds to its neighbours' response and trains with them.",
  ),
  "bitcoin-ops": {
    basis: "plan",
    level: 2,
    inputs: [],
    quantities: [],
    reads: "contracts.treasury",
    text: () =>
      "The treasury's council signers in the contract designs: each holds a key, signs on the council's decisions and helps refresh the coins each quarter.",
    cell: (_p, c) => {
      const n = c.ctx.treasury_signers;
      return { count: n, low: n, high: n, hours: null, note: "" };
    },
  },
  "market-gardening": fromLabour(
    [["food", "garden_m2"]],
    ["labour_garden_hours_per_acre_year"],
    ([g], c, s) => (at(g, s) / M2_PER_ACRE) * input(c, "labour_garden_hours_per_acre_year", s),
    ([g], h, fte) => `${fmt(at(g, "value") / M2_PER_ACRE, 2)} acres of garden: ${fteNote(h, fte)}.`,
    (c) =>
      `The plan's hand-dug garden at the hours market gardens under three acres worked: ${fmt(c.get("labour_garden_hours_per_acre_year"))} an acre a year on average, ${fmt(c.side("labour_garden_hours_per_acre_year", "low"))} to ${fmt(c.side("labour_garden_hours_per_acre_year", "high"))} across the farms. Their hours include selling and delivery, which a village feeding itself mostly skips. Planting and harvest peaks need more hands, at any level.`,
  ),
  livestock: fromLabour(
    [
      ["food", "hens"],
      ["food", "dairy_goats"],
    ],
    ["labour_hen_hours_per_year", "labour_dairy_goat_hours_per_doe_year"],
    ([hens, does], c, s) =>
      at(hens, s) * input(c, "labour_hen_hours_per_year", s) +
      at(does, s) * input(c, "labour_dairy_goat_hours_per_doe_year", s),
    ([hens, does], h, fte) =>
      `${plural(fmt(at(hens, "value")), "hen", "hens")} and ${plural(fmt(at(does, "value")), "dairy goat", "dairy goats")}: ${fteNote(h, fte)}.${at(hens, "low") + at(does, "low") === 0 ? " At the low end of its range the plan's diet has no eggs or milk, so no animals." : ""}`,
    (c) =>
      `The plan's laying hens and dairy goats at the hours extension budgets give them: ${fmt(c.get("labour_hen_hours_per_year"), 1)} a hen and ${fmt(c.get("labour_dairy_goat_hours_per_doe_year"))} a doe a year. Goats are milked every day of the year, so someone must be able to cover for their keeper. Meat animals for a diet with more meat, and the guardian dogs, are not counted.`,
  ),
  "wood-heat": fromLabour(
    [["energy", "firewood_cords"]],
    ["firewood_cord_solid_ft3", "labour_firewood_processing_min_per_m3"],
    ([w], c, s) =>
      (at(w, s) *
        input(c, "firewood_cord_solid_ft3", s) *
        M3_PER_FT3 *
        input(c, "labour_firewood_processing_min_per_m3", s)) /
      MIN_PER_HOUR,
    ([w], h, fte) => `${fmt(at(w, "value"), 1)} cords a year: ${fteNote(h, fte)}.`,
    (c) =>
      `Cutting and splitting the plan's firewood at ${fmt(c.get("labour_firewood_processing_min_per_m3"), 1)} minutes a cubic metre of solid wood, a chain saw and a wedge splitter's time in the studies reviewed. Felling and hauling from the woodlot are not timed, so this is a floor. The homes are built to a passive standard, which keeps the woodpile small.`,
  ),
  "water-treatment": {
    basis: "law",
    level: 3,
    inputs: [
      "pws_people_threshold",
      "pws_connections_threshold",
      "pws_chief_operators_min",
      "pws_operator_class_c_experience_years",
    ],
    quantities: [["shelter", "households"]],
    text: (c) =>
      `Missouri's operator rule: a public water system must be in the charge of a certified chief operator, with a standby (a second certified member, a neighbouring system or a contract operator). The plan's slow sand filter makes it a Class C plant, whose certificate takes ${fmt(c.get("pws_operator_class_c_experience_years"), 1)} years of operating experience, so a member who will hold it starts in Phase 2. The plan prices a contract operator; a certified member keeps the water in the village's hands.`,
    cell: (p, c) => {
      const people = c.get("pws_people_threshold");
      const homes = c.get("pws_connections_threshold");
      const households = quantity(p, "shelter", "households").value;
      const isPublic = p.people >= people || households >= homes;
      if (!isPublic)
        return {
          count: null,
          low: null,
          high: null,
          hours: null,
          note: `Not yet a public water system (under ${fmt(people)} people and ${fmt(homes)} homes), so no rule sets a number; someone must still treat and test the water.`,
        };
      const n = c.get("pws_chief_operators_min");
      return {
        count: n,
        low: n,
        high: n,
        hours: null,
        note: `A public water system from ${fmt(people)} people or ${fmt(homes)} homes: one certified chief operator, a member or the contract operator the plan prices.`,
      };
    },
    governs: (ctx) => ctx.region.country === "US" && ctx.region.id.startsWith("us-mo-"),
    elsewhere:
      "No Uruguayan rule found certifies the person who runs a water supply, so no number is given. If the village's piped water is a regulated service to others, a legal reading the roadmap asks for before the purchase, Uruguay's regulator wants a water safety plan, written by a team with the technical experience it needs under a named leader, with training and a yearly sanitary inspection. Either way someone must treat the water and check its chlorine and turbidity on site, and WHO's guidance for small supplies has someone who does not run it check it too, with laboratory samples. New Zealand asks only for suitably trained or experienced people. Missouri's rule, the one counted where it governs, puts a public water system in the charge of a certified chief operator.",
  },
  wastewater: {
    basis: "law",
    level: 3,
    inputs: ["wastewater_competent_professionals_min"],
    quantities: [["sanitation", "septic_tanks"]],
    text: () =>
      "Uruguay's effluent decree of 2025: a group of homes not connected to a public sewer needs a discharge authorisation, and whoever holds one must have, at all times, a competent professional technically responsible for the design, start-up, upkeep and monitoring of its wastewater system, with a degree that qualifies them in Uruguay, specific training in effluents and a place on the environment ministry's register. The plan retains that professional; a member can hold the role only with such a degree. Members run the tanks, the shared planted filter and the plot it feeds, take the samples, keep the records and book the licensed tankers that empty the tanks.",
    cell: (p, c) => {
      const homes = quantity(p, "sanitation", "septic_tanks").value;
      const n = c.get("wastewater_competent_professionals_min");
      return {
        count: n,
        low: n,
        high: n,
        hours: null,
        note: `${fmt(homes)} homes, each with its own septic tank and none on a public sewer: one registered professional, retained or a member. No list found exempts a small group of homes.`,
      };
    },
    governs: (ctx) => ctx.region.country === "UY",
    elsewhere:
      "Uruguay's effluent decree requires a registered professional responsible for a group of homes' sewage at all times. Missouri's and New Zealand's rules, also read, ask no certified or registered person to answer for homes on their own septic systems, only registered or licensed tradespeople to build them, and other places' rules have not been read, so no number is given. Members still inspect the systems, keep the records and book the tankers that empty them.",
  },
};

/** Inputs the matrix reads, so the build script can check every one exists. */
export function skillInputIds(): string[] {
  return [...new Set(Object.values(RULES).flatMap((r) => r.inputs))].sort();
}
/** The skills that have a counting rule. */
export const COUNTED_SKILLS = Object.keys(RULES);

/**
 * The roadmap's phases and the plan sizes each covers (`plan_size`, `plan_size_full`), in the
 * roadmap's order. A phase with no plan size covers none.
 */
export function phasesFromRoadmap(
  phases: { id: string; label: string; plan_size: number | null; plan_size_full?: number }[],
): PhaseSizes[] {
  return phases.map((p) => ({
    id: p.id,
    label: p.label,
    sizes: [p.plan_size, p.plan_size_full].filter((n): n is number => typeof n === "number"),
  }));
}

/** The distinct council keys (C1, C2, ...) in a treasury policy; C1d and the like are the same signers' second keys. */
export function councilSigners(policy: string): number {
  return new Set(policy.match(/\bC\d+\b/g) ?? []).size;
}

/**
 * The matrix: one row per skill in catalog order, one cell per plan in order of size. Throws when a
 * rule names a skill the catalog does not have, when a counted skill also gives a reason it is not
 * counted, when a skill id repeats, or when a plan size or a declared phase is not on the roadmap.
 */
export function skillMatrix(
  catalog: SkillCatalog,
  inputs: InputMap,
  plans: Plan[],
  phases: PhaseSizes[],
  context: SkillContext,
): SkillRow[] {
  const get = (id: string): number => {
    const v = inputs[id]?.value;
    if (typeof v !== "number" || !Number.isFinite(v))
      throw new Error(`skills: input ${id} is missing`);
    return v;
  };
  const side = (id: string, s: "low" | "high"): number => {
    const v = inputs[id]?.[s];
    return typeof v === "number" && Number.isFinite(v) ? v : get(id);
  };
  const c: Ctx = { get, side, ctx: context };

  const ids = catalog.groups.flatMap((g) => g.skills.map((s) => s.id));
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`skills: ${id} appears twice in the catalog`);
    seen.add(id);
  }
  for (const id of Object.keys(RULES))
    if (!seen.has(id))
      throw new Error(`skills: a counting rule names ${id}, which the catalog lacks`);

  const sorted = [...plans].sort((a, b) => a.people - b.people);
  const order = phases.map((p) => p.id);
  const phaseOf = (people: number): string => {
    const p = phases.find((x) => x.sizes.includes(people));
    if (!p) throw new Error(`skills: no roadmap phase covers a plan of ${people} people`);
    return p.id;
  };
  const label = (id: string) => phases.find((p) => p.id === id)?.label ?? `Phase ${id}`;

  return catalog.groups.flatMap((g) =>
    g.skills.map((s): SkillRow => {
      const rule = RULES[s.id];
      if (rule && s.not_counted)
        throw new Error(`skills: ${s.id} has a counting rule and a reason it is not counted`);
      const declared = s.phase ?? g.phase;
      if (!order.includes(declared))
        throw new Error(`skills: ${s.id} is first needed in phase ${declared}, not on the roadmap`);
      const declaredWhy = s.phase ? (s.phase_why ?? "") : g.phase_why;
      const base = { group: g.id, id: s.id, label: s.label, why: s.why };
      const here = rule && (!rule.governs || rule.governs(context));
      if (rule && !here && !rule.elsewhere)
        throw new Error(
          `skills: ${s.id} does not govern this region and says nothing in its place`,
        );
      if (!rule || !here)
        return {
          ...base,
          level: null,
          basis: "not-counted",
          text: (rule ? rule.elsewhere : s.not_counted) ?? catalog.not_counted,
          inputs: [],
          quantities: [],
          quantity_inputs: [],
          phase: declared,
          phase_why: declaredWhy,
          cells: sorted.map((p) => ({
            people: p.people,
            count: null,
            low: null,
            high: null,
            hours: null,
            note: "",
          })),
        };
      const cells = sorted.map((p) => ({ people: p.people, ...rule.cell(p, c) }));
      // The plan quantities' own inputs move the count too, so they are its sources as well.
      const quantityInputs = rule.quantities.flatMap(
        ([sys, id]) =>
          sorted[0]?.systems.find((x) => x.system === sys)?.quantities.find((q) => q.id === id)
            ?.inputs ?? [],
      );
      const first = cells.find((x) => (x.count ?? 0) > 0);
      const counted = first ? phaseOf(first.people) : null;
      const earlier = counted !== null && order.indexOf(counted) < order.indexOf(declared);
      return {
        ...base,
        level: rule.level,
        basis: rule.basis,
        text: rule.text(c),
        inputs: [...rule.inputs].sort(),
        quantities: rule.reads ? [rule.reads] : rule.quantities.map(([sys, id]) => `${sys}.${id}`),
        quantity_inputs: [...new Set(quantityInputs)]
          .filter((id) => !rule.inputs.includes(id))
          .sort(),
        phase: earlier ? counted : declared,
        phase_why:
          earlier && first
            ? `The plan counts it from ${fmt(first.people)} people, the size of ${label(counted)}.`
            : declaredWhy,
        cells,
      };
    }),
  );
}
