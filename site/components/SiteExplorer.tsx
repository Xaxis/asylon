"use client";

import {
  CRITERION,
  DEFAULT_ASSUMPTIONS,
  GATE_CAPS,
  rankUnder,
  type Scores,
  SEVERITY_STEP,
  SEVERITY_STEP_CHOICES,
  type ThreatForWeights,
  UNKNOWN_P_CHOICES,
} from "@asylon/model";
import Link from "next/link";
import { useMemo, useState } from "react";
import { TableScroll } from "@/components/TableScroll";
import type { MapView } from "@/lib/map";
import { inSentence, percent, regionShortName, timesWord } from "@/lib/text";

export interface ExplorerRegion {
  id: string;
  name: string;
  country: string;
  group: string;
  scores: Scores;
  filled: number;
  confidence: string | null;
}

const STEPS = [
  {
    value: SEVERITY_STEP_CHOICES.low,
    label: `${SEVERITY_STEP_CHOICES.low}×`,
    hint: `Each level of severity counts ${timesWord(SEVERITY_STEP_CHOICES.low)} the one below: common, milder harms weigh more.`,
  },
  {
    value: SEVERITY_STEP,
    label: `${SEVERITY_STEP}×`,
    hint: `Each level reaches about ten times as many people as the one below, and harms them at least as badly, so it counts ${timesWord(SEVERITY_STEP)} as much. The default.`,
  },
  {
    value: SEVERITY_STEP_CHOICES.high,
    label: `${SEVERITY_STEP_CHOICES.high}×`,
    hint: `Each level counts ${timesWord(SEVERITY_STEP_CHOICES.high)} the one below: the worst cases dominate.`,
  },
];
const UNKNOWN = [
  {
    value: null,
    label: "Leave out",
    hint: "A threat nobody has put a probability on carries no weight. The default: any number would be invented.",
  },
  ...UNKNOWN_P_CHOICES.map((p, i) => ({
    value: p,
    label: percent(p),
    hint: `Count each as a ${percent(p)} chance over 25 years.${
      i === UNKNOWN_P_CHOICES.length - 1
        ? " Mirror life and other severe unknowns then dominate."
        : ""
    }`,
  })),
];
const DEFAULT = { balance: 0.5, step: SEVERITY_STEP, unknown: null as number | null };

/**
 * The rest of the name, for the line under it. After a comma it stays whole, brackets and all
 * ("West Virginia (Pocahontas)"); a bracket straight after the short name loses only its own pair
 * ("Lavalleja"). Null when the name has no rest.
 */
function subName(name: string): string | null {
  const rest = name.slice(regionShortName(name).length).trim();
  if (rest.startsWith(",")) return rest.slice(1).trim() || null;
  if (rest.startsWith("(") && rest.endsWith(")")) return rest.slice(1, -1).trim() || null;
  return rest || null;
}

