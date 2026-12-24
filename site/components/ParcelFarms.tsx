import type { ParcelCheck, ParcelVerdict } from "@asylon/model";
import Link from "next/link";
import { Cites } from "@/components/Cites";
import { TableScroll } from "@/components/TableScroll";
import type { CandidateRow, Candidates, Measured } from "@/lib/farms";
import { longDate } from "@/lib/format";
import { parcelValue } from "@/lib/parcel-format";
import { inSentence, listText } from "@/lib/text";
import styles from "./ParcelFarms.module.css";

const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const n1 = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const usd = (n: number) => `USD ${n0(n)}`;
/** What MTOP's road network records of the road nearest a farm, in words. */
const SEEN: Record<string, string> = {
  "SE VE CALZADA": "a built road shows on the imagery",
  "SE VE HUELLA": "only a track shows on the imagery",
  "SE VE FAJA Y NO SE VE CALZADA NI HUELLA": "only a cleared strip shows",
  "NO HAY FAJA NI CALZADA NI HUELLA": "no road shows on the ground",
};

/** The same, in a table cell. */
const SEEN_SHORT: Record<string, string> = {
  "SE VE CALZADA": "built",
  "SE VE HUELLA": "a track",
  "SE VE FAJA Y NO SE VE CALZADA NI HUELLA": "a cleared strip",
  "NO HAY FAJA NI CALZADA NI HUELLA": "nothing on the ground",
};

/** Whether a farm's padrón lies on land the department's plan marks potentially transformable. */
const PLANNING: Record<"whole" | "part" | "no", string> = {
  whole:
    "On land the department's plan marks potentially transformable, so the shorter rezoning applies",
  part: "Partly on land the department's plan marks potentially transformable; the rest needs the full rezoning",
  no: "Not on land the department's plan marks potentially transformable, so rezoning takes the full procedure",
};
/** The same, under a table's access cell. */
const PLANNING_SHORT: Record<"whole" | "part" | "no", string> = {
  whole: "marked transformable",
  part: "partly marked transformable",
  no: "not marked transformable",
};

const WORD: Record<ParcelVerdict, string> = {
  meets: "Room enough",
  central: "Room at the central figure",
  short: "Too small",
  unknown: "Not known",
};
/** The same in a table cell, where the column's head names the size. */
const SHORT: Record<ParcelVerdict, string> = {
  meets: "Room",
  central: "Central",
  short: "Too small",
  unknown: "Not known",
};

/** The one word for a farm at a size: too small if the area falls short of any threshold. */
function overall(checks: ParcelCheck[]): ParcelVerdict {
  if (checks.some((k) => k.verdict === "short")) return "short";
  return checks.find((k) => k.need.id === "land")?.verdict ?? "unknown";
}

function Verdict({ checks, compact = false }: { checks: ParcelCheck[]; compact?: boolean }) {
  const v = overall(checks);
  const short = checks.filter((k) => k.verdict === "short").map((k) => inSentence(k.need.label));
  return (
    <span
      className={`tag ${styles.verdict} ${styles[v]}`}
      title={short.length ? `Short of: ${listText(short)}` : WORD[v]}
    >
      {(compact ? SHORT : WORD)[v]}
    </span>
  );
}

function located(m: Measured): string {
  switch (m.location.basis) {
    case "padron-listed":
      return "the padrón the listing gives";
    case "padron-area":
      return "the one padrón with the listing's exact area";
    default:
      return `within ${m.location.radius_km} km of ${m.location.near}`;
  }
}

const exact = (m: Measured) => m.location.radius_km === 0;

function ground(m: Measured): string {
  const e = m.terrain.elevation_m;
  return `${n0(e.min)} to ${n0(e.max)} m; ${n1(m.terrain.facing_pct.north)}% faces north`;
}

/** A name from the national charts, written in capitals there, in ordinary case. */
const proper = (s: string) =>
  s
    .toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
    .replace(/ (De|Del|La|Las|Los|El) /g, (w) => w.toLowerCase());

function water(r: CandidateRow, compact = false): string {
  const m = r.m;
  if (!m.streams) return `Not mapped. The listing: ${claimed(r)}`;
  const s = m.streams;
  const named = s.named.map((x) =>
    x.m === 0 ? `${proper(x.name)} crosses it` : `${proper(x.name)} ${x.m} m off`,
  );
  const length = n1(s.inside_m / 1000);
  const fall = n1(s.fall_m ?? 0);
  const lines = !s.inside_m
    ? "no mapped stream on it"
    : compact
      ? `${length} km of streams, ${fall} m fall`
      : `${length} km of mapped stream lines, ${fall} m of fall along them`;
  return [lines, ...named].join("; ");
}

