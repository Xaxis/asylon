import type { ReactNode } from "react";
import { Markdown } from "@/components/Markdown";
import { PortalLink } from "@/components/PortalLink";
import { docBody, type PublicDoc } from "@/lib/agreements";
import { repoLink } from "@/lib/site";
import { headingsOf } from "@/lib/slug";

const day = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/**
 * A Register document as the public reads it: contents, the text, and the hash members sign.
 * `published` is the newest version the Register holds (null: none yet), for a page that says when
 * the text came into force; leave it out where the page does not read the Register.
 */
export function DocReader({
  doc,
  signable = true,
  published,
  children,
}: {
  doc: PublicDoc;
  signable?: boolean;
  published?: { version: number; at: Date } | null;
  /** Shown under the text, as the page's own words rather than the document's. */
  children?: ReactNode;
}) {
  const body = docBody(doc);
  const headings = headingsOf(body);
  return (
    <div className="wrap doc-layout">
      {headings.length > 2 ? (
        <nav className="doc-toc" aria-label="Contents">
          <p className="label">Contents</p>
          <ol>
            {headings.map((h) => (
              <li key={h.id}>
                <a href={`#${h.id}`}>{h.text}</a>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <article className="doc-body">
        <div className="doc-stamp">
          <p>
            <span className="label">Version {doc.version}</span>{" "}
            <span className="tag">
              {doc.kind === "privacy"
                ? "Read, not signed"
                : doc.binding
                  ? "Binding"
                  : "Not binding"}
            </span>
          </p>
          {published === undefined ? null : (
            <p data-published="">
              {published === null
                ? "Not yet published in the Register."
                : published.version >= doc.version
                  ? `Published ${day(published.at)}.`
                  : `Not yet in force: version ${published.version} has been since ${day(published.at)}.`}
            </p>
          )}
          <p className="mono-break doc-hash">
            <span className="label">SHA-256</span> {doc.sha256}
          </p>
          <p className="doc-stamp-links">
            {signable ? (
              <>
                <PortalLink href={`/members/agreements/${doc.id}`}>
                  Sign it in the members portal
                </PortalLink>{" "}
                ·{" "}
              </>
            ) : null}
            <a href={repoLink(doc.file)}>Exact file</a>
          </p>
        </div>
        <Markdown source={body} />
        {children}
      </article>
    </div>
  );
}
