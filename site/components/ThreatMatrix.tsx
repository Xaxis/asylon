"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export interface MatrixPoint {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  lo: number | null;
  hi: number | null;
  range: string;
  severity: number;
  severityLabel: string;
  def: number;
  defLabel: string;
}

const W = 960;
const H = 500;
const TOP = 24;
const BOTTOM = 56;
/**
 * Left column: no credible estimate. Right column: even the lowest estimate is 90% or more.
 * Between: a log-odds scale, stretched at both ends, so rare dangers and likely ones each have room
 * (1% to 10% is as wide as 90% to 99%; below 1% it is close to a plain log scale).
 */
const LEFT = { x0: 70, x1: 170 };
const PLOT = { x0: 206, x1: 800 };
const RIGHT = { x0: 836, x1: 944 };
const P_MIN = 1e-6;
const P_MAX = 0.99;
const P_SURE = 0.9;
const TICKS = [1e-6, 1e-4, 1e-2, 0.1, 0.5, 0.9, 0.99];
const TICK_LABEL = ["1 in a million", "1 in 10,000", "1%", "10%", "50%", "90%", "99%"];
const R = 7.5; // spacing between mark centres is 2R, so rings never touch

const logit = (p: number) => Math.log(p / (1 - p));
const x = (p: number) => {
  const q = Math.min(P_MAX, Math.max(P_MIN, p));
  return (
    PLOT.x0 + ((logit(q) - logit(P_MIN)) / (logit(P_MAX) - logit(P_MIN))) * (PLOT.x1 - PLOT.x0)
  );
};
const band = (H - TOP - BOTTOM) / 5;
const yBand = (sev: number) => TOP + (5 - sev) * band;

type Placed = MatrixPoint & {
  cx: number;
  cy: number;
  x0: number | null;
  x1: number | null;
  open: boolean;
  label: { x: number; y: number; anchor: "start" | "end" } | null;
};

/** A small grid of marks in a column, for points with no position of their own on the scale. */
function grid(col: { x0: number; x1: number }, i: number, mid: number) {
  const cols = 4;
  const step = (col.x1 - col.x0 - 2 * 2 * R) / (cols - 1);
  const rows = Math.floor(i / cols);
  return { cx: col.x0 + 2 * R + (i % cols) * step, cy: mid + (rows - 0.5) * 2 * R + R };
}

function layout(points: MatrixPoint[]): Placed[] {
  const counts = new Map<string, number>();
  const marks: { cx: number; cy: number; sev: number }[] = [];
  const placed = points.map((p): Placed => {
    const mid = yBand(p.severity) + band / 2;
    const sure = p.lo !== null && p.lo >= P_SURE;
    if ((p.lo === null && p.hi === null) || sure) {
      const key = `${p.severity}:${sure}`;
      const i = counts.get(key) ?? 0;
      counts.set(key, i + 1);
      return {
        ...grid(sure ? RIGHT : LEFT, i, mid),
        ...p,
        x0: null,
        x1: null,
        open: false,
        label: null,
      };
    }
    const lo = p.lo ?? p.hi ?? P_MIN;
    const hi = Math.min(p.hi ?? 1, 1);
    // The middle of the line as drawn; with no upper estimate, the lower one.
    const cx = p.lo !== null && p.hi !== null ? (x(lo) + x(hi)) / 2 : x(lo);
    // Dodge vertically within the band so no mark covers another: the first offset clear of every
    // mark already placed there, else the least crowded one.
    const gap = (cy: number) =>
      Math.min(
        Number.POSITIVE_INFINITY,
        ...marks.filter((m) => m.sev === p.severity).map((m) => Math.hypot(m.cx - cx, m.cy - cy)),
      );
    let cy = mid;
    let best = -1;
    for (const o of [0, -1, 1, -2, 2, -0.5, 0.5, -1.5, 1.5]) {
      const d = gap(mid + o * 2 * R);
      if (d >= 2 * R) {
        cy = mid + o * 2 * R;
        break;
      }
      if (d > best) {
        best = d;
        cy = mid + o * 2 * R;
      }
    }
    marks.push({ cx, cy, sev: p.severity });
    // A range running past 90% is drawn to the edge of the scale with an arrow.
    return { ...p, cx, cy, x0: x(lo), x1: x(hi), open: p.hi === null || hi > P_MAX, label: null };
  });

  // Name the worst threats on the chart itself; the rest are named by hover and in the table.
  // Every mark and range line is an obstacle, so no label is drawn across another threat.
  const boxes: { x0: number; x1: number; y0: number; y1: number }[] = placed.flatMap((p) => [
    { x0: p.cx - 9, x1: p.cx + 9, y0: p.cy - 9, y1: p.cy + 9 },
    ...(p.x0 === null ? [] : [{ x0: p.x0, x1: p.x1 ?? p.x0, y0: p.cy - 1.5, y1: p.cy + 1.5 }]),
  ]);
  const overlaps = (b: (typeof boxes)[number]) =>
    boxes.some((o) => b.x0 < o.x1 && o.x0 < b.x1 && b.y0 < o.y1 && o.y0 < b.y1);
  for (const p of placed) {
    if (p.severity < 4 || p.x0 === null) continue;
    const w = p.name.length * 6.1;
    for (const [dy, side] of [
      [-12, 1],
      [-12, -1],
      [20, 1],
      [20, -1],
      [-26, 1],
      [-26, -1],
    ] as const) {
      const lx = p.cx + side * 12;
      const b = side > 0 ? { x0: lx, x1: lx + w } : { x0: lx - w, x1: lx };
      const box = { ...b, y0: p.cy + dy - 11, y1: p.cy + dy + 3 };
      if (box.x1 > W - 4 || box.x0 < PLOT.x0 - 30 || overlaps(box)) continue;
      boxes.push(box);
      p.label = { x: lx, y: p.cy + dy, anchor: side > 0 ? "start" : "end" };
      break;
    }
  }
  return placed;
}

