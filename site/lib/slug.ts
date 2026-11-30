/** A slug for headings, so sections can be linked. */
export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
}

/** A Markdown text's second-level headings with the ids the Markdown component gives them. */
export function headingsOf(md: string): { id: string; text: string }[] {
  return [...md.matchAll(/^##\s+(.+)$/gm)].map((m) => {
    const text = (m[1] ?? "")
      .replace(/\[@[^\]]+\]/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[*_`]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    return { id: slug(text), text };
  });
}