function soil(m: Measured): string {
  if (!m.coneat) return "Not rated";
  return m.coneat.basis === "padron"
    ? `CONEAT ${m.coneat.index}`
    : `CONEAT ${m.coneat.index} around it`;
}

/** A distance from a farm, or the range it can span when only the place near it is known. */
function km(d: number, m: Measured, unit = " km"): string {
  const r = m.location.radius_km;
  return r === 0 ? `${n0(d)}${unit}` : `${n0(Math.max(0, d - r))} to ${n0(d + r)}${unit}`;
}

function road(m: Measured, compact = false): string {
  if (!exact(m)) return "Not known: the place is known only roughly";
  const paved = !m.paved
    ? "no paved road found"
    : m.paved.km < 0.1
      ? "a paved road passes it"
      : `paved road ${n1(m.paved.km)} km`;
  if (!m.road) return paved;
  const kind = m.road.easement ? "a right of way" : "a public road";
  const at = m.road.m === 0 ? `${kind} reaches it` : `the nearest road is ${n0(m.road.m)} m off`;
  const seen = (compact ? SEEN_SHORT : SEEN)[m.road.seen] ?? "surface not recorded";
  return `${at} (${seen}); ${paved}`;
}

function Summary({ r, planning }: { r: CandidateRow; planning: Candidates["transformable"] }) {
  const { c, m } = r;
  return (
    <dl className={styles.facts}>
      <div>
        <dt>Area</dt>
        <dd>
          {n1(c.area_ha)} ha ({parcelValue("acres", r.acres)})
        </dd>
      </div>
      <div>
        <dt>Asking</dt>
        <dd>{c.price_usd === null ? "Not stated" : usd(c.price_usd)}</dd>
        {r.priceUsdHa !== null && r.vsPlan !== null ? (
          <dd className={styles.note}>
            {usd(r.priceUsdHa)} a hectare, {n1(r.vsPlan)} times the plan&apos;s land price
          </dd>
        ) : null}
      </div>
      <div>
        <dt>Ground</dt>
        <dd>{ground(m)}</dd>
        <dd className={styles.note}>
          Median slope {n1(m.terrain.slope_deg.median)}°, {located(m)}
        </dd>
      </div>
      <div>
        <dt>Water</dt>
        <dd>{water(r)}</dd>
        <dd className={styles.note}>
          {m.wells.wells
            ? `${m.wells.wells} registered ${m.wells.wells === 1 ? "well" : "wells"} within ${m.wells.within_km} km${m.wells.median_m3_h !== null ? `, median permitted flow ${n1(m.wells.median_m3_h)} m³/h` : ""}`
            : `No registered well within ${m.wells.within_km} km`}
          ; nearest flow gauge {m.gauge.name}, {m.gauge.km} km
        </dd>
      </div>
      <div>
        <dt>Soil</dt>
        <dd>{soil(m)}</dd>
      </div>
      <div>
        <dt>Access</dt>
        <dd>{road(m)}</dd>
      </div>
      {m.transformable ? (
        <div>
          <dt>Planning</dt>
          <dd>
            {PLANNING[m.transformable]} ({planning.rule})
            <Cites keys={planning.sources} />
          </dd>
        </div>
      ) : null}
      <div>
        <dt>Distances</dt>
        <dd>
          Minas {km(m.minas_km, m)}; {m.hospital.name ?? "a hospital"} with an emergency department{" "}
          {km(m.hospital.km, m)}
        </dd>
        <dd className={styles.note}>
          Montevideo {km(m.montevideo_km, m)}, Carrasco airport {km(m.carrasco_km, m)}, straight
          lines
          {m.target
            ? `; the nearest likely nuclear target, ${m.target.name}, ${n0(m.target.km)} km`
            : ""}
        </dd>
      </div>
    </dl>
  );
}

