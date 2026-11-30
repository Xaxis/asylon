import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocReader } from "@/components/DocReader";
import { PageHead } from "@/components/PageHead";
import { registerDoc } from "@/lib/agreements";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "What the Asylon portal stores about you, why, who sees it, and how to take it with you or delete it.",
};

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
