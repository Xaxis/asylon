// What a pledge is, shared by the portal's form, its server action and the tests: the four kinds a
// member can pledge, how each amount is rounded and written, and the text a member signs when they
// also sign a pledge with one of their proven Bitcoin keys (research/bitcoin-contracts.md 6.1).

export const PLEDGE_KINDS = {
  capital_usd: {
    kind: "capital",
    unit: "USD",
    label: "Capital toward a home and share (US dollars)",
    line: "Capital toward a home and share",
  },
  capital_btc: {
    kind: "capital",
    unit: "BTC",
    label: "Capital toward a home and share (bitcoin)",
    line: "Capital toward a home and share",
  },
  dues: {
    kind: "dues",
    unit: "USD_month",
    label: "Monthly dues once the village runs (US dollars a month)",
    line: "Monthly dues once the village runs",
  },
  labor: {
    kind: "labor",
    unit: "hours_month",
    label: "Work before the village exists (hours a month)",
    line: "Work before the village exists",
  },
} as const;

export type PledgeWhat = keyof typeof PLEDGE_KINDS;

/** A pledge's kind as a member reads it, in the pledges table and on their receipts. */
export const PLEDGE_KIND_LABEL: Record<string, string> = {
  capital: "Capital",
  dues: "Dues",
  labor: "Work",
};
export type PledgeUnit = (typeof PLEDGE_KINDS)[PledgeWhat]["unit"];

export const isPledgeWhat = (s: string): s is PledgeWhat => Object.hasOwn(PLEDGE_KINDS, s);

/** Bitcoin to the satoshi, dollars to the cent, hours whole. */
export function roundAmount(amount: number, unit: string): number {
  if (unit === "BTC") return Math.round(amount * 1e8) / 1e8;
  if (unit === "hours_month") return Math.round(amount);
  return Math.round(amount * 100) / 100;
}

/** A conditions text on one line: the signed text gives each field a line of its own. */
export const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

const grouped = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/**
 * An amount in words, the same on every machine (no locale tables): "$50,000", "$1,234.50",
 * "0.5 BTC", "$100 a month", "20 hours a month". The signed text carries it, so the page and the
 * server must write it alike.
 */
export function formatAmount(amount: number, unit: string): string {
  if (unit === "BTC") {
    const [whole = "0", frac = ""] = amount.toFixed(8).split(".");
    const kept = frac.replace(/0+$/, "");
    return `${grouped(whole)}${kept ? `.${kept}` : ""} BTC`;
  }
  if (unit === "hours_month") return `${grouped(Math.round(amount).toFixed(0))} hours a month`;
  const [whole = "0", cents = "00"] = amount.toFixed(2).split(".");
  const dollars = `$${grouped(whole)}${cents === "00" ? "" : `.${cents}`}`;
  return unit === "USD_month" ? `${dollars} a month` : dollars;
}

export const isPledgeNonce = (s: string) => /^[0-9a-f]{64}$/.test(s);

/**
 * The text a member signs to sign a pledge with a key. Its first line says what it is and for which
 * site, so it can never pass for an OC Attest attestation, a sign-in challenge, an agreement or a
 * ballot. It says in the member's own words that the pledge binds no one and can be withdrawn,
 * because a signature must not make it read as a subscription (legal track 3.8 and 7.3). The nonce
 * is new on every page, so one signed text can back only one pledge.
 */
export function pledgeStatement(p: {
  origin: string;
  what: PledgeWhat;
  amount: number;
  condition: string;
  nonce: string;
}): string {
  const k = PLEDGE_KINDS[p.what];
  const condition = oneLine(p.condition);
  return [
    `Asylon pledge at ${p.origin}`,
    `${k.line}: ${formatAmount(roundAmount(p.amount, k.unit), k.unit)}`,
    ...(condition ? [`Condition: ${condition}`] : []),
    "This pledge binds no one and moves no money. I can withdraw it at any time.",
    `Nonce: ${p.nonce}`,
  ].join("\n");
}
