/**
 * The text rules every file in the repository follows (CLAUDE.md):
 * - no em dash (U+2014) or en dash (U+2013) as punctuation, anywhere;
 * - no other dash look-alikes standing in for them (U+2012 figure dash, U+2015 horizontal bar).
 * Checks every text file git knows about, tracked or new, so it runs before a commit.
 *
 *   node scripts/check-text.ts
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./lib/repo.ts";

const BANNED: Record<string, string> = {
  "\u2014": "em dash",
  "\u2013": "en dash",
  "\u2012": "figure dash",
  "\u2015": "horizontal bar",
};
const TEXT =
  /\.(md|mdx|json|csv|ts|tsx|js|mjs|css|html|sql|sh|py|svg|txt|yml|yaml|toml)$|(^|\/)(README|LICENSE|CLAUDE)[^/]*$/;
// Fetched public datasets keep their publishers' own text.
const SKIP = /^data\/raw\/|(^|\/)pnpm-lock\.yaml$/;

const files = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { cwd: ROOT, encoding: "utf8" },
)
  .split("\0")
  .filter((f) => f && TEXT.test(f) && !SKIP.test(f));

let found = 0;
for (const f of files) {
  let text: string;
  try {
    text = readFileSync(join(ROOT, f), "utf8");
  } catch {
    continue;
  }
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    for (const [ch, name] of Object.entries(BANNED)) {
      let at = line.indexOf(ch);
      while (at >= 0) {
        found++;
        if (found <= 200)
          console.log(
            `${f}:${i + 1}:${at + 1} ${name}: ${line.slice(Math.max(0, at - 40), at + 40).trim()}`,
          );
        at = line.indexOf(ch, at + 1);
      }
    }
  });
}
if (found) {
  console.log(
    `\n${found} banned dash${found === 1 ? "" : "es"} in ${files.length} files. Use a comma, colon, parentheses or "to" for ranges.`,
  );
  process.exit(1);
}
console.log(`check:text: ${files.length} files, no banned dashes`);
