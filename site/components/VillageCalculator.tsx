"use client";

import {
  type Diet,
  type InputMap,
  type Plan,
  parcelSpec,
  plan,
  type SiteClimate,
} from "@asylon/model";
import Link from "next/link";
import { useMemo, useState } from "react";
import { GroundCredit } from "@/components/GroundCredit";
import { TableScroll } from "@/components/TableScroll";
import { VillageCanvas } from "@/components/VillageCanvas";
import { usd } from "@/lib/format";
import { parcelValue } from "@/lib/parcel-format";
import { type LocalPrices, pricesNote } from "@/lib/regional";
import type { Ground } from "@/lib/terrain";

const SYSTEM_LABEL: Record<string, string> = {
  land: "Land",
  water: "Water",
  sanitation: "Sanitation and waste",
  food: "Food",
  energy: "Energy and heat",
  shelter: "Shelter",
  health: "Health",
  comms: "Communications",
  knowledge: "Knowledge and school",
  compute: "Compute",
  security: "Safety",
  economy: "Running the village",
  legal: "Legal structure",
};
const ANCHOR: Record<string, string> = {
  water: "water",
  sanitation: "sanitation-and-waste",
  food: "food",
  energy: "energy",
  shelter: "shelter",
  health: "health",
  comms: "communications",
  knowledge: "knowledge",
  compute: "compute",
  security: "security",
  economy: "economy",
  legal: "governance",
};

const num = (n: number, unit: string) => {
  if (unit === "fraction") return `${Math.round(n * 100)}%`;
  const digits = Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 10 ? 1 : 2;
  const shown = n.toLocaleString("en-US", { maximumFractionDigits: digits });
  // "1 cabins" reads as a typo: a count of exactly one takes the singular unit ("1 entity").
  const one = /ies$/.test(unit) ? unit.replace(/ies$/, "y") : unit.replace(/s$/, "");
  return `${shown} ${shown === "1" ? one : unit}`;
};
/** Model labels are written to follow a colon in prose; as a list item they start a sentence. */
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const range = (r: { low: number; high: number }, f: (n: number) => string) =>
  `${f(r.low)} to ${f(r.high)}`;

export interface RegionOption {
  id: string;
  name: string;
  rank: number;
  /** ISO code: outside the United States land shows in hectares first. */
  country: string;
}

