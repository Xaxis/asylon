import type { Metadata } from "next";
import { Crumbs } from "@/components/Crumbs";
import { ApplicationQueue } from "@/components/portal/ApplicationQueue";
import { trails } from "@/lib/crumbs";
import { decided, queue } from "@/server/applications";
import { requireAdmin } from "@/server/auth/viewer";

export const metadata: Metadata = { title: "Admin: applications" };
export const dynamic = "force-dynamic";

/**
 * The approval queue in the founder's panel. The stewards see the same queue on their own page
 * (/members/stewards/applications) and may decide too: until the co-operative is formed the
 * stewards decide together (who_decides in data/pathway.json), and after it the board the members
 * elect (the charter, section 3), never the founder alone.
 */
export default async function Applications({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  const [items, recent, query] = await Promise.all([queue(), decided(), searchParams]);
  return (
    <>
      <header>
        <Crumbs trail={trails.admin("/members/admin/applications")} />
        <h1>Applications</h1>
        <p className="lede">
          Oldest first. Every decision names the written criterion it rests on, the same for
          everyone, and the applicant reads it. Fit or compatibility is never a reason.
        </p>
      </header>
      <ApplicationQueue
        items={items}
        recent={recent}
        viewerId={admin.memberId}
        back="/members/admin/applications"
        query={query}
      />
    </>
  );
}
