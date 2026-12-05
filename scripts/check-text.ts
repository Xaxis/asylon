/**
 * The text rules every file in the repository follows (CLAUDE.md):
 * - no em dash (U+2014) or en dash (U+2013) as punctuation, anywhere;
 * - no other dash look-alikes standing in for them (U+2012 figure dash, U+2015 horizontal bar);
 * - no phrase from a design the research has since replaced (SUPERSEDED), except where the text
 *   marks it as the past or is a dated record (RECORD_FILES, PAST, RECORD_KEYS, price records);
 * - no snake_case word in the prose a reader sees from data/*.json and data/threats/*.json:
 *   a field name such as `village_can_soften` leaking into a sentence. Ids, keys and code in
 *   backticks are not prose.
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

/**
 * Phrases from designs the research has replaced. Each names what replaced it, so a reader who
 * trips the check knows what to write instead.
 */
export const SUPERSEDED: { re: RegExp; why: string }[] = [
  {
    re: /\bfounding LLC\b/i,
    why: "The cooperative forms at the start of the founding stage and holds the deposits; there is no founding LLC (data/decisions/legal.json).",
  },
  {
    re: /\bfrost-free months?\b/i,
    why: "Winter feeding is counted from the months too cold for pasture to grow (pasture_growth_min_mean_c), not frost-free months (data/decisions/systems.json).",
  },
  {
    re: /\bsix months(?:'|\u2019)? (?:of )?(?:stores|food)\b/i,
    why: "The isolation target is twelve months of stores (research/threats/bio.md, section 10.1).",
  },
  {
    re: /\bLow Energy envelope\b/i,
    why: "Homes are sized to the Passive House heating demand; the PHI Low Energy case is only a comparison (research/infrastructure-inputs.md).",
  },
  {
    re: /\bCOLDCARD Mk5\b/i,
    why: "Only Ledger, BitBox02 and Jade sign the timelocked policies in production firmware; a COLDCARD is not in the key set (research/bitcoin-contracts.md).",
  },
  {
    re: /\bsearch\b[^.;]{0,80}\bHowell\b|\bHowell\b[^.;]{0,40}\b(?:in|inside|within|part of) the (?:land )?search\b/i,
    why: "The land search covers Ozark and Douglas counties only; Howell County was left out (data/decisions/ozarks.json).",
  },
  {
    re: /\bNew South Wales'?,? (?:is |as )?(?:the |a )?(?:second |other )?backups?\b(?! before)|\bbackups?,? (?:are|is|remain) [^.;]{0,80}\bNew South Wales\b/i,
    why: "The backups are New Zealand's West Coast and the Missouri Ozarks; New South Wales is a former backup (data/decisions/backups.json, data/decisions/primary-review.json).",
  },
  {
    re: /\b(?:Missouri )?Ozarks?\b[^.;]{0,40}\b(?:is|as|remains?) (?:the |our )?(?:chosen|primary|first choice|first site)\b|\b(?:the )?(?:chosen|primary) (?:region|site),? (?:the )?(?:Missouri )?Ozarks\b|\bMissouri, the chosen\b/i,
    why: "Since 2026-12-01 the primary is Uruguay's Lavalleja hills and the Ozarks a backup (data/decisions/primary-review.json).",
  },
  {
    re: /\bbackups?,? (?:are|is|abroad)[^.;]{0,60}\bUruguay\b|\bUruguay(?:'s Lavalleja (?:hills|sierras))?,? (?:is |as )(?:a |the |one )?(?:first |second |other )?backup\b|\bbackup (?:region|site|country),? Uruguay\b/i,
    why: "Since 2026-12-01 Uruguay's Lavalleja hills are the first choice, not a backup (data/decisions/primary-review.json, data/decisions/backups.json).",
  },
];

/** Files that are dated records of what was once true, kept as written. */
const RECORD_FILES = [
  // The red team's review of the ranking as it stood on its date.
  /^research\/site-redteam\.md$/,
  // A bibliography note says what a source said when it was opened.
  /^research\/sources\//,
  // The phrase list itself.
  /^scripts\/check-text\.ts$/,
];
/** JSON fields that record what changed, so they name the old design on purpose. */
const RECORD_KEYS = new Set(["changed"]);
/** Words that mark a phrase as the past, when they come just before it in the same sentence. */
const PAST =
  /\b(?:earlier|old|former|formerly|previously|instead of|in place of|place of|replaced|replacing|no longer|until this review|rejected)\b[^.;]{0,40}$/i;

/** Where the superseded phrases are looked for: prose and the code that writes prose. */
const PHRASE_SCOPE =
  /^(?:research\/.*\.md|data\/(?!raw\/|derived\/).*\.json|site\/.*\.tsx?|model\/src\/.*\.ts)$/;
/** Where the snake_case rule applies: the data files whose text the site shows as written. */
const PROSE_SCOPE = /^data\/(?:threats\/)?[^/]+\.json$/;
/** Keys whose values are identifiers, codes or references, never prose. */
const ID_KEYS = new Set([
  "id",
  "key",
  "keys",
  "ids",
  "sources",
  "source",
  "url",
  "doi",
  "path",
  "file",
  "criteria",
  "infrastructure",
  "inputs",
  "input",
  // A spending path's signers are key names in a policy expression ("member_r alone").
  "signers",
]);
const SNAKE = /\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g;

const files = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { cwd: ROOT, encoding: "utf8" },
)
  .split("\0")
  .filter((f) => f && TEXT.test(f) && !SKIP.test(f));

const problems: string[] = [];
const report = (msg: string) => problems.push(msg);
const clip = (s: string, at: number) => s.slice(Math.max(0, at - 40), at + 60).trim();

/** The superseded phrases in one piece of text, unless the text marks them as the past. */
function superseded(text: string, where: string) {
  for (const { re, why } of SUPERSEDED) {
    const g = new RegExp(re.source, `${re.flags.replace("g", "")}g`);
    for (const m of text.matchAll(g)) {
      if (PAST.test(text.slice(0, m.index))) continue;
      report(`${where} superseded "${m[0]}": ${clip(text, m.index)}\n    ${why}`);
    }
  }
}

/** Every string in a JSON value, with the key it sits under and the object holding it. */
function* strings(
  v: unknown,
  path: string,
  key: string,
  parent: Record<string, unknown> | null,
): Generator<{ text: string; path: string; key: string; parent: Record<string, unknown> | null }> {
  if (typeof v === "string") yield { text: v, path, key, parent };
  else if (Array.isArray(v))
    for (const [i, x] of v.entries()) yield* strings(x, `${path}[${i}]`, key, parent);
  else if (v && typeof v === "object")
    for (const [k, x] of Object.entries(v))
      yield* strings(x, `${path}.${k}`, k, v as Record<string, unknown>);
}

/**
 * A snake_case word in prose: not inside backticks, not part of a path or a citation key, and not
 * an `{input_id}` placeholder the page fills from data/inputs (check-data proves each one exists).
 */
function snakeWords(text: string): string[] {
  const prose = text
    .replace(/`[^`]*`/g, " ")
    .replace(/\[@[^\]]*\]/g, " ")
    .replace(/\{[a-z0-9_]+\}/g, " ");
  return [...prose.matchAll(SNAKE)]
    .filter(
      (m) =>
        !/[/.@#=-]$/.test(prose.slice(0, m.index)) &&
        !/^[/.]\w/.test(prose.slice(m.index + m[0].length)),
    )
    .map((m) => m[0]);
}

let dashes = 0;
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
        dashes++;
        report(`${f}:${i + 1}:${at + 1} ${name}: ${clip(line, at)}`);
        at = line.indexOf(ch, at + 1);
      }
    }
  });

  // In the Register a heading only starts a line. One run into a paragraph, as a careless rewrap
  // leaves it, reads as body text, and a published text can never be mended.
  if (/^agreements\/.*\.md$/.test(f))
    lines.forEach((line, i) => {
      const at = line.search(/\S\s+#{2,6} \S/);
      if (at >= 0) report(`${f}:${i + 1} heading run into a line: ${clip(line, at)}`);
    });

  const record = RECORD_FILES.some((re) => re.test(f));
  if (PHRASE_SCOPE.test(f) && !record) {
    if (f.endsWith(".json")) {
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        continue; // check:data reports a file that does not parse
      }
      for (const s of strings(json, "", "", null)) {
        if (RECORD_KEYS.has(s.key) || s.parent?.kind === "price") continue;
        superseded(s.text, `${f} ${s.path}`);
      }
    } else {
      lines.forEach((line, i) => {
        superseded(line, `${f}:${i + 1}`);
      });
    }
  }

  if (PROSE_SCOPE.test(f)) {
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      continue;
    }
    for (const s of strings(json, "", "", null)) {
      if (ID_KEYS.has(s.key) || !/\s/.test(s.text.trim())) continue;
      for (const w of snakeWords(s.text))
        report(`${f} ${s.path} field name in prose "${w}": ${clip(s.text, s.text.indexOf(w))}`);
    }
  }
}

if (problems.length) {
  for (const p of problems.slice(0, 200)) console.log(p);
  console.log(
    `\n${problems.length} problem${problems.length === 1 ? "" : "s"} in ${files.length} files` +
      (dashes ? `; for a dash use a comma, colon, parentheses or "to" for ranges` : "") +
      ". A superseded phrase may stay where the sentence marks it as the past; a field name in prose goes in backticks or plain words.",
  );
  process.exit(1);
}
console.log(
  `check:text: ${files.length} files, no banned dashes, no superseded phrases, no field names in prose, no heading run into a line`,
);
