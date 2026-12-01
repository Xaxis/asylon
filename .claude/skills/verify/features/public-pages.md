# Public pages

What anyone can read without signing in: the threats, the village and its costs, the path, the charter and the research.

<!-- covers: page:/, page:/join, page:/privacy, page:/research, page:/research/[...slug], page:/threats, page:/threats/[id], page:/village, page:/roadmap, page:/roadmap/phase-0, page:/charter, page:/charter/[doc], page:/decisions, page:/summary, api:GET /data/[file], api:GET /terrain/contours.svg -->

## Sub-features

- home: a 3D hero (`components/VillageCanvas.tsx`, `lib/three/village-scene.ts`): the village for 30 drawn to the plan's homes, panel area and cropland on real USGS 3DEP terrain of a ridge above Bryant Creek (`site/public/terrain/ozarks.*`), day or moonlit night by theme; then the stats band, four question cards, what a village can and cannot defend, the globe beside the chosen region and two backups (`lib/choice.ts`), the ledger seal steps, and a closing call.
- page heads: every inner page's head carries faint contour lines of that same terrain, from `/terrain/contours.svg` (static, built with d3-contour) used as a CSS mask, so the colour follows the theme.
- threats: 42 threats with odds, severity and what a village can do; one page each, with what to watch for (`warning_signs`), what reduces the harm, most effective first (`defenses`), the village systems it tests (`infrastructure`, each linked to its section of `/research/village`), and the previous and next threat in the same field.
- village: the capacity calculator (people 10 to 100, diet, region), an explorable 3D village that redraws for the chosen size (drag to turn), "What the parcel must give" from `parcelSpec()`, system diagram; numbers from `@asylon/model` `plan()`.
- roadmap: four phases; a timeline computed from `data/roadmap.json` by `site/lib/roadmap.ts` (each phase starts when the one before it ends, lengths added shortest with shortest and longest with longest, the chart running to the end of the longest case; under 40rem a list of the phases on the same scale instead of the chart); gates with sources, any `{input_id}` in their text filled from `data/inputs/`; and for Phases 2 and 3 the cost of the village at that size in the chosen region; then the money path in full, and "What it asks of a household": a founding household's founding fund, land share and first-homes build share added up from `moneyPath()`, set beside the Federal Reserve's 2025 SCF medians (`scf_*` in `data/inputs/economy.json`), with sentences that branch on the comparison.
- roadmap/phase-0: the printable household checklist, sized and priced by `phase0Plan()` from `data/phase0.json` and `data/inputs/`: the target in words from `target` ("Two weeks to start, three months as the goal"), a household-size picker (1 to 6; `components/Phase0Household.tsx`, a small client component that swaps pre-worded figures; hidden without JavaScript, when the page reads at 2 people), totals for this month, within three months, this year and in all, the items in that order with each line's quantity, cost and sources, totals by household size, what is left out and why, then "How, for a household" (`#water`, `#food`, ...), the guidance every item's "How" points at. No link on it leads to sign-in except the labelled "Members: track it in the portal".
- money path (`components/MoneyPath.tsx`, data from `site/lib/money.ts`): the one order a household's money takes, from `data/money.json` (contract in `data/SCHEMA.md`), each amount from `householdMoney()` for the founding circle at both ends of its size (`households` in `data/roadmap.json`) and the plant-diet plans for the first homes and the village in `data/derived/plan.json`. Full form on `/join`, `/roadmap` and `/treasury` (each step's payment, who holds it, whether it can come back, what is at risk, its contract, the draft agreement that governs it (`agreement`, linked to `/charter/<id>`) and its decisions; no loan payment; the words defined); summary strip of six figures at the top of `/join` and on `/members/pledges`.
- join: what joining costs (the summary strip) near the top, the stage path from `site/lib/stages.ts` (founding members join the cooperative, pay the founding fund, then pledge into escrow; the land trust buys at closing), the money path, what we ask (the Phase 0 target in words from `target` in `data/phase0.json`) and what we will not.
- charter: the three layers (the land trust's sale bar described as hard to beat, not impossible), the latest `agreements/charter/v<n>.md` (draft 2: written admission criteria every blocking objection must name, ancestry, the founding money order), and `/charter/code-of-conduct`, `/charter/letter-of-intent` (the charter itself is not under `/charter/<doc>`; that is a 404 by design).
- charter docs, the money: `/charter/founding-fund`, `/charter/escrow`, `/charter/assurance-pledge` and `/charter/occupancy`, each `agreements/<id>/v1.md` (`kind: agreement`, `binding: false`, "Draft 1, for discussion"): an "In plain words" opening, defined words, numbered clauses, blanks in square brackets for what the land or the lawyer must set, amounts pointed at `/join#money` rather than typed, and a closing schedule of what the law where the land lies must settle, with Missouri's rules cited. `agreement` in `data/contracts.json` and in `data/money.json` steps names them; `check:data` fails on an `agreement` with no `agreements/<id>/v<n>.md`, on a step whose agreement differs from its contract's, and on a roadmap gate marked `releases` whose conditions the contract's agreement leaves out (the escrow's Schedule A carries Phase 1's first two gates). There is no member-to-member loan agreement: `internal-loans` is the cooperative lending to a member, in Phase 3.
- research: the reader for every `research/**/*.md`, with citations resolved to `research/sources/*.json`.
- decisions: every main recommendation as last re-examined, from `data/decisions/<track>.json` (one file per research track, merged by `site/lib/decisions.ts`, contract in `data/SCHEMA.md`): a tally by verdict (changed, refined, stands), jump links by area, a card per decision with what changed, and a `<details>` with the reasons, the strongest alternative and what would change it, cited; the sources listed at the foot. `check:data` validates every entry (area, verdict, one to four cited reasons, a cited alternative, `changed` unless it stands, a site path).
- summary: the owner's one-page summary the brief asks for (`site/app/(site)/summary/page.tsx`): the chosen region and its first three reasons with the two backups (`choice()`), the money summary strip and each phase's timing, the three risks (the people, from the precedents sources; the money and approvals, with `householdTotal()` beside the SCF median; what no parcel fixes, the primary's first `against` claim and the threats of severity 4 or more a village cannot touch), and what to decide next (Phase 1's first four checklist steps, then the primary region's `next`). Nothing in it is typed: change the data and it follows.
- data: the downloads listed in `site/lib/downloads.ts`, served by `/data/[file]` and listed on `/research`: threats.json, sources.json, regions.csv, sites.json, targets.csv, plan.json, costs.csv, contracts.json. Repository files are served byte for byte.

## How to reach it

- Nav: Threats, Location, Village, Roadmap, Charter, Treasury, Research; footer for Join, Privacy, Phase 0 checklist, Decisions; the Research page's head links to Decisions.
- URLs: `/`, `/threats`, `/threats/ai-labor-displacement`, `/village`, `/roadmap`, `/roadmap/phase-0`, `/charter`, `/charter/code-of-conduct`, `/research`, `/research/site-redteam`, `/research/village`, `/decisions`, `/summary`, `/join`, `/privacy`, `/data/threats.json`. The README links `/summary` as the owner's summary.

## How to check it

Static: `pnpm check` (text rules, data validation, types, lint, model tests).

Runtime:

```sh
B=http://localhost:4610
for u in / /threats /threats/ai-labor-displacement /village /roadmap /roadmap/phase-0 /charter /charter/code-of-conduct /research /research/site-redteam /decisions /summary /join /privacy; do curl -s -o /dev/null -w "%{http_code} $u\n" $B$u; done
curl -s $B/ | sed 's/<!-- -->//g' | grep -o 'Chosen · [^<]*' | sort -u   # the chosen region on Home
curl -s $B/roadmap | grep -o 'Growing to 100 takes it to [^(]*' | sort -u   # phase costs from the model
curl -s $B/roadmap | sed 's/<!-- -->//g' | grep -o 'class="eyebrow">Phase [0-9] · [^<]*'   # timing added up from the phases' months
curl -s $B/roadmap | grep -o 'Before its water serves [0-9]* service connections or [0-9]* people'   # thresholds read from data/inputs/water.json
curl -s $B/roadmap | sed 's/<!-- -->//g' | grep -o 'pays in all about [^:]*' | head -1   # one founding household's share
curl -s $B/join | sed 's/<!-- -->//g' | grep -o 'Founding fund</dt><dd[^>]*>[^<]*'   # the summary strip, from the model
curl -s $B/join | grep -c 'Your money, step by step'   # the full path
curl -s $B/join | grep -o 'manage two weeks on its own to start, and three months as the goal'   # Phase 0 target from data/phase0.json
curl -s $B/charter | grep -o 'Draft [0-9]*, for discussion' | head -1; curl -s $B/charter | grep -c 'ancestry'   # the latest charter version
for d in founding-fund escrow assurance-pledge occupancy; do curl -s -o /dev/null -w "%{http_code} /charter/$d\n" $B/charter/$d; done   # the money's draft agreements
curl -s $B/charter/escrow | grep -o 'water proven by test\|a priced build budget\|leases the land to the cooperative the same day' | sort | uniq -c   # the release conditions are the roadmap's gates
curl -s $B/join | grep -o 'href="/charter/[a-z-]*">The draft agreement' | sort | uniq -c   # each governed step of the money path links its agreement
curl -s $B/roadmap/phase-0 | sed 's/<!-- -->//g' | grep -oE 'Two weeks to start, three months as the goal|household of <strong>2 people|>In all</dt><dd>\$[0-9,]+' | sort -u   # the target, the default size, a total
curl -s $B/roadmap/phase-0 | grep -o 'href="/[^"#]*' | sort -u | grep -E '/members|/signin'   # only the header's Members button and the labelled portal link
curl -s $B/decisions | grep -o 'class="card decision[ "]' | wc -l   # one card per entry in data/decisions/*.json
for h in $(python3 -c "import json,glob;print(' '.join(sorted({d['link']['href'] for f in glob.glob('data/decisions/*.json') for d in json.load(open(f))})))"); do curl -s -o /dev/null -w "%{http_code} $h\n" $B$h; done   # every decision links to a real page
curl -s $B/data/threats.json | python3 -c "import json,sys;print(len(json.load(sys.stdin)),'threats')"
for f in threats.json sources.json regions.csv sites.json targets.csv plan.json costs.csv contracts.json; do curl -s -o /dev/null -w "%{http_code} %{content_type} $f\n" $B/data/$f; done
curl -s $B/threats/ai-gradual-disempowerment | sed 's/<!-- -->//g' | grep -o 'What to watch for\|What reduces the harm\|The village systems it tests\|Previous in advanced AI\|Next in advanced AI\|/research/village#[a-z]*' | sort -u
node tools/site/shots.ts --url $B --only /,/village,/roadmap
node .claude/skills/verify/scripts/scene.mjs $B/ "canvas.hero-canvas.ready" /tmp/hero.png dark
node .claude/skills/verify/scripts/scene.mjs $B/village "canvas.calc-canvas.ready" /tmp/village-100.png light 1440x900 --click 100
curl -s -o /dev/null -w "%{http_code} %{content_type}\n" $B/terrain/contours.svg
```

Proves it when: every line is `200`; `/summary` names the primary region and both backups, shows the six money figures and `pays in all about`, three numbered risks and the Phase 1 steps; Home shows `Chosen · Eastern North America` (or whichever group the rule picks); the roadmap shows a dollar figure and `pays in all about $359k to $373k` (or whatever the model now gives), `/join` shows a founding fund range, one full path and the Phase 0 target sentence, the charter reads `Draft 2, for discussion` with `ancestry` at least once, the four money agreements are `200` with each release condition at least twice in the escrow (its plain words and its Schedule A), `/join` links `escrow` twice, `founding-fund` once and `occupancy` four times, Phase 3's eyebrow ends `ending 7 to 17.5 years from the start. 100 may take decades` (or whatever the months now add to) and the water gate reads `15 service connections or 25 people`; the decisions count equals the entries in `data/decisions/*.json` and every decision link is `200`; the download prints `42 threats` and every other download is `200` with `application/json` or `text/csv`; the threat page shows its three new sections, both neighbours and links into the village write-up; shots prints `"ok":true`.

## Gotchas

- The Phase 0 picker is a client component too: curl sees 2 people. To check it, click a size in Playwright (`input[name=p0-people][value="4"]`) and read `.p0-totals`; the "Totals by household size" table is static and gives the expected figures. Print with `page.emulateMedia({ media: "print" })`: the picker, head buttons and "How" links hide, the guidance starts a new page.
- The Village calculator is a client component: curl sees the server-rendered default (30 people, plant diet, the chosen region). To check interaction, drive it in Playwright (shots does not): scene.mjs `--click 100` presses the 100 button, and the screenshot should show about 44 homes and longer solar rows than at 30.
- The 3D scenes load three.js only in the browser and add `ready` to their canvas when drawn; with no WebGL they stay hidden and the page still reads. SwiftShader is slow: keep scene geometry light, or the screenshot times out.
- Numbers in prose are read from `data/` or the model. If a page shows a number that is in neither, that is a bug, not a typo.
- `pnpm check:text` fails on any em or en dash, including in recipes and comments; on a phrase from a replaced design (`SUPERSEDED` in `scripts/check-text.ts`, each with what replaced it) unless the sentence marks it as the past; and on a snake_case field name in the prose of `data/*.json` or `data/threats/*.json` (put code in backticks or say it in words).
- React separates text from values with `<!-- -->` in server HTML; strip it (`sed 's/<!-- -->//g'`) before grepping for a sentence with a number in it.
