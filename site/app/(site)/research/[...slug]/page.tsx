import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/Markdown";
import { PageHead } from "@/components/PageHead";
import { trails } from "@/lib/crumbs";
import { readingMinutes, researchDocs } from "@/lib/research";

export const dynamicParams = false;

export function generateStaticParams() {
  return researchDocs().map((d) => ({ slug: d.slug.split("/") }));
}

const find = async (params: Promise<{ slug: string[] }>) => {
  const { slug } = await params;
  return researchDocs().find((d) => d.slug === slug.join("/"));
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const d = await find(params);
  return d ? { title: d.title, description: d.intro.slice(0, 200) } : {};
}

export default async function ResearchDocPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const d = await find(params);
  if (!d) notFound();
  return (
    <>
      <PageHead trail={trails.research(d)} title={d.title}>
        <p className="doc-meta">
          {readingMinutes(d.words)} minute read · {d.citations} sources
          {d.asOf ? <> · Evidence as of {d.asOf}</> : null} ·{" "}
          <a href={`https://github.com/Xaxis/asylon/blob/main/research/${d.slug}.md`}>
            Source text
          </a>
        </p>
      </PageHead>
      <section className="section">
        <div className="wrap doc-layout">
          {d.headings.length > 2 ? (
            <nav className="doc-toc" aria-label="Contents">
              <p className="label">Contents</p>
              <ol>
                {d.headings.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`}>{h.text}</a>
                  </li>
                ))}
              </ol>
              <p>
                <Link href="/research">All research</Link>
              </p>
            </nav>
          ) : null}
          <article className="doc-body">
            <Markdown source={d.body} />
          </article>
        </div>
      </section>
    </>
  );
}
