import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/PageHead";
import { SourceList } from "@/components/SourceList";
import { TableScroll } from "@/components/TableScroll";
import { evidence, regionResearch } from "@/lib/evidence";
import { GROUPS, mapViews, siteData } from "@/lib/location";

export const dynamicParams = false;

export function generateStaticParams() {
  return siteData().regions.map((r) => ({ id: r.id }));
}

const find = async (params: Promise<{ id: string }>) => {
  const { id } = await params;
  return siteData().regions.find((r) => r.id === id);
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const r = await find(params);
  return r ? { title: r.name, description: r.why_considered } : {};
}

const CONFIDENCE: Record<string, string> = {
  high: "High: most facts checked against primary sources",
  medium: "Medium: some facts rest on secondary sources or estimates",
  low: "Low: important facts could not be confirmed",
};

export default async function RegionPage({ params }: { params: Promise<{ id: string }> }) {
  const r = await find(params);
  if (!r) notFound();
  const data = siteData();
  const ev = evidence(r);
  const site = regionResearch(r.id);
  const view =
    mapViews().find(
      (v) =>
        v.id === (r.group === "eu" ? "europe" : r.group === "south" ? "world" : "north-america"),
    ) ?? mapViews()[0];
  const at = view?.at[r.id];
  const keys = Object.values(ev).flatMap((e) => e?.sources ?? []);
  const axis = (a: "resilience" | "feasibility") =>
    data.criteria.filter((c) => c.axis === a).sort((x, y) => y.weight - x.weight);

  return (
    <>
      <PageHead
        eyebrow={`Location · ${GROUPS[r.group] ?? r.group}`}
        title={r.name}
        lede={r.why_considered}
      />
      <section className="section">
        <div className="wrap stack" style={{ "--stack": "3rem" } as React.CSSProperties}>
          <div className="region-top">
            <dl className="facts">
              <div>
                <dt>Rank</dt>
                <dd>
                  {r.rank} of {data.regions.length}
                </dd>
                <dd className="facts-note">With the default weights</dd>
              </div>
              <div>
                <dt>Overall</dt>
                <dd>{r.overall.toFixed(1)}</dd>
                <dd className="facts-note">Out of 10</dd>
              </div>
              <div>
                <dt>Protection</dt>
                <dd>{r.resilience.toFixed(1)}</dd>
                <dd className="facts-note">From the threat model</dd>
              </div>
              <div>
                <dt>Practicality</dt>
                <dd>{r.feasibility.toFixed(1)}</dd>
                <dd className="facts-note">Getting there, settling, thriving</dd>
              </div>
            </dl>
            {view && at ? (
              <figure className="plate-frame locator">
                <svg
                  viewBox={`0 0 ${view.width} ${view.height}`}
                  role="img"
                  aria-label={`Where ${r.name} is`}
                >
                  <path className="map-land" d={view.land} />
                  <path className="map-borders" d={view.borders} />
                  <circle cx={at[0]} cy={at[1]} r={18} className="locator-halo" />
                  <circle cx={at[0]} cy={at[1]} r={8} className="map-mark q0" />
                </svg>
              </figure>
            ) : null}
          </div>

          {r.strengths.length || r.weaknesses.length ? (
            <div className="grid grid-2">
              <div className="prose">
                <h2>For it</h2>
                <ul>
                  {r.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="prose">
                <h2>Against it</h2>
                <ul>
                  {r.weaknesses.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          {(["resilience", "feasibility"] as const).map((a) => (
            <div key={a}>
              <h2 style={{ fontSize: "1.6rem" }}>
                {a === "resilience" ? "Protection" : "Practicality"}
              </h2>
              <TableScroll label="Scores table">
                <table className="data evidence-table">
                  <thead>
                    <tr>
                      <th scope="col">Criterion</th>
                      <th scope="col">Score</th>
                      <th scope="col">What it rests on</th>
                    </tr>
                  </thead>
                  <tbody>
                    {axis(a).map((c) => {
                      const e = ev[c.id];
                      const gap = r.filled.includes(c.id);
                      const s = r.scores[c.id];
                      return (
                        <tr key={c.id}>
                          <th scope="row">
                            <Link href={`/location#criterion-${c.id}`}>{c.label}</Link>
                            <span className="muted region-sub">weight {c.weight.toFixed(1)}</span>
                          </th>
                          <td>
                            {s === null || s === undefined ? (
                              <span className="muted">Not scored</span>
                            ) : (
                              <span className="bar">
                                <span className="bar-track" aria-hidden="true">
                                  <span
                                    className="bar-fill"
                                    style={{ width: `${s * 10}%` }}
                                    data-gap={gap ? "" : undefined}
                                  />
                                </span>
                                <span className="bar-num">{s.toFixed(1)}</span>
                              </span>
                            )}
                          </td>
                          <td className="rule">
                            {gap ? (
                              <strong>No data; the median of all regions is used. </strong>
                            ) : null}
                            {e?.text}
                            {e?.sources.length ? (
                              <>
                                {" "}
                                {e.sources.map((k) => (
                                  <a key={k} href={`#ref-${k}`} className="cite">
                                    [{k}]
                                  </a>
                                ))}
                              </>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableScroll>
            </div>
          ))}

          <div className="prose">
            <p>
              Research confidence: {CONFIDENCE[r.confidence ?? ""] ?? "not stated"}.{" "}
              {site?.towns ? <>Towns: {site.towns}. </> : null}
              <Link href={`/research/sites/${r.group}`}>
                Read the full research for {GROUPS[r.group]?.toLowerCase()}
              </Link>{" "}
              · <Link href="/location">All regions</Link>
            </p>
          </div>
          <SourceList keys={keys} />
        </div>
      </section>
    </>
  );
}