export function SiteExplorer({
  regions,
  threats,
  views,
  groups,
  marks = {},
}: {
  regions: ExplorerRegion[];
  threats: ThreatForWeights[];
  views: MapView[];
  groups: Record<string, string>;
  /** Regions to mark wherever they stand, by id: the chosen region and its backups. */
  marks?: Record<string, "Chosen" | "Backup">;
}) {
  const [balance, setBalance] = useState(DEFAULT.balance);
  const [step, setStep] = useState(DEFAULT.step);
  const [viewId, setViewId] = useState(views[0]?.id ?? "world");
  const [hover, setHover] = useState<string | null>(null);
  const [all, setAll] = useState(false);

  const [unknown, setUnknown] = useState<number | null>(DEFAULT.unknown);

  const baseline = useMemo(
    () => new Map(rankUnder(regions, threats, DEFAULT_ASSUMPTIONS).map((r, i) => [r.id, i + 1])),
    [regions, threats],
  );

  const ranked = useMemo(
    () =>
      rankUnder(regions, threats, {
        ...DEFAULT_ASSUMPTIONS,
        severityStep: step,
        unknownP: unknown,
        balance,
      }).map((r, i) => ({ ...r, rank: i + 1 })),
    [regions, threats, step, unknown, balance],
  );

  const byId = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions]);
  const rankOf = useMemo(() => new Map(ranked.map((r) => [r.id, r])), [ranked]);
  const view = views.find((v) => v.id === viewId) ?? views[0];
  const changed =
    balance !== DEFAULT.balance || step !== DEFAULT.step || unknown !== DEFAULT.unknown;
  const quartile = (r: number) => Math.min(3, Math.floor(((r - 1) / ranked.length) * 4));
  // The top 15, and a marked region wherever it stands, so the choice is always in the table.
  const shown = all ? ranked : ranked.filter((r) => r.rank <= 15 || marks[r.id]);
  const active = hover ? rankOf.get(hover) : undefined;
  const activeAt = hover && view ? view.at[hover] : null;

  return (
    <div className="explorer">
      <div className="explorer-controls">
        <div className="control">
          <label htmlFor="balance" className="control-label">
            Protection or practicality
          </label>
          <input
            id="balance"
            type="range"
            min={0.2}
            max={0.8}
            step={0.05}
            value={balance}
            onChange={(e) => setBalance(Number(e.target.value))}
            aria-valuetext={`Protection ${Math.round(balance * 100)}%, practicality ${Math.round((1 - balance) * 100)}%`}
          />
          <p className="control-value">
            <span>Practicality {Math.round((1 - balance) * 100)}%</span>
            <span>Protection {Math.round(balance * 100)}%</span>
          </p>
        </div>
        <fieldset className="control">
          <legend className="control-label">How much worse is each level of severity?</legend>
          <div className="segmented">
            {STEPS.map((s) => (
              <label key={s.value}>
                <input
                  type="radio"
                  name="step"
                  value={s.value}
                  checked={step === s.value}
                  onChange={() => setStep(s.value)}
                />
                <span>{s.label}</span>
              </label>
            ))}
          </div>
          <p className="control-value">{STEPS.find((s) => s.value === step)?.hint}</p>
        </fieldset>
        <fieldset className="control">
          <legend className="control-label">Threats with no published probability</legend>
          <div className="segmented">
            {UNKNOWN.map((u) => (
              <label key={u.label}>
                <input
                  type="radio"
                  name="unknown"
                  value={u.value ?? "none"}
                  checked={unknown === u.value}
                  onChange={() => setUnknown(u.value)}
                />
                <span>{u.label}</span>
              </label>
            ))}
          </div>
          <p className="control-value">{UNKNOWN.find((u) => u.value === unknown)?.hint}</p>
        </fieldset>
        <div className="control control-reset">
          <button
            type="button"
            className="btn quiet small"
            disabled={!changed}
            onClick={() => {
              setBalance(DEFAULT.balance);
              setStep(DEFAULT.step);
              setUnknown(DEFAULT.unknown);
            }}
          >
            Reset
          </button>
        </div>
      </div>

      {view ? (
        <figure className="plate explorer-map">
          <fieldset className="segmented map-tabs">
            <legend className="sr-only">Map view</legend>
            {views.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={v.id === viewId}
                onClick={() => setViewId(v.id)}
              >
                {v.label}
              </button>
            ))}
          </fieldset>
          <div className="plate-frame map-frame">
            <svg
              viewBox={`0 0 ${view.width} ${view.height}`}
              role="img"
              aria-label={`Map of the ${regions.length} candidate regions, shaded by rank. The table below lists them all.`}
              className="map-svg"
            >
              <path className="map-graticule" d={view.graticule} />
              <path className="map-land" d={view.land} />
              <path className="map-borders" d={view.borders} />
              {[...ranked].reverse().map((r) => {
                const at = view.at[r.id];
                if (!at) return null;
                const top = r.rank <= 3;
                return (
                  // biome-ignore lint/a11y/noStaticElementInteractions: the hover only previews; the table is the accessible list
                  <g
                    key={r.id}
                    className="map-dot"
                    data-on={hover === r.id ? "" : undefined}
                    onMouseEnter={() => setHover(r.id)}
                    onMouseLeave={() => setHover((h) => (h === r.id ? null : h))}
                  >
                    <circle cx={at[0]} cy={at[1]} r={14} className="map-hit" />
                    {marks[r.id] ? (
                      <circle
                        cx={at[0]}
                        cy={at[1]}
                        r={top ? 11 : 9}
                        className={`map-ring${marks[r.id] === "Chosen" ? " chosen" : ""}`}
                      />
                    ) : null}
                    <circle
                      cx={at[0]}
                      cy={at[1]}
                      r={top ? 7 : 5}
                      className={`map-mark q${quartile(r.rank)}`}
                    />
                    {top ? (
                      <text x={at[0]} y={at[1] - 11} textAnchor="middle" className="map-rank">
                        {r.rank}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </svg>
            {active && activeAt ? (
              <div
                className="map-tip"
                style={{
                  left: `${(activeAt[0] / view.width) * 100}%`,
                  top: `${(activeAt[1] / view.height) * 100}%`,
                  transform: `translate(${activeAt[0] > view.width * 0.6 ? "calc(-100% - 14px)" : "14px"}, -50%)`,
                }}
              >
                <p className="map-tip-cat">
                  {groups[byId.get(active.id)?.group ?? ""]} · rank {active.rank}
                  {marks[active.id] ? ` · ${marks[active.id]}` : ""}
                </p>
                <p className="map-tip-name">{byId.get(active.id)?.name}</p>
                <dl>
                  <dt>Overall</dt>
                  <dd>{active.overall.toFixed(1)}</dd>
                  <dt>Protection</dt>
                  <dd>{active.resilience.toFixed(1)}</dd>
                  <dt>Practicality</dt>
                  <dd>{active.feasibility.toFixed(1)}</dd>
                </dl>
              </div>
            ) : null}
          </div>
          <figcaption className="map-legend">
            <span className="label">Rank</span>
            {["Top quarter", "Second", "Third", "Bottom quarter"].map((q, i) => (
              <span key={q} className="tm-key">
                <svg viewBox="-7 -7 14 14" width="14" height="14" aria-hidden="true">
                  <circle r={5} className={`map-mark q${i}`} />
                </svg>
                {q}
              </span>
            ))}
            {Object.values(marks).includes("Chosen") ? (
              <span className="tm-key">
                <svg viewBox="-10 -10 20 20" width="18" height="18" aria-hidden="true">
                  <circle r={8} className="map-ring chosen" />
                </svg>
                Chosen
              </span>
            ) : null}
            {Object.values(marks).includes("Backup") ? (
              <span className="tm-key">
                <svg viewBox="-10 -10 20 20" width="18" height="18" aria-hidden="true">
                  <circle r={8} className="map-ring" />
                </svg>
                Backup
              </span>
            ) : null}
          </figcaption>
        </figure>
      ) : null}

      <TableScroll label="Ranking table">
        <table className="data rank-table">
          <caption className="sr-only">
            Candidate regions ranked with the current settings. Scores are out of 10.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="num">
                Rank
              </th>
              <th scope="col">Region</th>
              <th scope="col" className="num">
                Overall
              </th>
              <th scope="col">Protection</th>
              <th scope="col">Practicality</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const reg = byId.get(r.id);
              const was = baseline.get(r.id) ?? r.rank;
              const moved = was - r.rank;
              return (
                <tr
                  key={r.id}
                  data-on={hover === r.id ? "" : undefined}
                  onMouseEnter={() => setHover(r.id)}
                  onMouseLeave={() => setHover((h) => (h === r.id ? null : h))}
                >
                  <td className="num">
                    {r.rank}
                    {changed && moved !== 0 ? (
                      <span className={`moved ${moved > 0 ? "up" : "down"}`}>
                        {moved > 0 ? "▲" : "▼"}
                        {Math.abs(moved)}
                        <span className="sr-only">
                          {" "}
                          {moved > 0 ? "up" : "down"} from {was}
                        </span>
                      </span>
                    ) : null}
                  </td>
                  <th scope="row">
                    <Link href={`/location/${r.id}`}>{regionShortName(reg?.name ?? r.id)}</Link>
                    {marks[r.id] ? (
                      <span className={`tag${marks[r.id] === "Chosen" ? " chosen" : " quiet"}`}>
                        {marks[r.id]}
                      </span>
                    ) : null}
                    <span className="muted region-sub">
                      {(reg && subName(reg.name)) ?? groups[reg?.group ?? ""]}
                    </span>
                  </th>
                  <td className="num overall">{r.overall.toFixed(1)}</td>
                  <td>
                    <Bar value={r.resilience} />
                  </td>
                  <td>
                    <Bar value={r.feasibility} />
                    {r.gated ? (
                      <span className="gate-tag">
                        Capped:{" "}
                        {GATE_CAPS[r.gated] ?? inSentence(CRITERION[r.gated]?.label ?? r.gated)}
                      </span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
      {ranked.length > 15 ? (
        <p>
          <button
            type="button"
            className="btn quiet small"
            onClick={() => setAll((a) => !a)}
            aria-expanded={all}
          >
            {all ? "Show the top 15" : `Show all ${ranked.length}`}
          </button>
        </p>
      ) : null}
    </div>
  );
}

function Bar({ value }: { value: number }) {
  return (
    <span className="bar">
      <span className="bar-track" aria-hidden="true">
        <span className="bar-fill" style={{ width: `${Math.max(0, Math.min(10, value)) * 10}%` }} />
      </span>
      <span className="bar-num">{value.toFixed(1)}</span>
    </span>
  );
}
