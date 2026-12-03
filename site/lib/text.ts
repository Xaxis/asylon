/**
 * A label as it reads inside a sentence: only a capitalised first word is lowered, so acronyms and
 * names later in the label keep their capitals ("Advanced AI" reads "advanced AI", "Residency for
 * US citizens" reads "residency for US citizens"). Not for labels that open with a name.
 */
export const inSentence = (label: string): string =>
  label.replace(/^\p{Lu}(?=\p{Ll}|\s)/u, (c) => c.toLowerCase());

/**
 * A region's short name: the part before the first comma or bracket, where its names put the
 * state or country and the towns ("West Coast, New Zealand (Grey Valley)" reads "West Coast").
 */
export const regionShortName = (name: string): string => name.split(/[,(]/)[0]?.trim() || name;

const ONES = [
  "zero",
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
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** A whole number from 0 to 99 in words, so prose can read a model number; others stay digits. */
export function numberWord(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 99) return n.toLocaleString("en-US");
  if (n < 20) return ONES[n] ?? String(n);
  const t = TENS[Math.floor(n / 10)] ?? "";
  return n % 10 ? `${t}-${ONES[n % 10]}` : t;
}

/** "no backups", "one backup", "two backups": a count of a noun, in words. */
export const countOf = (n: number, noun: string): string =>
  `${n ? numberWord(n) : "no"} ${n === 1 ? noun : `${noun}s`}`;

/** "twice", "three times": how many times as much, in words. */
export const timesWord = (n: number): string =>
  n === 2 ? "twice" : n === 1 ? "once" : `${numberWord(n)} times`;

/** 4 reads "4th", 21 "21st": a rank. */
export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

/** A probability as a whole or decimal percent: 0.01 reads "1%". */
export const percent = (p: number): string => `${Number((p * 100).toPrecision(3))}%`;

/** "a, b and c": items joined as a sentence lists them, with no comma before the last. */
export function listText(items: readonly string[], last = "and"): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} ${last} ${items[items.length - 1]}`;
}

/** The first letter in capitals, to open a sentence. */
export const capitalise = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
