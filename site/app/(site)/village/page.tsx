import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { SystemDiagram } from "@/components/SystemDiagram";
import { VillageCalculator } from "@/components/VillageCalculator";
import { siteData } from "@/lib/location";
import { sources } from "@/lib/sources";
import { INPUT_LABELS, villageData } from "@/lib/village";

export const metadata: Metadata = {
  title: "Village",
  description:
    "What 10 to 100 people need to live well on their own land: water, food, power, heat, homes and care, sized from sourced inputs and costed with their uncertainty.",
};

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
