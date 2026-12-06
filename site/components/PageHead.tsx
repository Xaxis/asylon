import type { Trail } from "@/lib/crumbs";
import { Crumbs } from "./Crumbs";

/** A section of a long page, by the id of its heading and the words the contents show. */
export interface Section {
  id: string;
  label: string;
}

/**
 * A page's head. A section's own page opens with an eyebrow naming it; a page below one opens with
 * its breadcrumb trail in the same place instead, which names the section and what the eyebrow
 * said (lib/crumbs.ts), so a head never has both. A long page lists its sections under the head,
 * in the same place on every page, so a reader sees what is below before scrolling through it.
 */
export function PageHead({
  title,
  lede,
  children,
  aside,
  contents,
  ...over
}: ({ eyebrow: string; trail?: never } | { trail: Trail; eyebrow?: never }) & {
  title: string;
  lede?: React.ReactNode;
  children?: React.ReactNode;
  /** A picture beside the words on a wide screen, below them on a phone. */
  aside?: React.ReactNode;
  /** The page's sections, in order; each id names a heading on the page. */
  contents?: readonly (Section | false | null | undefined)[];
}) {
  const words = (
    <>
      {over.trail ? <Crumbs trail={over.trail} data /> : <p className="eyebrow">{over.eyebrow}</p>}
      <h1>{title}</h1>
      {lede ? <p className="lede">{lede}</p> : null}
      {children}
    </>
  );
  const sections = (contents ?? []).filter((c): c is Section => !!c);
  return (
    <header className={`page-head${aside ? " with-aside" : ""}`}>
      {aside ? (
        <div className="wrap page-head-grid">
          <div>{words}</div>
          <div className="page-head-aside">{aside}</div>
        </div>
      ) : (
        <div className="wrap">{words}</div>
      )}
      {sections.length ? (
        <div className="wrap">
          <nav className="page-contents" aria-label="On this page">
            <p className="label">On this page</p>
            <ol>
              {sections.map((c) => (
                <li key={c.id}>
                  <a href={`#${c.id}`}>{c.label}</a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
