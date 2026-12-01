# Public pages

What anyone can read without signing in: the threats, the village and its costs, the path, the charter and the research.

<!-- covers: page:/, page:/join, page:/privacy, page:/research, page:/research/[...slug], page:/threats, page:/threats/[id], page:/village, page:/roadmap, page:/roadmap/phase-0, page:/charter, page:/charter/[doc], page:/decisions, api:GET /data/[file], api:GET /terrain/contours.svg -->

## Sub-features

- home: a 3D hero (`components/VillageCanvas.tsx`, `lib/three/village-scene.ts`): the village for 30 drawn to the plan's homes, panel area and cropland on real USGS 3DEP terrain of a ridge above Bryant Creek (`site/public/terrain/ozarks.*`), day or moonlit night by theme, the chosen region in its eyebrow; then four answers read from the data, never typed (where: the chosen region from `lib/choice.ts`; how many: the roadmap phases' `plan_size` and `plan_size_full`; what it costs: `components/HomeCost.tsx`, the build cost a person of the planned size in `data/derived/plan.json`, the default /village shows; when to start: Phase 0), four question cards, what a village can and cannot defend, the globe beside the chosen region and two backups (`lib/choice.ts`), the ledger seal steps, and a closing call.
- page heads: every inner page's head carries faint contour lines of that same terrain, from `/terrain/contours.svg` (static, built with d3-contour) used as a CSS mask, so the colour follows the theme.
- threats: 42 threats with odds, severity and what a village can do; one page each, with what to watch for (`warning_signs`), what reduces the harm, most effective first (`defenses`), the village systems it tests (`infrastructure`, each linked to its section of `/research/village`), and the previous and next threat in the same field. The index charts them (`components/ThreatChart.tsx`): a row per threat grouped by field, most likely first, the chance as a line on one log axis with a dot in the colour of what a village can do, a tooltip on hover or focus, and threats with no estimate listed as such, not placed. The table below holds the same data; under 40rem its rows become labelled cards. Every `.table-scroll` fades its right edge while there is more to scroll (a scroll-driven animation, so a table that fits carries no fade).
- village: the capacity calculator (people 10 to 100, with the plan's sizes 10, 30 and 100 as a segmented control of 44 px buttons; diet; region), the four totals straight under the controls, then an explorable 3D village that redraws for the chosen size (drag to turn), "What the parcel must give" from `parcelSpec()`, "Not yet priced" at the reading measure; the system diagram (`components/SystemDiagram.tsx`), drawn from 720 px with power between the two systems it drives, and the same flows as a top to bottom list below 720 px; numbers from `@asylon/model` `plan()`.
- roadmap: four phases; a timeline computed from `data/roadmap.json` by `site/lib/roadmap.ts` (each phase starts when the one before it ends, lengths added shortest with shortest and longest with longest, the chart running to the end of the longest case; under 40rem a list of the phases on the same scale instead of the chart); gates with sources, any `{input_id}` in their text filled from `data/inputs/`; and for Phases 2 and 3 the cost of the village at that size in the chosen region; then the money path in full, and "What it asks of a household": a founding household's founding fund, land share and first-homes build share added up from `moneyPath()`, set beside the Federal Reserve's 2025 SCF medians (`scf_*` in `data/inputs/economy.json`), with sentences that branch on the comparison.
- roadmap/phase-0: the printable household checklist.
- money path (`components/MoneyPath.tsx`, data from `site/lib/money.ts`): the one order a household's money takes, from `data/money.json` (contract in `data/SCHEMA.md`), each amount from `householdMoney()` for the founding circle at both ends of its size (`households` in `data/roadmap.json`) and the plant-diet plans for the first homes and the village in `data/derived/plan.json`. Full form on `/join`, `/roadmap` and `/treasury` (each step's payment, who holds it, whether it can come back, what is at risk, its contract and decisions; no loan payment; the words defined); summary strip of six figures at the top of `/join` and on `/members/pledges`.
- join: what joining costs (the summary strip) near the top, the stage path from `site/lib/stages.ts` (founding members join the cooperative, pay the founding fund, then pledge into escrow; the land trust buys at closing), the money path, what we ask (the Phase 0 target in words from `target` in `data/phase0.json`) and what we will not.
- charter: the three layers (the land trust's sale bar described as hard to beat, not impossible), the latest `agreements/charter/v<n>.md` (draft 2: written admission criteria every blocking objection must name, ancestry, the founding money order), and `/charter/code-of-conduct`, `/charter/letter-of-intent` (the charter itself is not under `/charter/<doc>`; that is a 404 by design).
- research: the reader for every `research/**/*.md`, with citations resolved to `research/sources/*.json`.
- decisions: every main recommendation as last re-examined, from `data/decisions/<track>.json` (one file per research track, merged by `site/lib/decisions.ts`, contract in `data/SCHEMA.md`): a tally by verdict (changed, refined, stands), jump links by area, a card per decision with what changed, and a `<details>` with the reasons, the strongest alternative and what would change it, cited; the sources listed at the foot. `check:data` validates every entry (area, verdict, one to four cited reasons, a cited alternative, `changed` unless it stands, a site path).
- data: the downloads listed in `site/lib/downloads.ts`, served by `/data/[file]` and listed on `/research`: threats.json, sources.json, regions.csv, sites.json, targets.csv, plan.json, costs.csv, contracts.json. Repository files are served byte for byte.

## How to reach it

- Nav (`components/Nav.tsx`, a client component): Threats, Location, Village, Roadmap, Charter, Treasury, Research, with the current section marked (`aria-current`: `page` on the page itself, `true` on a page inside it, so `/threats/x` marks Threats); a Join button beside Members from 720 px; below 1080 px the same links and Join in the phone menu, which closes on any navigation, on choosing the open page and on Escape. Footer, under the headings "The plan" and "Taking part", for Join, Privacy, Phase 0 checklist, Decisions; the Research page's head links to Decisions.
- URLs: `/`, `/threats`, `/threats/ai-labor-displacement`, `/village`, `/roadmap`, `/roadmap/phase-0`, `/charter`, `/charter/code-of-conduct`, `/research`, `/research/site-redteam`, `/research/village`, `/decisions`, `/join`, `/privacy`, `/data/threats.json`.

## How to check it

Static: `pnpm check` (text rules, data validation, types, lint, model tests).

Runtime:

```sh
B=http://localhost:4610
for u in / /threats /threats/ai-labor-displacement /village /roadmap /roadmap/phase-0 /charter /charter/code-of-conduct /research /research/site-redteam /decisions /join /privacy; do curl -s -o /dev/null -w "%{http_code} $u\n" $B$u; done
curl -s $B/ | sed 's/<!-- -->//g' | grep -o 'Chosen · [^<]*' | sort -u   # the chosen region on Home
curl -s $B/ | sed 's/<!-- -->//g' | grep -o 'First village · [^<"]*\|[$][0-9]*k a person\|10, then 30, then 100' | sort -u   # Home's answers
curl -s $B/roadmap | grep -o 'Growing to 100 takes it to [^(]*' | sort -u   # phase costs from the model
curl -s $B/roadmap | sed 's/<!-- -->//g' | grep -o 'class="eyebrow">Phase [0-9] · [^<]*'   # timing added up from the phases' months
curl -s $B/roadmap | grep -o 'Before its water serves [0-9]* service connections or [0-9]* people'   # thresholds read from data/inputs/water.json
curl -s $B/roadmap | sed 's/<!-- -->//g' | grep -o 'pays in all about [^:]*' | head -1   # one founding household's share
curl -s $B/join | sed 's/<!-- -->//g' | grep -o 'Founding fund</dt><dd[^>]*>[^<]*'   # the summary strip, from the model
curl -s $B/join | grep -c 'Your money, step by step'   # the full path
curl -s $B/join | grep -o 'manage two weeks on its own to start, and three months as the goal'   # Phase 0 target from data/phase0.json
curl -s $B/charter | grep -o 'Draft [0-9]*, for discussion' | head -1; curl -s $B/charter | grep -c 'ancestry'   # the latest charter version
curl -s $B/decisions | grep -o 'class="card decision[ "]' | wc -l   # one card per entry in data/decisions/*.json
for h in $(python3 -c "import json,glob;print(' '.join(sorted({d['link']['href'] for f in glob.glob('data/decisions/*.json') for d in json.load(open(f))})))"); do curl -s -o /dev/null -w "%{http_code} $h\n" $B$h; done   # every decision links to a real page
curl -s $B/data/threats.json | python3 -c "import json,sys;print(len(json.load(sys.stdin)),'threats')"
for f in threats.json sources.json regions.csv sites.json targets.csv plan.json costs.csv contracts.json; do curl -s -o /dev/null -w "%{http_code} %{content_type} $f\n" $B/data/$f; done
curl -s $B/threats/ai-gradual-disempowerment | sed 's/<!-- -->//g' | grep -o 'What to watch for\|What reduces the harm\|The village systems it tests\|Previous in advanced AI\|Next in advanced AI\|/research/village#[a-z]*' | sort -u
node tools/site/shots.ts --url $B --only /,/village,/roadmap
node .claude/skills/verify/scripts/threat-chart.mjs $B /tmp/chart   # rows, hover and focus tooltips, sticky axis, phone cards
node .claude/skills/verify/scripts/layout.mjs $B /tmp/layout   # source lists, merged citations, footer, /village layout, 404
node .claude/skills/verify/scripts/menu.mjs $B /tmp/menu   # phone menu closes on navigation; current section marked; Join button; 44 px header targets
node .claude/skills/verify/scripts/scene.mjs $B/ "canvas.hero-canvas.ready" /tmp/hero.png dark
node .claude/skills/verify/scripts/scene.mjs $B/village "canvas.calc-canvas.ready" /tmp/village-100.png light 1440x900 --click 100
curl -s -o /dev/null -w "%{http_code} %{content_type}\n" $B/terrain/contours.svg
```

Proves it when: every line is `200`; Home shows `Chosen · Eastern North America` (or whichever group the rule picks), `First village · ` with the chosen region, a cost a person equal to /village's default "Per person" and the sizes `10, then 30, then 100`; the roadmap shows a dollar figure and `pays in all about $359k to $373k` (or whatever the model now gives), `/join` shows a founding fund range, one full path and the Phase 0 target sentence, the charter reads `Draft 2, for discussion` with `ancestry` at least once, Phase 3's eyebrow ends `ending 7 to 17.5 years from the start. 100 may take decades` (or whatever the months now add to) and the water gate reads `15 service connections or 25 people`; the decisions count equals the entries in `data/decisions/*.json` and every decision link is `200`; the download prints `42 threats` and every other download is `200` with `application/json` or `text/csv`; the threat page shows its three new sections, both neighbours and links into the village write-up; shots prints `"ok":true`; menu.mjs, threat-chart.mjs and layout.mjs print only `ok` lines.

## Gotchas

- The Village calculator is a client component: curl sees the server-rendered default (30 people, plant diet, the chosen region). To check interaction, drive it in Playwright (shots does not): scene.mjs `--click 100` presses the 100 button, and the screenshot should show about 44 homes and longer solar rows than at 30.
- The 3D scenes load three.js only in the browser and add `ready` to their canvas when drawn; with no WebGL they stay hidden and the page still reads. SwiftShader is slow: keep scene geometry light, or the screenshot times out.
- Numbers in prose are read from `data/` or the model. If a page shows a number that is in neither, that is a bug, not a typo.
- `pnpm check:text` fails on any em or en dash, including in recipes and comments; on a phrase from a replaced design (`SUPERSEDED` in `scripts/check-text.ts`, each with what replaced it) unless the sentence marks it as the past; and on a snake_case field name in the prose of `data/*.json` or `data/threats/*.json` (put code in backticks or say it in words).
- What a village can do about a threat has one vocabulary (the threat data's: Largely defends, Can soften, Cannot touch, and Fully defends once any threat has it) and one colour set, `--can-defend`, `--can-soften` and `--cannot-touch` in `globals.css`, checked with the dataviz validator for both modes. Home's panel, the threat chart, `.tag` and `.limit` all read them; `components/VillageLevels.tsx` is the shared legend and bar, and a level with no threats is left out of every legend.
- A page's own sources (`components/SourceList.tsx`, opened by `components/RefDetails.tsx`) are a closed `<details>` with the count in its summary and two columns from 960 px; following a `#ref-` citation, or loading a URL that ends in one, opens it and brings the entry into view. `Cites` gives sources with the same short label ("Missouri General Assembly 2026" three times) one pill with a count. A research write-up's References (`components/Markdown.tsx`) stay open. Driven by `layout.mjs`.
- React separates text from values with `<!-- -->` in server HTML; strip it (`sed 's/<!-- -->//g'`) before grepping for a sentence with a number in it.
