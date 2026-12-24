import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocReader } from "@/components/DocReader";
import { PageHead } from "@/components/PageHead";
import { PortalLink } from "@/components/PortalLink";
import { registerDoc } from "@/lib/agreements";
import { messagesOpen } from "@/lib/messages";
import { latestDoc } from "@/server/register";

// The description is the newest notice's own summary, so the two can never say different things.
export function generateMetadata(): Metadata {
  return { title: "Privacy", description: registerDoc("privacy")?.summary };
}

// When the notice came into force is in the Register; a new version is published by hand, so a few
// minutes' staleness costs nothing.
export const revalidate = 300;

export default async function PrivacyPage() {
  const d = registerDoc("privacy");
  if (!d) notFound();
  const live = await latestDoc("privacy");
  return (
    <>
      <PageHead eyebrow="Privacy" title={d.title} lede={d.summary} />
      <section className="section">
        <DocReader
          doc={d}
          signable={false}
          published={live ? { version: live.version, at: live.published_at } : null}
        >
          <p className="doc-aside" data-no-email="">
            Signed in with orangecheck and gave no email address? Then there is no email of ours to
            reply to.{" "}
            {messagesOpen(live?.version) ? (
              <>
                Write to the stewards from{" "}
                <PortalLink href="/members/messages">Messages</PortalLink> instead.{" "}
              </>
            ) : null}
            Your <PortalLink href="/members/account">Account page</PortalLink> lets you download
            everything we hold about you, end any access token and delete your account, without
            asking anyone.
          </p>
        </DocReader>
      </section>
    </>
  );
}
