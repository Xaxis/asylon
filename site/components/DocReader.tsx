import { Markdown } from "@/components/Markdown";
import { PortalLink } from "@/components/PortalLink";
import { docBody, type PublicDoc } from "@/lib/agreements";
import { repoLink } from "@/lib/site";
import { headingsOf } from "@/lib/slug";

/** A Register document as the public reads it: contents, the text, and the hash members sign. */
export function DocReader({ doc, signable = true }: { doc: PublicDoc; signable?: boolean }) {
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
            <span className="tag">{doc.binding ? "Binding" : "Not binding"}</span>
          </p>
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
      </article>
    </div>
  );
}
