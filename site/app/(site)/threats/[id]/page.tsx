import { CRITERION } from "@asylon/model";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/PageHead";
import { SourceList } from "@/components/SourceList";
import { trails } from "@/lib/crumbs";
import { researchDocs } from "@/lib/research";
import { slug } from "@/lib/slug";
import { inSentence } from "@/lib/text";
import {
  basisText,
  categoryLabel,
  DEFENSIBILITY,
  HORIZON,
  INFRASTRUCTURE,
  neighbours,
  rangeText,
  SEVERITY,
  sourceRangeText,
  threats,
  trackDoc,
} from "@/lib/threats";
import styles from "./page.module.css";

/** Where the village write-up describes a system, if it has a section for it. */
function systemHref(id: string): string | null {
  const label = INFRASTRUCTURE[id];
  const doc = researchDocs().find((d) => d.slug === "village");
  const heading = label ? doc?.headings.find((h) => h.id === slug(label)) : undefined;
  return heading ? `/research/village#${heading.id}` : null;
}

export function generateStaticParams() {
  return threats().map((t) => ({ id: t.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const t = threats().find((x) => x.id === id);
  return t ? { title: t.name, description: t.summary } : {};
}

export default async function ThreatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = threats().find((x) => x.id === id);
  if (!t) notFound();
  const keys = [...t.likelihood.sources, ...t.sources];
  const { prev, next } = neighbours(t);
  const field = categoryLabel(t.category);
  return (
    <>
      <PageHead trail={trails.threat(t, field)} title={t.name} lede={t.summary} />
      <section className="section">
        <div className="wrap">
          <dl className="facts">
            <div>
              <dt>Chance in the next 25 years</dt>
              <dd>{rangeText(t)}</dd>
              {/* With no estimate the range already says so; the basis would say it twice. */}
              {basisText(t) !== rangeText(t) ? (
                <dd className="facts-note">{basisText(t)}</dd>
              ) : null}
              {sourceRangeText(t) ? (
                <dd className="facts-note" data-source-range="">
                  {sourceRangeText(t)}
                </dd>
              ) : null}
              {t.likelihood.scope === "region" ? (
                <dd className="facts-note" data-scope="region">
                  For the candidate region most exposed to it, not everywhere: see{" "}
                  <Link href="/location">how the chosen region compares</Link>.
                </dd>
              ) : null}
            </div>
            <div>
              <dt>Severity</dt>
              <dd>{t.severity} of 5</dd>
              <dd className="facts-note">{SEVERITY[t.severity]}</dd>
            </div>
            <div>
              <dt>A village</dt>
              <dd>{DEFENSIBILITY[t.defensibility.level]?.short}</dd>
              <dd className="facts-note">{DEFENSIBILITY[t.defensibility.level]?.label}</dd>
            </div>
            <div>
              <dt>When</dt>
              <dd>{HORIZON[t.horizon]}</dd>
              <dd className="facts-note">The period it most belongs to</dd>
            </div>
          </dl>

          <div className="grid split" style={{ gap: "3rem", marginTop: "3rem" }}>
            <div className="prose">
              <h2>How it would happen</h2>
              <p>{t.mechanism}</p>
              <h2>The estimate</h2>
              <p>{t.likelihood.note}</p>
            </div>
            <div className="stack" style={{ "--stack": "1rem" } as React.CSSProperties}>
              <h2 style={{ fontSize: "1.5rem" }}>Honest limits</h2>
              <div className="limit defend">
                <p className="tag defend">A village can defend</p>
                <p>{t.defensibility.village_can_defend}</p>
              </div>
              <div className="limit soften">
                <p className="tag soften">It can soften</p>
                <p>{t.defensibility.village_can_soften}</p>
              </div>
              <div className="limit cannot">
                <p className="tag cannot">It cannot touch</p>
                <p>{t.defensibility.village_cannot_touch}</p>
              </div>
            </div>
          </div>

          {t.warning_signs.length || t.defenses.length ? (
            <div className="grid grid-2" style={{ marginTop: "3rem" }}>
              {t.warning_signs.length ? (
                <div className="prose">
                  <h2>What to watch for</h2>
                  <ul>
                    {t.warning_signs.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {t.defenses.length ? (
                <div className="prose">
                  <h2>What reduces the harm</h2>
                  <p className="muted">Most effective first.</p>
                  <ol>
                    {t.defenses.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </div>
          ) : null}

          {t.infrastructure.length ? (
            <div style={{ marginTop: "3rem" }}>
              <h2>The village systems it tests</h2>
              <ul className="chips" aria-label="Village systems">
                {t.infrastructure.map((id) => {
                  const href = systemHref(id);
                  const label = INFRASTRUCTURE[id] ?? id;
                  return <li key={id}>{href ? <Link href={href}>{label}</Link> : label}</li>;
                })}
              </ul>
            </div>
          ) : null}

          <div className="prose" style={{ marginTop: "3rem" }}>
            <h2>
              Where the village is matters{" "}
              {["not at all", "a little", "somewhat", "greatly"][t.location_sensitivity.level]}
            </h2>
            <p>{t.location_sensitivity.note}</p>
            {t.location_sensitivity.criteria.length ? (
              <p>
                It weighs on these site criteria:{" "}
                {t.location_sensitivity.criteria.map((c, i) => (
                  <span key={c}>
                    {i ? ", " : ""}
                    <Link href={`/location#criterion-${c}`}>
                      {inSentence(CRITERION[c]?.label ?? c)}
                    </Link>
                  </span>
                ))}
                .
              </p>
            ) : null}
            <p>
              <Link href={trackDoc(t.track)}>Read the full research on {inSentence(field)}</Link> ·{" "}
              <Link href="/threats">All threats</Link>
            </p>
          </div>
          {prev || next ? (
            <nav className={styles.pager} aria-label={`More in ${inSentence(field)}`}>
              {prev ? (
                <Link href={`/threats/${prev.id}`} className="card" rel="prev">
                  <span className="label">Previous in {inSentence(field)}</span>
                  <span className={styles.name}>{prev.name}</span>
                </Link>
              ) : null}
              {next ? (
                <Link href={`/threats/${next.id}`} className={`card ${styles.next}`} rel="next">
                  <span className="label">Next in {inSentence(field)}</span>
                  <span className={styles.name}>{next.name}</span>
                </Link>
              ) : null}
            </nav>
          ) : null}
          <SourceList keys={keys} />
        </div>
      </section>
    </>
  );
}
