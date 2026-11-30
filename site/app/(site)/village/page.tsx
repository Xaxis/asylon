import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { VillageCalculator } from "@/components/VillageCalculator";
import { siteData } from "@/lib/location";
import { sources } from "@/lib/sources";
import { INPUT_LABELS, villageData } from "@/lib/village";

export const metadata: Metadata = {
  title: "Village",
  description:
    "What 10 to 100 people need to live well on their own land: water, food, power, heat, homes and care, sized from sourced inputs and costed with their uncertainty.",
};

// The diagram: where each flow comes from, what it feeds, and what the village gets.
const SOURCES = [
  { id: "sun", label: "Sun", tone: "btc", to: ["power", "food"] },
  { id: "rain", label: "Rain and groundwater", tone: "water", to: ["water", "food"] },
  { id: "stream", label: "A stream, if the land has one", tone: "water", to: ["power", "water"] },
  { id: "fields", label: "Fields and pasture", tone: "lichen", to: ["food"] },
  { id: "woodlot", label: "Woodlot", tone: "earth", to: ["heat"] },
] as const;
const SYSTEMS = [
  { id: "power", label: "Power", sub: "solar, batteries, hydro" },
  { id: "water", label: "Water", sub: "well, storage, treatment" },
  { id: "food", label: "Food", sub: "gardens, fields, stores" },
  { id: "heat", label: "Heat", sub: "wood and heat pumps" },
] as const;
const W = 960;
const ROW = 64;
const H = 40 + SOURCES.length * ROW;
const COL = { src: 20, sys: 380, out: 700 };
const BOX = { src: 250, sys: 230, out: 240 };
const srcY = (i: number) => 30 + i * ROW;
const sysY = (i: number) => 30 + (i * (SOURCES.length * ROW - 50)) / (SYSTEMS.length - 1) - 4;

function SystemDiagram() {
  const sysIndex = new Map<string, number>(SYSTEMS.map((s, i) => [s.id, i]));
  const outTop = 30;
  const outH = SOURCES.length * ROW - 20;
  return (
    <figure className="plate flow">
      {/* Scrolls sideways on a phone, so it must be reachable by keyboard. */}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region needs focus to scroll */}
      <section className="flow-scroll" tabIndex={0} aria-label="System diagram">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-labelledby="flow-title flow-desc"
          className="flow-svg"
        >
          <title id="flow-title">How the village&apos;s systems feed each other</title>
          <desc id="flow-desc">
            Sun feeds power and food. Rain and groundwater feed water and food. A stream, where the
            land has one, feeds power and water. Fields and pasture feed food. The woodlot feeds
            heat. Power also pumps water and runs heat pumps. Power, water, food and heat all supply
            the village: homes, the common house, the health post, the workshop, the school, radio
            and the library.
          </desc>
          <defs>
            <marker
              id="flow-arrow"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M0 0 L8 4 L0 8 z" className="flow-head" />
            </marker>
          </defs>
          {SOURCES.flatMap((s, i) =>
            s.to.map((t) => {
              const j = sysIndex.get(t) ?? 0;
              const x1 = COL.src + BOX.src;
              const y1 = srcY(i) + 18;
              const x2 = COL.sys - 4;
              const y2 = sysY(j) + 24;
              const mx = (x1 + x2) / 2;
              return (
                <path
                  key={`${s.id}-${t}`}
                  d={`M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`}
                  className={`flow-link ${s.tone}`}
                  markerEnd="url(#flow-arrow)"
                />
              );
            }),
          )}
          {/* Power pumps water and runs heat pumps. */}
          {(["water", "heat"] as const).map((t) => {
            const j = sysIndex.get(t) ?? 0;
            const x = COL.sys + BOX.sys + 14;
            return (
              <path
                key={`power-${t}`}
                d={`M${COL.sys + BOX.sys} ${sysY(0) + 24} C${x + 20} ${sysY(0) + 24} ${x + 20} ${sysY(j) + 24} ${COL.sys + BOX.sys + 4} ${sysY(j) + 24}`}
                className="flow-link power"
                markerEnd="url(#flow-arrow)"
              />
            );
          })}
          {SYSTEMS.map((s, j) => (
            <path
              key={`out-${s.id}`}
              d={`M${COL.sys + BOX.sys} ${sysY(j) + 24} L${COL.out - 4} ${outTop + outH / 2 + (j - 1.5) * 26}`}
              className="flow-link out"
              markerEnd="url(#flow-arrow)"
            />
          ))}
          {SOURCES.map((s, i) => (
            <g key={s.id} transform={`translate(${COL.src} ${srcY(i)})`}>
              <rect width={BOX.src} height={36} rx={8} className={`flow-node src ${s.tone}`} />
              <text x={14} y={23} className="flow-label">
                {s.label}
              </text>
            </g>
          ))}
          {SYSTEMS.map((s, j) => (
            <g key={s.id} transform={`translate(${COL.sys} ${sysY(j)})`}>
              <rect width={BOX.sys} height={48} rx={8} className="flow-node sys" />
              <text x={14} y={21} className="flow-label strong">
                {s.label}
              </text>
              <text x={14} y={38} className="flow-sub">
                {s.sub}
              </text>
            </g>
          ))}
          <g transform={`translate(${COL.out} ${outTop})`}>
            <rect width={BOX.out} height={outH} rx={10} className="flow-node out" />
            <text x={18} y={34} className="flow-label strong">
              The village
            </text>
            {[
              "Homes and the common house",
              "A health post",
              "Workshop and school",
              "Radio, satellite, library",
            ].map((line, k) => (
              <text key={line} x={18} y={74 + k * 34} className="flow-sub">
                {line}
              </text>
            ))}
          </g>
        </svg>
      </section>
      <figcaption>
        Everything starts from the land and the sky. Power is the system the others lean on most: it
        pumps the water and runs the heat pumps, so it is built first and built with spare.
      </figcaption>
    </figure>
  );
}

