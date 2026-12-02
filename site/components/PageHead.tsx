import type { Trail } from "@/lib/crumbs";
import { Crumbs } from "./Crumbs";

/**
 * A page's head. A section's own page opens with an eyebrow naming it; a page below one opens with
 * its breadcrumb trail in the same place instead, which names the section and what the eyebrow
 * said (lib/crumbs.ts), so a head never has both.
 */
export function PageHead({
  title,
  lede,
  children,
  aside,
  ...over
}: ({ eyebrow: string; trail?: never } | { trail: Trail; eyebrow?: never }) & {
  title: string;
  lede?: React.ReactNode;
  children?: React.ReactNode;
  /** A picture beside the words on a wide screen, below them on a phone. */
  aside?: React.ReactNode;
}) {
  const words = (
    <>
      {over.trail ? <Crumbs trail={over.trail} data /> : <p className="eyebrow">{over.eyebrow}</p>}
      <h1>{title}</h1>
      {lede ? <p className="lede">{lede}</p> : null}
      {children}
    </>
  );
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
    </header>
  );
}
