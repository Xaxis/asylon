import Link from "next/link";
import { breadcrumbList, type Trail } from "@/lib/crumbs";

/**
 * The breadcrumb trail above a page's title (lib/crumbs.ts says which pages have one). A list of
 * links up, then the page itself, marked current and not a link; the slashes between are drawn for
 * the eye only. On a narrow screen the trail wraps after a link, and the page's own name, which the
 * title under it gives in full, keeps to one line and ends in an ellipsis if it must. Public pages
 * add the trail as schema.org data (`data`); the portal's pages are not indexed.
 */
export function Crumbs({ trail, data = false }: { trail: Trail; data?: boolean }) {
  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <ol>
          {trail.up.map((c) => (
            <li key={c.href}>
              <Link href={c.href}>{c.name}</Link>
              <span className="crumb-sep" aria-hidden="true">
                /
              </span>
            </li>
          ))}
          <li aria-current="page">{trail.here}</li>
        </ol>
      </nav>
      {data ? (
        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON with "<" escaped, so no text in it can close the script
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(breadcrumbList(trail)).replace(/</g, "\\u003c"),
          }}
        />
      ) : null}
    </>
  );
}
