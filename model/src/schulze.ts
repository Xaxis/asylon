/**
 * The Schulze method of voting, as Markus Schulze defines it ("The Schulze Method of Voting",
 * arXiv:1804.02973, section 2), with the strength of a link measured by winning votes. The founding
 * circle counts its vote on where the village goes with it (site/server/vote.ts); this file knows
 * nothing of regions or members.
 *
 * A ballot ranks as many candidates as the voter likes, in groups of equal preference. Every
 * candidate it leaves out is ranked below every one it names, and the voter is indifferent between
 * those left out (section 2 of the paper).
 *
 * The count:
 * 1. d[x][y]: how many voters strictly prefer x to y.
 * 2. A link from x to y has the strength (d[x][y], d[y][x]): its support and its opposition. By
 *    winning votes, a link its support wins (support above opposition) is stronger than a tie,
 *    which is stronger than a link its support loses. Between two winning links the one with more
 *    support is stronger, and on equal support the one with less opposition. Between two losing
 *    links the one with less opposition is stronger, and on equal opposition the one with more
 *    support. Ties are all equally strong (the paper's Example 3 in section 2.1).
 * 3. p[x][y]: the strength of the strongest path from x to y, a path being as strong as its weakest
 *    link (Floyd and Warshall's algorithm, section 2.3.1).
 * 4. x beats y when p[x][y] is stronger than p[y][x]. The paper proves this relation transitive, so
 *    it is a strict partial order; the candidates no one beats are the potential winners.
 *
 * The full order: each candidate by how many others it beats, most first. Because the relation is
 * transitive, a candidate that beats another also beats everything that one beats, so this order
 * never puts a candidate below one it beats. Two candidates neither of which beats the other keep
 * the order they were given in, which is the tie break, and `decided` says where that happened.
 */

/** Groups of candidates in order of preference, each group ranked equal. */
export type Ballot = readonly (readonly string[])[];

/** A link's or a path's strength: its support and its opposition. */
export type Strength = readonly [support: number, opposition: number];

export interface Count {
  /** The candidates, in the order that breaks a tie. */
  candidates: string[];
  /** How many ballots were counted. */
  ballots: number;
  /** pairwise[i][j]: voters who strictly prefer candidates[i] to candidates[j]; 0 on the diagonal. */
  pairwise: number[][];
  /** paths[i][j]: the strongest path from candidates[i] to candidates[j]; null on the diagonal. */
  paths: (Strength | null)[][];
  /** The full order, first place first. */
  order: string[];
  /** For each place after the first: whether the count put the one above it ahead (true), or the tie break did (false). */
  decided: boolean[];
  /** The potential winners: the candidates no other beats. More than one is a tie for first. */
  winners: string[];
}

/** A strength as a key that sorts weaker before stronger, by winning votes. */
function key([s, o]: Strength): [number, number, number] {
  if (s > o) return [2, s, -o];
  if (s === o) return [1, 0, 0];
  return [0, -o, s];
}

/** Negative when a is weaker than b, zero when equally strong, positive when stronger. */
export function compareStrength(a: Strength, b: Strength): number {
  const x = key(a);
  const y = key(b);
  for (let i = 0; i < 3; i++) {
    const d = (x[i] as number) - (y[i] as number);
    if (d !== 0) return d;
  }
  return 0;
}

const weaker = (a: Strength, b: Strength): Strength => (compareStrength(a, b) <= 0 ? a : b);

/**
 * The ballot as a rank for each candidate (0 is first); candidates it leaves out share the rank
 * after its last group. Throws on a name that is not a candidate or one named twice.
 */
function ranks(candidates: readonly string[], ballot: Ballot): number[] {
  const at = new Map(candidates.map((c, i) => [c, i]));
  const out = candidates.map(() => ballot.length);
  const seen = new Set<string>();
  ballot.forEach((group, g) => {
    for (const c of group) {
      const i = at.get(c);
      if (i === undefined) throw new Error(`not a candidate: ${c}`);
      if (seen.has(c)) throw new Error(`ranked twice: ${c}`);
      seen.add(c);
      out[i] = g;
    }
  });
  return out;
}

