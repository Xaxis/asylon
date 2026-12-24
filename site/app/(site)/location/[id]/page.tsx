import { REACH_FLOORS, type ReachFloors } from "@asylon/model";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CitedText } from "@/components/Cites";
import { PageHead } from "@/components/PageHead";
import { SettingsNotice } from "@/components/SettingsNotice";
import { SourceList } from "@/components/SourceList";
import { TableScroll } from "@/components/TableScroll";
import { choice } from "@/lib/choice";
import { citedKeys } from "@/lib/cite";
import { trails } from "@/lib/crumbs";
import { evidence, regionResearch } from "@/lib/evidence";
import { GROUPS, locatorView, siteData } from "@/lib/location";
import { FLOOR_WORDS } from "@/lib/settings";
import { listText, ordinal } from "@/lib/text";
import { readSettings } from "@/server/settings";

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
  const reachable = data.regions.filter((x) => x.reaches).length;
  const ch = choice(await readSettings());
  const role = ch.regions.find((c) => c.id === r.id)?.role;
  // The research's own role for the region, said apart only when the founder's settings differ.
  const research =
    ch.how === "published"
      ? undefined
      : r.id === ch.published.primary
        ? "The research's choice"
        : ch.published.backups.includes(r.id)
          ? "A backup in the research's choice"
          : undefined;
  const ev = evidence(r);
  const site = regionResearch(r.id);
  const view = locatorView(r);
  const at = view.at[r.id];
  const keys = [
    ...Object.values(ev).flatMap((e) => [...(e?.sources ?? []), ...citedKeys(e?.text ?? "")]),
    ...[...r.strengths, ...r.weaknesses].flatMap(citedKeys),
  ];
  // The legal floors the region falls short of, said with its score and the floor, for the line that
  // says why the published rule does not choose it.
  const short = (Object.keys(REACH_FLOORS) as (keyof ReachFloors)[]).flatMap((k) => {
    const v = r.scores[k];
    if (v !== null && v !== undefined && v >= REACH_FLOORS[k]) return [];
    return [
      v === null || v === undefined
        ? `${FLOOR_WORDS[k]} (not yet scored)`
        : `${FLOOR_WORDS[k]} (${v}, where ${REACH_FLOORS[k]} is needed)`,
    ];
  });
  const axis = (a: "resilience" | "feasibility") =>
    data.criteria.filter((c) => c.axis === a).sort((x, y) => y.weight - x.weight);

  return (
    <>
      <PageHead trail={trails.region(r)} title={r.name} lede={r.why_considered}>
        {role || research ? (
          <>
            <p className="head-tags">
              {role ? (
                <Link className="tag" href="/location#choice">
                  {role === "primary" ? "Chosen" : "Backup"}
                  {ch.how === "pin" ? ` by ${ch.chooser}` : ""}
                </Link>
              ) : null}
              {research ? (
                <Link className="tag quiet" href="/location#choice">
                  {research}
                </Link>
              ) : null}
            </p>
            <SettingsNotice c={ch} />
          </>
        ) : null}
      </PageHead>
      <section className="section">
        <div className="wrap stack" style={{ "--stack": "3rem" } as React.CSSProperties}>
          <div className="region-top">
            {/* Two by two beside the map: auto-fit would leave three tiles and an empty block. */}
            <dl className="facts" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              <div>
                <dt>Overall rank</dt>
                <dd>
                  {r.rank} of {data.regions.length}
                </dd>
                <dd className="facts-note">
                  Protection and practicality together, where a low score on either pulls it down.
                  Not the order the choice goes by
                </dd>
              </div>
              <div>
                <dt>Overall</dt>
                <dd>{r.overall.toFixed(1)}</dd>
                <dd className="facts-note">Out of 10</dd>
              </div>
              <div>
                <dt>Protection</dt>
                <dd>{r.resilience.toFixed(1)}</dd>
                <dd className="facts-note" data-protection-rank={r.protection_rank ?? ""}>
                  {r.reaches && r.protection_rank
                    ? `From the threat model: ${ordinal(r.protection_rank)} of the ${reachable} regions a household of US citizens can reach, the ones the published rule chooses among`
                    : `From the threat model. Not among the regions a household of US citizens can reach: it falls short on ${listText(short)}, so the published rule does not choose it${role === "backup" ? ". The research names it a backup for the ways the primary could fail" : ""}`}
                </dd>
              </div>
              <div>
                <dt>Practicality</dt>
                <dd>{r.feasibility.toFixed(1)}</dd>
                <dd className="facts-note">Getting there, settling, thriving</dd>
              </div>
            </dl>
            {at ? (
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
                    <li key={s}>
                      <CitedText text={s} />
                    </li>
                  ))}
                </ul>
              </div>
              <div className="prose">
                <h2>Against it</h2>
                <ul>
                  {r.weaknesses.map((s) => (
                    <li key={s}>
                      <CitedText text={s} />
                    </li>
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
                            <CitedText text={e?.text ?? ""} keys={e?.sources ?? []} />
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
                Read the full research for {GROUPS[r.group] ?? r.group}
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
