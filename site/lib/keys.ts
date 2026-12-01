// Plain words for the key names and spending paths in data/contracts.json, so a page never shows
// `member_r alone, after 1822348800` where a reader should see "Member's refund key alone, after
// 2027-10-01". The contract lab and each /treasury/<id> page use the same names.

const FIXED: Record<string, string> = {
  member: "Member",
  member_r: "Member's refund key",
  coop: "Cooperative",
  agent: "Escrow agent",
  leaver: "Leaving member",
  leaver_e: "Leaving member's early key",
  owner: "Owner",
  X: "Executor",
  X2: "Executor's second key",
  V: "Village backup key",
  borrower: "Borrower",
  borrower_r: "Borrower's refund key",
  lender: "Lender",
  arbiter: "Arbiter",
};
const ROLE: Record<string, string> = {
  C: "Council",
  R: "Recovery holder",
  O: "Operator",
  S: "Steward",
  G: "Guardian",
  H: "Heir",
};
const SUFFIX: Record<string, string> = { d: "decay key", r: "estate key" };
/** A key's plain name: `member_r` is the member's refund key, `C2d` council 2's decay key. */
export function keyLabel(name: string): string {
  if (FIXED[name]) return FIXED[name];
  const m = name.match(/^([A-Z])(\d+)([a-z]?)$/);
  if (!m?.[1] || !ROLE[m[1]]) return name;
  return `${ROLE[m[1]]} ${m[2]}${m[3] ? `, ${SUFFIX[m[3]] ?? m[3]}` : ""}`;
}
/** Each key name, or a run like `C1..C5`, in a path's signer note, put in words. */
export function pathSigners(text: string): string {
  return text.replace(
    /\b([A-Za-z][A-Za-z0-9_]*)(?:\.\.([A-Za-z][A-Za-z0-9_]*))?/g,
    (whole, first: string, last?: string) => {
      const a = first.match(/^([A-Z])(\d+)([a-z]?)$/);
      const b = last?.match(/^([A-Z])(\d+)([a-z]?)$/);
      if (a?.[1] && b && ROLE[a[1]]) {
        const kind = a[3] ? ` ${(SUFFIX[a[3]] ?? a[3]).replace(/ key$/, "")}` : "";
        return `${ROLE[a[1]]}${kind} keys ${a[2]} to ${b[2]}`;
      }
      return last ? whole : keyLabel(first);
    },
  );
}

/** A path's timelock note in words: a date for a lock by date, the coin's age for a relative lock. */
export function pathLock(text: string): string {
  const date = text.match(/^after \d+ \((\d{4}-\d{2}-\d{2})[^)]*\)$/);
  if (date) return `after ${date[1]}`;
  const age = text.match(/^older (\d+) blocks \(([^)]*)\)$/);
  if (age)
    return `once the coin has sat ${Number(age[1]).toLocaleString("en-US")} blocks (${age[2]})`;
  return text;
}