/** d[i][j]: how many ballots rank candidates[i] strictly above candidates[j]. */
export function pairwise(candidates: readonly string[], ballots: readonly Ballot[]): number[][] {
  const n = candidates.length;
  const d = candidates.map(() => new Array<number>(n).fill(0));
  for (const b of ballots) {
    const r = ranks(candidates, b);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if ((r[i] as number) < (r[j] as number)) (d[i] as number[])[j] = (d[i]?.[j] ?? 0) + 1;
  }
  return d;
}

/** p[i][j]: the strongest path from i to j over the links d gives, by winning votes. */
export function strongestPaths(d: readonly (readonly number[])[]): (Strength | null)[][] {
  const n = d.length;
  const p: (Strength | null)[][] = d.map((row, i) =>
    row.map((v, j) => (i === j ? null : ([v, d[j]?.[i] ?? 0] as const))),
  );
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      if (i === k) continue;
      for (let j = 0; j < n; j++) {
        if (j === i || j === k) continue;
        const ik = p[i]?.[k];
        const kj = p[k]?.[j];
        const ij = p[i]?.[j];
        if (!ik || !kj || !ij) continue;
        const via = weaker(ik, kj);
        if (compareStrength(via, ij) > 0) (p[i] as (Strength | null)[])[j] = via;
      }
    }
  return p;
}

/** Whether candidates[i] beats candidates[j]: its strongest path to j is the stronger. */
export function beats(p: readonly (readonly (Strength | null)[])[], i: number, j: number): boolean {
  const ij = p[i]?.[j];
  const ji = p[j]?.[i];
  return !!ij && !!ji && compareStrength(ij, ji) > 0;
}

/**
 * The whole count. `candidates` is also the tie break: where the count leaves two candidates
 * level, the one given first goes first.
 */
export function schulze(candidates: readonly string[], ballots: readonly Ballot[]): Count {
  if (new Set(candidates).size !== candidates.length)
    throw new Error("a candidate is listed twice");
  const d = pairwise(candidates, ballots);
  const p = strongestPaths(d);
  const wins = candidates.map((_, i) => candidates.filter((_, j) => beats(p, i, j)).length);
  const idx = candidates.map((_, i) => i).sort((a, b) => (wins[b] ?? 0) - (wins[a] ?? 0) || a - b);
  return {
    candidates: [...candidates],
    ballots: ballots.length,
    pairwise: d,
    paths: p,
    order: idx.map((i) => candidates[i] as string),
    decided: idx.slice(1).map((i, k) => beats(p, idx[k] as number, i)),
    winners: candidates.filter((_, i) => !candidates.some((__, j) => j !== i && beats(p, j, i))),
  };
}

/**
 * A ballot in its one written form: empty groups dropped and each group sorted, so the same
 * preferences always hash the same. Refuses a name that is not a candidate or one named twice.
 */
export function normalBallot(candidates: readonly string[], ballot: Ballot): string[][] {
  ranks(candidates, ballot);
  return ballot.filter((g) => g.length > 0).map((g) => [...g].sort());
}

/**
 * A ballot from a rank for each candidate (1 is first, equal numbers are ranked equal, gaps do not
 * matter, a candidate with no rank is left out), as a form gives it.
 */
export function ballotFromRanks(
  ranked: Readonly<Record<string, number | null | undefined>>,
): string[][] {
  const byRank = new Map<number, string[]>();
  for (const [c, r] of Object.entries(ranked)) {
    if (r === null || r === undefined) continue;
    if (!Number.isInteger(r) || r < 1) throw new Error(`a rank is a whole number from 1: ${c}`);
    byRank.set(r, [...(byRank.get(r) ?? []), c]);
  }
  return [...byRank.entries()].sort(([a], [b]) => a - b).map(([, g]) => g.sort());
}
