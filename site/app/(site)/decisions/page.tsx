import type { Metadata } from "next";
import Link from "next/link";
import { Cites } from "@/components/Cites";
import { PageHead } from "@/components/PageHead";
import { SourceList } from "@/components/SourceList";
import { AREAS, type Area, decisions, VERDICTS, type Verdict } from "@/lib/decisions";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Decisions",
  description:
    "Each of the plan's main choices, set against its strongest alternative and the newest evidence: what stands, what was refined, and what changed.",
};

const ORDER: Verdict[] = ["changed", "refined", "stands"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const day = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]} ${y}`;
};

export default function DecisionsPage() {
  const all = decisions();
  const areas = (Object.keys(AREAS) as Area[]).filter((a) => all.some((d) => d.area === a));
  const latest =
    all
      .map((d) => d.reviewed)
      .sort()
      .at(-1) ?? "";
  const count = (v: Verdict) => all.filter((d) => d.verdict === v).length;
  const keys = all.flatMap((d) => [...d.why.flatMap((w) => w.sources), ...d.alternative.sources]);
  return (
    <>
      <PageHead
        eyebrow="Decisions"
        title="Every choice, argued again"
        lede={`The plan's ${all.length} main choices, each set against the strongest alternative we could find and the newest evidence we could open, last on ${day(latest)}. Where the evidence moved a choice, it says so.`}
      />
      <section className="section">
        <div className="wrap stack" style={{ "--stack": "2.5rem" } as React.CSSProperties}>
          <div className="decision-tally">
            {ORDER.map((v) => (
              <div key={v} className={`stat verdict-${v}`}>
                <span className="num">{count(v)}</span>
                <strong>{VERDICTS[v].label}</strong>
                <span>{VERDICTS[v].long}</span>
              </div>
            ))}
          </div>
          <nav className="decision-areas" aria-label="Decisions by area">
            {areas.map((a) => (
              <a key={a} href={`#${a}`}>
                {AREAS[a]} <span>{all.filter((d) => d.area === a).length}</span>
              </a>
            ))}
          </nav>
          {areas.map((a) => (
            <section key={a} id={a} className="decision-area" aria-labelledby={`${a}-h`}>
              <h2 id={`${a}-h`}>{AREAS[a]}</h2>
              <div className="stack" style={{ "--stack": "1rem" } as React.CSSProperties}>
                {all
                  .filter((d) => d.area === a)
                  .map((d) => (
                    <article
                      key={d.id}
                      id={d.id}
                      className={d.changed ? "card decision has-changed" : "card decision"}
                    >
                      <header>
                        <h3>{d.question}</h3>
                        <span className={`tag verdict-${d.verdict}`}>
                          {VERDICTS[d.verdict].label}
                        </span>
                      </header>
                      <p className="decision-rec">{d.recommendation}</p>
                      {d.changed ? (
                        <p className="decision-changed">
                          <strong>What the last review changed.</strong> {d.changed}
                        </p>
                      ) : null}
                      <details>
                        <summary>Why, the alternative, and what would change it</summary>
                        <div className="decision-body">
                          <h4>Why</h4>
                          <ul>
                            {d.why.map((w) => (
                              <li key={w.text}>
                                {w.text}
                                <Cites keys={w.sources} />
                              </li>
                            ))}
                          </ul>
                          <h4>The strongest alternative</h4>
                          <p>
                            {d.alternative.text}
                            <Cites keys={d.alternative.sources} />
                          </p>
                          <h4>What would change it</h4>
                          <p>{d.would_change}</p>
                        </div>
                      </details>
                      <p className="decision-meta">
                        <Link href={d.link.href}>{d.link.label}</Link>
                        <span>Reviewed {day(d.reviewed)}</span>
                      </p>
                    </article>
                  ))}
              </div>
            </section>
          ))}
          <div className="prose">
            <p>
              Each research track wrote its own decisions from the sources it opened, in{" "}
              <a href={`${SITE.repo}/tree/main/data/decisions`}>data/decisions</a>. The numbers
              behind them, the sizes, costs and scores, are on the pages each decision links to,
              computed by the model rather than typed here.
            </p>
          </div>
          <SourceList keys={keys} />
        </div>
      </section>
    </>
  );
}
