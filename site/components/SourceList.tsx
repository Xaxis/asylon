import { SourceLine } from "@/components/Markdown";
import { RefDetails } from "@/components/RefDetails";
import { sources } from "@/lib/sources";

/**
 * The sources behind a page, by key, in a numbered list that stays folded under its count until a
 * reader opens it or follows a citation into it (components/RefDetails.tsx).
 */
export function SourceList({ keys, title = "Sources" }: { keys: string[]; title?: string }) {
  const all = sources();
  const unique = [...new Set(keys)];
  if (!unique.length) return null;
  return (
    <RefDetails title={title} count={unique.length}>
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
    </RefDetails>
  );
}
