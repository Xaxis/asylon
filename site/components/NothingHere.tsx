import Link from "next/link";

/**
 * What a 404 says, anywhere: for an address that matches no page (app/global-not-found.tsx) and for
 * a portal page that answers "not found" (app/(portal)/not-found.tsx), such as the admin panel to
 * anyone but the admin. One text for both, so a 404 never tells which kind it is.
 */
export function NothingHere() {
  return (
    <section className="section">
      <div className="wrap prose">
        <h1>Nothing here</h1>
        <p>
          This address does not match a page. The research, the plan and the location are all
          reachable from the <Link href="/">home page</Link>, and every page is listed in the{" "}
          <a href="/sitemap.xml">sitemap</a>.
        </p>
      </div>
    </section>
  );
}
