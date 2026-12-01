import type { Metadata } from "next";
import Link from "next/link";
import { Cites } from "@/components/Cites";
import { MoneyPath } from "@/components/MoneyPath";
import { PageHead } from "@/components/PageHead";
import { choice } from "@/lib/choice";
import { usd } from "@/lib/format";
import { householdTotal, moneyPath, scf } from "@/lib/money";
import { roadmap } from "@/lib/roadmap";
import { inSentence, listText, numberWord } from "@/lib/text";
import { threats } from "@/lib/threats";

export const metadata: Metadata = {
  title: "The plan on one page",
  description:
    "Where the village would be and why, what it asks of a household, the three risks most likely to stop it, and what has to be decided next.",
};

const times = (a: number, b: number) =>
  `${(a / b).toLocaleString("en-US", { maximumFractionDigits: 1 })} times`;

/**
 * The owner's summary the brief asks for, kept current: every place, figure and step is read from
 * the same data and model as the pages it links to, so it cannot drift from them.
 */
export default function SummaryPage() {
  const c = choice();
  const [primary, ...backups] = c.regions;
  if (!primary) throw new Error("data/site-choice.json names no primary region");
  const m = moneyPath();
  const total = householdTotal(m);
  const median = scf("scf_median_net_worth_usd");
  const phases = roadmap().phases;
  const founding = phases.find((p) => p.id === "1");
  if (!founding) throw new Error("data/roadmap.json has no Phase 1");
  const all = threats();
  const beyond = all.filter((t) => t.defensibility.level === 0 && t.severity >= 4);
  return (
    <>
      <PageHead
        eyebrow="Summary"
        title="The plan on one page"
        lede="Where the village would be and why, what it asks of a household, the three risks most likely to stop it, and what has to be decided next. Every place, figure and step here is read from the same data and model as the pages it links to."
      />

      <section className="section" aria-labelledby="where">
        <div className="wrap">
          <div className="prose">
            <h2 id="where">Where, and why</h2>
            <p>
              <strong>
                {primary.region.name}, {primary.region.country}.
              </strong>{" "}
              {primary.headline} It is the safest of the {c.reachable} regions where members of any
              nationality can live and own land and a village is lawful, in the top five on
              protection under {primary.topFive} of the {c.variants} ways of weighing it.
            </p>
            <ul>
              {primary.why.slice(0, 3).map((w) => (
                <li key={w.text}>
                  {w.text}
                  <Cites keys={w.sources} />
                </li>
              ))}
            </ul>
            <p>
              Two backups, each named for a way the first choice could fail and each in another
              country, so that they do not fail for the same reasons:
            </p>
            <ul>
              {backups.map((b) => (
                <li key={b.id}>
                  <strong>
                    {b.region.name}, {b.region.country}.
                  </strong>{" "}
                  {b.headline}
                </li>
              ))}
            </ul>
            <p>
              <Link href="/location">The ranking, the weights and the red team</Link>
            </p>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="asks">
        <div className="wrap">
          <div className="prose">
            <h2 id="asks">What it asks of a household</h2>
          </div>
          <MoneyPath variant="summary" href="/join#money" />
        </div>
      </section>

      <section className="section" aria-labelledby="when">
        <div className="wrap">
          <div className="prose">
            <h2 id="when">How long it takes</h2>
            <ul>
              {phases.map((p) => (
                <li key={p.id}>
                  <strong>
                    {p.label}, {inSentence(p.title)}:
                  </strong>{" "}
                  {p.timing}.
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="risks">
        <div className="wrap">
          <div className="prose">
            <h2 id="risks">The three risks most likely to stop it</h2>
            <h3>1. The people</h3>
            <p>
              Most groups that set out to form a community never become one: an experienced founder
              who interviewed dozens of them puts the share that succeed at about one in ten, most
              of the rest ending in conflict.
              <Cites keys={["christian2003creating"]} /> Among modern communities, what predicted
              members' sense of success was decision-making built to be fair, not how much members
              gave up.
              <Cites keys={["rubin2019success"]} /> The plan answers with written admission criteria
              that every blocking objection must name, decisions by consent with a vote when consent
              fails, and a charter adopted before anyone pledges capital.{" "}
              <Link href="/charter">The charter</Link>
            </p>
            <h3>2. The money, and the approvals it waits on</h3>
            <p>
              {total ? (
                <>
                  A founding household in the first homes pays in all about {usd(total[0])} to{" "}
                  {usd(total[1])}, {times(total[0], median)} the whole net worth of the median US
                  family.
                  <Cites keys={["fed2026scf"]} />{" "}
                </>
              ) : null}
              The founding fund is spent before there is land and can be lost, money can be asked
              only of members on terms a securities lawyer has approved, and no home site can be
              leased or built on until its sewage is approved: in Uruguay from the first group of
              homes, in Missouri from the seventh home site. The plan answers with gates: capital
              waits in an escrow the member can reclaim until title, water, the written rules and a
              priced budget are all in hand.{" "}
              <Link href="/join#money">Each payment, step by step</Link>
            </p>
            <h3>3. What no parcel fixes</h3>
            <p>
              <strong>{primary.region.name}.</strong> {primary.against[0]?.text}
              <Cites keys={primary.against[0]?.sources ?? []} /> Of the {all.length} threats
              studied, {numberWord(beyond.length)} would be a global catastrophe or worse that a
              village cannot change for its members:{" "}
              {listText(beyond.map((t) => inSentence(t.name)))}. The plan answers with backups
              abroad, chosen to fail for different reasons, and by saying plainly, threat by threat,
              what a village can defend, can only soften, and cannot touch.{" "}
              <Link href="/threats">The threats</Link>
            </p>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="next">
        <div className="wrap">
          <div className="prose">
            <h2 id="next">What to decide next</h2>
            <p>
              Phase 0 needs no decision from anyone: a household can start this month.{" "}
              <Link href="/roadmap/phase-0">The Phase 0 checklist</Link>. The founding circle's
              first steps, in order:
            </p>
            <ol>
              {founding.checklist.slice(0, 4).map((step) => (
                <li key={step}>{step}.</li>
              ))}
            </ol>
            <p>Then, before an offer on land in {primary.region.name}:</p>
            <ol>
              {primary.next.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p>
              <Link href="/roadmap">The whole roadmap</Link> ·{" "}
              <Link href="/decisions">Every decision, with its strongest alternative</Link>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
