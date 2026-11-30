# Public pages

What anyone can read without signing in: the threats, the village and its costs, the path, the charter and the research.

<!-- covers: page:/, page:/join, page:/privacy, page:/research, page:/research/[...slug], page:/threats, page:/threats/[id], page:/village, page:/roadmap, page:/roadmap/phase-0, page:/charter, page:/charter/[doc], api:GET /data/[file] -->

## Sub-features

- home: hero stats, what a village can and cannot defend, the chosen region and two backups (`lib/choice.ts`).
- threats: 42 threats with odds, severity and what a village can do; one page each.
- village: the capacity calculator (people 10 to 100, diet, region), system diagram; numbers from `@asylon/model` `plan()`.
- roadmap: four phases, timeline, gates with sources, and for Phases 2 and 3 the cost of the village at that size in the chosen region.
- roadmap/phase-0: the printable household checklist.
- charter: the charter, and `/charter/code-of-conduct`, `/charter/letter-of-intent` (the charter itself is not under `/charter/<doc>`; that is a 404 by design).
- research: the reader for every `research/**/*.md`, with citations resolved to `research/sources/*.json`.
- data: `/data/threats.json` and `/data/sources.json` downloads.

## How to reach it

- Nav: Threats, Location, Village, Roadmap, Charter, Treasury, Research; footer for Join, Privacy, Phase 0 checklist.
- URLs: `/`, `/threats`, `/threats/ai-labor-displacement`, `/village`, `/roadmap`, `/roadmap/phase-0`, `/charter`, `/charter/code-of-conduct`, `/research`, `/research/site-redteam`, `/research/village`, `/join`, `/privacy`, `/data/threats.json`.

## How to check it

Static: `pnpm check` (text rules, data validation, types, lint, model tests).

Runtime:

```sh
B=http://localhost:4610
for u in / /threats /threats/ai-labor-displacement /village /roadmap /roadmap/phase-0 /charter /charter/code-of-conduct /research /research/site-redteam /join /privacy; do curl -s -o /dev/null -w "%{http_code} $u\n" $B$u; done
curl -s $B/ | sed 's/<!-- -->//g' | grep -o 'Chosen · [^<]*' | sort -u   # the chosen region on Home
curl -s $B/roadmap | grep -o 'Growing to 100 takes it to [^(]*' | sort -u   # phase costs from the model
curl -s $B/data/threats.json | python3 -c "import json,sys;print(len(json.load(sys.stdin)),'threats')"
node tools/site/shots.ts --url $B --only /,/village,/roadmap
```

Proves it when: every line is `200`; Home shows `Chosen · Eastern North America` (or whichever group the rule picks); the roadmap shows a dollar figure; the download prints `42 threats`; shots prints `"ok":true`.

## Gotchas

- The Village calculator is a client component: curl sees the server-rendered default (30 people, plant diet, the chosen region). To check interaction, drive the slider in Playwright (shots does not).
- Numbers in prose are read from `data/` or the model. If a page shows a number that is in neither, that is a bug, not a typo.
- `pnpm check:text` fails on any em or en dash, including in recipes and comments.
- React separates text from values with `<!-- -->` in server HTML; strip it (`sed 's/<!-- -->//g'`) before grepping for a sentence with a number in it.
