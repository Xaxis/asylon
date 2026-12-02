import { beats, type Strength } from "@asylon/model";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cites } from "@/components/Cites";
import { PageHead } from "@/components/PageHead";
import { SourceList } from "@/components/SourceList";
import { TableScroll } from "@/components/TableScroll";
import styles from "@/components/Vote.module.css";
import { VOTE_SOURCE } from "@/components/VoteSection";
import { trails } from "@/lib/crumbs";
import { siteData } from "@/lib/location";
import {
  bindingWords,
  METHOD,
  pickWarnings,
  pickWords,
  roundState,
  type Tally,
  TIE_BREAK,
  tieWords,
  turnoutWords,
} from "@/lib/vote";
import { closeDue, latestPin, round } from "@/server/vote";

/** Read on every request: a round changes when it opens and once more when it is counted. */
export const dynamic = "force-dynamic";

const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

const number = async (params: Promise<{ round: string }>) => {
  const { round: s } = await params;
  return /^[1-9]\d{0,6}$/.test(s) ? Number(s) : null;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ round: string }>;
}): Promise<Metadata> {
  const n = await number(params);
  return n
    ? {
        title: `The founding circle's vote, round ${n}`,
        description: `Round ${n} of the founding circle's vote on where the village goes: the ballot, the count by the Schulze method, and whether it binds.`,
      }
    : {};
}

/**
 * One of the two matrices: a row a region, a column a region, the row's number over the column.
 * Head to head: voters who rank the row's region above the column's. Strongest path: the support of
 * the strongest chain of head to head wins from the row's region to the column's, with what stood
 * against its weakest link under it; bold where the row's region beats the column's.
 */
