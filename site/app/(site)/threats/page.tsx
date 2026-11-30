import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { TableScroll } from "@/components/TableScroll";
import { type MatrixPoint, ThreatMatrix } from "@/components/ThreatMatrix";
import {
  CATEGORY,
  categoryLabel,
  DEFENSIBILITY,
  over25,
  rangeText,
  SEVERITY,
  threats,
} from "@/lib/threats";

export const metadata: Metadata = {
  title: "Threats",
  description:
    "What could go wrong in the next 25 years, how likely each is, how bad, and what a village can and cannot do about it.",
};

export default function ThreatsPage() {
  const all = threats();
  const points: MatrixPoint[] = all.map((t) => ({
    id: t.id,
    name: t.name,
    category: t.category,
    categoryLabel: categoryLabel(t.category),
    lo: over25(t.likelihood.p_low, t.likelihood.horizon_years),
    hi: over25(t.likelihood.p_high, t.likelihood.horizon_years),
    range: rangeText(t),
    severity: t.severity,
    severityLabel: SEVERITY[t.severity] ?? "",
    def: t.defensibility.level,
    defLabel: DEFENSIBILITY[t.defensibility.level]?.short ?? "",
  }));
  const cats = [...new Set(all.map((t) => t.category))].sort(
    (a, b) => (CATEGORY[a]?.order ?? 99) - (CATEGORY[b]?.order ?? 99),
  );
  const noEstimate = all.filter(
    (t) => t.likelihood.p_low === null && t.likelihood.p_high === null,
  ).length;
  const cannot = all.filter((t) => t.defensibility.level === 0);

  return (
    <>
      <PageHead
        eyebrow="Threat model"
        title="What we are preparing for"
        lede={`${all.length} threats across ${cats.length} fields, each with the best estimate we could source of how likely it is in the next 25 years, how bad it would be, and, honestly, what a village can and cannot do about it.`}
      />
      <section className="section">
        <div className="wrap stack" style={{ "--stack": "1.5rem" } as React.CSSProperties}>
          <ThreatMatrix
            points={points}
            categories={cats.map((c) => ({ id: c, label: categoryLabel(c) }))}
          />
          <div className="grid split" style={{ gap: "2rem" }}>
            <div className="prose">
              <h2>How to read it</h2>
              <p>
                Further right is more likely. The scale is stretched at both ends so that rare
                dangers and likely ones each have room: at the low end each gridline is a hundred
                times the last, and at the high end 90% and 99% sit as far apart as 1% and 10%. A
                line spans the range of credible estimates; the mark sits at its middle. Threats
                whose lowest estimate is 90% or more share a column on the right: for them the
                question is not whether but when. Higher is worse: 3 is a national disaster with
                many deaths, 4 a global catastrophe, 5 existential.
              </p>
              <p>
                {noEstimate} threats have no estimate anyone can defend, so they sit in their own
                column rather than at a guessed position. Unknown is not the same as unlikely.
              </p>
            </div>
            <div className="prose">
              <h2>What a village cannot do</h2>
              <p>
                Some dangers are beyond any place&apos;s reach:{" "}
                {cannot.map((t) => t.name.toLowerCase()).join(" and ")}. If they come, where you
                live will not decide how they end. Asylon prepares for the many dangers a village
                can soften, and says so plainly about the rest.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }} aria-labelledby="all-threats">
        <div className="wrap">
          <h2 id="all-threats">Every threat</h2>
          <p className="muted">
            The same data as the chart, as a table. Select a threat for its evidence and sources.
          </p>
          {cats.map((c) => (
            <div key={c} style={{ marginTop: "2rem" }}>
              <h3 className="label" style={{ fontSize: "0.75rem" }}>
                {categoryLabel(c)}
              </h3>
              <TableScroll label="Threats table">
                <table className="data threat-table">
                  <colgroup>
                    <col className="c-name" />
                    <col className="c-chance" />
                    <col className="c-sev" />
                    <col className="c-def" />
                    <col />
                  </colgroup>
                  <thead>
                    <tr>
                      <th scope="col">Threat</th>
                      <th scope="col">Chance in 25 years</th>
                      <th scope="col">Severity</th>
                      <th scope="col">A village</th>
                      <th scope="col">Location matters</th>
                    </tr>
                  </thead>
                  <tbody>
                    {all
                      .filter((t) => t.category === c)
                      .map((t) => (
                        <tr key={t.id}>
                          <th scope="row">
                            <Link href={`/threats/${t.id}`}>{t.name}</Link>
                          </th>
                          <td className="num">{rangeText(t)}</td>
                          <td className="num">{t.severity}</td>
                          <td>
                            <span className={`tag ${DEFENSIBILITY[t.defensibility.level]?.tag}`}>
                              {DEFENSIBILITY[t.defensibility.level]?.short}
                            </span>
                          </td>
                          <td>
                            {
                              ["No", "A little", "Somewhat", "Greatly"][
                                t.location_sensitivity.level
                              ]
                            }
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </TableScroll>
            </div>
          ))}
          <p className="muted" style={{ marginTop: "2rem", fontSize: "0.9rem" }}>
            Probabilities given over other periods are restated over 25 years assuming a constant
            yearly rate. The research behind each field: <Link href="/research/threats/ai">AI</Link>
            , <Link href="/research/threats/bio">biology</Link>,{" "}
            <Link href="/research/threats/nuclear-grid">nuclear war and the grid</Link>,{" "}
            <Link href="/research/threats/natural-social">natural, climate and social</Link>. Data:{" "}
            <a href="/data/threats.json">threats.json</a>.
          </p>
        </div>
      </section>
    </>
  );
}
