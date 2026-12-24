import type { Metadata } from "next";
import Link from "next/link";
import { CitedText, Cites } from "@/components/Cites";
import { LandAsked } from "@/components/LandAsked";
import { MoneyPath } from "@/components/MoneyPath";
import { PageHead } from "@/components/PageHead";
import { PortalLink } from "@/components/PortalLink";
import { SettingsNotice } from "@/components/SettingsNotice";
import { SourceList } from "@/components/SourceList";
import { choice, headline } from "@/lib/choice";
import { citedKeys } from "@/lib/cite";
import { longDate, usd } from "@/lib/format";
import { householdSpan, householdTotal, moneyPath, scf } from "@/lib/money";
import { parcelChecklist } from "@/lib/parcel";
import { parcelCandidates } from "@/lib/parcel-candidates";
import { roadmap } from "@/lib/roadmap";
import { CIRCLE } from "@/lib/settings";
import { capitalise, inSentence, listText, numberWord } from "@/lib/text";
import { threats } from "@/lib/threats";
import { villageData } from "@/lib/village";
import { readSettings } from "@/server/settings";

export const metadata: Metadata = {
  title: "The plan on one page",
  description:
    "Where the village would be and why, what it asks of a household, the three risks most likely to stop it, and what has to be decided next.",
};

/** What the risks cite, named once for the sentence and for the page's source list. */
const RISK_SOURCES = {
  people: ["christian2003creating"],
  fairness: ["rubin2019success"],
  wealth: ["fed2026scf"],
  rezoning: ["impo2008ley18308uy"],
};

const times = (a: number, b: number) =>
  `${(a / b).toLocaleString("en-US", { maximumFractionDigits: 1 })} times`;

/**
 * The owner's summary the brief asks for, kept current: every place, figure and step is read from
 * the same data and model as the pages it links to, so it cannot drift from them.
 */
