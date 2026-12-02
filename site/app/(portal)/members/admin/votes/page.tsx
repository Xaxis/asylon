import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { trails } from "@/lib/crumbs";
import { siteData } from "@/lib/location";
import {
  bindingWords,
  defaultShortlist,
  METHOD,
  pickWords,
  ROUND_DAYS,
  roundState,
} from "@/lib/vote";
import { requireAdmin } from "@/server/auth/viewer";
import {
  ballotRegions,
  closeDue,
  currentRound,
  proposedRegions,
  type Round,
  rounds,
  turnout,
} from "@/server/vote";
import styles from "../admin.module.css";
import { Fact, Facts } from "../Facts";
import { openRoundAction } from "./actions";
import { RoundForm } from "./RoundForm";

export const metadata: Metadata = { title: "Admin: votes" };
export const dynamic = "force-dynamic";

const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});
/** A date and time as a datetime-local input takes it, in UTC. */
const local = (d: Date) => d.toISOString().slice(0, 16);

/** The round under way: its dates, its ballot and its counts. Never a ballot, never who voted. */
async function Current({ r, names }: { r: Round; names: Record<string, string> }) {
  const t = await turnout(r.id);
  const state = roundState(r, new Date());
  return (
    <div className="stack" data-round={r.id}>
      <h2 id="round">
        Round {r.id}: {state === "upcoming" ? "announced" : state === "open" ? "open" : "closing"}
      </h2>
      <Facts>
        <Fact label="Opens">{when.format(r.opens_at)} UTC</Fact>
        <Fact label="Closes">{when.format(r.closes_at)} UTC</Fact>
        <Fact label="On the roll">{t.roll}</Fact>
        <Fact label="Ballots that count">{t.counted}</Fact>
        <Fact label="Advisory ballots">{t.advisory}</Fact>
        <Fact label="Binds if it closes now">
          {t.counted * 2 > t.roll && t.roll > 0 ? "Yes" : "No"}
        </Fact>
      </Facts>
      <div>
        <p className={styles.rowTitle} style={{ margin: 0 }}>
          On the ballot
        </p>
        <ol style={{ margin: "0.35rem 0 0" }}>
          {r.shortlist.map((id) => (
            <li key={id}>{names[id] ?? id}</li>
          ))}
        </ol>
      </div>
      <p className="muted" style={{ margin: 0 }}>
        Counts only: no page shows you, a steward or anyone else how a member voted, or who has. The
        public page is <Link href={`/location/vote/${r.id}`}>round {r.id}</Link>.
      </p>
    </div>
  );
}

export default async function Votes() {
  await requireAdmin();
  await closeDue("request");
  const data = siteData();
  const { eligible } = ballotRegions();
  const names = Object.fromEntries(data.regions.map((r) => [r.id, r.name]));
  const [current, all, proposed] = await Promise.all([currentRound(), rounds(), proposedRegions()]);
  const past = all.filter((r) => r.closed_at);
  const now = new Date();
  return (
    <>
      <header>
        <Crumbs trail={trails.admin("/members/admin/votes")} />
        <h1>Votes</h1>
        <p className="lede">
          Put where the village goes to the founding circle. Every member at candidate, founding or
          resident when a round opens has one equal ballot; interested members and correspondents
          may cast advisory ballots, counted apart. A round binds only if more than half the roll
          votes, and then its result becomes the choice when it closes, credited to the founding
          circle. You can still change the choice afterwards, with a reason, and the location page
          shows both. {METHOD}
        </p>
      </header>

      {/*
        One panel either way, with the form always in the same place: opening a round turns this
        panel into the round's counts, and the form stays mounted to say so.
      */}
      <section className="panel stack stack-5" aria-labelledby="round">
        {current ? (
          <Current r={current} names={names} />
        ) : (
          <div>
            <h2 id="round">Open a round</h2>
            <p className="muted" style={{ margin: 0 }}>
              The ballot holds only regions that pass the published floors: a vote weighs values and
              never overrules a fact. It starts from the model&apos;s top six, with the next from a
              third country where the six are in two, and any scored place a member proposed. The
              roll is fixed when you open it, and the shortlist and the dates cannot change after.
            </p>
          </div>
        )}
        <RoundForm
          open={!current}
          action={openRoundAction}
          regions={eligible.map((r) => ({
            id: r.id,
            name: r.name,
            country: r.country,
            protection: r.resilience,
            proposed: proposed.includes(r.id),
          }))}
          start={defaultShortlist(eligible, proposed)}
          opens={local(now)}
          closes={local(new Date(now.getTime() + ROUND_DAYS.default * 86_400_000))}
        />
      </section>

      <section className="panel stack" aria-labelledby="past">
        <h2 id="past">Past rounds</h2>
        {past.length ? (
          <ul className={styles.rows}>
            {past.map((r) => (
              <li key={r.id} data-past-round={r.id}>
                <div className={styles.rowMain}>
                  <p className={styles.rowTitle}>
                    <Link href={`/location/vote/${r.id}`}>Round {r.id}</Link>, closed{" "}
                    {r.closed_at ? when.format(r.closed_at) : ""} UTC
                  </p>
                  {r.result ? (
                    <>
                      <p>{pickWords(r.result.pick, names)}</p>
                      <p className="muted">{bindingWords(r.result)}</p>
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ margin: 0 }}>No round has closed yet.</p>
        )}
      </section>
    </>
  );
}
