import { TOP_PLACES } from "@asylon/model";
import Link from "next/link";
import { CitedText, Cites } from "@/components/Cites";
import { type Choice, headline } from "@/lib/choice";
import { citedKeys } from "@/lib/cite";
import { GROUPS } from "@/lib/location";
import { CIRCLE } from "@/lib/settings";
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

/** Where the region stands by the rule in force, or why it is here when the founder chose it. */
function RuleLine({ c, all }: { c: Chosen; all: Choice }) {
  const standing = (
    <>
      On protection it is {c.protectionPlace} of {all.scored};{" "}
      {c.reaches
        ? "a household of US citizens could live and own land there."
        : "a household of US citizens could not both live and own land there."}
    </>
  );
  if (all.how === "pin")
    return (
      <li>
        Chosen by {all.chooser}. {standing}
      </li>
    );
  const under = all.how === "ranking";
  if (c.role !== "primary")
    return all.backupsFrom === "rule" ? (
      <li>
        The rule&apos;s next pick from another country, under the founder&apos;s weighting.{" "}
        {standing}
      </li>
    ) : (
      <li>A backup for a way the first choice could fail, not the next by rank. {standing}</li>
    );
  if (all.rule === "balanced")
    return (
      <li>
        {under
          ? "The rule's pick under the founder's weighting, with protection and practicality counted together: in"
          : "In"}{" "}
        the top {numberWord(TOP_PLACES)} overall under {c.topFive} of the {all.variants} ways of
        weighting.
      </li>
    );
  return under ? (
    <li>
      The rule&apos;s pick under the founder&apos;s weighting: of the {all.reachable} regions a
      household of US citizens can reach, in the top {numberWord(TOP_PLACES)} on protection under{" "}
      {c.topFive} of the {all.variants} ways of weighing it.
    </li>
  ) : (
    <li>
      The safest of the {all.reachable} regions a household of US citizens can reach, and in the top{" "}
      {numberWord(TOP_PLACES)} on protection under {c.topFive} of the {all.variants} ways of
      weighing it <a href="#robust">tested below</a>.
    </li>
  );
}

function Region({ c, ch }: { c: Chosen; ch: Choice }) {
  const primary = c.role === "primary";
  const w = c.writeUp;
  return (
    <article className={`card choice ${primary ? "primary" : "backup"}`} data-region={c.id}>
      <p className="eyebrow">
        {primary ? "Chosen" : "Backup"} · {GROUPS[c.region.group]} · protection{" "}
        {c.resilience.toFixed(1)}
      </p>
      <h3>
        <Link href={`/location/${c.id}`}>{c.region.name}</Link>
      </h3>
      <p className="choice-headline">
        {headline(
          c,
          "Its full write-up is not done yet: what follows is the model's scores and the region's research notes.",
        )}
      </p>
      <div className={primary ? "grid grid-2 choice-cols" : "stack choice-cols"}>
        <div>
          <h4>Why</h4>
          <ul>
            <RuleLine c={c} all={ch} />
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
                    <li key={n.text}>
                      {n.text}
                      <Cites keys={n.sources} />
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        ) : (
          <p>
            Where to look within the region, and what to check before buying, come with its full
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
          ...c.writeUp.next.flatMap((w) => w.sources),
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
        {ch.notices.choice}{" "}
        {ch.chooser === CIRCLE
          ? "These regions are the founding circle's choice, by its vote, not the result of the rule."
          : "These regions are the founder's own choice, not the result of the rule."}{" "}
        {research} <a href="#settings">What is set, and why</a>.
      </p>
    );
  if (ch.how === "ranking")
    return (
      <p>
        {ch.notices.choice} The first choice below is what the{" "}
        {ch.rule === "balanced" ? "earlier balanced" : "published"} rule picks under that weighting
        {ch.backupsFrom === "rule"
          ? ruleBackups(ch.regions.length - 1)
          : "; it is still the research's, so the backups are still the ones the research names for the ways it could fail."}{" "}
        {research} <a href="#settings">What is set, and why</a>.
      </p>
    );
  return (
    <>
      <p>
        Decided {ch.decided}, after a{" "}
        <Link href="/research/sites/primary-review">review of the rule itself</Link>. The project
        aims to be as safe as practical, so practicality now decides whether a place is open to the
        whole founding group, not how safe it counts as. The first choice is the safest of the{" "}
        {ch.reachable} regions where a household of US citizens can live and own land and a village
        is lawful (the residency scores are for US citizens; most founders are), and it has to stay
        in the top {numberWord(TOP_PLACES)} on protection across the ways of weighing it{" "}
        <a href="#robust">tested below</a>. The backups are named for the ways the first choice
        could fail, each in another country so that it does not fail for the same national reasons.
      </p>
      <p>
        {rankAlone(ch.rulePick.backups.map(name))} The earlier rule, which counted practicality
        equal to protection, picked {name(ch.balancedPick.primary)}; the review sets out the case
        for it.
      </p>
    </>
  );
}

/** Where the backups of the rule's pick under the founder's weighting come from, ending a sentence. */
function ruleBackups(n: number): string {
  const shared = "every other region it may pick is in a country already chosen";
  if (n > 1)
    return ", and the backups are its next picks from other countries, not the research's.";
  return n
    ? `, and the one backup is its next pick from another country, not the research's: ${shared}.`
    : `, with no backup: ${shared}.`;
}

/**
 * What the rule would name by rank alone. It takes each backup from a country not yet chosen, so it
 * names fewer than two when the regions that pass share too few countries.
 */
function rankAlone(backups: string[]): string {
  const shared = "every other region that passes is in a country already chosen";
  if (backups.length === 0) return `By rank alone, the rule would name no backup: ${shared}.`;
  if (backups.length === 1)
    return `By rank alone, the rule would name one backup, ${backups[0]}: ${shared}.`;
  return `By rank alone, the rule's next ${numberWord(backups.length)} would be ${listText(backups)}.`;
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
