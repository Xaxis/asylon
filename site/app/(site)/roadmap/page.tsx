import { plan } from "@asylon/model";
import type { Metadata } from "next";
import Link from "next/link";
import { Cites } from "@/components/Cites";
import { PageHead } from "@/components/PageHead";
import { SourceList } from "@/components/SourceList";
import { contracts } from "@/lib/agreements";
import { usd } from "@/lib/format";
import { siteData } from "@/lib/location";
import { roadmap } from "@/lib/roadmap";
import { villageData } from "@/lib/village";

export const metadata: Metadata = {
  title: "Roadmap",
  description:
    "From one household today to a village of up to 100: four phases, each with its goal, its checklist and the gate it must pass before the next begins.",
};

const YEARS = 10;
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

export default function RoadmapPage() {
  const r = roadmap();
  const money = contracts();
  const x = (month: number) =>
    LEFT + (Math.min(month, YEARS * 12) / (YEARS * 12)) * (W - LEFT - 16);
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
              {/* Scrolls sideways on a phone, so it must be reachable by keyboard. */}
              {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region needs focus to scroll */}
              <section className="tm-scroll" tabIndex={0} aria-label="Timeline">
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  className="roadmap-svg"
                  role="img"
                  aria-label={r.phases.map((p) => `${p.label}, ${p.title}: ${p.timing}`).join(". ")}
                >
                  {[...Array(YEARS + 1).keys()].map((y) => (
                    <g key={y}>
                      <line x1={x(y * 12)} x2={x(y * 12)} y1={22} y2={H - 6} className="rm-grid" />
                      <text
                        x={x(y * 12)}
                        y={14}
                        // The last label sits on the right edge; centred, it would be clipped.
                        textAnchor={y === YEARS ? "end" : "middle"}
                        className="rm-tick"
                      >
                        {y === 0 ? "Start" : `Year ${y}`}
                      </text>
                    </g>
                  ))}
                  {r.phases.map((p, i) => {
                    const y = 30 + i * ROW;
                    const [lo, hi] = p.months ?? [
                      YEARS * 12 - p.start_month,
                      YEARS * 12 - p.start_month,
                    ];
                    return (
                      <g key={p.id}>
                        <text x={0} y={y + 14} className="rm-label">
                          {p.label}
                        </text>
                        <text x={0} y={y + 30} className="rm-sub">
                          {p.people ?? "One household"}
                        </text>
                        {p.months ? (
                          <>
                            <rect
                              x={x(p.start_month + lo)}
                              y={y + 6}
                              width={Math.max(0, x(p.start_month + hi) - x(p.start_month + lo))}
                              height={18}
                              rx={4}
                              className="rm-range"
                            />
                            <rect
                              x={x(p.start_month)}
                              y={y + 6}
                              width={x(p.start_month + lo) - x(p.start_month)}
                              height={18}
                              rx={4}
                              className={`rm-bar p${p.id}`}
                            />
                          </>
                        ) : (
                          <rect
                            x={x(0)}
                            y={y + 12}
                            width={x(YEARS * 12) - x(0)}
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
              <span className="muted">{r.note}</span>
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
                    <p>
                      <Link href="/roadmap/phase-0">The full, printable checklist</Link>
                    </p>
                  ) : null}
                  {p.id === "1" ? (
                    <p>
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
      <section className="section">
        <div className="wrap">
          <SourceList keys={keys} />
        </div>
      </section>
    </>
  );
}
