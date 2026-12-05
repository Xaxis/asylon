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

/** Reads a checker link's fragment back: the terms and the proposal they say they are from. */
export function fromLink(fragment: string): { proposal: number; terms: string } | null {
  const p = new URLSearchParams(fragment.replace(/^#/, ""));
  const proposal = p.get("proposal") ?? "";
  const terms = p.get("terms");
  if (!/^[1-9]\d{0,6}$/.test(proposal) || !terms || terms.length > 5_000) return null;
  return { proposal: Number(proposal), terms };
}
