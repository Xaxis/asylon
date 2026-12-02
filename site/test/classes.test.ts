import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

// Every class the markup uses has a rule in the global stylesheet. When the threat chart was
// rewritten its old rules went, and with them the location map's tooltip style, which it shared:
// the tooltip fell into the page's flow and the ranking table shook under the pointer. Names here
// carry no style on purpose (labels, hooks for tests); anything else without a rule fails.
const UNSTYLED = new Set([
  "chip",
  "closing",
  "contract-grid",
  "doc-stamp-links",
  "field-legend",
  "level-label",
  "mono",
  "p0-for",
  "page-head-aside",
  "receipt-result",
  "settings-notice",
  "tc-group",
  "tc-groups",
  "tc-rows",
]);

const root = new URL("..", import.meta.url).pathname;

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && ext.test(d.name))
    .map((d) => join(d.parentPath, d.name));
}

/** Static class names: quoted className values, and the literal parts of template ones. */
function classNames(source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
    // A word joined to an expression (`q${n}`) is built at run time: drop it whole.
    const text = (m[1] ?? m[2] ?? "").replace(/[\w-]*\$\{[^}]*\}[\w-]*/g, " ");
    for (const t of text.split(/\s+/)) if (/^[a-z][\w-]*$/.test(t)) out.push(t);
  }
  return out;
}

test("every class in the markup has a rule in the stylesheet", () => {
  const css = files("app", /(?<!\.module)\.css$/)
    .map((f) => readFileSync(f, "utf8"))
    .join("\n");
  const styled = new Set([...css.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
  const missing = new Map<string, string>();
  for (const f of [...files("app", /\.tsx$/), ...files("components", /\.tsx$/)])
    for (const c of classNames(readFileSync(f, "utf8")))
      if (!styled.has(c) && !UNSTYLED.has(c)) missing.set(c, f.slice(root.length));
  assert.deepEqual(Object.fromEntries(missing), {});
});

test("the check finds a class with no rule", () => {
  assert.deepEqual(classNames('<p className="map-tip-cat">'), ["map-tip-cat"]);
  // biome-ignore lint/suspicious/noTemplateCurlyInString: the string is markup source, braces and all
  assert.deepEqual(classNames("<i className={`map-mark q${n} ${on ? 'x' : ''}`} />"), ["map-mark"]);
});
