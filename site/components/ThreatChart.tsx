"use client";

import Link from "next/link";
import { useState } from "react";

export interface ChartThreat {
  id: string;
  name: string;
  /** Chance over 25 years, low and high; null where no source gives one. */
  lo: number | null;
  hi: number | null;
  /** The range as words ("5% to 31%", "No credible estimate"). */
  range: string;
  /** What to know before comparing it ("most exposed region", "our judgment"), or null. */
  qualifier: string | null;
  severity: number;
  severityLabel: string;
  /** What a village can do: its words and its colour class (defend, soften, cannot). */
  level: number;
  levelLabel: string;
  tag: string;
}
export interface ChartGroup {
  id: string;
  label: string;
  threats: ChartThreat[];
}

/**
 * One shared log axis from one in a million to certain: each gridline is ten times the last, so
 * a rare danger and a likely one both have room and the reader needs no other rule to read it.
 */
const DECADES = 6;
const P_MIN = 10 ** -DECADES;
const TICKS = [
  { p: 1e-6, long: "1 in a million", short: "1 in 1M" },
  { p: 1e-5, long: "1 in 100,000", short: "" },
  { p: 1e-4, long: "1 in 10,000", short: "1 in 10k" },
  { p: 1e-3, long: "1 in 1,000", short: "" },
  { p: 1e-2, long: "1%", short: "1%" },
  { p: 1e-1, long: "10%", short: "10%" },
  { p: 1, long: "100%", short: "100%" },
];
/** Position on the axis, 0 to 100. */
const x = (p: number) => ((Math.log10(Math.min(1, Math.max(P_MIN, p))) + DECADES) / DECADES) * 100;

/** Where a threat's line and dot sit; null when there is no estimate to place. */
function place(t: ChartThreat) {
  if (t.lo === null && t.hi === null) return null;
  const x0 = x(t.lo ?? P_MIN);
  const x1 = x(t.hi ?? 1);
  // The dot at the middle of the line as drawn; with one bound only, at that bound.
  const dot = t.lo !== null && t.hi !== null ? (x0 + x1) / 2 : t.lo !== null ? x0 : x1;
  return { x0, x1, dot, openLow: t.lo === null, openHigh: t.hi === null };
}

function Row({
  t,
  on,
  setOn,
}: {
  t: ChartThreat;
  on: boolean;
  setOn: (id: string | null) => void;
}) {
  const at = place(t);
  const leave = () => setOn(null);
  return (
    <li>
      <Link
        href={`/threats/${t.id}`}
        className="tc-row"
        data-on={on ? "" : undefined}
        onMouseEnter={() => setOn(t.id)}
        onMouseLeave={leave}
        onFocus={() => setOn(t.id)}
        onBlur={leave}
      >
        <span className="tc-name">
          {t.name}
          {t.qualifier ? <span className="tc-qual"> ({t.qualifier})</span> : null}
        </span>
        {/* What the line and dot show, said in words: the link's name is the name plus this. */}
        <span className="sr-only">
          : {t.range} over 25 years, severity {t.severity} of 5, {t.levelLabel.toLowerCase()}
        </span>
        <span className="tc-sev" aria-hidden="true">
          <span className="tc-sev-word">Severity </span>
          {t.severity}
        </span>
        <span className="tc-plot" aria-hidden="true">
          {at ? (
            <>
              <span
                className={`tc-range ${t.tag}${at.openLow ? " open-low" : ""}${at.openHigh ? " open-high" : ""}`}
                style={{ left: `${at.x0}%`, width: `${Math.max(0, at.x1 - at.x0)}%` }}
              />
              <span
                className={`tc-dot ${t.tag}${t.level === 3 ? " full" : ""}`}
                style={{ left: `${at.dot}%` }}
              />
            </>
          ) : (
            <span className="tc-unknown">
              <span className={`swatch ${t.tag}`} />
              No credible estimate
            </span>
          )}
          {on ? (
            <span
              className="tc-tip"
              data-side={at && at.dot > 55 ? "left" : "right"}
              style={{ left: `${at ? at.dot : 0}%` }}
            >
              <span className="tc-tip-value">{t.range}</span>
              <span className="tc-tip-line">over the next 25 years</span>
              <span className="tc-tip-line">
                Severity {t.severity} of 5: {t.severityLabel.toLowerCase()}
              </span>
              <span className="tc-tip-line">
                <span className={`swatch ${t.tag}`} />
                {t.levelLabel}
              </span>
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}

function Axis({ where }: { where: "top" | "bottom" }) {
  return (
    <div className={`tc-axis tc-axis-${where}`} aria-hidden="true">
      <span className="tc-name">{where === "top" ? "Threat" : ""}</span>
      <span className="tc-sev">{where === "top" ? "Severity" : ""}</span>
      <span className="tc-plot">
        {TICKS.map((k) => (
          <span key={k.p} className="tc-tick" style={{ left: `${x(k.p)}%` }}>
            <span className="tc-tick-long">{k.long}</span>
            {k.short ? <span className="tc-tick-short">{k.short}</span> : null}
          </span>
        ))}
      </span>
    </div>
  );
}

/**
 * Every threat as a ranked row: a line across the credible estimates of its chance in the next
 * 25 years on one log axis, a dot at the line's middle in the colour of what a village can do,
 * grouped by field, most likely first. Threats with no estimate are listed and marked, never
 * placed. Hover or focus a row for its figures; the table below holds them all.
 */
export function ThreatChart({ groups }: { groups: ChartGroup[] }) {
  const [on, setOn] = useState<string | null>(null);
  return (
    <div className="tc">
      <Axis where="top" />
      <ul className="tc-groups">
        {groups.map((g) => (
          <li key={g.id} className="tc-group">
            <p className="tc-group-label">{g.label}</p>
            <ul className="tc-rows">
              {g.threats.map((t) => (
                <Row key={t.id} t={t} on={on === t.id} setOn={setOn} />
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <Axis where="bottom" />
    </div>
  );
}
