import type { HouseholdFigureId, Range } from "@asylon/model";
import Link from "next/link";
import { decisions } from "@/lib/decisions";
import { usd } from "@/lib/format";
import { type Figure, type MoneyStep, moneyPath, type MoneyPath as Path } from "@/lib/money";
import styles from "./MoneyPath.module.css";

/** Small whole numbers in words, as a sentence reads them; anything larger as digits. */
const WORDS = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");
const say = (n: number) => WORDS[n] ?? n.toLocaleString("en-US");

/** Who a figure is for, beside its amount. */
const FOR: Record<HouseholdFigureId, (m: Path) => string> = {
  founding_fund: () => "Your part, once",
  land: () => "Your share, once",
  holding: () => "A month, until you move in",
  build_first: (m) => `A household in the first homes, for ${m.first.people} people`,
  build_later: (m) => `A household in the later homes, up to ${m.village.people} people`,
  dues_first: (m) => `A month, while ${m.first.people} people live there`,
  dues: (m) => `A month, in the village of ${m.village.people}`,
};

/** A founders' share as the circle's two ends; anything else as its central figure. */
function amount(f: Figure): string {
  const month = f.per === "month" ? " a month" : "";
  const shared = f.households[0] !== f.households[1];
  return shared
    ? `${usd(f.most.value)} to ${usd(f.fewest.value)}${month}`
    : `${usd(f.most.value)}${month}`;
}
/** The estimate's spread: the low end with the most founders to the high end with the fewest. */
const spread = (f: Figure) => `${usd(f.most.low)} to ${usd(f.fewest.high)}`;
const lost = (r: { most: Range; fewest: Range }) =>
  r.most.value === r.fewest.value
    ? usd(r.most.value)
    : `${usd(r.most.value)} to ${usd(r.fewest.value)}`;

function Step({ s, m, asks }: { s: MoneyStep; m: Path; asks: Record<string, string> }) {
  const shown = s.size.map((id) => m.figures[id]).filter((f): f is Figure => Boolean(f));
  const risk = s.risk_at ? m.figures[s.risk_at]?.at_risk : null;
  return (
    <li className={styles.step}>
      <p className={styles.phase}>
        {m.phases[s.phase]?.label}: {m.phases[s.phase]?.title}
      </p>
      <h3>{s.title}</h3>
      <p className={styles.what}>{s.what}</p>
      <dl className={styles.facts}>
        <div>
          <dt>You pay</dt>
          <dd>
            {shown.length ? (
              shown.map((f) => (
                <span key={f.id} className={styles.amount}>
                  {amount(f)}
                  <span className={styles.who}>
                    {FOR[f.id](m)}; estimates run {spread(f)}
                    {f.per === "month" ? " a month" : ""}
                  </span>
                </span>
              ))
            ) : (
              <span className={styles.amount}>Nothing</span>
            )}
          </dd>
        </div>
        <div>
          <dt>Who holds it</dt>
          <dd>{s.holds}</dd>
        </div>
        <div>
          <dt>Can it come back?</dt>
          <dd>{s.refund}</dd>
        </div>
        <div>
          <dt>At risk</dt>
          <dd>
            {risk ? <span className={styles.lose}>Could be lost by now: {lost(risk)}</span> : null}
            {s.risk}
          </dd>
        </div>
      </dl>
      <p className={styles.more}>
        {s.contract ? (
          <>
            <Link href={`/treasury/${s.contract}`}>How the contract works</Link> ·{" "}
          </>
        ) : null}
        {s.agreement ? (
          <>
            <Link href={`/charter/${s.agreement}`}>The draft agreement</Link> ·{" "}
          </>
        ) : null}
        Decided in:{" "}
        {s.decisions.map((d, i) => (
          <span key={d}>
            {i ? " · " : ""}
            <Link href={`/decisions#${d}`}>{asks[d] ?? d}</Link>
          </span>
        ))}
      </p>
    </li>
  );
}

