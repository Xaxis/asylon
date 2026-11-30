import { CRITERION } from "@asylon/model";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/PageHead";
import { SourceList } from "@/components/SourceList";
import {
  BASIS,
  categoryLabel,
  DEFENSIBILITY,
  HORIZON,
  rangeText,
  SEVERITY,
  threats,
  trackDoc,
} from "@/lib/threats";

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
  return (
    <>
      <PageHead eyebrow={categoryLabel(t.category)} title={t.name} lede={t.summary} />
      <section className="section">
        <div className="wrap">
          <dl className="facts">
            <div>
              <dt>Chance in the next 25 years</dt>
              <dd>{rangeText(t)}</dd>
              <dd className="facts-note">{BASIS[t.likelihood.basis] ?? t.likelihood.basis}</dd>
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
                      {CRITERION[c]?.label.toLowerCase() ?? c.replace(/_/g, " ")}
                    </Link>
                  </span>
                ))}
                .
              </p>
            ) : null}
            <p>
              <Link href={trackDoc(t.track)}>
                Read the full research on {categoryLabel(t.category).toLowerCase()}
              </Link>{" "}
              · <Link href="/threats">All threats</Link>
            </p>
          </div>
          <SourceList keys={keys} />
        </div>
      </section>
    </>
  );
}
