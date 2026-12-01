/**
 * Phase 0: what one household buys and does now, wherever it lives, sized for its own number of
 * people and priced from the sourced entries in data/inputs/. Pure, no I/O, so the page, the
 * portal and the tests run the same arithmetic.
 *
 * The checklist (data/phase0.json) states each item's rule as lines: what to have, per person or
 * per household, how much (a count, or an input), and, where it applies, for how many days of the
 * household's target. Two targets: `start_days`, a first stock to have this month, and
 * `goal_days`, the stock to work up to. A line scales as
 *
 *   quantity = amount x (people, if per person) x (days, if it has days) / (365, if yearly)
 *
 * A line without days is a count of things and rounds up to whole things. A line with a `pack`
 * buys whole packs of that size. Its cost is packs (or the quantity) times `price`, or, for a
 * `rate` priced per person per year (food), the rate scaled exactly as the quantity is.
 *
 * Ranges. Quantities are the plan's recommendations and are used at their value. Costs carry the
 * price inputs' own low and high: `low` is every line bought at the cheapest product quoted for
 * it, `high` at the dearest, so a total's range is a shopping range (all cheapest to all dearest),
 * not a statistical spread. A price without a published low or high keeps its value on that side.
 *
 * Missing numbers. Reading an input that is absent throws with its id, as in capacity.ts; a
 * quantity input that is null throws too, since nothing can be sized without it. A price input
 * that is null, or a line the data marks `unpriced` with its reason, leaves that line out of the
 * totals and lists it in `unpriced`, so a gap is never silently zero. Items marked `optional`
 * (only some households need them) are priced but kept out of the totals.
 */

import type { InputMap, Range } from "./capacity.ts";

export type Phase0When = "month" | "quarter" | "year";
/** The order the checklist is done in, and the page's order. */
export const PHASE0_WHEN: readonly Phase0When[] = ["month", "quarter", "year"];
export const PHASE0_WHEN_LABEL: Record<Phase0When, string> = {
  month: "This month",
  quarter: "Within three months",
  year: "This year",
};

export interface Phase0Target {
  /** Days a household can manage alone with what it stores this month. */
  start_days: number;
  /** Days it works up to. */
  goal_days: number;
}
/** Which of the target's days a line is sized for: the start, the goal, or the goal less the start. */
export type Phase0Days = "start" | "goal" | "rest";

export interface Phase0Line {
  what: string;
  per: "person" | "household";
  /** How many per person or household (per day with `days`, per year with `yearly`): a count, or an input id. */
  amount: number | string;
  unit: string;
  /** The plural of `unit`, when it is not `unit` plus "s". */
  units?: string;
  days?: Phase0Days;
  /** `amount` and `rate` are per year; the line holds `days` of it. */
  yearly?: boolean;
  /** An input id: how many `unit` one pack holds. Whole packs are bought. */
  pack?: string;
  pack_unit?: string;
  /** An input id: the price of one pack, or of one `unit` when there is no pack. */
  price?: string;
  /** An input id: the price per person (or household) per day, or per year when `yearly`. */
  rate?: string;
  /** Why the line has no price. */
  unpriced?: string;
}
export interface Phase0Item {
  id: string;
  label: string;
  why: string;
  when: Phase0When;
  lines?: Phase0Line[];
  /** Nothing to buy: the item takes time, not money. */
  no_cost?: boolean;
  /** Only some households need it (the condition, in words); priced but not in the totals. */
  optional?: string;
  /** The id of the household guidance section that says how. */
  guide?: string;
  /** A public page that says more, for an item with no guidance section. */
  link?: string;
}
export interface Phase0Group {
  id: string;
  label: string;
  items: Phase0Item[];
}
export interface Phase0Spec {
  target: Phase0Target;
  groups: Phase0Group[];
}