function Matrix({
  label,
  candidates,
  names,
  cell,
}: {
  label: string;
  candidates: string[];
  names: Record<string, string>;
  cell: (i: number, j: number) => React.ReactNode;
}) {
  return (
    <TableScroll label={label}>
      <table className={`data ${styles.matrix}`}>
        <thead>
          <tr>
            <th scope="col">Over</th>
            {candidates.map((id, j) => (
              <th key={id} scope="col" title={names[id] ?? id}>
                {j + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {candidates.map((id, i) => (
            <tr key={id}>
              <th scope="row">
                {i + 1}. {names[id] ?? id}
              </th>
              {candidates.map((_, j) => cell(i, j))}
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

/** A count's order, its two matrices and its ballots' leaves. */
function Count({
  t,
  candidates,
  names,
  side,
}: {
  t: Tally;
  candidates: string[];
  names: Record<string, string>;
  side: "counted" | "advisory";
}) {
  const name = (id: string) => names[id] ?? id;
  const ties = t.decided.flatMap((d, i) => (d ? [] : [i]));
  const paths = t.paths as (Strength | null)[][];
  return (
    <div className="stack stack-5" data-count={side}>
      <div className="prose">
        <h3>The order</h3>
        <ol className={styles.order}>
          {t.order.map((id, i) => (
            <li key={id}>
              <Link href={`/location/${id}`}>{name(id)}</Link>
              {i > 0 && ties.includes(i - 1) ? ", level with the one above in the count" : ""}
            </li>
          ))}
        </ol>
      </div>
      <div className="stack">
        <h3 style={{ margin: 0 }}>Head to head</h3>
        <p className="muted" style={{ margin: 0 }}>
          How many ballots rank the row&apos;s region above the column&apos;s. Columns are numbered
          as the rows are, in the research&apos;s order.
        </p>
        <Matrix
          label={`Head to head, ${side}`}
          candidates={candidates}
          names={names}
          cell={(i, j) => (
            <td
              key={candidates[j]}
              className={
                i === j
                  ? styles.self
                  : (t.pairwise[i]?.[j] ?? 0) > (t.pairwise[j]?.[i] ?? 0)
                    ? styles.wins
                    : undefined
              }
            >
              {i === j ? "" : t.pairwise[i]?.[j]}
            </td>
          )}
        />
      </div>
      <div className="stack">
        <h3 style={{ margin: 0 }}>Strongest paths</h3>
        <p className="muted" style={{ margin: 0 }}>
          The strength of the strongest chain of head to head wins from the row&apos;s region to the
          column&apos;s: the support of its weakest link, with the ballots against that link under
          it. A region is ahead of another when its strongest path to it is the stronger of the two;
          those cells are bold.
        </p>
        <Matrix
          label={`Strongest paths, ${side}`}
          candidates={candidates}
          names={names}
          cell={(i, j) => {
            const p = paths[i]?.[j];
            return (
              <td
                key={candidates[j]}
                className={i === j ? styles.self : beats(paths, i, j) ? styles.wins : undefined}
              >
                {p ? (
                  <>
                    {p[0]}
                    <span className={styles.against}>against {p[1]}</span>
                  </>
                ) : i === j ? (
                  ""
                ) : (
                  "none"
                )}
              </td>
            );
          }}
        />
      </div>
      <div className="stack">
        <h3 style={{ margin: 0 }}>
          The {t.leaves.length} {t.leaves.length === 1 ? "ballot" : "ballots"}{" "}
          {side === "counted" ? "counted" : "counted apart"}, by ledger leaf
        </h3>
        {t.leaves.length ? (
          <ol className={styles.leaves}>
            {t.leaves.map((l) => (
              <li key={l}>
                <code>{l}</code>
              </li>
            ))}
          </ol>
        ) : (
          <p style={{ margin: 0 }}>None.</p>
        )}
      </div>
    </div>
  );
}

export default async function RoundPage({ params }: { params: Promise<{ round: string }> }) {
  const n = await number(params);
  if (!n) notFound();
  await closeDue("request");
  const r = await round(n);
  if (!r) notFound();
  const data = siteData();
  const names = Object.fromEntries(data.regions.map((x) => [x.id, x.name]));
  const state = roundState(r, new Date());
  const res = r.result;
  const pin = res?.binding && r.pin_version ? await latestPin() : null;
  const changed = pin && r.pin_version && pin.id > r.pin_version ? pin : null;
  const warnings = res ? pickWarnings(res.pick, data.regions) : [];
  const ties = res?.counted.ballots ? tieWords(res.counted, names) : [];
  return (
    <>
      <PageHead
        trail={trails.voteRound(n)}
        title={`Round ${n}`}
        lede={
          <>
            Round {n} of the founding circle&apos;s vote on where the village goes. {METHOD}
            <Cites keys={[VOTE_SOURCE]} />
          </>
        }
      />
      <section className="section">
        <div className="wrap stack stack-7">
          <div className="prose" data-round-state={state}>
            <p>
              {state === "closed" && r.closed_at
                ? `Open from ${when.format(r.opens_at)} to ${when.format(r.closes_at)} UTC; counted ${when.format(r.closed_at)} UTC.`
                : state === "upcoming"
                  ? `Opens on ${when.format(r.opens_at)} UTC and closes on ${when.format(r.closes_at)} UTC. The count is published here when it closes.`
                  : `Open until ${when.format(r.closes_at)} UTC. The count is published here when it closes.`}
            </p>
            <h2>On the ballot</h2>
            <p>
              {r.shortlist.length} regions, each passing the research&apos;s floors, in the
              research&apos;s order, which breaks a tie:
            </p>
            <ol>
              {r.shortlist.map((id) => (
                <li key={id}>
                  <Link href={`/location/${id}`}>{names[id] ?? id}</Link>
                </li>
              ))}
            </ol>
          </div>

          {res ? (
            <>
              <div className="prose" data-result="">
                <h2>The result</h2>
                <p data-binding={res.binding ? "yes" : "no"}>
                  <strong>{bindingWords(res)}</strong>
                </p>
                {res.counted.ballots ? (
                  <>
                    <p>
                      {pickWords(res.pick, names)}{" "}
                      {res.binding && r.pin_version
                        ? `This became the choice when the round closed, credited to the founding circle.`
                        : ""}
                    </p>
                    {warnings.map((w) => (
                      <p key={w} className="note" data-warning="">
                        {w}
                      </p>
                    ))}
                    {ties.length ? (
                      <>
                        <p>{TIE_BREAK}</p>
                        <ul data-ties="">
                          {ties.map((t) => (
                            <li key={t}>{t}</li>
                          ))}
                        </ul>
                      </>
                    ) : null}
                    {changed ? (
                      <p data-changed-after="">
                        {changed.role === "admin" ? "The founder" : "A steward"} changed the choice
                        afterwards; the <Link href="/location#vote">location page</Link> shows both,
                        with the reason.
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p>No member on the roll cast a ballot, so there is no result.</p>
                )}
                {res.advisory.ballots ? (
                  <p>
                    {res.advisory.ballots} advisory{" "}
                    {res.advisory.ballots === 1 ? "ballot" : "ballots"} from members not on the roll
                    {res.advisory.ballots === 1 ? " was" : " were"} counted apart, below. They
                    change nothing above.
                  </p>
                ) : null}
              </div>

              {res.counted.ballots ? (
                <section className="stack stack-5" aria-labelledby="counted">
                  <h2 id="counted" style={{ margin: 0 }}>
                    The count: {turnoutWords(res.turnout, res.roll)}
                  </h2>
                  <Count t={res.counted} candidates={res.candidates} names={names} side="counted" />
                </section>
              ) : null}

              {res.advisory.ballots ? (
                <section className="stack stack-5" aria-labelledby="advisory">
                  <h2 id="advisory" style={{ margin: 0 }}>
                    Advisory ballots, counted apart
                  </h2>
                  <Count
                    t={res.advisory}
                    candidates={res.candidates}
                    names={names}
                    side="advisory"
                  />
                </section>
              ) : null}

              <div className="prose">
                <h2>How to check it</h2>
                <p>
                  Every ballot went on the <Link href="/ledger">public ledger</Link> when it was
                  cast or changed, as SHA-256 of the ballot with a random salt, and with no name in
                  the public record. The salt is kept with the ballot and handed to its voter in
                  their receipt. A voter&apos;s receipt holds their ballot, its salt and its leaf:
                  the leaf is in the list above if the ballot was counted. Anyone can work the
                  strongest paths and the order out again from the head to head numbers, and a voter
                  who shows their ballot and salt lets anyone check that it was counted as cast. The
                  ledger is sealed daily with a timestamp on Bitcoin, so no ballot entry can be
                  added or changed after its seal without it showing.
                </p>
              </div>
            </>
          ) : null}
          <SourceList keys={[VOTE_SOURCE]} />
        </div>
      </section>
    </>
  );
}