function Mark({ def, cx, cy }: { def: number; cx: number; cy: number }) {
  const cls = `tm-mark tm-d${def}`;
  if (def === 0) return <circle className={`${cls} tm-hollow`} cx={cx} cy={cy} r={6} />;
  if (def === 1)
    return (
      <g className={cls}>
        <circle className="tm-hollow" cx={cx} cy={cy} r={6} />
        <circle cx={cx} cy={cy} r={2.5} />
      </g>
    );
  if (def === 2) return <circle className={cls} cx={cx} cy={cy} r={6} />;
  return (
    <g className={cls}>
      <circle cx={cx} cy={cy} r={6} />
      <circle className="tm-hollow" cx={cx} cy={cy} r={9} />
    </g>
  );
}

export function ThreatMatrix({
  points,
  categories,
}: {
  points: MatrixPoint[];
  categories: { id: string; label: string }[];
}) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState<string | null>(null);

  const placed = useMemo(() => layout(points), [points]);

  const active = placed.find((p) => p.id === hover);

  return (
    <figure className="tm plate">
      <fieldset className="tm-filters">
        <legend className="sr-only">Show categories</legend>
        {categories.map((c) => {
          const on = !hidden.has(c.id);
          return (
            <button
              key={c.id}
              type="button"
              className="chip-toggle"
              aria-pressed={on}
              onClick={() =>
                setHidden((h) => {
                  const n = new Set(h);
                  if (n.has(c.id)) n.delete(c.id);
                  else n.add(c.id);
                  return n;
                })
              }
            >
              {c.label}
            </button>
          );
        })}
      </fieldset>
      <div className="plate-frame">
        {/* The scroller stays transparent (tools/lib/scrollers.ts); the frame carries the colour. */}
        <div className="tm-scroll">
          <div className="tm-canvas">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              aria-labelledby="tm-title"
              aria-describedby="tm-desc"
              className="tm-svg"
            >
              <title id="tm-title">Threats by likelihood over 25 years and severity</title>
              <desc id="tm-desc">
                Each mark is a threat. Further right is more likely, on a scale stretched at both
                ends; higher is more severe. A line shows the range of credible estimates. Threats
                with no credible estimate sit in the left column; threats at 90% or more, in the
                right. The fill shows how much a village can do.
              </desc>
              {[1, 2, 3, 4, 5].map((s) => (
                <g key={s}>
                  <rect
                    className="tm-band"
                    x={LEFT.x0}
                    y={yBand(s)}
                    width={RIGHT.x1 - LEFT.x0}
                    height={band}
                    data-odd={s % 2 ? "" : undefined}
                  />
                  <text
                    className="tm-axis"
                    x={LEFT.x0 - 10}
                    y={yBand(s) + band / 2 + 4}
                    textAnchor="end"
                  >
                    {s}
                  </text>
                </g>
              ))}
              <text
                className="tm-axis-title"
                x={14}
                y={TOP + (H - TOP - BOTTOM) / 2}
                transform={`rotate(-90 14 ${TOP + (H - TOP - BOTTOM) / 2})`}
                textAnchor="middle"
              >
                Severity
              </text>
              {[(LEFT.x1 + PLOT.x0) / 2, (PLOT.x1 + RIGHT.x0) / 2].map((dx) => (
                <line key={dx} className="tm-divider" x1={dx} x2={dx} y1={TOP} y2={H - BOTTOM} />
              ))}
              {[
                [LEFT, "No credible", "estimate"],
                [RIGHT, "Near certain", "90% or more"],
              ].map(([col, a, b]) => {
                const c = col as typeof LEFT;
                return (
                  <g key={a as string}>
                    <text
                      className="tm-axis"
                      x={(c.x0 + c.x1) / 2}
                      y={H - BOTTOM + 18}
                      textAnchor="middle"
                    >
                      {a as string}
                    </text>
                    <text
                      className="tm-axis"
                      x={(c.x0 + c.x1) / 2}
                      y={H - BOTTOM + 32}
                      textAnchor="middle"
                    >
                      {b as string}
                    </text>
                  </g>
                );
              })}
              {TICKS.map((t, i) => (
                <g key={t}>
                  <line className="tm-grid" x1={x(t)} x2={x(t)} y1={TOP} y2={H - BOTTOM} />
                  <text className="tm-axis" x={x(t)} y={H - BOTTOM + 18} textAnchor="middle">
                    {TICK_LABEL[i]}
                  </text>
                </g>
              ))}
              <text
                className="tm-axis-title"
                x={(PLOT.x0 + PLOT.x1) / 2}
                y={H - 8}
                textAnchor="middle"
              >
                Chance it happens in the next 25 years
              </text>
              {placed.map((p) => {
                const dim = hidden.has(p.category);
                return (
                  <Link
                    key={p.id}
                    href={`/threats/${p.id}`}
                    className="tm-point"
                    data-dim={dim ? "" : undefined}
                    data-on={hover === p.id ? "" : undefined}
                    aria-label={`${p.name}: ${p.range}, severity ${p.severity}, ${p.defLabel}`}
                    tabIndex={dim ? -1 : 0}
                    onMouseEnter={() => setHover(p.id)}
                    onMouseLeave={() => setHover((h) => (h === p.id ? null : h))}
                    onFocus={() => setHover(p.id)}
                    onBlur={() => setHover((h) => (h === p.id ? null : h))}
                  >
                    {p.x0 !== null && p.x1 !== null && Math.abs(p.x1 - p.x0) > 1 ? (
                      <line className="tm-range" x1={p.x0} x2={p.x1} y1={p.cy} y2={p.cy} />
                    ) : null}
                    {p.open ? (
                      <path
                        className="tm-range"
                        d={`M${PLOT.x1 - 6} ${p.cy - 4} L${PLOT.x1} ${p.cy} L${PLOT.x1 - 6} ${p.cy + 4}`}
                      />
                    ) : null}
                    {/* A larger, invisible target than the mark. */}
                    <circle cx={p.cx} cy={p.cy} r={14} className="tm-hit" />
                    <Mark def={p.def} cx={p.cx} cy={p.cy} />
                    {p.label ? (
                      <text
                        className="tm-label"
                        x={p.label.x}
                        y={p.label.y}
                        textAnchor={p.label.anchor}
                      >
                        {p.name}
                      </text>
                    ) : null}
                  </Link>
                );
              })}
            </svg>
            {active ? (
              <div
                className="tm-tip"
                role="status"
                style={{
                  left: `${(active.cx / W) * 100}%`,
                  top: `${(active.cy / H) * 100}%`,
                  transform: `translate(${active.cx > W * 0.66 ? "calc(-100% - 14px)" : "14px"}, -50%)`,
                }}
              >
                <p className="tm-tip-cat">{active.categoryLabel}</p>
                <p className="tm-tip-name">{active.name}</p>
                <dl>
                  <dt>25 years</dt>
                  <dd>{active.range}</dd>
                  <dt>Severity</dt>
                  <dd>
                    {active.severity}, {active.severityLabel.toLowerCase()}
                  </dd>
                  <dt>Village</dt>
                  <dd>{active.defLabel}</dd>
                </dl>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <p className="tm-swipe" aria-hidden="true">
        Swipe sideways along the scale, or read every threat in the table below.
      </p>
      <figcaption className="tm-legend">
        <span className="label">What a village can do</span>
        {[3, 2, 1, 0].map((d) => (
          <span key={d} className="tm-key">
            <svg viewBox="-11 -11 22 22" width="22" height="22" aria-hidden="true">
              <Mark def={d} cx={0} cy={0} />
            </svg>
            {["Cannot touch", "Can soften", "Largely defends", "Fully defends"][d]}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
