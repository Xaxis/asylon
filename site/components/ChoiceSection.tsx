import { TOP_PLACES } from "@asylon/model";
import Link from "next/link";
import { CitedText, Cites } from "@/components/Cites";
import type { Choice } from "@/lib/choice";
import { citedKeys } from "@/lib/cite";
import { GROUPS } from "@/lib/location";
import { inSentence, listText, numberWord } from "@/lib/text";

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

function Region({ c, ch }: { c: Chosen; ch: Choice }) {
  const primary = c.role === "primary";
  const w = c.writeUp;
  return (
    <article className={`card choice ${primary ? "primary" : "backup"}`} data-region={c.id}>
      <p className="eyebrow">
        {primary ? "Chosen" : "Backup"} · {GROUPS[c.region.group]} · overall {c.overall.toFixed(1)}
      </p>
      <h3>
        <Link href={`/location/${c.id}`}>{c.region.name}</Link>
      </h3>
      <p className="choice-headline">
        {w
          ? w.headline
          : "Its full write-up is not done yet: what follows is the model's scores and the region's research notes."}
      </p>
      <div className={primary ? "grid grid-2 choice-cols" : "stack choice-cols"}>
        <div>
          <h4>Why</h4>
          <ul>
            <li>
              In the top {numberWord(TOP_PLACES)} under {c.topFive} of the {ch.variants} ways of
              weighting{" "}
              {ch.weighted ? "varied from the founder's" : <a href="#robust">tested below</a>}.
            </li>
            {w
              ? w.why.map((x) => (
                  <li key={x.text}>
                    {x.text}
                    <Cites keys={x.sources} />
                  </li>
                ))
              : c.region.strengths.map((s) => (
                  <li key={s}>
                    <CitedText text={s} />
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
            {w
              ? w.against.map((x) => (
                  <li key={x.text}>
                    {x.text}
                    <Cites keys={x.sources} />
                  </li>
                ))
              : c.region.weaknesses.map((s) => (
                  <li key={s}>
                    <CitedText text={s} />
                  </li>
                ))}
          </ul>
        </div>
      </div>
      <div className="choice-parcel">
        <h4>What a parcel there must have</h4>
        <LandLine c={c} people={ch.people} />
        {w ? (
          <>
            <p>
              Look first in{" "}
              {w.parcel.search.map((s, i) => (
                <span key={s.name}>
                  {i ? "; or " : ""}
                  <strong>{s.name}</strong>: {s.why.charAt(0).toLowerCase() + s.why.slice(1, -1)}
                  <Cites keys={s.sources} />
                </span>
              ))}
              .
            </p>
            <ul>
              {w.parcel.conditions.map((x) => (
                <li key={x.text}>
                  {x.text}
                  <Cites keys={x.sources} />
                </li>
              ))}
            </ul>
            {w.next.length ? (
              <>
                <h4>{primary ? "Before buying" : "Next"}</h4>
                <ul>
                  {w.next.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        ) : (
          <p>
            Where to look within the region, and what to check before buying, come with its
            write-up. <Link href={`/location/${c.id}`}>Every score and its evidence</Link>.
          </p>
        )}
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
export function choiceSourceKeys(ch: Choice): string[] {
  return ch.regions.flatMap((c) =>
    c.writeUp
      ? [
          ...c.writeUp.why.flatMap((w) => w.sources),
          ...c.writeUp.against.flatMap((w) => w.sources),
          ...c.writeUp.parcel.search.flatMap((s) => s.sources),
          ...c.writeUp.parcel.conditions.flatMap((w) => w.sources),
        ]
      : [...c.region.strengths, ...c.region.weaknesses].flatMap(citedKeys),
  );
}

/** How the regions shown were chosen, in a paragraph: the research's rule, or the founder's. */
function How({ ch }: { ch: Choice }) {
  const name = (id: string) => ch.names[id] ?? id;
  const research = (
    <>
      The research&apos;s own choice is <strong>{name(ch.published.primary)}</strong>, with backups{" "}
      {listText(ch.published.backups.map(name))}.
    </>
  );
  if (ch.how === "pin")
    return (
      <p>
        {ch.notices.choice} These regions are the founder&apos;s own choice, not the result of the
        rule. {research} <a href="#settings">What is set, and why</a>.
      </p>
    );
  if (ch.how === "ranking")
    return (
      <p>
        {ch.notices.choice} The regions below are what the published rule picks under that
        weighting, not under the research&apos;s. {research}{" "}
        <a href="#settings">What is set, and why</a>.
      </p>
    );
  const own = ch.runnersUp.filter((id) => !ch.published.backups.includes(id));
  return (
    <>
      <p>
        Decided {ch.decided}, by a rule written down before the last corrections came in: the region
        that stays in the top {numberWord(TOP_PLACES)} under the most of the assumptions{" "}
        <a href="#robust">tested below</a>, then backups from other countries, so that a backup does
        not fail for the same national reasons as the first choice. The first choice is where a
        village can be built now; the backups are where the plan goes if what threatens the first
        one is national.
      </p>
      {own.length ? (
        <p>
          The backups are the write-up&apos;s, chosen for the ways the first choice could fail. By
          the rule alone they would be {listText(ch.runnersUp.map(name))}.
        </p>
      ) : null}
    </>
  );
}

/** The decision, with its reasons, its case against and its parcel conditions. */
export function ChoiceSection({ ch }: { ch: Choice }) {
  const [primary, ...backups] = ch.regions;
  if (!primary) return null;
  return (
    <section className="section" aria-labelledby="choice">
      <div className="wrap stack stack-5">
        <div className="prose">
          <h2 id="choice">The choice</h2>
          <How ch={ch} />
        </div>
        <Region c={primary} ch={ch} />
        <div className="grid grid-2">
          {backups.map((c) => (
            <Region key={c.id} c={c} ch={ch} />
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
