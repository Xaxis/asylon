import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { TableScroll } from "@/components/TableScroll";
import { type ChartGroup, ThreatChart } from "@/components/ThreatChart";
import { LevelLegend } from "@/components/VillageLevels";
import { fieldAnchor } from "@/lib/crumbs";
import {
  CATEGORY,
  categoryLabel,
  DEFENSIBILITY,
  over25,
  qualifier,
  rangeText,
  SEVERITY,
  threats,
} from "@/lib/threats";

export const metadata: Metadata = {
  title: "Threats",
  description:
    "What could go wrong in the next 25 years, how likely each is, how bad, and what a village can and cannot do about it.",
};

const LOCATION = ["No", "A little", "Somewhat", "Greatly"];

export default function ThreatsPage() {
  const all = threats();
  const cats = [...new Set(all.map((t) => t.category))].sort(
    (a, b) => (CATEGORY[a]?.order ?? 99) - (CATEGORY[b]?.order ?? 99),
  );
  // Most likely first within each field, by the middle of the range on the chart's log axis;
  // threats with no estimate follow, listed but not placed.
  const middle = (lo: number | null, hi: number | null) =>
    lo === null && hi === null
      ? Number.NEGATIVE_INFINITY
      : lo !== null && hi !== null
        ? Math.log10(Math.max(lo, 1e-6)) + Math.log10(Math.max(hi, 1e-6))
        : 2 * Math.log10(Math.max(lo ?? hi ?? 1e-6, 1e-6));
  const groups: ChartGroup[] = cats.map((c) => ({
    id: c,
    label: categoryLabel(c),
    threats: all
      .filter((t) => t.category === c)
      .map((t) => {
        const d = DEFENSIBILITY[t.defensibility.level];
        return {
          id: t.id,
          name: t.name,
          lo: over25(t.likelihood.p_low, t.likelihood.horizon_years),
          hi: over25(t.likelihood.p_high, t.likelihood.horizon_years),
          range: rangeText(t),
          qualifier: qualifier(t),
          severity: t.severity,
          severityLabel: SEVERITY[t.severity] ?? "",
          level: t.defensibility.level,
          levelLabel: d?.short ?? "",
          tag: d?.tag ?? "",
        };
      })
      .sort((a, b) => middle(b.lo, b.hi) - middle(a.lo, a.hi) || b.severity - a.severity),
  }));
  const levels = [3, 2, 1, 0].map((level) => ({
    level,
    label: DEFENSIBILITY[level]?.short ?? "",
    tag: DEFENSIBILITY[level]?.tag ?? "",
    n: all.filter((t) => t.defensibility.level === level).length,
  }));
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
        contents={[
          { id: "chart-h", label: "The chart" },
          { id: "cannot", label: "What a village cannot do" },
          ...cats.map((c) => ({ id: fieldAnchor(c), label: categoryLabel(c) })),
        ]}
      />
      <section className="section" aria-labelledby="chart-h">
        <div className="wrap">
          <figure className="tc-figure">
            <figcaption className="tc-caption">
              <h2 id="chart-h">How likely, and what a village can do</h2>
              <p>
                Each line spans the credible estimates of a threat&apos;s chance in the next 25
                years, with a dot at its middle; each gridline is ten times the last. The colour is
                what a village can do about it. {noEstimate} threats have no estimate anyone can
                defend: they are listed and marked, not placed, because unknown is not the same as
                unlikely. A threat marked <em>most exposed region</em> shows its chance in the
                candidate region most exposed to it, not everywhere: where the village sits changes
                it most. One marked <em>our judgment</em> rests on no published estimate; the range
                is ours, from the evidence its page cites.
              </p>
              <div className="tc-key">
                <span className="label">What a village can do</span>
                <LevelLegend levels={levels} />
              </div>
              <details className="tc-severity" data-severity-key="">
                <summary>What each severity means</summary>
                <dl>
                  {Object.entries(SEVERITY).map(([n, words]) => (
                    <div key={n}>
                      <dt>{n}</dt>
                      <dd>{words}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            </figcaption>
            <ThreatChart groups={groups} />
          </figure>
          <div className="prose tc-after">
            <h2 id="cannot">What a village cannot do</h2>
            <p>
              Some dangers are beyond any place&apos;s reach:{" "}
              {cannot.map((t) => t.name.toLowerCase()).join(" and ")}. If they come, where you live
              will not decide how they end. Asylon prepares for the many dangers a village can
              soften, and says so plainly about the rest.
            </p>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="all-threats">
        <div className="wrap">
          <h2 id="all-threats">Every threat</h2>
          <p className="muted">
            The same data as the chart, as a table. Select a threat for its evidence and sources.
          </p>
          {cats.map((c) => (
            <div key={c} id={fieldAnchor(c)} className="table-group">
              <h3 className="label">{categoryLabel(c)}</h3>
              <TableScroll label={`${categoryLabel(c)} threats`}>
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
                            {qualifier(t) ? (
                              <span className="tc-qual"> ({qualifier(t)})</span>
                            ) : null}
                          </th>
                          <td className="num" data-label="Chance in 25 years">
                            {rangeText(t)}
                          </td>
                          <td className="num" data-label="Severity">
                            {t.severity}
                          </td>
                          <td className="tt-village">
                            <span className={`tag ${DEFENSIBILITY[t.defensibility.level]?.tag}`}>
                              {DEFENSIBILITY[t.defensibility.level]?.short}
                            </span>
                          </td>
                          <td data-label="Location matters">
                            {LOCATION[t.location_sensitivity.level]}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </TableScroll>
            </div>
          ))}
          <p className="muted small-print">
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
