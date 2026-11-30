import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { numberCitations } from "@/lib/cite";
import { type Source, sources, sourceUrl } from "@/lib/sources";

/** A slug for headings, so sections can be linked. */
export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
}

function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node) {
    return textOf((node as { props: { children?: React.ReactNode } }).props.children);
  }
  return "";
}

function Heading({ level, children }: { level: 2 | 3 | 4; children?: React.ReactNode }) {
  const Tag = `h${level}` as const;
  return <Tag id={slug(textOf(children))}>{children}</Tag>;
}
const H2 = ({ children }: { children?: React.ReactNode }) => (
  <Heading level={2}>{children}</Heading>
);
const H3 = ({ children }: { children?: React.ReactNode }) => (
  <Heading level={3}>{children}</Heading>
);
const H4 = ({ children }: { children?: React.ReactNode }) => (
  <Heading level={4}>{children}</Heading>
);

/**
 * Research markdown with numbered citations and a reference list. Headings get anchors; tables
 * scroll on small screens; external links open normally (no target, the reader decides).
 */
export function Markdown({ source, references = true }: { source: string; references?: boolean }) {
  const { text, keys } = numberCitations(source);
  const all = sources();
  const cited = keys.map((k) => ({ key: k, s: all.get(k) }));
  return (
    <>
      <div className="prose">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            // The page supplies its own h1.
            h1: H2,
            h2: H2,
            h3: H3,
            h4: H4,
            a({ href, title, children }) {
              if (title === "cite") {
                return (
                  <a className="cite" href={href}>
                    [{children}]
                  </a>
                );
              }
              if (href?.startsWith("/")) return <Link href={href}>{children}</Link>;
              return <a href={href}>{children}</a>;
            },
            table({ children }) {
              // A wide table scrolls on a phone; it takes focus so a keyboard can scroll it too.
              return (
                <section
                  className="table-scroll"
                  style={{ margin: "1.5rem 0" }}
                  // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must be focusable (WCAG 2.1.1)
                  tabIndex={0}
                  aria-label="Table"
                >
                  <table className="data">{children}</table>
                </section>
              );
            },
          }}
        >
          {text}
        </ReactMarkdown>
      </div>
      {references && cited.length > 0 ? <References cited={cited} /> : null}
    </>
  );
}

function References({ cited }: { cited: { key: string; s: Source | undefined }[] }) {
  return (
    <section className="references" aria-labelledby="references">
      <h2 id="references" style={{ fontSize: "1.5rem", marginBottom: "1rem" }}>
        References
      </h2>
      <ol>
        {cited.map(({ key, s }) => (
          <li key={key} id={`ref-${key}`}>
            {s ? (
              <SourceLine s={s} />
            ) : (
              <span className="muted">{key} (not in the source list)</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SourceLine({ s }: { s: Source }) {
  const url = sourceUrl(s);
  return (
    <span>
      {s.authors ? <>{s.authors}. </> : null}
      {url ? <a href={url}>{s.title}</a> : <em>{s.title}</em>}
      {s.publisher ? <>. {s.publisher}</> : null}
      {s.date ? <>, {s.date}</> : null}.
      {s.accessed ? <span className="muted"> Accessed {s.accessed}.</span> : null}
    </span>
  );
}
