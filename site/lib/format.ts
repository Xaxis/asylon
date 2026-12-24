/** Dollars, short: $12M, $3.8M, $125k, $2.5k (one decimal under $10k, where rounding would hide a fifth), $640. */
export const usd = (n: number) => {
  if (n >= 1e6)
    return `$${(n / 1e6).toLocaleString("en-US", { maximumFractionDigits: n >= 1e7 ? 0 : 1 })}M`;
  if (n >= 1e4) return `$${Math.round(n / 1e3).toLocaleString("en-US")}k`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}k`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
};

/** An ISO day (YYYY-MM-DD) as "3 December 2026", the same in every time zone. */
export const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

const month = (ym: string) =>
  new Date(`${ym}-15T12:00:00Z`).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
/** ISO months (YYYY-MM) as "in November 2026" or "between November and December 2026". */
export function monthSpan(months: readonly string[]): string {
  const sorted = [...months].sort();
  const [from, to] = [sorted[0], sorted[sorted.length - 1]];
  if (!from || !to) return "on the dates their sources give";
  if (from === to) return `in ${month(from)}`;
  const [a, b] = [month(from), month(to)];
  return from.slice(0, 4) === to.slice(0, 4)
    ? `between ${a.split(" ")[0]} and ${b}`
    : `between ${a} and ${b}`;
}
