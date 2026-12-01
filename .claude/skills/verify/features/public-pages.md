# Public pages

What anyone can read without signing in: the threats, the village and its costs, the path, the charter and the research.

<!-- covers: page:/, page:/join, page:/privacy, page:/research, page:/research/[...slug], page:/threats, page:/threats/[id], page:/village, page:/roadmap, page:/roadmap/phase-0, page:/charter, page:/charter/[doc], page:/decisions, api:GET /data/[file], api:GET /terrain/contours.svg -->

## Sub-features

- home: a 3D hero (`components/VillageCanvas.tsx`, `lib/three/village-scene.ts`): the village for 30 drawn to the plan's homes, panel area and cropland on real USGS 3DEP terrain of a ridge above Bryant Creek (`site/public/terrain/ozarks.*`), day or moonlit night by theme; then the stats band, four question cards, what a village can and cannot defend, the globe beside the chosen region and two backups (`lib/choice.ts`), the ledger seal steps, and a closing call.
- page heads: every inner page's head carries faint contour lines of that same terrain, from `/terrain/contours.svg` (static, built with d3-contour) used as a CSS mask, so the colour follows the theme.
- threats: 42 threats with odds, severity and what a village can do; one page each.
- village: the capacity calculator (people 10 to 100, diet, region), an explorable 3D village that redraws for the chosen size (drag to turn), "What the parcel must give" from `parcelSpec()`, system diagram; numbers from `@asylon/model` `plan()`.
- roadmap: four phases, timeline, gates with sources, and for Phases 2 and 3 the cost of the village at that size in the chosen region; then "What it asks of a household": the plan size's capital divided by its households (the model's `households`), set beside the Federal Reserve's 2025 SCF medians (`scf_*` in `data/inputs/economy.json`), with sentences that branch on the comparison.
- roadmap/phase-0: the printable household checklist, sized and priced by `phase0Plan()` from `data/phase0.json` and `data/inputs/`: the target in words from `target` ("Two weeks to start, three months as the goal"), a household-size picker (1 to 6; `components/Phase0Household.tsx`, a small client component that swaps pre-worded figures; hidden without JavaScript, when the page reads at 2 people), totals for this month, within three months, this year and in all, the items in that order with each line's quantity, cost and sources, totals by household size, what is left out and why, then "How, for a household" (`#water`, `#food`, ...), the guidance every item's "How" points at. No link on it leads to sign-in except the labelled "Members: track it in the portal".
- charter: the charter, and `/charter/code-of-conduct`, `/charter/letter-of-intent` (the charter itself is not under `/charter/<doc>`; that is a 404 by design).
- research: the reader for every `research/**/*.md`, with citations resolved to `research/sources/*.json`.
- decisions: every main recommendation as last re-examined, from `data/decisions/<track>.json` (one file per research track, merged by `site/lib/decisions.ts`, contract in `data/SCHEMA.md`): a tally by verdict (changed, refined, stands), jump links by area, a card per decision with what changed, and a `<details>` with the reasons, the strongest alternative and what would change it, cited; the sources listed at the foot. `check:data` validates every entry (area, verdict, one to four cited reasons, a cited alternative, `changed` unless it stands, a site path).
- data: `/data/threats.json` and `/data/sources.json` downloads.

## How to reach it

- Nav: Threats, Location, Village, Roadmap, Charter, Treasury, Research; footer for Join, Privacy, Phase 0 checklist, Decisions; the Research page's head links to Decisions.
- URLs: `/`, `/threats`, `/threats/ai-labor-displacement`, `/village`, `/roadmap`, `/roadmap/phase-0`, `/charter`, `/charter/code-of-conduct`, `/research`, `/research/site-redteam`, `/research/village`, `/decisions`, `/join`, `/privacy`, `/data/threats.json`.

## How to check it

Static: `pnpm check` (text rules, data validation, types, lint, model tests).

Runtime:

```sh
B=http://localhost:4610
for u in / /threats /threats/ai-labor-displacement /village /roadmap /roadmap/phase-0 /charter /charter/code-of-conduct /research /research/site-redteam /decisions /join /privacy; do curl -s -o /dev/null -w "%{http_code} $u\n" $B$u; done
curl -s $B/ | sed 's/<!-- -->//g' | grep -o 'Chosen · [^<]*' | sort -u   # the chosen region on Home
curl -s $B/roadmap | grep -o 'Growing to 100 takes it to [^(]*' | sort -u   # phase costs from the model
curl -s $B/roadmap | sed 's/<!-- -->//g' | grep -o 'is about [0-9]* households, so each one[^(]*' | head -1   # one household's share
curl -s $B/roadmap/phase-0 | sed 's/<!-- -->//g' | grep -oE 'Two weeks to start, three months as the goal|household of <strong>2 people|>In all</dt><dd>\$[0-9,]+' | sort -u   # the target, the default size, a total
curl -s $B/roadmap/phase-0 | grep -o 'href="/[^"#]*' | sort -u | grep -E '/members|/signin'   # only the header's Members button and the labelled portal link
curl -s $B/decisions | grep -o 'class="card decision[ "]' | wc -l   # one card per entry in data/decisions/*.json
for h in $(python3 -c "import json,glob;print(' '.join(sorted({d['link']['href'] for f in glob.glob('data/decisions/*.json') for d in json.load(open(f))})))"); do curl -s -o /dev/null -w "%{http_code} $h\n" $B$h; done   # every decision links to a real page
curl -s $B/data/threats.json | python3 -c "import json,sys;print(len(json.load(sys.stdin)),'threats')"
node tools/site/shots.ts --url $B --only /,/village,/roadmap
node .claude/skills/verify/scripts/scene.mjs $B/ "canvas.hero-canvas.ready" /tmp/hero.png dark
node .claude/skills/verify/scripts/scene.mjs $B/village "canvas.calc-canvas.ready" /tmp/village-100.png light 1440x900 --click 100
curl -s -o /dev/null -w "%{http_code} %{content_type}\n" $B/terrain/contours.svg
```

Proves it when: every line is `200`; Home shows `Chosen · Eastern North America` (or whichever group the rule picks); the roadmap shows a dollar figure and a household share; the decisions count equals the entries in `data/decisions/*.json` and every decision link is `200`; the download prints `42 threats`; shots prints `"ok":true`.

## Gotchas

- The Phase 0 picker is a client component too: curl sees 2 people. To check it, click a size in Playwright (`input[name=p0-people][value="4"]`) and read `.p0-totals`; the "Totals by household size" table is static and gives the expected figures. Print with `page.emulateMedia({ media: "print" })`: the picker, head buttons and "How" links hide, the guidance starts a new page.
- The Village calculator is a client component: curl sees the server-rendered default (30 people, plant diet, the chosen region). To check interaction, drive it in Playwright (shots does not): scene.mjs `--click 100` presses the 100 button, and the screenshot should show about 44 homes and longer solar rows than at 30.
- The 3D scenes load three.js only in the browser and add `ready` to their canvas when drawn; with no WebGL they stay hidden and the page still reads. SwiftShader is slow: keep scene geometry light, or the screenshot times out.
- Numbers in prose are read from `data/` or the model. If a page shows a number that is in neither, that is a bug, not a typo.
- `pnpm check:text` fails on any em or en dash, including in recipes and comments.
- React separates text from values with `<!-- -->` in server HTML; strip it (`sed 's/<!-- -->//g'`) before grepping for a sentence with a number in it.
