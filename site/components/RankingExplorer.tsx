"use client";

/**
 * The ranking under settings of your own: which rule chooses, the floors a region must reach, every
 * assumption the published ranking makes, a multiplier on each criterion's weight, regions left
 * out; then what each rule picks under them, beside the research's decision, and the top ten. It
 * runs the model in the browser from public data only (the published scores and the threats that
 * set the weights), so it can sit on a public page as well as in the admin panel, where a form
 * around it saves what it shows (`name` puts the settings in a hidden field).
 */
import {
  type ChoiceRule,
  chooseUnder,
  GATE_FACTOR,
  LEGAL_GATES,
  type LocationSettings,
  REACH_FLOORS,
  type ReachFloors,
  type RegionToRank,
  SEVERITY_STEP,
  SEVERITY_STEP_CHOICES,
  type ThreatForWeights,
  TOP_PLACES,
  topCount,
  UNKNOWN_P_CHOICES,
} from "@asylon/model";
import { type ReactNode, useId, useMemo, useState } from "react";
import { TableScroll } from "@/components/TableScroll";
import { underRanking } from "@/lib/pick";
import {
  BALANCE,
  FLOOR,
  FLOOR_KEYS,
  FLOOR_WORDS,
  normalRanking,
  rankingProblem,
  rankingWords,
  SCALE,
} from "@/lib/settings";
import { capitalise, listText, numberWord, percent, timesWord } from "@/lib/text";
import styles from "./RankingExplorer.module.css";

export interface ExplorerCriterion {
  id: string;
  label: string;
  axis: "resilience" | "feasibility";
  /** The published weight, after the threats set it. */
  weight: number;
}

export interface RankingRegion extends RegionToRank {
  name: string;
}

const MULTIPLIERS = Array.from(
  { length: Math.round((SCALE.max - SCALE.min) / SCALE.step) + 1 },
  (_, i) => SCALE.min + i * SCALE.step,
);
const FLOORS = Array.from({ length: FLOOR.max - FLOOR.min + 1 }, (_, i) => FLOOR.min + i);
const multiplierLabel = (m: number) =>
  m === 1 ? "×1, as published" : m === 0 ? "×0, not counted" : `×${m}`;
const AXES = [
  { id: "resilience", label: "Protection" },
  { id: "feasibility", label: "Practicality" },
] as const;
const RULE_LABEL: Record<ChoiceRule, string> = {
  protection: "Protection first, among the regions everyone can reach (as published)",
  balanced: "Protection and practicality together (the earlier rule)",
};
const RULE_NAME: Record<ChoiceRule, string> = {
  protection: "The protection rule",
  balanced: "The balanced rule",
};

/** A rule's pick by rank, in words: its first choice and the backups it could name, if any. */
function rulePick(
  c: { primary: string; backups: string[] } | null,
  name: (id: string) => string,
): ReactNode {
  if (!c) return "No region left to pick";
  return (
    <>
      <strong>{name(c.primary)}</strong>
      {c.backups.length
        ? `, then ${listText(c.backups.map(name))} by rank`
        : ", with no backup from another country"}
    </>
  );
}

/** The backups the site would show beside its first choice, and where they come from. */
function shownBackups(
  s: { backups: string[]; backupsFrom: string },
  name: (id: string) => string,
): string {
  const names = listText(s.backups.map(name));
  if (s.backupsFrom === "research")
    return `, with backups ${names}, the backups the research names`;
  if (s.backups.length > 1)
    return `, with backups ${names}, the rule's next picks from other countries`;
  const shared = "every other region the rule may pick is in a country already chosen";
  return s.backups.length
    ? `, with one backup, ${names}, the rule's next pick from another country: ${shared}`
    : `, with no backup: ${shared}`;
}

