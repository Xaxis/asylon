import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cites } from "@/components/Cites";
import { PageHead } from "@/components/PageHead";
import { ParcelFarms } from "@/components/ParcelFarms";
import { PrintButton } from "@/components/PrintButton";
import { SettingsNotice } from "@/components/SettingsNotice";
import { SourceList } from "@/components/SourceList";
import { TableScroll } from "@/components/TableScroll";
import { choice } from "@/lib/choice";
import { trails } from "@/lib/crumbs";
import { type ParcelChecklist, type ParcelRow, parcelChecklist } from "@/lib/parcel";
import { parcelCandidates } from "@/lib/parcel-candidates";
import { hydroExamples, parcelNumber, parcelRange, parcelValue } from "@/lib/parcel-format";
import { SITE } from "@/lib/site";
import { inSentence, listText } from "@/lib/text";
import { readSettings } from "@/server/settings";

export const metadata: Metadata = {
  title: "Parcel checklist",
  description:
    "What a parcel must have for the first village: ground for crops, woods, water, a stream's fall and flow, sun and soil for septic, computed from the village plan, with how to check each on a site visit. Printable.",
};

const SELF = "/location/parcel";
const pct = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
const lps = (n: number) => `${n.toLocaleString("en-US")} L/s`;
const MONTH: Record<string, string> = {
  Jan: "January",
  Feb: "February",
  Mar: "March",
  Apr: "April",
  May: "May",
  Jun: "June",
  Jul: "July",
  Aug: "August",
  Sep: "September",
  Oct: "October",
  Nov: "November",
  Dec: "December",
};

/** The sources each table's note cites under it, so the page's source list names them too. */
const NOTE_SOURCES = {
  soils: ["wiki2026ozarks", "nrcs2026sdafarmland"],
  coneat: ["mgap2026coneatuy", "mgap2026coneatservice"],
  flow: ["dinagua2026catalogo", "dinagua2022nivel2019"],
  gauges: ["usgs2026nwis"],
};

/** The notes' sources for the tables this region shows, by the same tests the tables make. */
function noteSources(p: ParcelChecklist): string[] {
  const f = p.facts;
  const land = !!p.rows.find((r) => r.need.id === "land")?.need.value.value;
  const needs = new Set(p.rows.map((r) => r.need.id));
  return [
    ...(needs.has("cropland") && land && f?.soils?.length ? NOTE_SOURCES.soils : []),
    ...(needs.has("cropland") && land && f?.coneat?.length ? NOTE_SOURCES.coneat : []),
    ...(needs.has("stream") && f?.flow_gauges?.length ? NOTE_SOURCES.flow : []),
    ...(needs.has("stream") && f?.gauges?.length ? NOTE_SOURCES.gauges : []),
  ];
}

