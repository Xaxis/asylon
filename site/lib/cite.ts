/**
 * Citations. Research text cites as [@key] or [@a; @b]. Before rendering, each becomes numbered
 * links to the source list, numbered by first appearance in the document, and the cited keys are
 * returned for the document's reference list.
 */
const CITE = /\[(@[A-Za-z0-9_.:-]+(?:\s*[;,]\s*@[A-Za-z0-9_.:-]+)*)\]/g;

export interface Cited {
  text: string;
  keys: string[];
}

export function numberCitations(markdown: string): Cited {
  const keys: string[] = [];
  const number = (key: string) => {
    let i = keys.indexOf(key);
    if (i < 0) {
      keys.push(key);
      i = keys.length - 1;
    }
    return i + 1;
  };
  // Code spans and fences keep their text.
  const parts = markdown.split(/(```[\s\S]*?```|`[^`\n]*`)/g);
  const text = parts
    .map((part, i) => {
      if (i % 2 === 1) return part;
      return part.replace(CITE, (_m, inner: string) => {
        const ks = inner
          .split(/[;,]/)
          .map((k) => k.trim().replace(/^@/, ""))
          .filter(Boolean);
        // One bracket stays on one line: a word joiner between its links forbids a break, so a
        // narrow table column cannot stack them into tap targets too close to use.
        return ks.map((k) => `[${number(k)}](#ref-${k} "cite")`).join("\u2060");
      });
    })
    .join("");
  return { text, keys };
}
