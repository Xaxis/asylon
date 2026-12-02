import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocReader } from "@/components/DocReader";
import { PageHead } from "@/components/PageHead";
import { registerDoc, registerDocs } from "@/lib/agreements";
import { trails } from "@/lib/crumbs";

export const dynamicParams = false;

/** The charter has its own page and the privacy notice lives at /privacy. */
const here = () => registerDocs().filter((d) => d.id !== "charter" && d.kind !== "privacy");

export function generateStaticParams() {
  return here().map((d) => ({ doc: d.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ doc: string }>;
}): Promise<Metadata> {
  const d = registerDoc((await params).doc);
  return d ? { title: d.title, description: d.summary } : {};
}

export default async function DocPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  const d = here().find((x) => x.id === doc);
  if (!d) notFound();
  return (
    <>
      <PageHead trail={trails.charterDoc(d)} title={d.title} lede={d.summary} />
      <section className="section">
        <DocReader doc={d} />
      </section>
    </>
  );
}