export function VillageCalculator({
  inputs,
  prices,
  climates,
  regions,
  defaultRegion,
  defaultPeople,
  labels,
  grounds,
}: {
  inputs: InputMap;
  /** The price inputs written in another currency than the dollar (site/lib/village.ts). */
  prices: LocalPrices;
  climates: Record<string, SiteClimate>;
  regions: RegionOption[];
  defaultRegion: string;
  /** The plan's size in force (the founder's setting, else the write-up's), where the slider starts. */
  defaultPeople: number;
  /** Plain names for input ids, for the drivers chart. */
  labels: Record<string, string>;
  /** The regions with real ground for the 3D village, by id (site/lib/terrain.ts). */
  grounds: Record<string, Ground>;
}) {
  const [people, setPeople] = useState(defaultPeople);
  const [diet, setDiet] = useState<Diet>("plant");
  const [region, setRegion] = useState(defaultRegion);
  const metric = (regions.find((r) => r.id === region)?.country ?? "US") !== "US";
  const climate = climates[region] ?? climates[defaultRegion];
  // The ground of the region picked (check-data: every scored region has one).
  const land = grounds[region] ?? grounds[defaultRegion];

  const p: Plan | null = useMemo(
    () => (climate ? plan(inputs, climate, { people, diet }) : null),
    [inputs, climate, people, diet],
  );
  if (!p || !climate) return null;
  const maxCapex = Math.max(...p.systems.map((s) => s.capex.high));
  const maxSwing = Math.max(...p.drivers.map((d) => d.swing_usd), 1);
  const landRows = [
    { label: "Fields and gardens", r: p.land.cropland_acres },
    { label: "Pasture", r: p.land.pasture_acres },
    { label: "Woodlot", r: p.land.woodlot_acres },
    { label: "Homes, barns and paths", r: p.land.built_acres },
  ];
  const maxLand = Math.max(...landRows.map((l) => l.r.high), 1);
  // The water, power and soil a parcel must give this plan (its land is the chart above).
  const spec = parcelSpec(p, inputs);
  const parcel = spec.filter((n) => ["well", "stream", "hydro", "solar", "septic"].includes(n.id));
  const households = Math.round(
    p.systems.find((s) => s.system === "shelter")?.quantities.find((q) => q.id === "households")
      ?.value.value ?? 0,
  );
  const panelM2 = spec.find((n) => n.id === "solar")?.value.value ?? 0;

  return (
    <div className="calc">
      <div className="calc-controls">
        <div className="control">
          <label htmlFor="people" className="control-label">
            People
          </label>
          <input
            id="people"
            type="range"
            min={10}
            max={100}
            step={1}
            value={people}
            onChange={(e) => setPeople(Number(e.target.value))}
            aria-valuetext={`${people} people`}
          />
          <div className="control-value calc-size">
            <span className="calc-people">{people}</span>
            <fieldset className="segmented calc-presets">
              <legend className="sr-only">The sizes in the plan</legend>
              {[10, 30, 100].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={people === n}
                  onClick={() => setPeople(n)}
                >
                  {n}
                </button>
              ))}
            </fieldset>
          </div>
        </div>
        <fieldset className="control">
          <legend className="control-label">Diet</legend>
          <div className="segmented">
            {(
              [
                ["plant", "Mostly plants, with dairy and eggs"],
                ["meat", "More meat"],
              ] as const
            ).map(([id, label]) => (
              <label key={id}>
                <input
                  type="radio"
                  name="diet"
                  value={id}
                  checked={diet === id}
                  onChange={() => setDiet(id)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="control">
          <label htmlFor="region" className="control-label">
            Climate and land prices of
          </label>
          <select id="region" value={region} onChange={(e) => setRegion(e.target.value)}>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.rank}. {r.name}
                {r.id === defaultRegion ? " (the plan's region)" : ""}
              </option>
            ))}
          </select>
          <p className="facts-note">
            {region === defaultRegion ? (
              <>
                Regions are listed in the ranking&apos;s order; the plan&apos;s is the one the
                published rule chose, <Link href="/location">as the location page explains</Link>.{" "}
              </>
            ) : null}
            {pricesNote(climate, inputs, p?.inputs_used ?? [], prices)}
          </p>
        </div>
      </div>

      <dl className="hero-stats calc-totals" aria-live="polite">
        <div>
          <dt>To build</dt>
          <dd>{usd(p.totals.capex.value)}</dd>
          <dd className="facts-note">{range(p.totals.capex, usd)}</dd>
        </div>
        <div>
          <dt>Per person</dt>
          <dd>{usd(p.totals.capex_per_person.value)}</dd>
          <dd className="facts-note">{range(p.totals.capex_per_person, usd)}</dd>
        </div>
        <div>
          <dt>To run, a year</dt>
          <dd>{usd(p.totals.opex_year.value)}</dd>
          <dd className="facts-note">{usd(p.totals.opex_per_person_year.value)} a person</dd>
        </div>
        <div>
          <dt>Land</dt>
          <dd>{num(p.land.total_acres.value, "acres")}</dd>
          <dd className="facts-note">
            {range(p.land.total_acres, (n) => Math.round(n).toLocaleString("en-US"))}
          </dd>
        </div>
      </dl>

      {land ? (
        <figure className="calc-scene">
          <VillageCanvas
            mode="explore"
            terrain={land.id}
            households={households}
            panelM2={panelM2}
            cropAcres={p.land.cropland_acres.value}
            className="calc-canvas"
            label={`The village for ${people}: ${households} homes around a common house, ${Math.round(panelM2)} square metres of solar panels and ${Math.round(p.land.cropland_acres.value)} acres of fields, on real terrain: ${land.place}`}
          />
          <figcaption>
            {households} homes, {Math.round(panelM2).toLocaleString("en-US")} m² of panels and{" "}
            {num(p.land.cropland_acres.value, "acres")} of fields, drawn to scale on{" "}
            <GroundCredit land={land} />. Drag to turn it.
          </figcaption>
        </figure>
      ) : null}

      <div className="calc-grid">
        <section aria-labelledby="calc-systems">
          <h3 id="calc-systems">What it costs to build, by system</h3>
          <ul className="hbars">
            {p.systems
              .filter((s) => s.capex.high > 0)
              .map((s) => (
                <li key={s.system}>
                  <span className="hbar-label">{SYSTEM_LABEL[s.system] ?? s.system}</span>
                  <span className="hbar-track" aria-hidden="true">
                    <span
                      className="hbar-range"
                      style={{
                        left: `${(s.capex.low / maxCapex) * 100}%`,
                        width: `${((s.capex.high - s.capex.low) / maxCapex) * 100}%`,
                      }}
                    />
                    <span
                      className="hbar-fill"
                      style={{ width: `${(s.capex.value / maxCapex) * 100}%` }}
                    />
                  </span>
                  <span className="hbar-num">{usd(s.capex.value)}</span>
                </li>
              ))}
          </ul>
          <p className="muted calc-note">
            The bar is the central estimate; the pale band is the range.
          </p>
        </section>
        <section aria-labelledby="calc-land">
          <h3 id="calc-land">Land</h3>
          <ul className="hbars">
            {landRows.map((l) => (
              <li key={l.label}>
                <span className="hbar-label">{l.label}</span>
                <span className="hbar-track" aria-hidden="true">
                  <span
                    className="hbar-range"
                    style={{
                      left: `${(l.r.low / maxLand) * 100}%`,
                      width: `${((l.r.high - l.r.low) / maxLand) * 100}%`,
                    }}
                  />
                  <span
                    className="hbar-fill"
                    style={{ width: `${(l.r.value / maxLand) * 100}%` }}
                  />
                </span>
                <span className="hbar-num">{num(l.r.value, "ac")}</span>
              </li>
            ))}
          </ul>
          <h3 id="calc-parcel">What the parcel must give</h3>
          <dl className="calc-parcel">
            {parcel.map((n) => (
              <div key={n.id}>
                <dt>{n.label}</dt>
                <dd>{parcelValue(n.unit, n.value.value, metric)}</dd>
              </div>
            ))}
          </dl>
          <p className="muted calc-note">
            Central figures. How to measure each, with the ranges:{" "}
            <Link href="/location/parcel">the parcel checklist</Link>.
          </p>
          <h3 id="calc-drivers">What moves the cost most</h3>
          <p className="muted calc-note" data-drivers-note="">
            Roughly how far each input moves the cost to build either way: half the spread between
            the cost with that input at its low and at its high, every other input held central.
          </p>
          <ul className="hbars">
            {p.drivers.slice(0, 6).map((d) => (
              <li key={d.id}>
                <span className="hbar-label">{labels[d.id] ?? d.id.replaceAll("_", " ")}</span>
                <span className="hbar-track" aria-hidden="true">
                  <span
                    className="hbar-fill"
                    style={{ width: `${(d.swing_usd / maxSwing) * 100}%` }}
                  />
                </span>
                <span className="hbar-num">±{usd(d.swing_usd / 2)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <details className="calc-detail">
        <summary>Every quantity behind these totals, system by system</summary>
        <TableScroll label="Quantities table">
          <table className="data calc-table">
            <caption className="sr-only">
              What {people} people need, system by system, with the cost to build and to run each.
            </caption>
            <thead>
              <tr>
                <th scope="col">System</th>
                <th scope="col">What it takes</th>
                <th scope="col" className="num">
                  To build
                </th>
                <th scope="col" className="num">
                  A year
                </th>
              </tr>
            </thead>
            <tbody>
              {p.systems.map((s) => (
                <tr key={s.system}>
                  <th scope="row">
                    {ANCHOR[s.system] ? (
                      <Link href={`/research/village#${ANCHOR[s.system]}`}>
                        {SYSTEM_LABEL[s.system] ?? s.system}
                      </Link>
                    ) : (
                      (SYSTEM_LABEL[s.system] ?? s.system)
                    )}
                  </th>
                  <td>
                    <ul className="qty">
                      {s.quantities.map((q) => (
                        <li key={q.id}>
                          {capital(q.label)}: <strong>{num(q.value.value, q.unit)}</strong>
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="num">{s.capex.high > 0 ? usd(s.capex.value) : "None"}</td>
                  <td className="num">{s.opex_year.high > 0 ? usd(s.opex_year.value) : "None"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </details>
      {p.unpriced?.length ? (
        <div className="limit calc-unpriced">
          <h3>Not yet priced</h3>
          <p className="muted">
            These are needed but no source we could open gives a price, so they are not in the
            totals. The totals are low by their cost.
          </p>
          <ul>
            {p.unpriced.map((u) => (
              <li key={`${u.system}-${u.what}`}>
                <strong>{u.what}</strong> ({SYSTEM_LABEL[u.system] ?? u.system}): {u.why}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {p.conditional?.length ? (
        <div className="limit calc-unpriced">
          <h3>Only if the law reaches it</h3>
          <p className="muted">
            These are priced, but each applies only if a reading the research has not settled goes
            against the village, so they are not in the totals either.
          </p>
          <ul>
            {p.conditional.map((x) => (
              <li key={`${x.system}-${x.what}`}>
                <strong>{x.what}</strong> ({SYSTEM_LABEL[x.system] ?? x.system}),{" "}
                {range(x.usd, usd)}: {x.if}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