export function RankingExplorer({
  regions,
  criteria,
  threats,
  published,
  initial = {},
  name,
  heading = "h3",
}: {
  regions: RankingRegion[];
  criteria: ExplorerCriterion[];
  threats: ThreatForWeights[];
  /** The research's decision: the published rule's primary and the backups it names. */
  published: { primary: string; backups: string[] };
  /** Where the controls start: the settings in force, or none for the published ranking. */
  initial?: LocationSettings;
  /** The name of a hidden field holding the settings as JSON, for a form around the explorer. */
  name?: string;
  heading?: "h2" | "h3";
}) {
  const uid = useId();
  const [rule, setRule] = useState<ChoiceRule>(initial.rule ?? "protection");
  const [floors, setFloors] = useState<ReachFloors>({ ...REACH_FLOORS, ...initial.floors });
  const [balance, setBalance] = useState(initial.balance ?? BALANCE.published);
  const [gate, setGate] = useState(initial.gate ?? true);
  const [step, setStep] = useState(initial.severityStep ?? SEVERITY_STEP);
  const [unknown, setUnknown] = useState<number | null>(initial.unknownP ?? null);
  const [equal, setEqual] = useState(initial.equalResilience ?? false);
  const [scale, setScale] = useState<Record<string, number>>(initial.scale ?? {});
  const [exclude, setExclude] = useState<string[]>(initial.exclude ?? []);

  const settings = normalRanking({
    rule,
    floors,
    balance,
    gate,
    severityStep: step,
    unknownP: unknown,
    equalResilience: equal,
    scale,
    exclude,
  });
  const key = JSON.stringify(settings ?? {});
  const names = useMemo(() => Object.fromEntries(regions.map((r) => [r.id, r.name])), [regions]);
  // Each region's place as published, on each rule's own order.
  const publishedPlace = useMemo(() => {
    const ranked = chooseUnder(regions, threats).ranked;
    return {
      balanced: new Map(ranked.map((r) => [r.id, r.rank])),
      protection: new Map(ranked.map((r) => [r.id, r.protection_rank])),
    };
  }, [regions, threats]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` is the settings, serialised
  const result = useMemo(() => {
    // The same check the save makes, so the preview never shows a pick that cannot be saved.
    const problem = rankingProblem(settings ?? {}, regions);
    if (problem) return { ok: false as const, message: problem };
    try {
      return { ok: true as const, ...chooseUnder(regions, threats, settings ?? {}) };
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : String(e) };
    }
  }, [regions, threats, key]);
  const H = heading;
  const H2 = heading === "h2" ? "h3" : "h4";
  const name_ = (id: string) => names[id] ?? id;
  const reset = () => {
    setRule("protection");
    setFloors({ ...REACH_FLOORS });
    setBalance(BALANCE.published);
    setGate(true);
    setStep(SEVERITY_STEP);
    setUnknown(null);
    setEqual(false);
    setScale({});
    setExclude([]);
  };
  // What the site would show: the research's decision with nothing changed, else the rule's pick.
  const shown = !result.ok
    ? null
    : settings
      ? underRanking(result.choice, published, exclude)
      : { ...published, backupsFrom: "research" as const };
  const rows = !result.ok
    ? []
    : rule === "protection"
      ? result.ranked
          .filter((r) => r.reaches)
          .sort((a, b) => (a.protection_rank ?? 999) - (b.protection_rank ?? 999))
      : result.ranked;

  return (
    <div className={styles.explorer}>
      {name ? <input type="hidden" name={name} value={key} /> : null}
      <fieldset className={`control ${styles.checks}`}>
        <legend className="control-label">Which rule chooses</legend>
        {(["protection", "balanced"] as const).map((r) => (
          <label key={r} className="check">
            <input
              type="radio"
              name={`${uid}-rule`}
              value={r}
              checked={rule === r}
              onChange={() => setRule(r)}
            />
            <span>{RULE_LABEL[r]}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className={`control ${styles.floors}`} disabled={rule !== "protection"}>
        <legend className="control-label">
          The least score, out of 10, a region needs on each to count as one a household of US
          citizens can reach
          {rule !== "protection" ? " (the protection rule only)" : ""}
        </legend>
        {FLOOR_KEYS.map((k) => (
          <label key={k} className={styles.floor}>
            <span>{capitalise(FLOOR_WORDS[k])}</span>
            <select
              value={floors[k]}
              onChange={(e) => setFloors((f) => ({ ...f, [k]: Number(e.target.value) }))}
            >
              {FLOORS.map((n) => (
                <option key={n} value={n}>
                  {n === REACH_FLOORS[k] ? `${n}, as published` : n}
                </option>
              ))}
            </select>
          </label>
        ))}
      </fieldset>
      <div className="explorer-controls">
        <div className="control">
          <label htmlFor={`${uid}-balance`} className="control-label">
            Protection or practicality
          </label>
          <input
            id={`${uid}-balance`}
            type="range"
            min={BALANCE.min}
            max={BALANCE.max}
            step={BALANCE.step}
            value={balance}
            onChange={(e) => setBalance(Number(e.target.value))}
            aria-valuetext={`Protection ${Math.round(balance * 100)}%, practicality ${Math.round((1 - balance) * 100)}%`}
          />
          <p className="control-value">
            <span>Practicality {Math.round((1 - balance) * 100)}%</span>
            <span>Protection {Math.round(balance * 100)}%</span>
          </p>
          {rule === "protection" ? (
            <p className="muted">
              The protection rule ranks on protection alone, so this and the legal gate move only
              the balanced rule&apos;s pick.
            </p>
          ) : null}
        </div>
        <fieldset className="control">
          <legend className="control-label">How much worse is each level of severity?</legend>
          <div className="segmented">
            {[SEVERITY_STEP_CHOICES.low, SEVERITY_STEP, SEVERITY_STEP_CHOICES.high].map((s) => (
              <label key={s}>
                <input
                  type="radio"
                  name={`${uid}-step`}
                  value={s}
                  checked={step === s}
                  onChange={() => setStep(s)}
                />
                <span>{s}×</span>
              </label>
            ))}
          </div>
          <p className="control-value">
            Each level counts {timesWord(step)} the one below
            {step === SEVERITY_STEP ? ", as published" : ""}.
          </p>
        </fieldset>
        <fieldset className="control">
          <legend className="control-label">Threats with no published probability</legend>
          <div className="segmented">
            {[null, ...UNKNOWN_P_CHOICES].map((p) => (
              <label key={p ?? "none"}>
                <input
                  type="radio"
                  name={`${uid}-unknown`}
                  value={p ?? "none"}
                  checked={unknown === p}
                  onChange={() => setUnknown(p)}
                />
                <span>{p === null ? "Leave out" : percent(p)}</span>
              </label>
            ))}
          </div>
          <p className="control-value">
            {unknown === null
              ? "They carry no weight, as published."
              : `Each counts as a ${percent(unknown)} chance over 25 years.`}
          </p>
        </fieldset>
        <div className={`control ${styles.checks}`}>
          <label className="check">
            <input type="checkbox" checked={gate} onChange={(e) => setGate(e.target.checked)} />
            <span>
              Cap practicality by the legal gates (as published): no more than{" "}
              {timesWord(GATE_FACTOR)} the lowest of{" "}
              {listText(LEGAL_GATES.map((g) => FLOOR_WORDS[g as keyof typeof FLOOR_WORDS] ?? g))}
            </span>
          </label>
          <label className="check">
            <input type="checkbox" checked={equal} onChange={(e) => setEqual(e.target.checked)} />
            <span>Weigh every protection criterion the same</span>
          </label>
        </div>
      </div>

      <details className={styles.more}>
        <summary>
          Each criterion&apos;s weight
          {Object.keys(settings?.scale ?? {}).length
            ? `: ${numberWord(Object.keys(settings?.scale ?? {}).length)} changed`
            : ""}
        </summary>
        <p className="muted">
          A multiplier on the weight the threats give each criterion: 0 leaves it out, 2 counts it
          double. The weight beside each is the published one, then the one these settings give.
        </p>
        <div className={styles.axes}>
          {AXES.map((axis) => (
            <fieldset key={axis.id} className={styles.axis}>
              <legend className="control-label">{axis.label}</legend>
              <ul className={styles.criteria}>
                {criteria
                  .filter((c) => c.axis === axis.id)
                  .sort((a, b) => b.weight - a.weight)
                  .map((c) => {
                    const now = result.ok ? (result.weights[c.id] ?? 0) : null;
                    return (
                      <li key={c.id}>
                        <label htmlFor={`${uid}-scale-${c.id}`} className={styles.criterion}>
                          <span>{c.label}</span>
                          <span className="muted">
                            weight {c.weight.toFixed(1)}
                            {now !== null && Math.abs(now - c.weight) > 0.05
                              ? `, now ${now.toFixed(1)}`
                              : ""}
                          </span>
                        </label>
                        <select
                          id={`${uid}-scale-${c.id}`}
                          value={scale[c.id] ?? 1}
                          onChange={(e) =>
                            setScale((s) => ({ ...s, [c.id]: Number(e.target.value) }))
                          }
                        >
                          {MULTIPLIERS.map((m) => (
                            <option key={m} value={m}>
                              {multiplierLabel(m)}
                            </option>
                          ))}
                        </select>
                      </li>
                    );
                  })}
              </ul>
            </fieldset>
          ))}
        </div>
      </details>

      <details className={styles.more}>
        <summary>
          Regions left out
          {exclude.length ? `: ${numberWord(exclude.length)}` : ""}
        </summary>
        <p className="muted">A region left out is still ranked, but the rule may not pick it.</p>
        <fieldset className={styles.regions}>
          <legend className="sr-only">Regions the rule may not pick</legend>
          {[...regions]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((r) => (
              <label key={r.id} className="check">
                <input
                  type="checkbox"
                  checked={exclude.includes(r.id)}
                  onChange={(e) =>
                    setExclude((x) =>
                      e.target.checked ? [...x, r.id] : x.filter((id) => id !== r.id),
                    )
                  }
                />
                <span>{r.name}</span>
              </label>
            ))}
        </fieldset>
      </details>

      <div className={styles.summary} aria-live="polite">
        <H className={styles.title}>What the rule picks</H>
        <p>
          {settings
            ? `${capitalise(rankingWords(settings, names).join("; "))}.`
            : "As published: nothing is changed."}{" "}
          <button type="button" className="btn quiet small" disabled={!settings} onClick={reset}>
            Reset these controls to the published ranking
          </button>
        </p>
        {result.ok && shown ? (
          <>
            <dl className={styles.picks}>
              <div data-pick="shown">
                <dt>Shown under these settings</dt>
                <dd>
                  <strong>{name_(shown.primary)}</strong>
                  {shownBackups(shown, name_)}
                </dd>
              </div>
              <div data-pick="published">
                <dt>The research&apos;s decision</dt>
                <dd>
                  <strong>{name_(published.primary)}</strong>, with backups{" "}
                  {listText(published.backups.map(name_))}
                </dd>
              </div>
              {(["protection", "balanced"] as const).map((r) => (
                <div key={r} data-pick={r}>
                  <dt>
                    {RULE_NAME[r]}
                    {r === rule ? ", in force" : ""}
                  </dt>
                  <dd>{rulePick(result.choices[r], name_)}</dd>
                </div>
              ))}
            </dl>
            <p className={styles.verdict} data-same={shown.primary === published.primary}>
              {shown.primary === published.primary
                ? "The same first choice as the research's."
                : `A different first choice: ${name_(shown.primary)} instead of ${name_(published.primary)}.`}
            </p>
          </>
        ) : !result.ok ? (
          <p className="form-error" data-problem>
            {result.message}
          </p>
        ) : null}
      </div>

      {result.ok ? (
        <div>
          <H2 className={styles.title}>
            {rule === "protection"
              ? `The top ten on protection, of the ${rows.length} regions every household can reach`
              : "The top ten overall"}
          </H2>
          <TableScroll label="Top ten under these settings">
            <table className="data">
              <thead>
                <tr>
                  <th scope="col" className="num">
                    Place
                  </th>
                  <th scope="col">Region</th>
                  <th scope="col" className="num">
                    Protection
                  </th>
                  <th scope="col" className="num">
                    Practicality
                  </th>
                  <th scope="col" className="num">
                    Overall
                  </th>
                  <th scope="col" className="num">
                    Top {TOP_PLACES} in
                  </th>
                  <th scope="col" className="num">
                    As published
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 10).map((r) => {
                  const ranks =
                    rule === "protection" ? r.protection_variant_ranks : r.variant_ranks;
                  const place = rule === "protection" ? r.protection_rank : r.rank;
                  const was = publishedPlace[rule].get(r.id);
                  return (
                    <tr key={r.id} data-region={r.id}>
                      <td className="num">{place}</td>
                      <th scope="row">
                        {name_(r.id)}
                        {r.id === shown?.primary ? (
                          <span className="tag">Picked</span>
                        ) : shown?.backups.includes(r.id) ? (
                          <span className="tag">Backup</span>
                        ) : exclude.includes(r.id) ? (
                          <span className="tag">Left out</span>
                        ) : null}
                      </th>
                      <td className="num">{r.resilience.toFixed(1)}</td>
                      <td className="num">{r.feasibility.toFixed(1)}</td>
                      <td className="num">{r.overall.toFixed(1)}</td>
                      <td className="num">
                        {topCount(ranks)} of {ranks.length}
                      </td>
                      <td className="num">{was ?? "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableScroll>
        </div>
      ) : null}
    </div>
  );
}