export default async function SummaryPage() {
  const c = choice(await readSettings());
  const [primary, ...backups] = c.regions;
  if (!primary) throw new Error("data/site-choice.json names no primary region");
  const w = primary.writeUp;
  const checklist = parcelChecklist(c);
  const farms = checklist ? parcelCandidates(c, checklist.grown) : null;
  const firstAgainst = w?.against[0];
  const acres = primary.land ? Math.round(primary.land.plant.value).toLocaleString("en-US") : null;
  const hectares = primary.land ? (primary.land.plant.value * 0.40468564).toFixed(1) : null;
  // The Missouri rule's threshold, read from its sourced input rather than typed.
  const moSites = villageData().inputs.septic_site_rule_min_sites_us_mo_ozarks?.value;
  const m = moneyPath();
  const total = householdTotal(m);
  const span = householdSpan(m);
  const median = scf("scf_median_net_worth_usd");
  const phases = roadmap().phases;
  const founding = phases.find((p) => p.id === "1");
  if (!founding) throw new Error("data/roadmap.json has no Phase 1");
  const all = threats();
  const beyond = all.filter((t) => t.defensibility.level === 0 && t.severity >= 4);
  // Every source a pill on this page cites, in the order they appear, for the list that closes it.
  const keys = [
    ...(w
      ? w.why.slice(0, 3).flatMap((x) => x.sources)
      : primary.region.strengths.slice(0, 3).flatMap(citedKeys)),
    ...RISK_SOURCES.people,
    ...RISK_SOURCES.fairness,
    ...(total ? RISK_SOURCES.wealth : []),
    ...RISK_SOURCES.rezoning,
    ...(firstAgainst
      ? firstAgainst.sources
      : primary.region.weaknesses[0]
        ? citedKeys(primary.region.weaknesses[0])
        : []),
    ...(w?.next.flatMap((x) => x.sources) ?? []),
    ...(checklist && farms ? farms.summary.sources : []),
  ];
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
              {headline(primary)}{" "}
              {c.how === "published" ? (
                <>
                  It is the safest of the {c.reachable} regions where a household of US citizens can
                  live and own land and a village is lawful, in the top five on protection under{" "}
                  {primary.topFive} of the {c.variants} ways of weighing it.
                </>
              ) : c.how === "ranking" ? (
                <>
                  The rule picks it under the founder&apos;s weighting: in the top five under{" "}
                  {primary.topFive} of the {c.variants} ways of weighing, varied from that
                  weighting.
                </>
              ) : (
                <>
                  It is{" "}
                  {c.chooser === CIRCLE
                    ? "the founding circle's choice, by its vote"
                    : "the founder's own choice"}
                  , not the rule&apos;s.
                </>
              )}
            </p>
            <SettingsNotice c={c} />
            <ul>
              {w
                ? w.why.slice(0, 3).map((x) => (
                    <li key={x.text}>
                      {x.text}
                      <Cites keys={x.sources} />
                    </li>
                  ))
                : primary.region.strengths.slice(0, 3).map((x) => (
                    <li key={x}>
                      <CitedText text={x} />
                    </li>
                  ))}
            </ul>
            {acres ? (
              <p data-plan-people={c.people}>
                For the planned village of {c.people}, the capacity model puts the land at about{" "}
                {primary.region.country === "US"
                  ? `${acres} acres`
                  : `${hectares} hectares (${acres} acres)`}{" "}
                on a mostly plant diet.
              </p>
            ) : null}
            <SettingsNotice c={c} choice={false} people />
            <p>
              {c.how === "published"
                ? `${capitalise(numberWord(backups.length))} backups, each named for a way the first choice could fail and each in another country, so that they do not fail for the same reasons:`
                : backups.every((b) => b.region.country !== primary.region.country)
                  ? `${capitalise(numberWord(backups.length))} backups, each in another country, so that they do not fail for the same national reasons:`
                  : `${capitalise(numberWord(backups.length))} backups:`}
            </p>
            <ul>
              {backups.map((b) => (
                <li key={b.id}>
                  <strong>
                    {b.region.name}, {b.region.country}.
                  </strong>{" "}
                  {headline(b)}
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
          <LandAsked c={c} />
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
              <Cites keys={RISK_SOURCES.people} /> Among modern communities, what predicted members'
              sense of success was decision-making built to be fair, not how much members gave up.
              <Cites keys={RISK_SOURCES.fairness} /> The plan answers with written admission
              criteria that every blocking objection must name, decisions by consent with a vote
              when consent fails, and a charter adopted before anyone pledges capital.{" "}
              <Link href="/charter">The charter</Link>
            </p>
            <h3>2. The money, and the approvals it waits on</h3>
            <p>
              {total ? (
                <>
                  A founding household in the first homes pays about {usd(total[0])} to{" "}
                  {usd(total[1])} on the model&apos;s central figures
                  {span ? ` (${usd(span[0])} to ${usd(span[1])} across its ranges)` : ""}, before
                  the costs not yet priced: {times(total[0], median)} the whole net worth of the
                  median US family.
                  <Cites keys={RISK_SOURCES.wealth} />{" "}
                </>
              ) : null}
              The founding fund is spent before there is land and can be lost, money can be asked
              only of members on terms a securities lawyer has approved, and no home site can be
              leased or built on until its sewage is approved: in Uruguay from the first group of
              homes, in Missouri from {moSites ? numberWord(moSites) : "a set number of"} home
              sites. In Uruguay a cluster of homes on rural land also needs the land rezoned. Unless
              the land is already marked as potentially transformable, the department must declare
              the change of departmental interest after the law&apos;s full public procedure, and it
              may refuse.
              <Cites keys={RISK_SOURCES.rezoning} /> The plan answers with gates: capital waits in
              an escrow the member can reclaim until title, water, the written rules and a priced
              budget are all in hand. <Link href="/join#money">Each payment, step by step</Link>
            </p>
            <h3>3. What no parcel fixes</h3>
            <p>
              <strong>{primary.region.name}.</strong>{" "}
              {firstAgainst ? (
                <>
                  {firstAgainst.text}
                  <Cites keys={firstAgainst.sources} />
                </>
              ) : primary.region.weaknesses[0] ? (
                <CitedText text={primary.region.weaknesses[0]} />
              ) : null}{" "}
              Of the {all.length} threats studied, {numberWord(beyond.length)} would be a global
              catastrophe or worse that a village cannot change for its members:{" "}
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
            {w?.next.length ? (
              <>
                <p>Then, before an offer on land in {primary.region.name}:</p>
                <ol>
                  {w.next.map((step) => (
                    <li key={step.text}>
                      {step.text}
                      <Cites keys={step.sources} />
                    </li>
                  ))}
                </ol>
                {farms ? (
                  <>
                    <p>Of the farms for sale on {longDate(farms.asOf)}, the two to visit first:</p>
                    <ul>
                      {[farms.target, farms.runnerUp].map((f) => (
                        <li key={f.id}>
                          <Link href={`/location/parcel#farm-${f.id}`}>{f.row.c.name}</Link>
                        </li>
                      ))}
                    </ul>
                    <p>
                      {farms.summary.text}
                      <Cites keys={farms.summary.sources} />{" "}
                      <Link href="/location/parcel#farms">
                        The farms, measured, and what a visit checks
                      </Link>
                    </p>
                  </>
                ) : null}
              </>
            ) : (
              <p>
                What to check before an offer on land in {primary.region.name} comes with its full
                write-up, which is not done yet.
              </p>
            )}
            <p>
              <Link href="/roadmap">The whole roadmap</Link> ·{" "}
              <Link href="/decisions">Every decision, with its strongest alternative</Link>
            </p>
            {/* The page a visitor decides on ends with the way in, not only more reading. */}
            <p className="head-actions">
              <Link className="btn if-out" href="/join">
                Join
              </Link>
              <PortalLink className="btn if-in" href="/members">
                Your next step
              </PortalLink>
            </p>
          </div>
        </div>
      </section>
      <section className="section section-sources" aria-label="Sources">
        <div className="wrap">
          <SourceList keys={keys} />
        </div>
      </section>
    </>
  );
}
