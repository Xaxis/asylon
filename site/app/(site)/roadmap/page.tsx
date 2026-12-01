import { plan } from "@asylon/model";
import type { Metadata } from "next";
import Link from "next/link";
import { Cites } from "@/components/Cites";
import { MoneyPath } from "@/components/MoneyPath";
import { PageHead } from "@/components/PageHead";
import { SourceList } from "@/components/SourceList";
import { contracts } from "@/lib/agreements";
import { usd } from "@/lib/format";
import { siteData } from "@/lib/location";
import { moneyPath } from "@/lib/money";
import { readJson } from "@/lib/repo";
import { roadmap } from "@/lib/roadmap";
import { villageData } from "@/lib/village";
import styles from "./roadmap.module.css";

export const metadata: Metadata = {
  title: "Roadmap",
  description:
    "From one household today to a village of up to 100: four phases, each with its goal, its checklist and the gate it must pass before the next begins.",
};

const W = 960;
const LEFT = 150;
const ROW = 46;

type Totals = ReturnType<typeof plan>["totals"];

/** A phase's village at its size: the whole build so far, per person, and the yearly running cost. */
function PhaseCost({
  people,
  full,
  where,
  totals,
}: {
  people: number;
  full?: number;
  where: string;
  totals: (n: number) => Totals | null;
}) {
  const t = totals(people);
  const grown = full ? totals(full) : null;
  if (!t) return null;
  return (
    <div className="phase-cost">
      <dl>
        <div>
          <dt>To build, for {people}</dt>
          <dd>{usd(t.capex.value)}</dd>
          <dd className="facts-note">
            {usd(t.capex.low)} to {usd(t.capex.high)}
          </dd>
        </div>
        <div>
          <dt>Per person</dt>
          <dd>{usd(t.capex_per_person.value)}</dd>
        </div>
        <div>
          <dt>To run, a year</dt>
          <dd>{usd(t.opex_year.value)}</dd>
        </div>
      </dl>
      <p className="muted">
        The whole village at this size, including what earlier phases built, in the {where} on a
        mostly plant diet.
        {grown && full
          ? ` Growing to ${full} takes it to ${usd(grown.capex.value)} (${usd(grown.capex.low)} to ${usd(grown.capex.high)}).`
          : ""}{" "}
        <Link href="/village">Change the size, diet or region</Link>.
      </p>
    </div>
  );
}

/** The Federal Reserve's medians for US families (data/inputs/economy.json, `scf_*`). */
const scf = (id: string): number => {
  const e = readJson<{ id: string; value: number }[]>("data/inputs/economy.json").find(
    (x) => x.id === id,
  );
  if (typeof e?.value !== "number") throw new Error(`economy.json has no ${id}`);
  return e.value;
};
const times = (a: number, b: number) =>
  `${(a / b).toLocaleString("en-US", { maximumFractionDigits: 1 })} times`;

/**
 * What a founding household in the first homes pays in all, from the money path (its part of the
 * founding fund and the land, and its share of the build), set beside what US families hold. The
 * circle's size moves the first two, so the total is a range: most founders give the lower end.
 */
function Afford() {
  const m = moneyPath();
  const parts = (["founding_fund", "land", "build_first"] as const).map((id) => m.figures[id]);
  if (parts.some((f) => !f)) return null;
  const lo = parts.reduce((a, f) => a + (f?.most.value ?? 0), 0);
  const hi = parts.reduce((a, f) => a + (f?.fewest.value ?? 0), 0);
  const all = scf("scf_median_net_worth_usd");
  const owner = scf("scf_median_net_worth_owner_usd");
  const equity = scf("scf_median_owner_net_housing_usd");
  const renter = scf("scf_median_net_worth_renter_usd");
  return (
    <div className="prose">
      <h2 id="afford">What it asks of a household</h2>
      <p>
        A founding household that lives in the first homes pays in all about {usd(lo)} to {usd(hi)}:
        its part of the founding fund and the land, and its share of building homes and shared
        systems for the first {m.first.people} people in the {m.region}. Even the lower figure is{" "}
        {times(lo, all)} the whole net worth of the median US family, {usd(all)}.
        <Cites keys={["fed2026scf"]} />
      </p>
      <p>
        The median family that owns its home is worth {usd(owner)}, and {usd(equity)} of that is the
        home itself.{" "}
        {lo > equity
          ? `Selling it would cover at most about ${Math.round((equity / lo) * 100)} percent of that, so a typical owner would also need savings or a loan.`
          : "Selling it would cover the share."}{" "}
        The median renting family is worth {usd(renter)}, so most renters could not buy in from
        savings at all. That is why Phase 2 opens a way in without capital: rent first, then buy in,
        with build hours credited at a published rate.
        <Cites keys={["fed2026scf"]} />
      </p>
      <p className="muted">
        How much of the share a household pays at once and how much the cooperative borrows is set
        by the financing plan in Phase 1. <Link href="#money">Each payment, step by step</Link> ·{" "}
        <Link href="/village">Where the money goes</Link>.
      </p>
    </div>
  );
}

