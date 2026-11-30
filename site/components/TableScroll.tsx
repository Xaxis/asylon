/**
 * A wide table that scrolls sideways on a phone. It takes keyboard focus so the scroll is
 * reachable without a pointer (WCAG 2.1.1), and its label names the region for screen readers.
 */
export function TableScroll({
  label = "Table",
  className,
  style,
  children,
}: {
  label?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  return (
    <section
      className={className ? `table-scroll ${className}` : "table-scroll"}
      style={style}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must be focusable (WCAG 2.1.1)
      tabIndex={0}
      aria-label={label}
    >
      {children}
    </section>
  );
}
