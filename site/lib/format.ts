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
