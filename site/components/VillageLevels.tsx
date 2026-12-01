/**
 * What a village can do about a threat, the one vocabulary and colour set the site uses for it:
 * the words are the threat data's own (lib/threats.ts DEFENSIBILITY), the colours the
 * --can-defend, --can-soften and --cannot-touch tokens in globals.css. A level nobody has is not
 * listed, so the legend never shows an empty category.
 */
export interface LevelCount {
  level: number;
  label: string;
  /** "defend", "soften" or "cannot": the class that carries the colour. */
  tag: string;
  n: number;
}

/** The swatch and words for each level, with its count; one legend for every chart of it. */
export function LevelLegend({
  levels,
  className,
  counts = true,
}: {
  levels: LevelCount[];
  className?: string;
  counts?: boolean;
}) {
  return (
    <ul className={className ? `level-legend ${className}` : "level-legend"}>
      {levels
        .filter((l) => l.n > 0)
        .map((l) => (
          <li key={l.level}>
            <span className={`swatch ${l.tag}${l.level === 3 ? " full" : ""}`} aria-hidden="true" />
            <span className="level-label">{l.label}</span>
            {counts ? <span className="level-n">{l.n}</span> : null}
          </li>
        ))}
    </ul>
  );
}

/** The share of threats at each level as one thin bar, its parts in the legend's colours. */
export function LevelBar({ levels, label }: { levels: LevelCount[]; label: string }) {
  return (
    <div className="level-bar" role="img" aria-label={label}>
      {levels
        .filter((l) => l.n > 0)
        .map((l) => (
          <span
            key={l.level}
            className={`level-seg ${l.tag}`}
            style={{ flexGrow: l.n } as React.CSSProperties}
          />
        ))}
    </div>
  );
}
