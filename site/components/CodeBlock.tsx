/**
 * A code block that scrolls sideways on a narrow screen, inside prose or out of it (the
 * `code-block` class carries the scroller); it takes focus so a keyboard can scroll it. Pass the
 * text inside a `<code>`.
 */
export function CodeBlock({ children }: { children?: React.ReactNode }) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must be focusable (WCAG 2.1.1)
    <pre className="code-block" tabIndex={0}>
      {children}
    </pre>
  );
}
