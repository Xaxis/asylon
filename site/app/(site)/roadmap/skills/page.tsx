import type { BasisKind } from "@asylon/model";
import type { Metadata } from "next";
import Link from "next/link";
import { Cites } from "@/components/Cites";
import { PageHead } from "@/components/PageHead";
import { PortalLink } from "@/components/PortalLink";
import { SourceList } from "@/components/SourceList";
import { trails } from "@/lib/crumbs";
import { skillsMatrix } from "@/lib/skills";
import styles from "./skills.module.css";

export const metadata: Metadata = {
  title: "Skills matrix",
  description:
    "The skills a village of 10, 30 and 100 needs, how many members each takes where an opened source gives a number, the phase each is first needed in, and what to learn first.",
};

const BASIS: Record<BasisKind, { label: string; tag: string; what: string }> = {
  plan: {
    label: "Plan",
    tag: styles.tagPlan ?? "",
    what: "A number the plan already holds: the capacity model's first responders, teachers and radio licences, or the treasury's council of signers.",
  },
  labour: {
    label: "Labour",
    tag: styles.tagLabour ?? "",
    what: "Hours of work from an opened, dated source, divided by a full-time year and rounded up: the fewest members who could do it if each gave it a full-time year.",
  },
  law: {
    label: "Law",
    tag: styles.tagLaw ?? "",
    what: "A rule that requires a certified or registered person once the plan crosses the rule's threshold, counted only where that rule is the law.",
  },
  "not-counted": {
    label: "Not counted",
    tag: "",
    what: "Needed, but no source we opened gives a number for a village this size, so none is given.",
  },
};
const DIETS: Record<string, string> = {
  plant: "a mostly plant diet",
  meat: "a diet with more meat",
};

/** Where a row's plan numbers can be seen. */
const planLink = (quantities: string[]) =>
  quantities.some((q) => q.startsWith("contracts."))
    ? { href: "/treasury/treasury", label: "The treasury's design" }
    : quantities.length
      ? { href: "/village", label: "The plan's numbers" }
      : null;

