import {
  CRITERION,
  GATE_FACTOR,
  LEGAL_GATES,
  RESILIENCE_FLOOR,
  RESILIENCE_FLOOR_POINTS,
  SEVERITY_STEP,
  SEVERITY_STEP_CHOICES,
  TOP_PLACES,
  topCount,
  UNKNOWN_P_CHOICES,
  VARIANTS,
} from "@asylon/model";
import type { Metadata } from "next";
import Link from "next/link";
import { ChoiceSection, choiceSourceKeys } from "@/components/ChoiceSection";
import { GlobeCanvas } from "@/components/GlobeCanvas";
import { PageHead } from "@/components/PageHead";
import { ProposedPlaces } from "@/components/ProposedPlaces";
import { RankingExplorer } from "@/components/RankingExplorer";
import { SettingsNotice } from "@/components/SettingsNotice";
import { type ExplorerRegion, SiteExplorer } from "@/components/SiteExplorer";
import { SourceList } from "@/components/SourceList";
import { TableScroll } from "@/components/TableScroll";
import { VOTE_SOURCE, VoteSection } from "@/components/VoteSection";
import { type Choice, choice } from "@/lib/choice";
import { VOTE_ANCHOR } from "@/lib/crumbs";
import { GROUPS, globeRegions, mapViews, siteData, weightThreats } from "@/lib/location";
import { SETTING_KEYS, SETTING_LABELS, valueWords } from "@/lib/settings";
import {
  capitalise,
  countOf,
  inSentence,
  listText,
  numberWord,
  ordinal,
  percent,
  timesWord,
} from "@/lib/text";
import { threats } from "@/lib/threats";
import { readSettings } from "@/server/settings";

export const metadata: Metadata = {
  title: "Location",
  description:
    "Where on Earth a village is safest and most practical: every candidate region scored on stated rules, with weights you can change.",
};

/** Criteria named in a sentence, each linked to its row in the tables below. */
function CriteriaList({ ids }: { ids: readonly string[] }) {
  return ids.map((c, i) => (
    <span key={c}>
      {i === 0 ? "" : i === ids.length - 1 ? " and " : ", "}
      <a href={`#criterion-${c}`}>{inSentence(CRITERION[c]?.label ?? c)}</a>
    </span>
  ));
}