export default function VillagePage() {
  const v = villageData();
  const choice = siteData().choice;
  const defaultRegion = v.climates[choice.primary] ? choice.primary : v.region.id;
  return (
    <>
      <PageHead
        eyebrow="Village"
        title="What a village needs, and what it costs"
        lede="Water, food, power, heat, homes and care for 10 to 100 people, sized from sourced inputs rather than guesses. Every figure carries its range, and what nobody could price is listed instead of being counted as free."
      />
      <section className="section">
        <div className="wrap">
          <VillageCalculator
            inputs={v.inputs}
            climates={v.climates}
            regions={v.regions}
            defaultRegion={defaultRegion}
            labels={INPUT_LABELS}
            terrainUrl={sources().get("usgs2026_3dep")?.url}
          />
        </div>
      </section>
      <section className="section" aria-labelledby="systems">
        <div className="wrap stack" style={{ "--stack": "1.25rem" } as React.CSSProperties}>
          <div className="prose">
            <h2 id="systems">How the systems fit together</h2>
            <p>
              A village is a handful of systems that lean on each other. The design for each one,
              how it is sized, what fails first and what changes as the village grows, is in{" "}
              <Link href="/research/village">the village write-up</Link>, and every input behind the
              numbers is in <Link href="/research/infrastructure-inputs">the inputs</Link>.
            </p>
          </div>
          <SystemDiagram />
        </div>
      </section>
      <section className="section" aria-labelledby="read">
        <div className="wrap grid grid-2">
          <div className="prose">
            <h2 id="read">How to read the numbers</h2>
            <p>
              Each figure is computed from central values, then each input is moved to its low and
              its high in turn; the range combines those swings. It is a fair picture of the
              uncertainty, not a statistical interval. Some of what moves the cost most, floor area
              above all, is a choice the members make, not an unknown.
            </p>
          </div>
          <div className="prose">
            <h2>What it is not</h2>
            <p>
              Not a quote. Prices were read in November 2026, building costs come mostly from United
              States surveys, and a real parcel adds paths, margins and streamside buffers to the
              land shown. The plan built on the <Link href="/roadmap">roadmap</Link> starts with ten
              people, not a hundred.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