function Soils({ p, row }: { p: ParcelChecklist; row: ParcelRow }) {
  const soils = p.facts?.soils;
  const land = p.rows.find((r) => r.need.id === "land")?.need.value.value;
  if (!soils?.length || !land) return null;
  return (
    <div className="parcel-facts">
      <p>
        How scarce such ground is in the search counties, from the soil survey. A parcel of{" "}
        {parcelValue("acres", land)} with each county's mix would hold the acres in the last column,
        against the {parcelValue("acres", row.need.value.value)} needed:
      </p>
      <TableScroll label="Farmland in the search counties">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">County</th>
              <th scope="col" className="num">
                Prime farmland
              </th>
              <th scope="col" className="num">
                Of statewide importance
              </th>
              <th scope="col" className="num">
                In a parcel that size
              </th>
            </tr>
          </thead>
          <tbody>
            {soils.map((s) => (
              <tr key={s.area}>
                <th scope="row">{s.name.replace(/, [A-Za-z ]+$/, "")}</th>
                <td className="num">{pct(s.prime_pct)}</td>
                <td className="num">{pct(s.statewide_pct)}</td>
                <td className="num">
                  {parcelValue("acres", ((s.prime_pct + s.statewide_pct) / 100) * land)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <p className="muted">
        The upland soils are rocky and cherty, so look for a parcel with more good ground than its
        county's mix, or benches where beds can be built up. A soil class describes a map unit's
        main soils, not every acre in it.
        <Cites keys={NOTE_SOURCES.soils} />
      </p>
    </div>
  );
}

function Coneat({ p, row }: { p: ParcelChecklist; row: ParcelRow }) {
  const areas = p.facts?.coneat;
  const land = p.rows.find((r) => r.need.id === "land")?.need.value.value;
  if (!areas?.length || !land) return null;
  return (
    <div className="parcel-facts">
      <p>
        How much of the ground is good in the search sections, by CONEAT, the ministry&apos;s
        productivity index, on which 100 is the national mean. A parcel of{" "}
        {parcelValue("acres", land, true)} with each section&apos;s mix would hold the land in the
        last column rated 100 or more, against the{" "}
        {parcelValue("acres", row.need.value.value, true)} needed:
      </p>
      <TableScroll label="CONEAT productivity in the search sections">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Where</th>
              <th scope="col" className="num">
                Mean index
              </th>
              <th scope="col" className="num">
                Rated 100 or more
              </th>
              <th scope="col" className="num">
                Rated under 50
              </th>
              <th scope="col" className="num">
                In a parcel that size
              </th>
            </tr>
          </thead>
          <tbody>
            {areas.map((a) => (
              <tr key={a.area}>
                <th scope="row">{a.name}</th>
                <td className="num">{a.mean_index}</td>
                <td className="num">{pct(a.at_or_above_mean_pct)}</td>
                <td className="num">{pct(a.below_50_pct)}</td>
                <td className="num">
                  {parcelValue("acres", (a.at_or_above_mean_pct / 100) * land, true)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <p className="muted">
        The index rates a padrón&apos;s capacity for beef, mutton and wool, averaged over its soil
        groups, so it marks good ground rather than proving cropland. Shares are of the land in
        rural padrones, weighted by their cadastral area.
        <Cites keys={NOTE_SOURCES.coneat} />
      </p>
    </div>
  );
}

function FlowGauges({ p }: { p: ParcelChecklist }) {
  const gauges = p.facts?.flow_gauges;
  if (!gauges?.length) return null;
  return (
    <div className="parcel-facts">
      <p>The nearest of Dinagua&apos;s gauges that measure flow, to ask Dinagua about:</p>
      <TableScroll label="Dinagua flow gauges near the search places">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Gauge</th>
              <th scope="col">Nearest search place</th>
              <th scope="col" className="num">
                Drains
              </th>
              <th scope="col" className="num">
                Since
              </th>
            </tr>
          </thead>
          <tbody>
            {gauges.map((g) => (
              <tr key={g.station}>
                <th scope="row">
                  {g.name}, {g.river}
                </th>
                <td>
                  {g.near}, {g.km} km
                </td>
                <td className="num">{g.drainage_km2.toLocaleString("en-US")} km²</td>
                <td className="num">{g.from_year}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <p className="muted">
        Their flow records are not in the open data catalogue, which holds only water levels for
        2017 to 2019, so this page shows no flows. A big river&apos;s gauge says little about a
        parcel&apos;s own stream: measure that one at its lowest.
        <Cites keys={NOTE_SOURCES.flow} />
      </p>
    </div>
  );
}

function Gauges({ p, row }: { p: ParcelChecklist; row: ParcelRow }) {
  const gauges = p.facts?.gauges;
  if (!gauges?.length) return null;
  return (
    <div className="parcel-facts">
      <p>
        When to measure: in the gauges' records the creeks run lowest in{" "}
        {[...new Set(gauges.map((g) => MONTH[g.driest_month] ?? g.driest_month))].join(" and ")}.
        Each figure is a month's mean flow; its lowest days run lower still.
      </p>
      <TableScroll label="Creek flow in the driest months">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Gauge</th>
              <th scope="col" className="num">
                Drains
              </th>
              <th scope="col">Driest month, typical year</th>
              <th scope="col">Lowest month on record</th>
            </tr>
          </thead>
          <tbody>
            {gauges.map((g) => {
              const driest = g.months.find((m) => m.month === g.driest_month);
              return (
                <tr key={g.site}>
                  <th scope="row">
                    {g.name.replace(/, MO$/, "")}{" "}
                    <span className="muted">
                      ({g.from_year} to {g.to_year})
                    </span>
                  </th>
                  <td className="num">{g.drainage_km2.toLocaleString("en-US")} km²</td>
                  <td>
                    {g.driest_month}: {driest ? lps(driest.median_lps) : ""}
                  </td>
                  <td>
                    {g.lowest_month.month}: {lps(g.lowest_month.lps)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
      <p className="muted">
        Even the lowest month in each record carried far more than the{" "}
        {parcelValue("L/s", row.need.value.value)} the village needs. What needs measuring is a
        parcel's own spring or branch, and a big creek's flood is the other side of its flow.
        <Cites keys={NOTE_SOURCES.gauges} />
      </p>
    </div>
  );
}

function Need({ p, row }: { p: ParcelChecklist; row: ParcelRow }) {
  const metric = p.region.region.country !== "US";
  const { need, grown } = row;
  const examples = hydroExamples(need);
  return (
    <li className="parcel-need" id={`need-${need.id}`}>
      <span className="box" aria-hidden="true" />
      <div className="parcel-body">
        <h3>{need.label}</h3>
        <dl className="parcel-nums">
          <div>
            <dt>For {p.people}</dt>
            <dd>{parcelValue(need.unit, need.value.value, metric)}</dd>
            {parcelRange(need.unit, need.value, metric) ? (
              <dd className="facts-note">{parcelRange(need.unit, need.value, metric)}</dd>
            ) : null}
          </div>
          {grown ? (
            <div>
              <dt>To grow to {p.grown}</dt>
              <dd>{parcelValue(grown.unit, grown.value.value, metric)}</dd>
              {parcelRange(grown.unit, grown.value, metric) ? (
                <dd className="facts-note">{parcelRange(grown.unit, grown.value, metric)}</dd>
              ) : null}
            </div>
          ) : null}
          <div className="print-only">
            <dt>Found</dt>
            <dd className="blank" />
          </div>
        </dl>
        <p className="checklist-why">{row.why}</p>
        {examples.length ? (
          <p className="checklist-why">
            For example,{" "}
            {examples
              .map((e) => `${parcelNumber("L/s", e.lps)} L/s falling ${e.fall_m} m`)
              .join(", ")
              .replace(/, ([^,]*)$/, " or $1")}
            .
          </p>
        ) : null}
        {need.id === "land" && p.meatLand ? (
          <p className="checklist-why">
            With more meat in the diet, about {parcelValue("acres", p.meatLand.value.value, metric)}
            , the extra as pasture.
          </p>
        ) : null}
        <p>
          <strong>How to check.</strong> {row.how}
          <Cites keys={row.sources} />
        </p>
        {row.writtenFor ? (
          <p className="muted">
            Written for {row.writtenFor}; how to check this here is not written yet.
          </p>
        ) : null}
        {need.id === "cropland" ? <Soils p={p} row={row} /> : null}
        {need.id === "cropland" ? <Coneat p={p} row={row} /> : null}
        {need.id === "stream" ? <Gauges p={p} row={row} /> : null}
        {need.id === "stream" ? <FlowGauges p={p} /> : null}
      </div>
    </li>
  );
}

export default async function ParcelPage() {
  const ch = choice(await readSettings());
  const p = parcelChecklist(ch);
  if (!p) notFound();
  const farms = parcelCandidates(ch, p.grown);
  const r = p.region;
  const w = r.writeUp;
  const keys = [
    ...(w?.parcel.search.flatMap((s) => s.sources) ?? []),
    ...p.rows.flatMap((x) => x.sources),
    ...(p.facts?.sources ?? []),
    ...(w?.parcel.conditions.flatMap((x) => x.sources) ?? []),
    ...(w?.next.flatMap((x) => x.sources) ?? []),
    ...(farms?.sources ?? []),
    ...noteSources(p),
  ];
  return (
    <>
      <PageHead
        trail={trails.parcel}
        title="What a parcel must have"
        lede={`For the first village of ${p.people} in the ${r.region.name}, with room to grow to ${p.grown}. Every number is computed from the village plan, on a mostly plant diet; take it on a site visit and write down what you find.`}
      >
        <SettingsNotice c={ch} people />
        {p.writtenFor ? (
          <p className="note">
            The thresholds are this region&apos;s. The ways to check for{" "}
            {listText(p.rows.filter((x) => x.writtenFor).map((x) => inSentence(x.need.label)))} were
            written for {p.writtenFor}, where the research began, and name its surveys and rules;
            how to check them here is not written yet.
          </p>
        ) : null}
        <p className="head-actions no-print">
          <PrintButton />
          <Link className="btn quiet" href="/location#choice">
            Why this region
          </Link>
        </p>
      </PageHead>
      <section className="section">
        <div className="wrap checklist parcel">
          <section className="checklist-group" aria-labelledby="p-where">
            <h2 id="p-where">
              <span className="checklist-num">1</span> Where to look
            </h2>
            {w ? null : (
              <p className="muted">
                Where to look within the {r.region.name} comes with its full write-up, which is not
                done yet.
              </p>
            )}
            <ul>
              {(w?.parcel.search ?? []).map((s) => (
                <li key={s.name}>
                  <span className="box" aria-hidden="true" />
                  <span>
                    <strong>{s.name.charAt(0).toUpperCase() + s.name.slice(1)}</strong>
                    <span className="checklist-why">
                      {s.why}
                      <Cites keys={s.sources} />
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className="checklist-group" aria-labelledby="p-measure">
            <h2 id="p-measure">
              <span className="checklist-num">2</span> Measure
            </h2>
            <p className="muted">
              The central figure, with its range below it. A parcel with less is not ruled out, but
              the plan then needs another way to fill the gap.{" "}
              <Link href="/village" className="no-print">
                Change the size or diet
              </Link>
            </p>
            <ul className="parcel-needs">
              {p.rows.map((row) => (
                <Need key={row.need.id} p={p} row={row} />
              ))}
            </ul>
          </section>
          {w ? (
            <section className="checklist-group" aria-labelledby="p-site">
              <h2 id="p-site">
                <span className="checklist-num">3</span> The site itself
              </h2>
              <ul>
                {w.parcel.conditions.map((x) => (
                  <li key={x.text}>
                    <span className="box" aria-hidden="true" />
                    <span>
                      {x.text}
                      <Cites keys={x.sources} />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {w?.next.length ? (
            <section className="checklist-group" aria-labelledby="p-offer">
              <h2 id="p-offer">
                <span className="checklist-num">4</span> Before an offer
              </h2>
              <ul>
                {w.next.map((n) => (
                  <li key={n.text}>
                    <span className="box" aria-hidden="true" />
                    <span>
                      {n.text}
                      <Cites keys={n.sources} />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <p className="muted checklist-foot">
            {SITE.name} · {SITE.domain}
            {SELF}
          </p>
        </div>
      </section>
      {farms ? (
        <section className="section" aria-labelledby="farms">
          <div className="wrap">
            <h2 id="farms">Farms for sale, measured</h2>
            <ParcelFarms
              f={farms}
              labels={Object.fromEntries(p.rows.map((x) => [x.need.id, x.need.label]))}
            />
          </div>
        </section>
      ) : null}
      {/* The sources stay on screen; the printed list is for the visit, with its pills to look up. */}
      <section className="section no-print">
        <div className="wrap">
          <SourceList keys={keys} />
        </div>
      </section>
    </>
  );
}