export default function RoadmapPage() {
  const r = roadmap();
  const money = contracts();
  // The chart runs to the end of the longest case, with a tick every year, or every other year
  // once there are too many to label.
  const YEARS = Math.ceil(r.span / 12);
  const every = YEARS > 12 ? 2 : 1;
  const ticks = [...Array(Math.ceil(YEARS / every) + 1).keys()].map((i) => i * every);
  const last = ticks.at(-1) ?? 0;
  const x = (month: number) => LEFT + (Math.min(month, last * 12) / (last * 12)) * (W - LEFT - 16);
  const H = 34 + r.phases.length * ROW;
  const keys = r.phases.flatMap((p) => p.gates.flatMap((g) => g.sources));
  // What each phase's village costs in the chosen region, from the capacity model.
  const v = villageData();
  const site = siteData();
  const where = site.regions.find((g) => g.id === site.choice.primary);
  const climate = v.climates[site.choice.primary];
  const totals = (people: number) =>
    climate ? plan(v.inputs, climate, { people, diet: "plant" }).totals : null;
  return (
    <>
      <PageHead
        eyebrow="Roadmap"
        title="From one household to a village"
        lede="Four phases. Each has a goal, a checklist and a gate it must pass before the next begins, and each is worth doing even if the next never happens."
      >
        <p className="head-actions">
          <Link className="btn" href="/roadmap/phase-0">
            The Phase 0 checklist
          </Link>
        </p>
      </PageHead>

      <section className="section" aria-labelledby="timeline">
        <div className="wrap stack" style={{ "--stack": "1rem" } as React.CSSProperties}>
          <h2 id="timeline">The timeline</h2>
          <figure className="plate">
            <div className="plate-frame">
              {/* On a phone, each phase as a line of its own, on the same scale. */}
              <ol className={styles.list}>
                {r.phases.map((p) => {
                  const at = (m: number) => `${(Math.min(m, last * 12) / (last * 12)) * 100}%`;
                  return (
                    <li key={p.id}>
                      <h3>
                        {p.label}: {p.title}
                      </h3>
                      <p>
                        {p.people ?? "One household"} · {p.timing}
                      </p>
                      <div className={styles.track} aria-hidden="true">
                        {p.start && p.end ? (
                          <>
                            <span
                              className={styles.range}
                              style={{ left: at(p.end[0]), right: `calc(100% - ${at(p.end[1])})` }}
                            />
                            <span
                              className={styles.solid}
                              style={{
                                left: at(p.start[0]),
                                right: `calc(100% - ${at(p.end[0])})`,
                              }}
                            />
                          </>
                        ) : (
                          <span className={styles.ongoing} style={{ left: 0, right: 0 }} />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
              {/* On a wide screen, a chart; it can still scroll sideways, so it takes focus. */}
              {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region needs focus to scroll */}
              <section className={`tm-scroll ${styles.chart}`} tabIndex={0} aria-label="Timeline">
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  className="roadmap-svg"
                  role="img"
                  aria-label={r.phases.map((p) => `${p.label}, ${p.title}: ${p.timing}`).join(". ")}
                >
                  {ticks.map((y) => (
                    <g key={y}>
                      <line x1={x(y * 12)} x2={x(y * 12)} y1={22} y2={H - 6} className="rm-grid" />
                      <text
                        x={x(y * 12)}
                        y={14}
                        // The last label sits on the right edge; centred, it would be clipped.
                        textAnchor={y === last ? "end" : "middle"}
                        className="rm-tick"
                      >
                        {y === 0 ? "Start" : `Year ${y}`}
                      </text>
                    </g>
                  ))}
                  {r.phases.map((p, i) => {
                    const y = 30 + i * ROW;
                    return (
                      <g key={p.id}>
                        <text x={0} y={y + 14} className="rm-label">
                          {p.label}
                        </text>
                        <text x={0} y={y + 30} className="rm-sub">
                          {p.people ?? "One household"}
                        </text>
                        {p.start && p.end ? (
                          <>
                            {/* From the shortest end to the longest. */}
                            <rect
                              x={x(p.end[0])}
                              y={y + 6}
                              width={Math.max(0, x(p.end[1]) - x(p.end[0]))}
                              height={18}
                              rx={4}
                              className="rm-range"
                            />
                            {/* The shortest likely path: begun as early, done as fast. */}
                            <rect
                              x={x(p.start[0])}
                              y={y + 6}
                              width={x(p.end[0]) - x(p.start[0])}
                              height={18}
                              rx={4}
                              className={`rm-bar p${p.id}`}
                            />
                          </>
                        ) : (
                          <rect
                            x={x(0)}
                            y={y + 12}
                            width={x(last * 12) - x(0)}
                            height={6}
                            rx={3}
                            className="rm-bar p0"
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>
              </section>
            </div>
            <figcaption className="defense-legend">
              <span className="tm-key">
                <span className="swatch d2" aria-hidden="true" />
                Shortest likely
              </span>
              <span className="tm-key">
                <span className="swatch rm-swatch-range" aria-hidden="true" />
                Could take until
              </span>
              <span className="muted">
                Years are counted from the day the founding circle forms. {r.note}
              </span>
            </figcaption>
          </figure>
        </div>
      </section>

      {r.phases.map((p) => {
        const live = money.filter((c) => c.phase === Number(p.id));
        return (
          <section key={p.id} className="section phase" aria-labelledby={`phase-${p.id}`}>
            <div className="wrap phase-grid">
              <header>
                <p className="eyebrow">
                  {p.label} · {p.timing}
                </p>
                <h2 id={`phase-${p.id}`}>{p.title}</h2>
                <p className="lede phase-goal">{p.goal}</p>
                {p.plan_size && where ? (
                  <PhaseCost
                    people={p.plan_size}
                    full={p.plan_size_full}
                    where={where.name}
                    totals={totals}
                  />
                ) : null}
              </header>
              <div className="phase-body">
                <div>
                  <h3>What gets done</h3>
                  <ul className="phase-list">
                    {p.checklist.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                  {p.id === "0" ? (
                    <p className={styles.after}>
                      <Link href="/roadmap/phase-0">The full, printable checklist</Link>
                    </p>
                  ) : null}
                  {p.id === "1" ? (
                    <p className={styles.after}>
                      <Link href="/location/parcel">
                        The parcel checklist: what to measure on each parcel, and the numbers to
                        look for
                      </Link>
                    </p>
                  ) : null}
                </div>
                <div>
                  <h3>The gate before the next phase</h3>
                  {p.gates.map((g) => (
                    <div key={g.text} className="limit defend gate">
                      <p>{g.text}</p>
                      <p className="muted">
                        {g.basis}
                        <Cites keys={g.sources} />
                      </p>
                    </div>
                  ))}
                  {live.length ? (
                    <>
                      <h3>Money arrangements that begin</h3>
                      <ul className="phase-list">
                        {live.map((c) => (
                          <li key={c.id}>
                            <Link href={`/treasury/${c.id}`}>{c.name}</Link>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        );
      })}
      <section className="section" aria-labelledby="money">
        <div className="wrap">
          <MoneyPath />
        </div>
      </section>
      <section className="section" aria-labelledby="afford">
        <div className="wrap stack" style={{ "--stack": "2.5rem" } as React.CSSProperties}>
          <Afford />
          <SourceList keys={[...keys, "fed2026scf"]} />
        </div>
      </section>
    </>
  );
}
