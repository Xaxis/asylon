import type { Metadata } from "next";
import Link from "next/link";
import { baseMetadata, baseViewport, Shell } from "@/components/Shell";
import "./globals.css";

export const metadata: Metadata = { ...baseMetadata, title: "Not found" };
export const viewport = baseViewport;

/** The 404 for a URL that matches no page, in the site's own frame so it has a way home. */
export default function GlobalNotFound() {
  return (
    <Shell>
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
    </Shell>
  );
}