export interface Phase0LinePlan {
  what: string;
  per: Phase0Line["per"];
  unit: string;
  units: string;
  quantity: number;
  /** Whole packs to buy, with the pack's size and name; null when the line has no pack. */
  packs: { count: number; size: number; unit: string } | null;
  /** null when the line has no price. */
  cost: Range | null;
  unpriced: string | null;
  inputs: string[];
}
export interface Phase0ItemPlan {
  id: string;
  group: string;
  label: string;
  why: string;
  when: Phase0When;
  optional: string | null;
  guide: string | null;
  link: string | null;
  no_cost: boolean;
  lines: Phase0LinePlan[];
  /** The priced lines' sum; null when no line is priced. */
  cost: Range | null;
}
export interface Phase0Plan {
  people: number;
  target: Phase0Target;
  /** In the order of PHASE0_WHEN, then as listed in the data. */
  items: Phase0ItemPlan[];
  totals: {
    /** Everything priced and not optional. */
    all: Range;
    /** What the items to do this month cost. */
    month: Range;
    quarter: Range;
    year: Range;
    /** The optional items, outside `all`. */
    optional: Range;
  };
  /** Every line with no price, left out of the totals. */
  unpriced: { id: string; what: string; why: string }[];
  inputs_used: string[];
}

// A unit definition, not a model number.
const DAYS_PER_YEAR = 365;

const zero = (): Range => ({ low: 0, value: 0, high: 0 });
const add = (a: Range, b: Range): Range => ({
  low: a.low + b.low,
  value: a.value + b.value,
  high: a.high + b.high,
});
const scaled = (r: Range, num: number, den: number): Range => ({
  low: (r.low * num) / den,
  value: (r.value * num) / den,
  high: (r.high * num) / den,
});

function checkTarget(t: Phase0Target): void {
  for (const k of ["start_days", "goal_days"] as const)
    if (!Number.isInteger(t[k]) || t[k] <= 0)
      throw new Error(`phase0: target ${k} must be a whole number of days above zero`);
  if (t.start_days > t.goal_days) throw new Error("phase0: the start is longer than the goal");
}

/**
 * Each item's quantities and costs for a household of `people`, the totals, and what is spent this
 * month. `target` defaults to the checklist's own.
 */
