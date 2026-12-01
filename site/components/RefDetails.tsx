"use client";

import { useEffect, useRef } from "react";

/**
 * A closed list of sources that opens itself when the page's address points into it: a link to
 * #ref-key from a citation, or a shared URL ending in one. It then brings that entry into view.
 */
export function RefDetails({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const reveal = (hash: string) => {
      const id = decodeURIComponent(hash.replace(/^#/, ""));
      if (!id.startsWith("ref-")) return;
      const d = ref.current;
      const target = document.getElementById(id);
      if (!d || !target || !d.contains(target)) return;
      d.open = true;
      target.scrollIntoView({ block: "center" });
    };
    reveal(location.hash);
    const onHash = () => reveal(location.hash);
    // A second click on the same citation changes no hash, so clicks are watched too.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#ref-"]');
      const href = a?.getAttribute("href");
      if (href) requestAnimationFrame(() => reveal(href));
    };
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick);
    };
  }, []);

  // A browser opens a closed <details> itself when the address's fragment points inside it, before
  // React hydrates; that `open` is the browser's doing, so the mismatch is expected.
  return (
    <details className="references source-list" ref={ref} suppressHydrationWarning>
      <summary>
        <h2>
          {title} <span className="source-count">{count}</span>
        </h2>
      </summary>
      {children}
    </details>
  );
}
