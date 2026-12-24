import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { groupAnchor } from "@/lib/crumbs";
import { DOWNLOADS } from "@/lib/downloads";
import { groupOrder, readingMinutes, researchDocs } from "@/lib/research";
import { sources } from "@/lib/sources";

export const metadata: Metadata = {
  title: "Research",
  description:
    "Every write-up behind Asylon, with its sources and data, open to read, check and argue with.",
};

export default function ResearchPage() {
  const docs = researchDocs();
  const groups = [...new Set(docs.map((d) => d.group))].sort(
    (a, b) => groupOrder(a) - groupOrder(b),
  );
  const all = sources();
  const words = docs.reduce((n, d) => n + d.words, 0);
  return (
    <>
      <PageHead
        eyebrow="Research"
        title="The work behind the plan"
        lede={`${docs.length} write-ups, ${Math.round(words / 1000)} thousand words and ${all.size} sources. Every number on this site traces back to one of them, and every one of them is open to read, check and argue with.`}
      >
        <p className="head-actions">
          <Link className="btn" href="/decisions">
            Each choice set against its strongest alternative
          </Link>
        </p>
      </PageHead>
      <section className="section">
        <div className="wrap stack" style={{ "--stack": "3rem" } as React.CSSProperties}>
          {groups.map((g) => (
            <div key={g}>
              <h2
                id={groupAnchor(g)}
                className="label"
                style={{ fontSize: "0.75rem", marginBottom: "1rem" }}
              >
                {g}
              </h2>
              <div className="grid grid-2">
                {docs
                  .filter((d) => d.group === g)
                  .map((d) => (
                    <Link key={d.slug} href={`/research/${d.slug}`} className="card research-card">
                      <h3>{d.title}</h3>
                      <p>
                        {d.intro.length > 260
                          ? `${d.intro.slice(0, 250).replace(/\s\S*$/, "")}…`
                          : d.intro}
                      </p>
                      <p className="doc-meta">
                        {readingMinutes(d.words)} min · {d.citations} sources
                        {d.asOf ? <> · as of {d.asOf}</> : null}
                      </p>
                    </Link>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="section" aria-labelledby="how-made">
        <div className="wrap">
          <div className="grid split" style={{ gap: "2.5rem" }}>
            <div className="prose">
              <h2 id="how-made">How it is made</h2>
              <p>
                Each field was researched on its own track, with its own sources, then checked
                against the others. A source counts only if someone opened it; a number we could not
                find is left blank rather than guessed; an estimate says it is one and shows its
                reasoning. Every time-sensitive fact carries the date it was true.
              </p>
              <p>
                The numbers live in data files and are computed by code, not typed into pages, so a
                correction in one place reaches everywhere. Found something wrong? That is the most
                useful thing you can send us:{" "}
                <a href="https://github.com/Xaxis/asylon/issues" data-report-error="">
                  open an issue in the public repository
                </a>
                , with the page and the source you would cite.
              </p>
            </div>
            <div>
              <h2 style={{ fontSize: "1.5rem" }}>Data</h2>
              <ul className="downloads">
                {DOWNLOADS.map(({ file, what }) => (
                  <li key={file}>
                    <a href={`/data/${file}`}>{file}</a>
                    <span className="muted">{what}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
