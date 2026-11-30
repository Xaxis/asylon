import { SourceLine } from "@/components/Markdown";
import { sources } from "@/lib/sources";

/** The sources behind a fact, by key, in a short numbered list. */
export function SourceList({ keys, title = "Sources" }: { keys: string[]; title?: string }) {
  const all = sources();
  const unique = [...new Set(keys)];
  if (!unique.length) return null;
  return (
    <section className="references" style={{ marginTop: "2.5rem" }} aria-label={title}>
      <h2 style={{ fontSize: "1.25rem", marginBottom: "0.75rem" }}>{title}</h2>
      <ol>
        {unique.map((k) => {
          const s = all.get(k);
          return (
            <li key={k} id={`ref-${k}`}>
              {s ? <SourceLine s={s} /> : <span className="muted">{k}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
