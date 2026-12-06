import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { SettingsNotice } from "@/components/SettingsNotice";
import { SystemDiagram } from "@/components/SystemDiagram";
import { VillageCalculator } from "@/components/VillageCalculator";
import { choice } from "@/lib/choice";
import { borrowedNote, choicesNote } from "@/lib/decision-country";
import { decisionsFor, VERDICTS } from "@/lib/decisions";
import { countryName } from "@/lib/proposals";
import { ground, grounds } from "@/lib/terrain";
import { INPUT_LABELS, villageData } from "@/lib/village";
import { readSettings } from "@/server/settings";

export const metadata: Metadata = {
  title: "Village",
  description:
    "What 10 to 100 people need to live well on their own land: water, food, power, heat, homes and care, sized from sourced inputs and costed with their uncertainty.",
};

export default async function VillagePage() {
  const v = villageData();
  const ch = choice(await readSettings());
  const primary = ch.regions[0];
  // The calculator opens on the chosen region where it has ground for the 3D village, else on the
  // research's choice, and says so.
  const chosen = primary && v.climates[primary.id] && ground(primary.id) ? primary.id : null;
  const fallback = v.climates[ch.published.primary] ? ch.published.primary : v.region.id;
  const defaultRegion = chosen ?? fallback;
  // The systems' decisions as argued for the country of the region in force (data/SCHEMA.md).
  const country = primary?.region.country ?? "";
  const where = countryName(country) ?? country;
  const choices = decisionsFor(country).filter((d) => d.area === "systems");
  const borrowed = choicesNote(choices, where);
  return (
    <>
      <PageHead
        eyebrow="Village"
        title="What a village needs, and what it costs"
        lede="Water, food, power, heat, homes and care for 10 to 100 people, sized from sourced inputs rather than guesses. Every figure carries its range, and what nobody could price is listed instead of being counted as free."
        contents={[
          { id: "size", label: "Size it yourself" },
          { id: "systems", label: "How the systems fit together" },
          { id: "choices", label: "The choices behind each system" },
          { id: "read", label: "How to read the numbers" },
        ]}
      >
        {primary && !chosen ? (
          <p className="note" data-default-region={defaultRegion}>
            The calculator opens on the {ch.names[defaultRegion] ?? defaultRegion}: the chosen
            region, the {primary.region.name}, has no ground built for the 3D village yet.
          </p>
        ) : null}
        <SettingsNotice c={ch} />
        {borrowed ? (
          <p className="note" data-borrowed-choices="">
            {borrowed} <a href="#choices">The choices</a>
          </p>
        ) : null}
      </PageHead>
      <section className="section" aria-labelledby="size">
        <div className="wrap stack" style={{ "--stack": "1.25rem" } as React.CSSProperties}>
          <div className="prose">
            <h2 id="size">Size it yourself</h2>
            <p>
              Choose how many people, what they eat and where, and every figure below follows: what
              each system costs to build, the land it needs, and what moves the cost most.
            </p>
          </div>
          <VillageCalculator
            inputs={v.inputs}
            climates={v.climates}
            regions={v.regions}
            defaultRegion={defaultRegion}
            labels={INPUT_LABELS}
            grounds={grounds()}
          />
        </div>
      </section>
      <section className="section" aria-labelledby="systems">
        <div className="wrap stack stack-5">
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
      <section className="section" aria-labelledby="choices">
        <div className="wrap stack stack-5">
          <div className="prose">
            <h2 id="choices">The choices behind each system</h2>
            <p>
              Each system&apos;s design is a decision, argued from the climate, law and prices of
              the place it is for and set against its strongest alternative. The reasons and their
              sources are on <Link href="/decisions#systems">the decisions page</Link>.
            </p>
          </div>
          <ul className="village-choices" aria-label="The systems' decisions">
            {choices.map((d) => (
              <li key={d.id} className="card decision" data-decision={d.id}>
                <header>
                  <h3>{d.question}</h3>
                  <span className={`tag verdict-${d.verdict}`}>{VERDICTS[d.verdict].label}</span>
                </header>
                <p>{d.recommendation}</p>
                {d.borrowed ? (
                  <p className="note decision-borrowed" data-borrowed={d.borrowed}>
                    {borrowedNote(d.borrowed, where)}
                  </p>
                ) : null}
                <p className="decision-meta">
                  <Link href={`/decisions#${d.id}`}>Why, and the alternative</Link>
                  <Link href={d.link.href}>{d.link.label}</Link>
                </p>
              </li>
            ))}
          </ul>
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