export function phase0Plan(
  spec: Phase0Spec,
  inputs: InputMap,
  people: number,
  target: Phase0Target = spec.target,
): Phase0Plan {
  if (!Number.isInteger(people) || people < 1)
    throw new Error("phase0: people must be a whole number, at least 1");
  checkTarget(target);
  const used = new Set<string>();
  const entry = (id: string) => {
    used.add(id);
    const e = inputs[id];
    if (!e) throw new Error(`phase0: input "${id}" is missing`);
    if (e.value !== null && !(typeof e.value === "number" && Number.isFinite(e.value)))
      throw new Error(`phase0: input "${id}" has no usable value`);
    return e;
  };
  const get = (id: string): number => {
    const v = entry(id).value;
    if (v === null) throw new Error(`phase0: input "${id}" has no value`);
    return v;
  };
  /** An input's range, or null while it has no value. A missing side keeps the value. */
  const range = (id: string): Range | null => {
    const e = entry(id);
    if (e.value === null) return null;
    const side = (s: number | null | undefined) =>
      typeof s === "number" && Number.isFinite(s) ? s : (e.value as number);
    return {
      low: Math.min(side(e.low), e.value),
      value: e.value,
      high: Math.max(side(e.high), e.value),
    };
  };
  const daysOf = (d: Phase0Days) =>
    d === "start"
      ? target.start_days
      : d === "goal"
        ? target.goal_days
        : target.goal_days - target.start_days;

  const linePlan = (l: Phase0Line): Phase0LinePlan => {
    const ids = new Set<string>();
    const read = (id: string) => {
      ids.add(id);
      return id;
    };
    // Multiplied before dividing, so whole numbers of days stay exact.
    const num = (l.per === "person" ? people : 1) * (l.days ? daysOf(l.days) : 1);
    const den = l.yearly ? DAYS_PER_YEAR : 1;
    const amount = typeof l.amount === "number" ? l.amount : get(read(l.amount));
    const raw = (amount * num) / den;
    // Things are bought whole; a store of days (gallons, kilograms) is not.
    const quantity = l.days ? raw : Math.ceil(raw - 1e-9);
    let packs: Phase0LinePlan["packs"] = null;
    if (l.pack) {
      const size = get(read(l.pack));
      if (!(size > 0)) throw new Error(`phase0: pack "${l.pack}" must be above zero`);
      packs = { count: Math.ceil(quantity / size - 1e-9), size, unit: l.pack_unit ?? "pack" };
    }
    let cost: Range | null = null;
    let unpriced: string | null = l.unpriced ?? null;
    if (!unpriced && l.price) {
      const p = range(read(l.price));
      if (p) cost = scaled(p, packs ? packs.count : quantity, 1);
      else unpriced = `No price found yet (${l.price}).`;
    } else if (!unpriced && l.rate) {
      const r = range(read(l.rate));
      if (r) cost = scaled(r, num, den);
      else unpriced = `No price found yet (${l.rate}).`;
    } else if (!unpriced) throw new Error(`phase0: line "${l.what}" has no price, rate or reason`);
    return {
      what: l.what,
      per: l.per,
      unit: l.unit,
      units: l.units ?? `${l.unit}s`,
      quantity,
      packs,
      cost,
      unpriced,
      inputs: [...ids].sort(),
    };
  };

  const items: Phase0ItemPlan[] = [];
  for (const g of spec.groups)
    for (const it of g.items) {
      if (!PHASE0_WHEN.includes(it.when)) throw new Error(`phase0: ${it.id} has no valid when`);
      const lines = (it.lines ?? []).map(linePlan);
      const priced = lines.filter((l) => l.cost);
      items.push({
        id: it.id,
        group: g.id,
        label: it.label,
        why: it.why,
        when: it.when,
        optional: it.optional ?? null,
        guide: it.guide ?? null,
        link: it.link ?? null,
        no_cost: it.no_cost === true,
        lines,
        cost: priced.length ? priced.reduce((s, l) => add(s, l.cost as Range), zero()) : null,
      });
    }
  items.sort((a, b) => PHASE0_WHEN.indexOf(a.when) - PHASE0_WHEN.indexOf(b.when));

  const totals = { all: zero(), month: zero(), quarter: zero(), year: zero(), optional: zero() };
  const unpriced: Phase0Plan["unpriced"] = [];
  for (const it of items) {
    for (const l of it.lines)
      if (l.unpriced) unpriced.push({ id: it.id, what: l.what, why: l.unpriced });
    if (!it.cost) continue;
    if (it.optional) totals.optional = add(totals.optional, it.cost);
    else {
      totals.all = add(totals.all, it.cost);
      totals[it.when] = add(totals[it.when], it.cost);
    }
  }
  return { people, target, items, totals, unpriced, inputs_used: [...used].sort() };
}

/** Every input id the checklist reads, whatever the household size. */
export function phase0InputIds(spec: Phase0Spec): string[] {
  const ids = new Set<string>();
  for (const g of spec.groups)
    for (const it of g.items)
      for (const l of it.lines ?? [])
        for (const id of [l.amount, l.pack, l.price, l.rate])
          if (typeof id === "string") ids.add(id);
  return [...ids].sort();
}

const WORDS = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
];
const count = (n: number, one: string) => `${WORDS[n] ?? n} ${n === 1 ? one : `${one}s`}`;

/** A number of days as a person says it: 14 is "two weeks", 90 is "three months", 365 is "a year". */
export function daysInWords(days: number): string {
  if (days === 365) return "a year";
  if (days >= 30 && days % 30 === 0) return count(days / 30, "month");
  if (days % 7 === 0) return count(days / 7, "week");
  return count(days, "day");
}

/** Fills "{start}" and "{goal}" in the checklist's text with the target in words. */
export function fillTarget(text: string, target: Phase0Target): string {
  return text
    .replaceAll("{start}", daysInWords(target.start_days))
    .replaceAll("{goal}", daysInWords(target.goal_days));
}