function Pick({ label, p, f }: { label: string; p: Candidates["target"]; f: Candidates }) {
  const unknown = p.row.now
    .filter((k) => k.verdict === "unknown")
    .map((k) => inSentence(k.need.label));
  const short = p.row.now.filter((k) => k.verdict === "short").map((k) => inSentence(k.need.label));
  return (
    <article className={`card ${styles.pick}`} aria-labelledby={`farm-${p.id}`}>
      <p className="eyebrow">{label}</p>
      <h3 id={`farm-${p.id}`}>{p.row.c.name}</h3>
      <p className={styles.verdicts}>
        For {f.people}: <Verdict checks={p.row.now} /> To grow to {f.grown}:{" "}
        <Verdict checks={p.row.grown} />
      </p>
      <Summary r={p.row} planning={f.transformable} />
      <h4>Why</h4>
      <ul>
        {p.why.map((x) => (
          <li key={x.text}>
            {x.text}
            <Cites keys={x.sources} />
          </li>
        ))}
      </ul>
      <h4>What it fails or leaves open</h4>
      <ul>
        {short.length ? (
          <li>
            Too small for {listText(short)} at {f.people}.
          </li>
        ) : null}
        {p.gaps.map((x) => (
          <li key={x.text}>
            {x.text}
            <Cites keys={x.sources} />
          </li>
        ))}
        {unknown.length ? (
          <li>Not known from any listing or map: {listText(unknown)}. The visit measures each.</li>
        ) : null}
      </ul>
      {p.row.c.stated.length ? (
        <>
          <h4>What the listing says</h4>
          <ul className={styles.quotes}>
            {p.row.c.stated.map((s) => (
              <li key={s.es}>
                <q lang="es">{s.es}</q> <span className={styles.en}>({s.en})</span>
                <Cites keys={[s.source]} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </article>
  );
}

const byPrice = (a: CandidateRow, b: CandidateRow) =>
  (a.priceUsdHa ?? Number.POSITIVE_INFINITY) - (b.priceUsdHa ?? Number.POSITIVE_INFINITY);

/** What a place-only farm's listing says of its water, in its own words translated. */
function claimed(r: CandidateRow): string {
  const said = r.c.stated
    .filter((x) => x.about === "water")
    .map((x) => inSentence(x.en.replace(/[.\s]+$/, "")));
  return said.length ? `${[...new Set(said)].join("; ")}.` : "None stated.";
}

/** One table of farms: the located ones in full, the place-only ones with what can be said. */
function FarmTable({
  title,
  note,
  rows,
  f,
  onPadron,
}: {
  title: string;
  note: React.ReactNode;
  rows: CandidateRow[];
  f: Candidates;
  onPadron: boolean;
}) {
  if (!rows.length) return null;
  // Every farm, for reading on screen; a printed checklist keeps only the two to visit.
  return (
    <div className="no-print">
      <h4 className={styles.tableHead}>
        {title} ({rows.length})
      </h4>
      <p className="muted">{note}</p>
      <TableScroll label={title}>
        <table className={`data ${styles.table}`}>
          <thead>
            <tr>
              <th scope="col">Farm</th>
              <th scope="col" className="r">
                Area
              </th>
              <th scope="col" className="r">
                Asking a hectare
              </th>
              <th scope="col">For {f.people}</th>
              <th scope="col">For {f.grown}</th>
              <th scope="col">{onPadron ? "Ground" : "Ground around it"}</th>
              <th scope="col">{onPadron ? "Water" : "Water the listing claims"}</th>
              <th scope="col">Soil</th>
              {onPadron ? <th scope="col">Access; planning</th> : null}
              <th scope="col" className="r">
                Minas; hospital, km
              </th>
            </tr>
          </thead>
          <tbody>
            {[...rows].sort(byPrice).map((r) => (
              <tr key={r.c.id} id={`farm-row-${r.c.id}`}>
                <th scope="row">
                  {r.c.name}
                  <span className={styles.where}>{located(r.m)}</span>
                  <Cites keys={r.c.listings.map((l) => l.source)} />
                </th>
                <td className="r" data-label="Area">
                  {n1(r.c.area_ha)} ha
                </td>
                <td className="r" data-label="Asking a hectare">
                  {r.priceUsdHa === null ? "Not stated" : usd(r.priceUsdHa)}
                  {r.vsPlan !== null ? (
                    <span className={styles.where}>{n1(r.vsPlan)} × plan</span>
                  ) : null}
                </td>
                <td className={styles.fit} data-label={`For ${f.people}`}>
                  <Verdict checks={r.now} compact />
                </td>
                <td className={styles.fit} data-label={`For ${f.grown}`}>
                  <Verdict checks={r.grown} compact />
                </td>
                <td data-label={onPadron ? "Ground" : "Ground around it"}>{ground(r.m)}</td>
                <td data-label={onPadron ? "Water" : "Water the listing claims"}>
                  {onPadron ? water(r, true) : claimed(r)}
                </td>
                <td className={styles.fit} data-label="Soil">
                  {soil(r.m)}
                </td>
                {onPadron ? (
                  <td data-label="Access; planning">
                    {road(r.m, true)}
                    <span className={styles.where}>
                      {r.m.transformable ? PLANNING_SHORT[r.m.transformable] : "planning not read"}
                    </span>
                  </td>
                ) : null}
                <td className="r" data-label="Minas; hospital, km">
                  {km(r.m.minas_km, r.m, "")}; {km(r.m.hospital.km, r.m, "")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </div>
  );
}

/** How many farms ask less a hectare than the plan's land price, in words. */
function cheaper(f: Candidates): string {
  const n = f.rows.filter((r) => r.vsPlan !== null && r.vsPlan < 1).length;
  return n === 0 ? "none" : n === f.rows.length ? "all" : `${n}`;
}

/**
 * The farms for sale in the chosen region, measured from public data and set against the parcel
 * thresholds, with the farm to visit first. Every figure comes from data/parcel-candidates.json,
 * its measured file and the model; nothing is typed here.
 */
export function ParcelFarms({
  f,
  labels,
}: {
  f: Candidates;
  /** The checklist's threshold names, by id, so a visit check can point at its row. */
  labels: Record<string, string>;
}) {
  return (
    <div className={styles.farms}>
      <p className="lede">
        {f.search.text} Of {n0(f.counts.gallito + f.counts.infocasas)} listings read,{" "}
        {f.counts.candidates} are distinct farms between {n1(f.band.from)} and {n1(f.band.to)}{" "}
        hectares, the land the plan needs from the first village to {f.grown} people eating more
        meat; {f.counts.copies} more are the same farms listed again.
        <Cites keys={f.search.sources} />
      </p>
      <p className="note">
        Listings change by the week: these were read on {longDate(f.asOf)}, and a farm may since
        have sold, changed its price or gone. Where a listing gives no padrón, the farm is known
        only to lie near a place, and the ground, soil and distances are for the land around it.
        Nothing here has been seen on the ground. How the farms were found and measured, and why
        these two, is in <Link href={f.researchHref}>the parcel research</Link>.
      </p>
      <p className={styles.summary}>
        {f.summary.text}
        <Cites keys={f.summary.sources} />
      </p>
      <div className={styles.picks}>
        <Pick label="Visit first" p={f.target} f={f} />
        <Pick label="Runner up" p={f.runnerUp} f={f} />
      </div>
      <h3>What a visit must check</h3>
      <ul className={styles.visit}>
        {f.visit.map((v) => (
          <li key={v.text}>
            {v.text}
            {v.check && labels[v.check] ? (
              <>
                {" "}
                <a href={`#need-${v.check}`}>How to check: {inSentence(labels[v.check] ?? "")}</a>
              </>
            ) : null}
            <Cites keys={v.sources} />
          </li>
        ))}
      </ul>
      <h3>Every farm measured</h3>
      <p className="muted">
        {f.rows.length} farms of a fitting size, by asking price per hectare. The plan&apos;s land
        price is {usd(f.landUsdHa)} a hectare, at which the {n1(f.planLand.now.ha)} ha it needs for{" "}
        {f.people} cost {usd(f.planLand.now.usd)} and the {n1(f.planLand.grown.ha)} ha for {f.grown}{" "}
        cost {usd(f.planLand.grown.usd)}; {cheaper(f)} of the farms ask less a hectare. A farm is
        too small at a size when its whole area is less than the central figure for any piece of
        ground the plan needs; it has room enough when it holds the high end of the land range.
      </p>
      <FarmTable
        title="Farms whose padrón is known"
        note={
          <>
            Measured on the padrón itself. Planning: {f.transformable.text}
            <Cites keys={f.transformable.sources} />
          </>
        }
        rows={f.rows.filter((r) => exact(r.m))}
        f={f}
        onPadron
      />
      <FarmTable
        title="Farms known only by a place"
        note="The ground and soil are for the country within the radius the listing allows, the distances a range, and the water what the listing says; none of it is the farm itself."
        rows={f.rows.filter((r) => !exact(r.m))}
        f={f}
        onPadron={false}
      />
      {f.setAside.length ? (
        <details className={styles.aside}>
          <summary>Listings set aside, and why ({f.setAside.length})</summary>
          <ul>
            {f.setAside.map((x) => (
              <li key={x.what}>
                <strong>{x.what}.</strong> {x.text}
                <Cites keys={x.sources} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <p className="muted">Ground, streams, roads and services from {listText(f.attribution)}.</p>
    </div>
  );
}
