import { TOP_PLACES } from "@asylon/model";
import Link from "next/link";
import { Cites } from "@/components/Cites";
import { type Choice, choice } from "@/lib/choice";
import { GROUPS } from "@/lib/location";
import { inSentence, numberWord } from "@/lib/text";

type Chosen = Choice["regions"][number];

const acres = (n: number) => Math.round(n).toLocaleString("en-US");

function LandLine({ c, people }: { c: Chosen; people: number }) {
  if (!c.land) return null;
  return (
    <p>
      The capacity model puts the land {people} people need here at about{" "}
      <strong>{acres(c.land.plant.value)} acres</strong> on a mostly plant diet (
      {acres(c.land.plant.low)} to {acres(c.land.plant.high)}) and{" "}
      <strong>{acres(c.land.meat.value)} acres</strong> with more meat, before paths, margins and
      streamside buffers. <Link href="/village">Size it yourself</Link>.
    </p>
  );
}

function Region({ c, people, variants }: { c: Chosen; people: number; variants: number }) {
  const primary = c.role === "primary";
  return (
    <article className={`card choice ${primary ? "primary" : "backup"}`}>
      <p className="eyebrow">
        {primary ? "Chosen" : "Backup"} · {GROUPS[c.region.group]} · overall{" "}
        {c.region.overall.toFixed(1)}
      </p>
      <h3>
        <Link href={`/location/${c.id}`}>{c.region.name}</Link>
      </h3>
      <p className="choice-headline">{c.headline}</p>
      <div className={primary ? "grid grid-2 choice-cols" : "stack choice-cols"}>
        <div>
          <h4>Why</h4>
          <ul>
            <li>
              In the top {numberWord(TOP_PLACES)} under {c.topFive} of the {variants} ways of
              weighting <a href="#robust">tested below</a>.
            </li>
            {c.why.map((w) => (
              <li key={w.text}>
                {w.text}
                <Cites keys={w.sources} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4>Against</h4>
          <ul>
            {c.costliest.length ? (
              <li>
                Its weakest protection scores, of 10:{" "}
                {c.costliest.map((k, n) => (
                  <span key={k.id}>
                    {n ? "; " : ""}
                    {inSentence(k.label)}, <strong>{k.score.toFixed(1)}</strong>
                  </span>
                ))}
                .
              </li>
            ) : null}
            {c.against.map((w) => (
              <li key={w.text}>
                {w.text}
                <Cites keys={w.sources} />
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="choice-parcel">
        <h4>What a parcel there must have</h4>
        <LandLine c={c} people={people} />
        <p>
          Look first in{" "}
          {c.parcel.search.map((s, i) => (
            <span key={s.name}>
              {i ? "; or " : ""}
              <strong>{s.name}</strong>: {s.why.charAt(0).toLowerCase() + s.why.slice(1, -1)}
              <Cites keys={s.sources} />
            </span>
          ))}
          .
        </p>
        <ul>
          {c.parcel.conditions.map((w) => (
            <li key={w.text}>
              {w.text}
              <Cites keys={w.sources} />
            </li>
          ))}
        </ul>
        {c.next.length ? (
          <>
            <h4>{primary ? "Before buying" : "Next"}</h4>
            <ul>
              {c.next.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </>
        ) : null}
        {primary ? (
          <p>
            <Link className="btn quiet" href="/location/parcel">
              The parcel checklist: what to measure, and the numbers to look for
            </Link>
          </p>
        ) : null}
      </div>
    </article>
  );
}

/** Every source the choice cites, for the source list at the end of the page that holds it. */
export function choiceSourceKeys(): string[] {
  return choice().regions.flatMap((c) => [
    ...c.why.flatMap((w) => w.sources),
    ...c.against.flatMap((w) => w.sources),
    ...c.parcel.search.flatMap((s) => s.sources),
    ...c.parcel.conditions.flatMap((w) => w.sources),
  ]);
}

/** The decision, with its reasons, its case against and its parcel conditions. */
export function ChoiceSection() {
  const ch = choice();
  const [primary, ...backups] = ch.regions;
  if (!primary) return null;
  return (
    <section className="section" aria-labelledby="choice">
      <div className="wrap stack" style={{ "--stack": "1.5rem" } as React.CSSProperties}>
        <div className="prose">
          <h2 id="choice">The choice</h2>
          <p>
            Decided {ch.decided}, by a rule written down before the last corrections came in: the
            region that stays in the top {numberWord(TOP_PLACES)} under the most of the assumptions{" "}
            <a href="#robust">tested below</a>, then backups from other countries, so that a backup
            does not fail for the same national reasons as the first choice. The first choice is
            where a village can be built now; the backups are where the plan goes if what threatens
            the first one is national.
          </p>
        </div>
        <Region c={primary} people={ch.people} variants={ch.variants} />
        <div className="grid grid-2">
          {backups.map((c) => (
            <Region key={c.id} c={c} people={ch.people} variants={ch.variants} />
          ))}
        </div>
        <p>
          <Link className="btn quiet" href="/research/legal-backups">
            How a village would be held in the backup countries: the entities, land rules, planning
            and costs
          </Link>
        </p>
      </div>
    </section>
  );
}
