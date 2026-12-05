import { randomBytes } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { CitedText, Cites } from "@/components/Cites";
import { RankingExplorer } from "@/components/RankingExplorer";
import { SourceList } from "@/components/SourceList";
import styles from "@/components/Vote.module.css";
import { citedKeys } from "@/lib/cite";
import { type SiteRegion, siteData, weightThreats } from "@/lib/location";
import { countryName } from "@/lib/proposals";
import { stageOf } from "@/lib/stages";
import { listText, ordinal } from "@/lib/text";
import {
  bindingWords,
  METHOD,
  NO_BALLOT_STAGES,
  pickWords,
  ranksOf,
  roundState,
  TIE_BREAK,
  VOTER_STAGES,
} from "@/lib/vote";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { env } from "@/server/env";
import { getMember } from "@/server/members";
import { sendNoticesQuietly } from "@/server/notices";
import { closeDue, currentRound, myPart, rounds, turnout } from "@/server/vote";
import { castBallotAction } from "./actions";
import { BallotForm } from "./BallotForm";

export const metadata: Metadata = { title: "Vote" };
export const dynamic = "force-dynamic";

const SOURCE = "schulze2026method";
const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

/** A region's research in brief, for its place on the ballot. */
function Summary({ r }: { r: SiteRegion }) {
  return (
    <>
      <h3>
        <Link href={`/location/${r.id}`}>{r.name}</Link>
      </h3>
      <p className={styles.meta}>
        {countryName(r.country) ?? r.country}. Protection {r.resilience.toFixed(1)}, practicality{" "}
        {r.feasibility.toFixed(1)}, out of 10
        {r.protection_rank
          ? `; ${ordinal(r.protection_rank)} on protection among the regions everyone can reach`
          : ""}
        .
      </p>
      <p>
        <CitedText text={r.why_considered} />
      </p>
      <p className={styles.meta}>For it</p>
      <ul className={styles.points}>
        {r.strengths.slice(0, 3).map((s) => (
          <li key={s}>
            <CitedText text={s} />
          </li>
        ))}
      </ul>
      <p className={styles.meta}>Against it</p>
      <ul className={styles.points}>
        {r.weaknesses.slice(0, 3).map((s) => (
          <li key={s}>
            <CitedText text={s} />
          </li>
        ))}
      </ul>
      <p>
        <Link href={`/location/${r.id}`}>Its full research</Link>
      </p>
    </>
  );
}

