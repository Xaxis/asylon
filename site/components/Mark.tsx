/**
 * The mark: an arch over a horizon. A doorway, a dome, a sunrise: the threshold of a sanctuary.
 */
export function Mark({ size = 22, title }: { size?: number; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path d="M5 19V11a7 7 0 0 1 14 0v8" />
      <path d="M9 19v-6a3 3 0 0 1 6 0v6" opacity="0.55" />
      <path d="M2.5 19.5h19" />
    </svg>
  );
}
