/**
 * The parts of a proposal the portal and the public pages both show: its text, its counts and the
 * chain of rounds it belongs to. Server components; they read nothing themselves.
 */
import Link from "next/link";
import { type ChainRound, type Kind, OUTCOME_SHORT, paragraphs } from "@/lib/consent";
import styles from "./Consent.module.css";
import vote from "./Vote.module.css";

/** A stored text, paragraph by paragraph, set apart as the proposal's own words. */
export function ProposalText({ text }: { text: string }) {
  return (
    <blockquote className={styles.text}>
      {paragraphs(text).map((p) => (
        <p key={p}>{p}</p>
      ))}
    </blockquote>
  );
}

/**
 * A round's counts. While a vote is open only how many have voted shows: its answers are secret
 * until the close, and then only as counts.
 */
export function RoundCounts({
  kind,
  open,
  roll,
  answered,
  consents,
  objections,
  yes,
  no,
}: {
  kind: Kind;
  open: boolean;
  roll: number;
  answered: number;
  consents: number;
  objections: number;
  yes?: number;
  no?: number;
}) {
  const cells: [string, number][] =
    kind === "vote"
      ? open
        ? [
            ["On the roll", roll],
            ["Voted", answered],
          ]
        : [
            ["On the roll", roll],
            ["Yes", yes ?? 0],
            ["No", no ?? 0],
          ]
      : [
          ["On the roll", roll],
          ["Answered", answered],
          ["Consent", consents],
          ["Object", objections],
        ];
  return (
    <dl className={vote.counts} data-counts="">
      {cells.map(([dt, dd]) => (
        <div key={dt}>
          <dt>{dt}</dt>
          <dd>{dd}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The rounds of a chain, oldest first, each linked but the one shown. */
export function Chain({
  rounds,
  here,
  href,
}: {
  rounds: (ChainRound & { id: number })[];
  here: number;
  href: (id: number) => string;
}) {
  if (rounds.length < 2) return null;
  return (
    <ol className={styles.chain} data-chain="">
      {rounds.map((r) => (
        <li key={r.id}>
          {r.id === here ? (
            <strong>Proposal {r.id}, this one</strong>
          ) : (
            <Link href={href(r.id)}>Proposal {r.id}</Link>
          )}
          {r.kind === "vote" ? ", a vote" : ""}: {r.outcome ? OUTCOME_SHORT[r.outcome] : "open"}
        </li>
      ))}
    </ol>
  );
}
