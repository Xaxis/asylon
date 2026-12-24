import {
  daysInWords,
  fillTarget,
  PHASE0_WHEN,
  PHASE0_WHEN_LABEL,
  type Phase0ItemPlan,
  type Phase0LinePlan,
  type Phase0Plan,
  phase0Plan,
  type Range,
} from "@asylon/model";
import type { Metadata } from "next";
import Link from "next/link";
import { CitedText, shortCite } from "@/components/Cites";
import { PageHead } from "@/components/PageHead";
import { Household, HouseholdPicker, type HouseholdTable, Per } from "@/components/Phase0Household";
import { PortalLink } from "@/components/PortalLink";
import { PrintButton } from "@/components/PrintButton";
import { SourceList } from "@/components/SourceList";
import { TableScroll } from "@/components/TableScroll";
import { citedKeys } from "@/lib/cite";
import { trails } from "@/lib/crumbs";
import { monthSpan } from "@/lib/format";
import { SITE } from "@/lib/site";
import { sources } from "@/lib/sources";
import { inputSources, phase0, phase0Href, phase0Inputs } from "@/server/phase0";

export const metadata: Metadata = {
  title: "Phase 0 checklist",
  description:
    "What one household can do now, wherever it lives, sized and priced for its own number of people, in the order to do it. Printable.",
};

const SELF = "/roadmap/phase-0";
/** The household sizes the reader can pick, and the one the page is printed and served at. */
const SIZES = [1, 2, 3, 4, 5, 6];
const DEFAULT_PEOPLE = 2;

const dollars = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const spread = (r: Range) => Math.round(r.low) !== Math.round(r.high);
const between = (r: Range) => (spread(r) ? `${dollars(r.low)} to ${dollars(r.high)}` : "");
const amount = (n: number) =>
  Number.isInteger(n)
    ? n.toLocaleString("en-US")
    : n >= 10
      ? Math.round(n).toLocaleString("en-US")
      : n.toFixed(1);
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const peopleText = (n: number) => `${n} ${plural(n, "person", "people")}`;

/** "28 gallons, in 4 containers of 7 gallons". */
function quantityText(l: Phase0LinePlan): string {
  const q = `${amount(l.quantity)} ${plural(l.quantity, l.unit, l.units)}`;
  if (!l.packs) return q;
  const { count, size, unit } = l.packs;
  return `${q}, in ${count} ${plural(count, unit, `${unit}s`)} of ${amount(size)} ${plural(size, l.unit, l.units)}`;
}

/** Every figure that changes with the household's size, worded, keyed for <Per>. */
function figures(p: Phase0Plan): Record<string, string> {
  const out: Record<string, string> = { people: peopleText(p.people) };
  for (const it of p.items) {
    if (it.cost) {
      out[`${it.id}.cost`] = dollars(it.cost.value);
      out[`${it.id}.range`] = between(it.cost);
    }
    it.lines.forEach((l, i) => {
      out[`${it.id}.${i}.q`] = quantityText(l);
      if (l.cost) out[`${it.id}.${i}.c`] = dollars(l.cost.value);
    });
  }
  for (const k of ["month", "quarter", "year", "all", "optional"] as const) {
    out[`t.${k}`] = dollars(p.totals[k].value);
    out[`t.${k}.r`] = between(p.totals[k]);
  }
  return out;
}

function ItemCost({ it }: { it: Phase0ItemPlan }) {
  if (it.cost)
    return (
      <span className="p0-cost">
        <span className="p0-cost-num">
          <Per k={`${it.id}.cost`} />
        </span>
        {spread(it.cost) ? (
          <span className="p0-cost-range">
            <Per k={`${it.id}.range`} />
          </span>
        ) : null}
        {it.optional ? <span className="p0-cost-range">Not in the totals</span> : null}
      </span>
    );
  return (
    <span className="p0-cost">
      <span className="p0-cost-none">{it.no_cost ? "Nothing to buy" : "Not priced"}</span>
    </span>
  );
}