export default function SkillsPage() {
  const m = skillsMatrix();
  const phase = (id: string) => m.phases.find((p) => p.id === id);
  const firstAid = m.rows.find((r) => r.id === "first-aid");
  const mid = m.sizes[Math.floor(m.sizes.length / 2)] ?? m.sizes[0];
  const counted = m.rows.filter((r) => r.cells.find((c) => c.people === mid)?.count != null);
  const byBasis = (b: BasisKind) => m.rows.filter((r) => r.basis === b).length;
  return (
    <>
      <PageHead
        trail={trails.skills}
        title="Who the village needs"
        lede={
          <>
            Learn to stop bleeding and give CPR first: the plan asks it of every adult, and it needs
            trained first responders from {phase(firstAid?.phase ?? "")?.label ?? "the start"}. Then
            choose a skill the village needs early and few people have, and start it now. That is
            the heart of <Link href="/roadmap/phase-0">Phase 0</Link>: each household learns one
            skill the village lacks and teaches it to someone.
          </>
        }
      >
        <p className="head-actions no-print">
          <Link className="btn" href="/roadmap/phase-0">
            The Phase 0 checklist
          </Link>
          <PortalLink className="btn quiet" href="/members/skills">
            Record your skills
          </PortalLink>
        </p>
      </PageHead>

      <section className="section" aria-labelledby="how">
        <div className="wrap">
          <h2 id="how">How the numbers are made</h2>
          <p className={styles.intro}>
            Each number is the fewest members a village of that size needs who can do the work on
            their own (level 2) or teach it (level 3), for the plan in the {m.region.name} on{" "}
            {DIETS[m.diet] ?? m.diet}. At {mid} people the matrix counts {counted.length} of the{" "}
            {m.rows.length} skills; the rest are needed but not counted. A count is for one skill:
            one member often holds several, and planting, harvest and illness need more hands than
            these counts, at any level.
          </p>
          <dl className={styles.legend}>
            {(Object.keys(BASIS) as BasisKind[]).map((b) => (
              <div key={b}>
                <dt>
                  <span className={`tag ${BASIS[b].tag}`}>{BASIS[b].label}</span>{" "}
                  <span className="muted">
                    {byBasis(b)} {byBasis(b) === 1 ? "skill" : "skills"}
                  </span>
                </dt>
                <dd>{BASIS[b].what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="section" aria-labelledby="matrix">
        <div className="wrap">
          <h2 id="matrix">The matrix</h2>
          <p className={styles.intro}>
            Members needed at {m.sizes.join(", ").replace(/, (\d+)$/, " and $1")} people, with the
            phase each skill is first needed in. Open a row&apos;s basis to see where its number
            comes from.
          </p>
          {m.groups.map((g) => {
            const rows = m.rows.filter((r) => r.group === g.id);
            return (
              <section key={g.id} className={styles.group} aria-labelledby={`g-${g.id}`}>
                <h3 id={`g-${g.id}`}>{g.label}</h3>
                <table className={`data ${styles.matrix}`}>
                  <caption className="sr-only">
                    {g.label}: members needed at each size, and where each number comes from
                  </caption>
                  <colgroup>
                    <col className={styles.cSkill} />
                    <col className={styles.cPhase} />
                    {m.sizes.map((n) => (
                      <col key={n} className={styles.cCount} />
                    ))}
                    <col />
                  </colgroup>
                  <thead>
                    <tr>
                      <th scope="col">Skill</th>
                      <th scope="col">First needed</th>
                      {m.sizes.map((n) => (
                        <th key={n} scope="col" className="r">
                          {n}
                          <span className="sr-only"> people</span>
                        </th>
                      ))}
                      <th scope="col">Basis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const ph = phase(r.phase);
                      const link = r.basis === "not-counted" ? null : planLink(r.quantities);
                      const notes = r.cells.filter((c) => c.note);
                      return (
                        <tr key={r.id} id={`skill-${r.id}`}>
                          <th scope="row">
                            <span className={styles.name}>{r.label}</span>
                            <span className={styles.why}>{r.why}</span>
                          </th>
                          <td className={styles.phaseCell} data-label="First needed">
                            <span className={styles.phase}>{ph?.label ?? r.phase}</span>
                            {ph ? <span className={styles.phaseTitle}>{ph.title}</span> : null}
                          </td>
                          {r.cells.map((c) => (
                            <td
                              key={c.people}
                              className={`r ${styles.countCell}`}
                              data-label={`${c.people} people`}
                            >
                              {c.count === null ? (
                                <span className={styles.needed}>Needed</span>
                              ) : (
                                <>
                                  <span className={styles.count}>{c.count}</span>
                                  {c.low !== c.count || c.high !== c.count ? (
                                    <span className={styles.range}>
                                      {c.low} to {c.high}
                                    </span>
                                  ) : null}
                                </>
                              )}
                            </td>
                          ))}
                          <td className={styles.basisCell} data-label="Basis">
                            <details className={styles.basis}>
                              <summary>
                                <span className={`tag ${BASIS[r.basis].tag}`}>
                                  {BASIS[r.basis].label}
                                </span>
                                {r.level ? (
                                  <span className="muted">
                                    level {r.level === 3 ? "3" : "2 or 3"}
                                  </span>
                                ) : null}
                              </summary>
                              <div className={styles.basisBody}>
                                <p>
                                  {r.text}
                                  <Cites keys={r.sources} />
                                </p>
                                {notes.length ? (
                                  <ul>
                                    {notes.map((c) => (
                                      <li key={c.people}>
                                        <strong>{c.people} people.</strong> {c.note}
                                      </li>
                                    ))}
                                  </ul>
                                ) : null}
                                <p>
                                  <strong>First needed in {ph?.label ?? r.phase}.</strong>{" "}
                                  {r.phase_why}
                                </p>
                                {link ? (
                                  <p>
                                    <Link href={link.href}>{link.label}</Link>
                                  </p>
                                ) : null}
                              </div>
                            </details>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            );
          })}
          <SourceList keys={m.sources} />
        </div>
      </section>
    </>
  );
}
