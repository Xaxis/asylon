// The link from a decision's spend terms to the spend checker (lib/terms.ts has the terms). Kept
// apart from the terms' reader so the checker page reads a link without loading bitcoinjs first.

/**
 * Where a signer checks a spend against a decision's terms: the checker, with the terms in the
 * link's fragment, which a browser never sends to any server, and the proposal's number, so the
 * checker can point at its public record and the hash to compare.
 */
export function checkLink(round: number, text: string): string {
  return `/treasury/check#${new URLSearchParams({ proposal: String(round), terms: text })}`;
}

/**
 * The checker with a whole spend filled in: the descriptors it spends, one per line, the terms and
 * the PSBT. Like a decision's link, all of it rides in the fragment, which never leaves the browser.
 */
export function spendLink(spend: { descriptors: string; terms: string; psbt: string }): string {
  return `/treasury/check#${new URLSearchParams(spend)}`;
}

/** What a checker link carries: terms from a decision, or a whole spend to check. */
export interface Linked {
  /** The proposal the terms say they are from, when the link came from a decision. */
  proposal: number | null;
  terms: string;
  descriptors?: string;
  psbt?: string;
}

/** Reads a checker link's fragment back, or null when it carries nothing the checker can use. */
export function fromLink(fragment: string): Linked | null {
  const p = new URLSearchParams(fragment.replace(/^#/, ""));
  const proposal = p.get("proposal");
  const terms = p.get("terms");
  if (!terms || terms.length > 5_000) return null;
  if (proposal !== null) {
    if (!/^[1-9]\d{0,6}$/.test(proposal)) return null;
    return { proposal: Number(proposal), terms };
  }
  const descriptors = p.get("descriptors");
  const psbt = p.get("psbt");
  if (!descriptors || descriptors.length > 50_000 || !psbt || psbt.length > 400_000) return null;
  return { proposal: null, terms, descriptors, psbt };
}
