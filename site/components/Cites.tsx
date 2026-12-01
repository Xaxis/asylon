import { CITE, citedKeys } from "@/lib/cite";
import { type Source, sources } from "@/lib/sources";

/** "Xia et al. 2022", "USGS 2026": who and when, short enough to sit inside a sentence. */
export function shortCite(s: Source | undefined, key: string): string {
  if (!s) return key;
  const year = s.date?.match(/\d{4}/)?.[0] ?? "";
  const raw = (s.authors && !/contributors/i.test(s.authors) ? s.authors : s.publisher) ?? key;
  let who: string;
  const person = raw.match(/^([A-Z][\p{L}'-]+), [A-Z]\./u);
  if (person) {
    const people = raw.match(/, [A-Z]\./g)?.length ?? 1;
    who = people > 1 || /;| and | & /.test(raw) ? `${person[1]} et al.` : (person[1] ?? raw);
  } else {
    who = raw.split(/[,;(]/)[0]?.trim() ?? raw;
    // A long body goes by the acronym it leads with (NOAA National Centers...), else by its
    // initials: Homeland Infrastructure Foundation-Level Data is HIFLD.
    const lead = who.match(/^([A-Z]{3,})\s/)?.[1];
    if (who.length > 28 && lead) who = lead;
    else if (who.length > 28)
      who = who
        .split(/[\s-]+/)
        .filter((w) => /^[A-Z]/.test(w))
        .map((w) => w[0])
        .join("");
  }
  return year ? `${who} ${year}` : who;
}

/**
 * Citation links to the page's source list, after a sentence. Sources that would show the same
 * label ("Missouri General Assembly 2026" three times) share one pill with their count; it links
 * to the first, and its tooltip names them all.
 */
export function Cites({ keys }: { keys: string[] }) {
  if (!keys.length) return null;
  const all = sources();
  const byLabel = new Map<string, string[]>();
  for (const k of new Set(keys)) {
    const label = shortCite(all.get(k), k);
    byLabel.set(label, [...(byLabel.get(label) ?? []), k]);
  }
  return (
    <>
      {" "}
      <span className="cites">
        {[...byLabel].map(([label, ks]) => (
          <a
            key={ks[0]}
            href={`#ref-${ks[0]}`}
            className="cite-label"
            title={ks.map((k) => all.get(k)?.title ?? k).join("; ")}
          >
            {label}
            {ks.length > 1 ? (
              <span className="cite-n">
                <span className="sr-only">, </span>
                {ks.length}
                <span className="sr-only"> sources</span>
              </span>
            ) : null}
          </a>
        ))}
      </span>
    </>
  );
}

/**
 * A note that cites as it goes ("... [@a] ... [@b; @c]"): each bracket becomes citation links in
 * place, and any of `keys` the text did not cite inline follow at the end.
 */
export function CitedText({ text, keys = [] }: { text: string; keys?: string[] }) {
  const parts: React.ReactNode[] = [];
  const inline = new Set<string>();
  let last = 0;
  for (const m of text.matchAll(CITE)) {
    const ks = citedKeys(m[0]);
    for (const k of ks) inline.add(k);
    parts.push(text.slice(last, m.index).replace(/\s+$/, ""), <Cites key={m.index} keys={ks} />);
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return (
    <>
      {parts}
      <Cites keys={keys.filter((k) => !inline.has(k))} />
    </>
  );
}
