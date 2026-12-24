/**
 * "The founding circle's vote", on /location: how the circle chooses where the village goes, the
 * round under way if there is one, every round counted, and the newest binding result beside the
 * choice saved after it by the founder, with the founder's reason. The page is prerendered; this
 * reads the database when it is built and again whenever a round opens or is counted (server/
 * vote.ts revalidates the site). If the database cannot be read, the section says only how it
 * works.
 */
import Link from "next/link";
import { Cites } from "@/components/Cites";
import styles from "@/components/Vote.module.css";
import { VOTE_ANCHOR } from "@/lib/crumbs";
import { siteData } from "@/lib/location";
import { asSentence, type Pin, valueWords } from "@/lib/settings";
import { bindingWords, METHOD, pickWords, roundState, TIE_BREAK } from "@/lib/vote";
import { publicVote } from "@/server/vote";

/** The source the method's sentence cites, for the page's source list. */
export const VOTE_SOURCE = "schulze2026method";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

export async function VoteSection() {
  const data = siteData();
  const names = Object.fromEntries(data.regions.map((r) => [r.id, r.name]));
  const vote = await publicVote();
  const open = vote?.all.find((r) => !r.closed_at);
  const closed = vote?.all.filter((r) => r.closed_at) ?? [];
  const bound = vote?.bound;
  const after = vote?.after;
  const research = valueWords(
    "location.pin",
    { primary: data.choice.primary, backups: data.choice.backups, reason: "" },
    names,
  );
  return (
    <section className="section" aria-labelledby={VOTE_ANCHOR} data-vote-section="">
      <div className="wrap stack stack-5">
        <div className="prose">
          <h2 id={VOTE_ANCHOR}>The founding circle&apos;s vote</h2>
          <p>
            The founding circle chooses where the village goes, by ranking the regions that pass the
            research&apos;s floors: facts are not voted on, and a vote weighs values without ever
            overruling a floor. Every member at candidate, founding or resident when a round opens
            has one equal ballot; other members may cast advisory ballots, counted and shown apart.{" "}
            {METHOD}
            <Cites keys={[VOTE_SOURCE]} /> {TIE_BREAK}
          </p>
          <p>
            A round binds only if more than half the members on its roll vote. Its result then
            becomes the choice when it closes, credited to the founding circle; otherwise it is
            advisory and binds nothing. The founder may still change a choice afterwards, in public
            and with a reason, as the <Link href="/roadmap#phase-1">roadmap</Link> says; this page
            then shows who chose. The site shows no one&apos;s ballot to anyone but its voter,
            though those who run its database could read the ballots kept there. Each ballot cast or
            changed goes on the <Link href="/ledger">public ledger</Link> as a salted fingerprint,
            and each round&apos;s page lists the fingerprints it counted with the full count, so a
            voter can find theirs and anyone can check the arithmetic.
          </p>
          {open ? (
            <p data-open-round={open.id}>
              <Link href={`/location/vote/${open.id}`}>Round {open.id}</Link>{" "}
              {roundState(open, new Date()) === "upcoming"
                ? `opens on ${when.format(open.opens_at)} UTC and closes on ${when.format(open.closes_at)} UTC.`
                : `is open until ${when.format(open.closes_at)} UTC.`}{" "}
              Members vote in the <Link href="/members/vote">members area</Link>.
            </p>
          ) : null}
          {!vote ? <p>The rounds could not be read when this page was made.</p> : null}
          {vote && !closed.length && !open ? <p>No round has been held yet.</p> : null}
        </div>

        {bound?.result ? (
          <div className={styles.sides} data-sides="">
            <article className="card stack" data-circle-result={bound.id}>
              <h3 style={{ margin: 0 }}>
                The circle&apos;s result,{" "}
                <Link href={`/location/vote/${bound.id}`}>round {bound.id}</Link>
              </h3>
              <p style={{ margin: 0 }}>{pickWords(bound.result.pick, names)}</p>
              <p className="muted" style={{ margin: 0 }}>
                {bindingWords(bound.result)} Counted{" "}
                {bound.closed_at ? day.format(bound.closed_at) : ""}.
              </p>
            </article>
            {after ? (
              <article className="card stack" data-founder-choice="">
                <h3 style={{ margin: 0 }}>
                  {after.role === "admin" ? "The founder's choice" : "A steward's choice"}
                </h3>
                <p style={{ margin: 0 }}>
                  {after.value
                    ? valueWords("location.pin", after.value as Pin, names)
                    : `Back to the research's own choice: ${research}`}
                </p>
                <p className="muted" style={{ margin: 0 }}>
                  Set {day.format(after.set_at)}, after the circle&apos;s result, and in force now.
                  Why: {asSentence(after.reason)}
                </p>
              </article>
            ) : (
              <p style={{ margin: 0 }}>The circle&apos;s result is the choice in force.</p>
            )}
          </div>
        ) : null}

        {closed.length ? (
          <div className="prose">
            <h3>Every round counted</h3>
            <ul>
              {closed.map((r) => (
                <li key={r.id} data-past-round={r.id}>
                  <Link href={`/location/vote/${r.id}`}>Round {r.id}</Link>, counted{" "}
                  {r.closed_at ? day.format(r.closed_at) : ""}:{" "}
                  {r.result?.counted.ballots
                    ? `${pickWords(r.result.pick, names)} ${r.result.binding ? "Binding." : "Advisory only."}`
                    : "no ballot counted."}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