/** The figures a household asks about first, in a strip of five, for the top of a page. */
function Summary({ m, href }: { m: Path; href: string }) {
  const f = m.figures;
  const items: [string, string, string][] = [
    ["Now, in Phase 0", "Nothing", "You pay the project nothing, and nothing here asks you to."],
  ];
  items.push([
    "Joining the cooperative",
    "Nothing",
    "It is formed first, in Phase 1, before any money is asked for; a member advances what forming it costs.",
  ]);
  if (f.founding_fund)
    items.push([
      "Founding fund",
      amount(f.founding_fund),
      "Once, for the checks on land. It can be lost.",
    ]);
  if (f.land)
    items.push([
      "Your share of the land",
      amount(f.land),
      "Once, into an escrow. You alone can take it back after a set date if the land is not bought; until then the cooperative and the escrow agent together can release it. At risk once it is spent on land.",
    ]);
  if (f.build_first)
    items.push([
      "Your share of building",
      amount(f.build_first),
      `Once, when building begins: the first homes and what they share, for ${say(m.first.people)} people, split among their ${say(m.first.households)} households. At risk until the village is built.`,
    ]);
  if (f.dues_first) items.push(["Running costs", amount(f.dues_first), "Once you live there."]);
  return (
    <>
      <dl className={styles.summary}>
        {items.map(([label, figure, note]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={styles.figure}>{figure}</dd>
            <dd>{note}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.summaryNote}>
        The land is for a village of {m.village.people}; building and running costs are for its
        first {say(m.first.people)}. All in the {m.region}, from the capacity model. {m.prices} A
        founding household pays the founding fund and the land share, each split among{" "}
        {say(m.circle[0])} to {say(m.circle[1])} households. No loan payment is included.{" "}
        <a href={href}>The whole path</a> says who holds each payment, whether it can come back, and
        what is at risk.
      </p>
    </>
  );
}

/**
 * A household's money, step by step, from data/money.json with each amount from the capacity
 * model (`householdMoney()` through site/lib/money.ts). `summary` is the strip of headline figures
 * for the top of a page, linking to the full path at `href`.
 */
export function MoneyPath({
  variant = "full",
  id = "money",
  href = "#money",
}: {
  variant?: "full" | "summary";
  id?: string;
  href?: string;
}) {
  const m = moneyPath();
  if (variant === "summary") return <Summary m={m} href={href} />;
  const unpriced = m.unpriced.map((u) => u.what.toLowerCase());
  // Read here, not in moneyPath(): only the full path links to the decisions.
  const asks = Object.fromEntries(decisions().map((d) => [d.id, d.question]));
  return (
    <div className={styles.path}>
      <div className="prose">
        <h2 id={id}>Your money, step by step</h2>
        <p>
          Every payment a household would make, in the order it would make it: who holds it, whether
          it can come back, and what is at risk at each step. The amounts are for a village of{" "}
          {m.village.people} in the {m.region}, from the capacity model, and will be replaced by
          real prices as the plan meets the land. {m.prices}
        </p>
      </div>
      <p className={`limit ${styles.circle}`}>
        The founding circle is {say(m.circle[0])} to {say(m.circle[1])} households, and it buys the
        land for the village of {m.village.people}, about {m.village.households} households. The
        first homes are for the first {m.first.people} people, about {m.first.households}{" "}
        households. Founding households whose homes come later stay where they live, keep up their
        own Phase 0, and pay only their part of holding the land until their cluster is built.
        Shares split among the founders are shown for a circle of {say(m.circle[1])}, then of{" "}
        {say(m.circle[0])}.
      </p>
      <ol className={styles.steps}>
        {m.steps.map((s) => (
          <Step key={s.id} s={s} m={m} asks={asks} />
        ))}
      </ol>
      <div className={styles.notes}>
        <p>
          The cooperative may borrow part of the build. What a household then repays each month
          depends on a lender's rate, and no lender has quoted one, so no loan payment is shown
          rather than a guess. Not yet priced at all, so the real figures will be higher:{" "}
          {unpriced.join("; ")}.
        </p>
        <p>
          Nothing here is an offer to sell, or a request to buy, a membership or any other interest.
          Any offer will be made only to members of the cooperative, in private, on terms a
          securities lawyer has approved in writing.
        </p>
      </div>
      <details className={styles.terms}>
        <summary>What the words mean</summary>
        <dl>
          {m.terms.map((t) => (
            <div key={t.term}>
              <dt>{t.term}</dt>
              <dd>{t.means}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}