export default async function Vote() {
  const viewer = await requireViewer();
  await closeDue("request");
  after(sendNoticesQuietly);
  const [member, current, all] = await Promise.all([
    getMember(viewer.memberId),
    currentRound(),
    rounds(),
  ]);
  const data = siteData();
  const names = Object.fromEntries(data.regions.map((r) => [r.id, r.name]));
  const last = all.find((r) => r.closed_at);
  const intro = (
    <header>
      <p className="label">Vote</p>
      <h1>Where the village goes</h1>
      <p className="lede">
        The founding circle chooses where the village goes, by ranking the regions that pass the
        research&apos;s floors. Facts are not voted on: a vote weighs values and never overrules a
        floor. Every member at candidate, founding or resident when a round opens has one equal
        ballot. {METHOD}
        <Cites keys={[SOURCE]} />
      </p>
    </header>
  );

  if (!current)
    return (
      <>
        {intro}
        <section className="panel stack" aria-labelledby="none">
          <h2 id="none">No round is open</h2>
          <p style={{ margin: 0 }}>
            The founder opens a round with its regions and its dates; you will see its ballot here.
            {last ? (
              <>
                {" "}
                The last, <Link href={`/location/vote/${last.id}`}>round {last.id}</Link>, closed on{" "}
                {last.closed_at ? when.format(last.closed_at) : ""} UTC
                {last.result
                  ? `: ${pickWords(last.result.pick, names)} ${bindingWords(last.result)}`
                  : "."}
              </>
            ) : null}
          </p>
        </section>
        <SourceList keys={[SOURCE]} />
      </>
    );

  const state = roundState(current, new Date());
  const [mine, t, proven] = await Promise.all([
    myPart(viewer.memberId, current.id),
    turnout(current.id),
    pg()<{ address: string }[]>`
      select address from asylon.keys
       where member_id = ${viewer.memberId} and revoked_at is null order by verified_at`,
  ]);
  const regions = current.shortlist
    .map((id) => data.regions.find((r) => r.id === id))
    .filter((r): r is SiteRegion => !!r);
  const ranks = mine.ballot ? ranksOf(mine.ballot.ranking) : {};
  const left = (NO_BALLOT_STAGES as readonly string[]).includes(member.stage);
  const voterStages = listText(
    VOTER_STAGES.map((s) => stageOf(s).label.toLowerCase()),
    "or",
  );
  const keys = [
    SOURCE,
    ...regions.flatMap((r) =>
      [r.why_considered, ...r.strengths.slice(0, 3), ...r.weaknesses.slice(0, 3)].flatMap(
        citedKeys,
      ),
    ),
  ];

  return (
    <>
      {intro}

      <section className="panel stack" aria-labelledby="round" data-round={current.id}>
        <h2 id="round">
          Round {current.id}:{" "}
          {state === "upcoming" ? "opens soon" : state === "open" ? "open" : "being counted"}
        </h2>
        <p style={{ margin: 0 }}>
          {state === "upcoming"
            ? `Ballots open on ${when.format(current.opens_at)} UTC and close on ${when.format(current.closes_at)} UTC.`
            : `Ballots close on ${when.format(current.closes_at)} UTC. You can change yours until then.`}
        </p>
        <dl className={styles.counts} data-turnout="">
          <div>
            <dt>On the roll</dt>
            <dd>{t.roll}</dd>
          </div>
          <div>
            <dt>Ballots that count</dt>
            <dd>{t.counted}</dd>
          </div>
          <div>
            <dt>Advisory ballots</dt>
            <dd>{t.advisory}</dd>
          </div>
        </dl>
        <p className="muted" style={{ margin: 0 }}>
          The result binds only if more than half the roll votes ({Math.floor(t.roll / 2) + 1} of{" "}
          {t.roll}); it then becomes the choice when the round closes, credited to the founding
          circle. Otherwise it is advisory and the page says so. {TIE_BREAK}
        </p>
        <p style={{ margin: 0 }} data-standing="">
          {left
            ? "Members who have left do not vote."
            : mine.onRoll
              ? "You are on this round's roll: your ballot counts, one equal ballot like every other."
              : `You were not at ${voterStages} when this round opened, so your ballot is advisory: it is counted and published apart, and never changes the result.`}
        </p>
        <p className="muted" style={{ margin: 0 }}>
          The portal shows your ballot to no one but you: not the stewards and not the founder. It
          is still kept with your account in the village&apos;s database, which those who run it
          could read: the software keeps it private, not cryptography. The public sees the count and
          a fingerprint of each ballot, which your receipt lets you find. Your receipt can also show
          someone else how you voted, so no one should ask you for it; if anyone presses you, change
          your ballot before the close, since only your last one counts.
        </p>
      </section>

      {mine.ballot ? (
        <section className="panel stack" aria-labelledby="yours" data-my-ballot="">
          <h2 id="yours">Your ballot</h2>
          <ol className={styles.order}>
            {mine.ballot.ranking.map((group) => (
              <li key={group.join()}>
                {listText(group.map((id) => names[id] ?? id))}
                {group.length > 1 ? ", ranked level" : ""}
              </li>
            ))}
          </ol>
          <p className="muted" style={{ margin: 0 }}>
            {current.shortlist.length > mine.ballot.ranking.flat().length
              ? "Regions you left unranked are tied last. "
              : ""}
            Cast {when.format(mine.ballot.cast_at)} UTC
            {mine.ballot.changes
              ? `, changed ${mine.ballot.changes} ${mine.ballot.changes === 1 ? "time" : "times"}, last ${when.format(mine.ballot.changed_at)} UTC`
              : ""}
            . Its <Link href={`/members/receipts/${mine.ballot.ledger_seq}`}>receipt</Link> is with
            your <Link href="/members/receipts">others</Link>.
          </p>
          {mine.ballot.key_address ? (
            <p className="muted" style={{ margin: 0 }} data-signed-with={mine.ballot.key_address}>
              Also signed with your key{" "}
              <span className="mono-break">{mine.ballot.key_address}</span>: the receipt carries the
              text you signed and the signature.
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="stack" aria-labelledby="ballot">
        <h2 id="ballot">The ballot</h2>
        <p className="muted" style={{ margin: 0 }}>
          Rank as many regions as you like, 1 first. Give two the same number to rank them equal;
          leave one blank and it is tied last with the other blanks.
        </p>
        <BallotForm
          action={castBallotAction}
          round={current.id}
          shortlist={current.shortlist}
          keys={proven.map((k) => k.address)}
          origin={env().PUBLIC_ORIGIN}
          salt={randomBytes(32).toString("hex")}
          open={state === "open" && !left}
          cast={!!mine.ballot}
          items={regions.map((r) => ({
            id: r.id,
            name: r.name,
            rank: ranks[r.id] ?? null,
            summary: <Summary r={r} />,
          }))}
        />
      </section>

      <section className="stack stack-5" aria-labelledby="weigh">
        <div>
          <h2 id="weigh">Weigh them your own way</h2>
          <p className="muted" style={{ margin: 0 }}>
            Change the rule, the floors and each criterion&apos;s weight, and see what each rule
            would pick. It runs in your browser and saves nothing: not on this site, not with your
            ballot.
          </p>
        </div>
        <RankingExplorer
          regions={data.regions.map((r) => ({
            id: r.id,
            name: r.name,
            country: r.country,
            scores: r.scores,
          }))}
          criteria={data.criteria.map((c) => ({
            id: c.id,
            label: c.label,
            axis: c.axis,
            weight: c.weight,
          }))}
          threats={weightThreats()}
          published={data.choice}
        />
      </section>

      <SourceList keys={keys} />
    </>
  );
}