function Item({
  it,
  target,
  guideTitle,
}: {
  it: Phase0ItemPlan;
  target: Phase0Plan["target"];
  guideTitle?: string;
}) {
  // The guidance is on this page, so its anchor is enough.
  const href = it.guide ? `#${it.guide}` : phase0Href(it);
  // One label per publisher and year ("Best Buy 2026" once, not five times); the source list at
  // the foot names every one.
  const all = sources();
  const seen = new Set<string>();
  const keys = [...new Set(it.lines.flatMap((l) => l.inputs.flatMap(inputSources)))].filter((k) => {
    const label = shortCite(all.get(k), k);
    if (seen.has(label)) return false;
    seen.add(label);
    return true;
  });
  return (
    <li className="p0-item">
      <span className="box" aria-hidden="true" />
      <div className="p0-body">
        <div className="p0-head">
          <strong className="p0-label">{fillTarget(it.label, target)}</strong>
          <ItemCost it={it} />
        </div>
        {it.optional ? <p className="p0-if">{it.optional}.</p> : null}
        {it.lines.length ? (
          <ul className="p0-lines">
            {it.lines.map((l, i) => (
              <li key={l.what}>
                <span>
                  {/* One thing for the household needs no count. */}
                  {l.per === "household" && l.quantity === 1 && !l.packs ? (
                    l.what
                  ) : (
                    <>
                      {l.what}: <Per k={`${it.id}.${i}.q`} />
                    </>
                  )}
                </span>
                <span className="p0-line-cost">
                  {l.cost ? <Per k={`${it.id}.${i}.c`} /> : "not priced"}
                </span>
                {l.unpriced ? <span className="p0-line-why">{l.unpriced}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
        <p className="checklist-why">
          <CitedText text={fillTarget(it.why, target)} keys={keys} />
          {href?.startsWith("#") ? (
            <>
              {" "}
              <a href={href} className="p0-how no-print">
                How
                {guideTitle ? <span className="sr-only">: {guideTitle}</span> : null}
              </a>
            </>
          ) : href && href !== SELF ? (
            <>
              {" "}
              <Link href={href} className="p0-how no-print">
                More
              </Link>
            </>
          ) : null}
        </p>
      </div>
    </li>
  );
}

export default function Phase0Page() {
  const data = phase0();
  const inputs = phase0Inputs();
  const plans = new Map(SIZES.map((n) => [n, phase0Plan(data, inputs, n)]));
  const shown = plans.get(DEFAULT_PEOPLE) as Phase0Plan;
  const table: HouseholdTable = Object.fromEntries([...plans].map(([n, p]) => [n, figures(p)]));
  const t = data.target;
  const fill = (s: string) => fillTarget(s, t);
  // The guidance names sourced numbers by input id, {id}: printed from data/inputs, never typed.
  // The target's {start} and {goal} are filled first.
  const fillInputs = (s: string) =>
    fill(s).replace(/\{([a-z0-9_]+)\}/g, (_m, id: string) => {
      const v = inputs[id]?.value;
      if (typeof v !== "number") throw new Error(`phase-0: input ${id} has no value`);
      return v.toLocaleString("en-US", { maximumFractionDigits: 2 });
    });
  const optional = shown.items.filter((i) => i.optional && i.cost);
  const count = shown.items.length;

  // Every source the page cites, in order: the prices first, then the guidance.
  const keys = [
    ...citedKeys(t.why),
    ...shown.items.flatMap((i) => [
      ...citedKeys(i.why),
      ...i.lines.flatMap((l) => l.inputs.flatMap(inputSources)),
    ]),
    ...data.household.flatMap((g) => g.text.flatMap(citedKeys)),
  ];
  // When the prices were read: the months their sources were opened, first and last.
  const pricesRead = shown.items
    .flatMap((i) => i.lines.flatMap((l) => l.inputs.flatMap(inputSources)))
    .map((k) => sources().get(k)?.accessed?.slice(0, 7))
    .filter((m): m is string => !!m);

  return (
    <>
      <PageHead
        trail={trails.phase0}
        title="Start where you are"
        lede={fill(data.note)}
        contents={[
          { id: "p0-plan", label: "The goal" },
          ...PHASE0_WHEN.map((w) => ({ id: `p0-${w}`, label: PHASE0_WHEN_LABEL[w] })),
          { id: "p0-sizes", label: "Totals by household size" },
          { id: "household", label: "How, for a household" },
        ]}
      >
        <p className="head-actions no-print">
          <PrintButton />
          <PortalLink className="btn quiet if-out" href="/signin?next=/members/phase-0">
            Track it with an account
          </PortalLink>
          <PortalLink className="btn quiet if-in" href="/members/phase-0">
            Track it in your portal
          </PortalLink>
        </p>
      </PageHead>

      <Household table={table} initial={DEFAULT_PEOPLE}>
        <section className="section" aria-labelledby="p0-plan">
          <div className="wrap">
            <div className="checklist p0">
              <div className="p0-intro">
                <h2 id="p0-plan" className="p0-target">
                  {daysInWords(t.start_days).replace(/^./, (c) => c.toUpperCase())} to start,{" "}
                  {daysInWords(t.goal_days)} as the goal
                </h2>
                <p>
                  <CitedText text={fillInputs(t.why)} />
                </p>
                <HouseholdPicker sizes={SIZES} />
                <p className="p0-for" aria-live="polite">
                  Sized and priced for a household of{" "}
                  <strong>
                    <Per k="people" />
                  </strong>
                  . Each item says what to have, how much and what it costs.
                </p>
                <dl className="facts p0-totals">
                  {(["month", "quarter", "year", "all"] as const).map((k) => (
                    <div key={k}>
                      <dt>{k === "all" ? "In all" : PHASE0_WHEN_LABEL[k]}</dt>
                      <dd>
                        <Per k={`t.${k}`} />
                      </dd>
                      {spread(shown.totals[k]) ? (
                        <dd className="facts-note">
                          <Per k={`t.${k}.r`} />
                        </dd>
                      ) : null}
                    </div>
                  ))}
                </dl>
                <p className="p0-note">
                  Each figure is at a typical price; below it, every item bought at the cheapest
                  price quoted for it, then at the dearest. Prices are US, as quoted{" "}
                  {monthSpan(pricesRead)}. Left out of the totals: {shown.unpriced.length} things no
                  honest price fits, <a href="#p0-unpriced">listed below</a>
                  {optional.length ? (
                    <>
                      , and {optional.map((i) => i.optional?.toLowerCase()).join(", ")},{" "}
                      {optional.length === 1 ? "the keys" : "those items"} (<Per k="t.optional" />)
                    </>
                  ) : null}
                  .
                </p>
              </div>

              {PHASE0_WHEN.map((w, wi) => {
                const items = shown.items.filter((i) => i.when === w);
                return (
                  <section key={w} className="checklist-group" aria-labelledby={`p0-${w}`}>
                    <h2 id={`p0-${w}`}>
                      <span className="checklist-num">{wi + 1}</span> {PHASE0_WHEN_LABEL[w]}
                      <span className="p0-group-sum">
                        <Per k={`t.${w}`} />
                      </span>
                    </h2>
                    <ul>
                      {items.map((it) => (
                        <Item
                          key={it.id}
                          it={it}
                          target={t}
                          guideTitle={data.household.find((g) => g.id === it.guide)?.title}
                        />
                      ))}
                    </ul>
                  </section>
                );
              })}

              <section className="checklist-group" aria-labelledby="p0-sizes">
                <h2 id="p0-sizes">Totals by household size</h2>
                <TableScroll label="Totals by household size">
                  <table className="data">
                    <thead>
                      <tr>
                        <th scope="col">People</th>
                        {PHASE0_WHEN.map((w) => (
                          <th key={w} scope="col" className="r">
                            {PHASE0_WHEN_LABEL[w]}
                          </th>
                        ))}
                        <th scope="col" className="r">
                          In all
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...plans].map(([n, p]) => (
                        <tr key={n}>
                          <th scope="row">{n}</th>
                          {PHASE0_WHEN.map((w) => (
                            <td key={w} className="r">
                              {dollars(p.totals[w].value)}
                            </td>
                          ))}
                          <td className="r">{dollars(p.totals.all.value)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableScroll>
              </section>

              <section className="checklist-group" aria-labelledby="p0-unpriced">
                <h2 id="p0-unpriced">Left out of the totals</h2>
                <ul className="p0-left-out">
                  {shown.unpriced.map((u) => {
                    const it = shown.items.find((i) => i.id === u.id);
                    return (
                      <li key={`${u.id}-${u.what}`}>
                        <strong>{it ? fill(it.label) : u.id}</strong>: {u.what}. {u.why}
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>
          </div>
        </section>
      </Household>

      <section className="section p0-guide" aria-labelledby="household">
        <div className="wrap">
          <div className="prose">
            <h2 id="household">How, for a household</h2>
            {data.household.map((g) => (
              <section key={g.id} aria-labelledby={g.id}>
                <h3 id={g.id}>{g.title}</h3>
                {g.text.map((p) => (
                  <p key={p.slice(0, 40)}>
                    <CitedText text={fillInputs(p)} />
                  </p>
                ))}
                {g.links?.length ? (
                  <p className="no-print">
                    {g.links.map((l, i) => (
                      <span key={l.href}>
                        {i ? " · " : null}
                        <Link href={l.href}>{l.label}</Link>
                      </span>
                    ))}
                  </p>
                ) : null}
              </section>
            ))}
            <SourceList keys={keys} />
            <p className="muted checklist-foot">
              {count} things, none urgent, all worth doing. {SITE.name} · {SITE.domain}
              {SELF}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
