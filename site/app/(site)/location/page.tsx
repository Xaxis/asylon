import { topCount } from "@asylon/model";
import type { Metadata } from "next";
import Link from "next/link";
import { ChoiceSection } from "@/components/ChoiceSection";
import { GlobeCanvas } from "@/components/GlobeCanvas";
import { PageHead } from "@/components/PageHead";
import { type ExplorerRegion, SiteExplorer } from "@/components/SiteExplorer";
import { TableScroll } from "@/components/TableScroll";
import { GROUPS, globeRegions, mapViews, siteData, weightThreats } from "@/lib/location";
import { threats } from "@/lib/threats";

export const metadata: Metadata = {
  title: "Location",
  description:
    "Where on Earth a village is safest and most practical: every candidate region scored on stated rules, with weights you can change.",
};

export default function LocationPage() {
  const data = siteData();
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
  const steady = [...data.regions]
    .sort((a, b) => topCount(b.variant_ranks) - topCount(a.variant_ranks) || a.rank - b.rank)
    .slice(0, 12);
  const chosen = new Set([data.choice.primary, ...data.choice.backups]);

  return (
    <>
      <PageHead
        eyebrow="Location"
        title="Where a village has the best chance"
        lede={`${data.regions.length} regions in ${countries} countries, each scored on ${data.criteria.length} criteria by rules written down in advance. Protection comes from the threat model; practicality asks whether ordinary people can actually get there, settle and thrive. Change the weights and watch the ranking move.`}
        aside={
          <GlobeCanvas
            regions={globeRegions()}
            label={`A globe of the ${data.regions.length} scored regions, each a spike as tall as its overall score; the chosen region and its two backups are highlighted.`}
          />
        }
      />
      <ChoiceSection />
      <section className="section">
        <div className="wrap">
          <SiteExplorer
            regions={regions}
            threats={weightThreats()}
            views={mapViews()}
            groups={GROUPS}
          />
        </div>
      </section>

      <section className="section" aria-labelledby="robust">
        <div className="wrap stack" style={{ "--stack": "1.25rem" } as React.CSSProperties}>
          <div className="prose">
            <h2 id="robust">How robust is the order?</h2>
            <p>
              No single set of weights is right, and the leaders are close. So each region is ranked
              again with one assumption changed at a time: the ones an independent{" "}
              <Link href="/research/site-redteam">red team</Link> found move the order most. The
              choice takes the region that stays in the top five most often, not the one that
              happens to come first.
            </p>
          </div>
          <TableScroll label="Robustness table">
            <table className="data robust-table">
              <caption className="sr-only">
                Rank of the twelve steadiest regions under each assumption, with how many of the{" "}
                {data.variants.length} rankings put each in the top five.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Region</th>
                  <th scope="col" className="num">
                    Top five in
                  </th>
                  {data.variants.map((v) => (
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
                      {r.id === data.choice.primary ? (
                        <span className="tag">Chosen</span>
                      ) : data.choice.backups.includes(r.id) ? (
                        <span className="tag quiet">Backup</span>
                      ) : null}
                    </th>
                    <td className="num">
                      <strong>{topCount(r.variant_ranks)}</strong> of {data.variants.length}
                    </td>
                    {r.variant_ranks.map((n, i) => (
                      <td
                        key={data.variants[i]?.id ?? i}
                        className={`num vr${n !== null && n <= 5 ? (n === 1 ? " v1" : " v5") : ""}`}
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
            <h2>Where we kept our view</h2>
            <p>
              The red team would count an Alpine Fault rupture, or any hazard whose probability is
              already local, as harmfully as a global catastrophe. We keep each threat&apos;s own
              severity: for a village of light, well-built houses set back from the fault, the
              threat model expects the harm to be{" "}
              <Link href="/threats/crustal-fault-earthquake">isolation, not loss of life</Link>. The
              table above shows what happens if you side with the red team: the West Coast falls
              from near the top to about twentieth.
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
              reaching about ten times as many people as the one below, so each counts ten times as
              much. Set it to three times above and common local hazards weigh more; set it to
              thirty and the worst cases dominate.
            </p>
            <p>
              A fifth of the weight is held back for what matters every day whatever happens: water,
              soil and season, energy and the rule of law. Practicality weights are our judgement,
              stated here so you can disagree with them.
            </p>
            {data.unweighted.length ? (
              <p>
                {data.unweighted.length} threats have no published probability, so they carry no
                weight here; any number would be invented. The explorer above can count them at 1%
                or 5%. They are:{" "}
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
              <h2>How the score is made</h2>
              <p>
                Each axis is a weighted average of its criteria, out of 10. The overall score is
                their geometric mean, so a place cannot win on one axis while failing the other.
                Three criteria are gates rather than averages: residency, land open to the founders,
                and whether a village is legal at all. Practicality can be no more than twice the
                lowest of them, because a village that cannot lawfully be built is not a slightly
                worse village. A criterion the research could not score takes the median across
                countries, each counted once, so a gap neither helps nor hurts; each region&apos;s
                page says which.
              </p>
            </div>
            <div className="prose">
              <h2>What it cannot tell you</h2>
              <p>
                A region is not a parcel. Scores describe a valley floor in each region&apos;s
                likely settling area; the parcel decides the rest. Residency and land rules are
                scored for United States citizens; other passports change those two rows. Built{" "}
                {data.built}. The research for each group:{" "}
                {Object.entries(GROUPS).map(([g, label], i) => (
                  <span key={g}>
                    {i ? ", " : ""}
                    <Link href={`/research/sites/${g}`}>{label.toLowerCase()}</Link>
                  </span>
                ))}
                .
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
