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

/** The text a member signed a pledge with, for its receipt; null for a pledge signed with no key. */
export async function signedPledgeText(memberId: string, pledgeId: string): Promise<string | null> {
  const [p] = await pg()<{ statement: string | null }[]>`
    select statement from asylon.pledges where id = ${pledgeId} and member_id = ${memberId}`;
  return p?.statement ?? null;
}