export default async function LocationPage() {
  const data = siteData();
  const ch = choice(await readSettings());
  const [first, ...rest] = ch.regions;
  const shown = { primary: first?.id ?? ch.published.primary, backups: rest.map((r) => r.id) };
  const countries = new Set(data.regions.map((r) => r.country)).size;
  const names = new Map(threats().map((t) => [t.id, t.name]));
  const regions: ExplorerRegion[] = data.regions.map((r) => ({
    id: r.id,
    name: r.name,
    country: r.country,
    group: r.group,
    scores: r.scores,
    filled: r.filled.length,
    confidence: r.confidence,
  }));
  const axis = (a: "resilience" | "feasibility") =>
    data.criteria.filter((c) => c.axis === a).sort((x, y) => y.weight - x.weight);
  const maxW = (a: "resilience" | "feasibility") => Math.max(...axis(a).map((c) => c.weight));
  // The rule's own robustness: the regions every household can reach, on protection, under each
  // way of weighing it.
  const steady = data.regions
    .filter((r) => r.reaches)
    .sort(
      (a, b) =>
        topCount(b.protection_variant_ranks) - topCount(a.protection_variant_ranks) ||
        (a.protection_rank ?? 999) - (b.protection_rank ?? 999),
    )
    .slice(0, 12);
  const pv = data.protection_variants;
  // The research's backups that are outside the table, named under it.
  const outside = ch.published.backups
    .map((id) => data.regions.find((r) => r.id === id))
    .filter((r): r is NonNullable<typeof r> => !!r && !r.reaches);
  const chosen = new Set([shown.primary, ...shown.backups]);
  const top = numberWord(TOP_PLACES);
  // The red team's variant that counts local hazards as global ones, and where it puts the West Coast.
  const localAt = data.variants.findIndex(
    (v) => v.id === VARIANTS.find((x) => x.change.localSeverity)?.id,
  );
  const wc = data.regions.find((r) => r.id === "nz-west-coast");
  const wcLocal = wc && localAt >= 0 ? wc.variant_ranks[localAt] : null;
  const westCoast = wc && wcLocal ? { rank: wc.rank, local: wcLocal } : null;

  return (
    <>
      <PageHead
        eyebrow="Location"
        title="Where a village has the best chance"
        lede={`${data.regions.length} regions in ${countries} countries, each scored on ${data.criteria.length} criteria by rules written down in advance. Protection comes from the threat model; practicality asks whether ordinary people can actually get there, settle and thrive. Change the weights and watch the ranking move.`}
        contents={[
          first && { id: "choice", label: "The choice" },
          { id: VOTE_ANCHOR, label: "The circle's vote" },
          { id: "settings", label: "The founder's settings" },
          { id: "robust", label: "How robust it is" },
          { id: "explore", label: "Every region, ranked" },
          { id: "try", label: "Your own weights" },
          { id: "redteam", label: "The red team" },
          { id: "criteria", label: "What is scored" },
          { id: "limits", label: "What it cannot tell you" },
        ]}
        aside={
          <GlobeCanvas
            regions={globeRegions(shown)}
            label={`A globe of the ${data.regions.length} scored regions, each a spike as tall as its overall score; the chosen region and its ${countOf(shown.backups.length, "backup")} are highlighted.`}
          />
        }
      />
      {ch.notices.choice ? (
        <div className="wrap">
          <SettingsNotice c={ch} />
        </div>
      ) : null}
      <ChoiceSection ch={ch} />
      <VoteSection />
      <SettingsSection ch={ch} />

      <section className="section" aria-labelledby="robust">
        <div className="wrap stack" style={{ "--stack": "1.25rem" } as React.CSSProperties}>
          <div className="prose">
            <h2 id="robust">How robust is the order?</h2>
            <p>
              No single set of weights is right. So the{" "}
              {numberWord(data.regions.filter((r) => r.reaches).length)} regions every founding
              household can reach are ranked on protection again with one assumption changed at a
              time: the ones an independent <Link href="/research/site-redteam">red team</Link>{" "}
              found move the order most. The choice takes the region that stays in the top {top}{" "}
              most often, not the one that happens to come first.
              {outside.length
                ? ` ${listText(outside.map((r) => r.name))} ${outside.length === 1 ? "is a backup" : "are backups"}${ch.how === "published" ? "" : " in the research's choice"} not in this table: not every household could live or own land there.`
                : ""}
            </p>
          </div>
          <TableScroll label="Robustness table">
            <table className="data robust-table">
              <caption className="sr-only">
                Protection rank of the {numberWord(steady.length)} steadiest regions every household
                can reach, under each assumption, with how many of the {numberWord(pv.length)}{" "}
                rankings put each in the top {top}.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Region</th>
                  <th scope="col" className="num">
                    Top {top} in
                  </th>
                  {pv.map((v) => (
                    <th key={v.id} scope="col" className="num variant">
                      {v.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {steady.map((r) => (
                  <tr key={r.id} className={chosen.has(r.id) ? "chosen" : undefined}>
                    <th scope="row">
                      <Link href={`/location/${r.id}`}>{r.name}</Link>
                      {r.id === shown.primary ? (
                        <span className="tag">Chosen</span>
                      ) : shown.backups.includes(r.id) ? (
                        <span className="tag quiet">Backup</span>
                      ) : null}
                      {ch.how !== "published" && r.id === ch.published.primary ? (
                        <span className="tag quiet">The research&apos;s choice</span>
                      ) : null}
                    </th>
                    <td className="num">
                      <strong>{topCount(r.protection_variant_ranks)}</strong> of {pv.length}
                    </td>
                    {r.protection_variant_ranks.map((n, i) => (
                      <td
                        key={pv[i]?.id ?? i}
                        className={`num vr${n !== null && n <= TOP_PLACES ? (n === 1 ? " v1" : " v5") : ""}`}
                      >
                        {n ?? "-"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        </div>
      </section>

      <section className="section" aria-labelledby="explore">
        <div className="wrap stack" style={{ "--stack": "1.25rem" } as React.CSSProperties}>
          <div className="prose">
            <h2 id="explore">Every region, ranked</h2>
            <p>
              Every region on a map and in a table, by its overall score: protection and
              practicality counted together. The choice is not simply the top of this table, so the
              chosen region and its backups are marked where they stand;{" "}
              <a href="#choice">the choice</a> says which rule made it. Move the balance between
              protection and practicality, or change how much worse each level of severity counts,
              and the order changes with it.
            </p>
          </div>
          <SiteExplorer
            regions={regions}
            threats={weightThreats()}
            views={mapViews()}
            groups={GROUPS}
            marks={Object.fromEntries([
              [shown.primary, "Chosen" as const],
              ...shown.backups.map((id) => [id, "Backup" as const] as const),
            ])}
          />
        </div>
      </section>
      <ProposedPlaces />

      <section className="section" aria-labelledby="try">
        <div className="wrap stack stack-5">
          <div className="prose">
            <h2 id="try">Try your own weights</h2>
            <p>
              Change the rule, the floors, any assumption or any criterion&apos;s weight, and see
              what each rule would pick and how the top ten moves. It runs in your browser and saves
              nothing: it changes nothing on this site, for you or anyone else.
              {ch.weighted
                ? " It starts from the founder's weighting, which the pages follow now."
                : ""}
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
            initial={ch.settings.values["location.ranking"]}
          />
        </div>
      </section>

      <section className="section" aria-labelledby="redteam">
        <div className="wrap grid grid-2">
          <div className="prose">
            <h2 id="redteam">What the red team changed</h2>
            <p>
              Before anything was chosen, the ranking was handed to an independent{" "}
              <Link href="/research/site-redteam">red team</Link> told to assume it was wrong. It
              was, in ways that mattered:
            </p>
            <ul>
              <li>
                A threat nobody has put a probability on was given 5%, and one of them, mirror life,
                ended up setting a fifth of all the weight. Such threats now carry none unless you
                choose to count them.
              </li>
              <li>
                Legal barriers were averaged away. Residency, land access and whether a village is
                legal now cap practicality instead.
              </li>
              <li>
                Gaps were filled with what were in effect United States values. They now take the
                median across countries.
              </li>
              <li>
                The corridor criterion measured how one map codes roads in each country rather than
                traffic, so it is gone.
              </li>
              <li>
                Tasmanian land was priced from a handful of listings; it now uses sale medians. New
                Zealand&apos;s rule on homes per title has two readings, so it scores 5 until the
                council confirms one.
              </li>
            </ul>
          </div>
          <div className="prose">
            <h2 id="kept">Where we kept our view</h2>
            <p>
              The red team would count an Alpine Fault rupture, or any hazard whose probability is
              already local, as harmfully as a global catastrophe. We keep each threat&apos;s own
              severity: for a village of light, well-built houses set back from the fault, the
              threat model expects the harm to be{" "}
              <Link href="/threats/crustal-fault-earthquake">isolation, not loss of life</Link>.
              {westCoast ? (
                <>
                  {" "}
                  The table above shows what happens if you side with the red team: the West Coast
                  falls from {ordinal(westCoast.rank)} to {ordinal(westCoast.local)}.
                </>
              ) : null}
            </p>
            <p>
              It would also score food in a nuclear winter by national starvation rather than by the
              fall in crop and fish production. We keep production: a village eats what grows around
              it, while national starvation depends on how many people a country has to feed and on
              trade.
            </p>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="criteria">
        <div className="wrap stack" style={{ "--stack": "2rem" } as React.CSSProperties}>
          <div className="prose">
            <h2 id="criteria">What is scored, and how much it counts</h2>
            <p>
              Protection weights come from the threats. Each threat counts by its chance over 25
              years, how far it reaches, and how much location changes what it does to a village,
              and that weight is shared among the criteria it names. Reach is the step that decides
              the most: the severity scale runs from local to regional, national and global, each
              reaching about ten times as many people as the one below, so each counts{" "}
              {timesWord(SEVERITY_STEP)} as much. Set it to {timesWord(SEVERITY_STEP_CHOICES.low)}{" "}
              above and common local hazards weigh more; set it to{" "}
              {timesWord(SEVERITY_STEP_CHOICES.high)} and the worst cases dominate.
            </p>
            <p>
              {RESILIENCE_FLOOR_POINTS} of the 100 points of protection weight are held back for
              what matters every day whatever happens:{" "}
              <CriteriaList ids={Object.keys(RESILIENCE_FLOOR)} />. Practicality weights are our
              judgement, stated here so you can disagree with them.
            </p>
            {data.unweighted.length ? (
              <p>
                {data.unweighted.length} threats have no published probability, so they carry no
                weight here; any number would be invented. The explorer above can count them at{" "}
                {listText(UNKNOWN_P_CHOICES.map(percent), "or")}. They are:{" "}
                {data.unweighted.map((id, i) => (
                  <span key={id}>
                    {i ? ", " : ""}
                    <Link href={`/threats/${id}`}>{names.get(id) ?? id}</Link>
                  </span>
                ))}
                .
              </p>
            ) : null}
          </div>
          {(["resilience", "feasibility"] as const).map((a) => (
            <div key={a}>
              <h3 style={{ fontSize: "1.35rem" }}>
                {a === "resilience" ? "Protection" : "Practicality"}
              </h3>
              <TableScroll>
                <table className="data criteria-table">
                  <thead>
                    <tr>
                      <th scope="col">Criterion</th>
                      <th scope="col">Weight</th>
                      <th scope="col">How it is scored</th>
                      {a === "resilience" ? <th scope="col">Driven most by</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {axis(a).map((c) => (
                      <tr key={c.id} id={`criterion-${c.id}`}>
                        <th scope="row">{c.label}</th>
                        <td>
                          <span className="bar">
                            <span className="bar-track" aria-hidden="true">
                              <span
                                className="bar-fill"
                                style={{ width: `${(c.weight / maxW(a)) * 100}%` }}
                              />
                            </span>
                            <span className="bar-num">{c.weight.toFixed(1)}</span>
                          </span>
                        </td>
                        <td className="rule">{c.rule}</td>
                        {a === "resilience" ? (
                          <td className="drivers">
                            {c.drivers.length
                              ? c.drivers.slice(0, 3).map((d, i) => (
                                  <span key={d.threat}>
                                    {i ? ", " : ""}
                                    <Link href={`/threats/${d.threat}`}>
                                      {names.get(d.threat) ?? d.threat}
                                    </Link>
                                  </span>
                                ))
                              : "Everyday need"}
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
            </div>
          ))}
        </div>
      </section>

      <section className="section" aria-label="How the score is made, and its limits">
        <div className="wrap">
          <div className="grid grid-2">
            <div className="prose">
              <h2 id="method">How the score is made</h2>
              <p>
                Each axis is a weighted average of its criteria, out of 10. The overall score is
                their geometric mean, so a place cannot win on one axis while failing the other.{" "}
                {capitalise(numberWord(LEGAL_GATES.length))} criteria are gates rather than
                averages: <CriteriaList ids={LEGAL_GATES} />. Practicality can be no more than{" "}
                {timesWord(GATE_FACTOR)} the lowest of them, because a village that cannot lawfully
                be built is not a slightly worse village. A criterion the research could not score
                takes the median across countries, each counted once, so a gap neither helps nor
                hurts; each region&apos;s page says which.
              </p>
            </div>
            <div className="prose">
              <h2 id="limits">What it cannot tell you</h2>
              <p>
                A region is not a parcel. Scores describe a valley floor in each region&apos;s
                likely settling area; the parcel decides the rest. Residency and land rules are
                scored for United States citizens; other passports change those two rows. Built{" "}
                {data.built}. The research for each group:{" "}
                {Object.entries(GROUPS).map(([g, label], i) => (
                  <span key={g}>
                    {i ? ", " : ""}
                    <Link href={`/research/sites/${g}`}>{label}</Link>
                  </span>
                ))}
                .
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="section section-sources" aria-label="Sources for the choice">
        <div className="wrap">
          <SourceList
            keys={[...choiceSourceKeys(ch), VOTE_SOURCE]}
            title="Sources for the choice"
          />
        </div>
      </section>
    </>
  );
}

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

/**
 * Every setting of the founder's in force, with its date and reason: the place every notice beside
 * the choice links to. Says plainly when none is, and when the settings could not be read.
 */
function SettingsSection({ ch }: { ch: Choice }) {
  const s = ch.settings;
  const inForce = SETTING_KEYS.filter((k) => s.values[k] !== undefined);
  const research = `the research's own choice, the ${ch.names[ch.published.primary] ?? ch.published.primary}, and the planned village of ${ch.publishedPeople}`;
  return (
    <section className="section" aria-labelledby="settings">
      <div className="wrap">
        <div className="prose">
          <h2 id="settings">The founder&apos;s settings</h2>
          <p>
            The founder may change how the regions are ranked, choose the regions outright, or set
            the size the village is planned for, and a binding round of the{" "}
            <a href={`#${VOTE_ANCHOR}`}>founding circle&apos;s vote</a> chooses the regions as a
            setting of its own. A setting is a choice, not research: wherever one changes what a
            page shows, the page says so beside it, with what the research&apos;s own rule picks.
          </p>
          {!s.held ? (
            <p>The settings could not be read when this page was made, so it shows {research}.</p>
          ) : inForce.length ? (
            <ul>
              {inForce.map((k) => {
                const v = s.versions[k];
                return (
                  <li key={k} data-setting={k}>
                    <strong>{SETTING_LABELS[k]}:</strong> {valueWords(k, s.values[k], ch.names)}
                    {v ? (
                      <>
                        {" "}
                        Set {day.format(new Date(v.setAt))} by {v.setBy}. Why: {v.reason}
                      </>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>None is in force: every page shows {research}.</p>
          )}
        </div>
      </div>
    </section>
  );
}
