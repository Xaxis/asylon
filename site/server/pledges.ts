import "server-only";
import { pg } from "./db";

/** Totals are shown only when at least this many members have pledged, so no one is singled out. */
export const MIN_PLEDGERS = 5;

export async function pledgeTotals() {
  const [row] = await pg()<
    { pledgers: number; usd: number; btc: number; usd_month: number; hours_month: number }[]
  >`
    select count(distinct member_id) as pledgers,
           coalesce(sum(amount) filter (where unit = 'USD'), 0) as usd,
           coalesce(sum(amount) filter (where unit = 'BTC'), 0) as btc,
           coalesce(sum(amount) filter (where unit = 'USD_month'), 0) as usd_month,
           coalesce(sum(amount) filter (where unit = 'hours_month'), 0) as hours_month
      from asylon.pledges where status = 'active'`;
  return row && row.pledgers >= MIN_PLEDGERS ? row : null;
}

export function formatAmount(amount: number, unit: string): string {
  if (unit === "BTC") return `${amount.toLocaleString("en-US", { maximumFractionDigits: 8 })} BTC`;
  if (unit === "USD") return `$${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (unit === "USD_month")
    return `$${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })} a month`;
  return `${amount.toLocaleString("en-US")} hours a month`;
}
