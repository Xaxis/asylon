/** A code block that scrolls sideways on a narrow screen; it takes focus so a keyboard can scroll it. */
export function CodeBlock({ children }: { children?: React.ReactNode }) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must be focusable (WCAG 2.1.1)
    <pre tabIndex={0}>{children}</pre>
  );
}
