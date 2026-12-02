import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocReader } from "@/components/DocReader";
import { PageHead } from "@/components/PageHead";
import { registerDoc } from "@/lib/agreements";

// The description is the newest notice's own summary, so the two can never say different things.
export function generateMetadata(): Metadata {
  return { title: "Privacy", description: registerDoc("privacy")?.summary };
}

export default function PrivacyPage() {
  const d = registerDoc("privacy");
  if (!d) notFound();
  return (
    <>
      <PageHead eyebrow="Privacy" title={d.title} lede={d.summary} />
      <section className="section">
        <DocReader doc={d} signable={false} />
      </section>
    </>
  );
}
