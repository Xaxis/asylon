import { TOP_PLACES } from "@asylon/model";
import Link from "next/link";
import { Cites } from "@/components/Cites";
import { type Choice, choice } from "@/lib/choice";
import { GROUPS, siteData } from "@/lib/location";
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

function RuleLine({ c, all }: { c: Chosen; all: Choice }) {
  if (c.role === "primary")
    return (
      <li>
        The safest of the {all.reachable} regions every founding household can reach, and in the top{" "}
        {numberWord(TOP_PLACES)} on protection under {c.topFive} of the {all.variants} ways of
        weighing it <a href="#robust">tested below</a>.
      </li>
    );
  return (
    <li>
      A backup for a way the first choice could fail, not the next by rank. On protection it is{" "}
      {c.protectionPlace} of {all.scored};{" "}
      {c.reaches
        ? "every founding household could live and own land there."
        : "not every founding household could live or own land there."}
    </li>
  );
}

function Region({ c, people, all }: { c: Chosen; people: number; all: Choice }) {
  const primary = c.role === "primary";
  return (
    <article className={`card choice ${primary ? "primary" : "backup"}`}>
      <p className="eyebrow">
        {primary ? "Chosen" : "Backup"} · {GROUPS[c.region.group]} · protection{" "}
        {c.region.resilience.toFixed(1)}
      </p>
      <h3>
        <Link href={`/location/${c.id}`}>{c.region.name}</Link>
      </h3>
      <p className="choice-headline">{c.headline}</p>
      <div className={primary ? "grid grid-2 choice-cols" : "stack choice-cols"}>
        <div>
          <h4>Why</h4>
          <ul>
            <RuleLine c={c} all={all} />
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
  const data = siteData();
  const name = (id: string) => data.regions.find((x) => x.id === id)?.name ?? id;
  const runnersUp = ch.rulePick.backups.map(name);
  const earlier = name(data.choices.balanced.primary);
  return (
    <section className="section" aria-labelledby="choice">
      <div className="wrap stack stack-5">
        <div className="prose">
          <h2 id="choice">The choice</h2>
          <p>
            Decided {ch.decided}, after a{" "}
            <Link href="/research/sites/primary-review">review of the rule itself</Link>. The
            project aims to be as safe as practical, so practicality now decides whether a place is
            open to the whole founding group, not how safe it counts as. The first choice is the
            safest of the {ch.reachable} regions where members of any nationality can live and own
            land and a village is lawful, and it has to stay in the top {numberWord(TOP_PLACES)} on
            protection across the ways of weighing it <a href="#robust">tested below</a>. The
            backups are named for the ways the first choice could fail, each in another country so
            that it does not fail for the same national reasons.
          </p>
          <p>
            By rank alone, the rule's next two would be {listText(runnersUp)}. The earlier rule,
            which counted practicality equal to protection, picked {earlier}; the review sets out
            the case for it.
          </p>
        </div>
        <Region c={primary} people={ch.people} all={ch} />
        <div className="grid grid-2">
          {backups.map((c) => (
            <Region key={c.id} c={c} people={ch.people} all={ch} />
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
