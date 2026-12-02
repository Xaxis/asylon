import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { ApplicationQueue } from "@/components/portal/ApplicationQueue";
import { trails } from "@/lib/crumbs";
import { decided, queue } from "@/server/applications";
import { requireSteward } from "@/server/auth/viewer";

export const metadata: Metadata = { title: "Applications" };
export const dynamic = "force-dynamic";

/** The approval queue for the stewards, who decide applications as they move members today. */
export default async function StewardApplications({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const steward = await requireSteward();
  const [items, recent, query] = await Promise.all([queue(), decided(), searchParams]);
  return (
    <>
      <header>
        <Crumbs trail={trails.stewardQueue} />
        <h1>Applications</h1>
        <p className="lede">
          Oldest first. Every decision names the written criterion it rests on, the same for
          everyone, and the applicant reads it. Fit or compatibility is never a reason.
        </p>
        <p className="muted">
          <Link href="/members/stewards">Back to stewarding</Link>
        </p>
      </header>
      <ApplicationQueue
        items={items}
        recent={recent}
        viewerId={steward.memberId}
        back="/members/stewards/applications"
        query={query}
      />
    </>
  );
}
