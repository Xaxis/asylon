/**
 * The parts of a proposal the portal and the public pages both show: its text, its counts, the
 * chain of rounds it belongs to and the spends recorded under it. Server components; they read
 * nothing themselves.
 */
import Link from "next/link";
import { type ChainRound, type Kind, OUTCOME_SHORT, paragraphs } from "@/lib/consent";
import { explorerUrl, NETWORK_LABEL, type Network } from "@/lib/spends";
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

const recorded = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

/**
 * The spends recorded under a resolution, oldest first: the spend dossier (research 6.4), for the
 * founding circle's view only. Never on a public page: a public link from a decision to its
 * transaction would mark the treasury's coins.
 */
export function SpendList({
  spends,
}: {
  spends: {
    id: number;
    network: Network;
    txid: string;
    psbt_sha256: string;
    fee_sats: number;
    signers: string[];
    recorded_at: Date;
    recorded_by: string | null;
  }[];
}) {
  if (!spends.length)
    return (
      <p style={{ marginBottom: 0 }} data-spends="0">
        No spend is recorded under it yet.
      </p>
    );
  return (
    <ul className={styles.list} data-spends={spends.length}>
      {spends.map((s) => {
        const url = explorerUrl(s.network, s.txid);
        return (
          <li key={s.id} className={styles.item} data-spend={s.txid}>
            <h3>
              Transaction{" "}
              {url ? (
                <a href={url} className="mono-break" rel="noopener noreferrer">
                  {s.txid}
                </a>
              ) : (
                <span className="mono-break">{s.txid}</span>
              )}
            </h3>
            <p className={styles.meta}>
              {NETWORK_LABEL[s.network]}, recorded {recorded.format(s.recorded_at)} UTC
              {s.recorded_by ? ` by ${s.recorded_by}` : ""}. Fee{" "}
              {s.fee_sats.toLocaleString("en-US")} sats.
            </p>
            <p>Signed by {s.signers.join(", ")}.</p>
            <p className={styles.meta}>
              The PSBT as signed, SHA-256: <span className="mono-break">{s.psbt_sha256}</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
