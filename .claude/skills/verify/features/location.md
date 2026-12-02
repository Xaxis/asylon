# Location

Where the village goes, why, what argues against it, and every region's scores and evidence.

<!-- covers: page:/location, page:/location/[id], page:/location/parcel, page:/location/vote/[round], api:GET /globe/land, cli:pull-proposals -->

## Sub-features

- choice: the primary region and two backups, each with reasons, the case against (with its weakest protection scores computed), parcel conditions and land from the capacity model; its sources close the `/location` page, not the section (`choiceSourceKeys()`). The top count reads `TOP_PLACES` from `model/src/sites.ts`. Text in `data/site-choice.json`. The primary is the published rule's pick (`chooseUnder` in `model/src/choose.ts`, rule `"protection"`: the safest region every founding household can reach, by `chooseSites` over the protection variants); the backups are the ones the write-up names, for the ways the primary could fail. The section names the rule's own runners-up and the earlier balanced rule's pick (`sites.json` `choices`).
- considering: "Places the founder is considering" (`#considering`, `components/ProposedPlaces.tsx`), right after the choice. It lists the proposals the founder featured, handed to research or marked scored (`publicPlaces` in `site/server/proposals.ts`): the founder's reason, a locator map, the point to one decimal place and only the criteria the point gives by the published rules (`pointReport`), never an overall score or a rank, and never the proposer. The page stays prerendered: the section reads the database when the page is built and whenever a decision changes a public place (`revalidatePath("/location")`). If the database cannot be read it is left out; if that happened at build time, it stays out until the next decision or deploy. With nothing featured the section is absent.
- vote (`#vote`, `components/VoteSection.tsx`), after the settings: how the founding circle chooses (who votes, floors never voted on, the Schulze method named with one sentence on why and its source, `schulze2026method`, and the tie break), the round under way with a link to members, every round counted, and the newest binding round's result. When the founder (or a steward) saved the pin after it, the circle's result and that choice stand side by side (`data-sides`, `data-circle-result`, `data-founder-choice`) with the founder's reason and date; otherwise it says the circle's result is the choice in force. The page stays prerendered: the section reads the database at build and whenever a round opens or is counted (`revalidatePath`); it says so if the rounds cannot be read. The member side is in members.md.
- round page: `/location/vote/<n>` (`app/(site)/location/vote/[round]/page.tsx`, rendered on every request, not in the sitemap), under the trail `Location / The founding circle's vote / Round <n>` (the middle crumb is `/location#vote`). Before the close: the ballot in the research's order and the dates, never the count. After: whether it binds in a plain sentence (`bindingWords`), the pick and any backup in the primary's country (`pickWarnings`, the pin's own warning), ties the research's order broke (`tieWords`), whether the founder changed the choice since, then for the counted ballots and apart for the advisory ones: the order, the head-to-head matrix and the strongest-path matrix (support, with the opposition under it; bold where the row beats the column) in `TableScroll`, and every counted ballot's ledger leaf; then how to check it. A request after the closing counts the round first (`closeDue`).
- pull-proposals: `node --env-file=.env scripts/pull-proposals.ts` writes the featured and researching places to `data/proposals.json` (public fields only; long dashes become commas), validated by `check:data`.
- explorer: the first section under the head ("Every region, ranked"): map and ranking table; controls for protection vs practicality balance, severity step, and unknown odds (client side, `components/SiteExplorer.tsx`). The step and odds offered are `SEVERITY_STEP_CHOICES` and `UNKNOWN_P_CHOICES` in `model/src/scoring.ts`; a region's subtitle is the rest of its name, brackets kept whole.
- page prose: every number in the sentences is read, not typed: the floor's share (`RESILIENCE_FLOOR_POINTS`), the gate factor (`GATE_FACTOR`), the gates and floor criteria by label, the top-places count (`TOP_PLACES` in `model/src/sites.ts`), and the West Coast's rank as published and under the local-hazards variant from `data/derived/sites.json`. Number words come from `site/lib/text.ts`.
- robust: the table of top-five finishes on protection under the seven protection variants, for the regions that reach the floors (`reaches`); a backup outside them is named under the table.
- settings: `/location#settings` lists every founder's setting in force with its date, who set it and the reason, or says none is (or that they could not be read). Under a setting the choice section says whose choice the regions are and what the research's decision is (`How` in `components/ChoiceSection.tsx`), the robustness table tags the regions shown and "The research's choice", and a region with no write-up shows its model scores and notes instead of borrowed text.
- try your own weights (`#try`): `components/RankingExplorer.tsx` on the public page, starting from the ranking in force: the rule, the floors, the assumptions, a multiplier on each criterion and regions left out, then what the site would show, the research's decision, both rules' picks and the top ten. It runs in the browser and saves nothing; the admin's settings page wraps the same component in its save form.
- region page: its head opens with the trail `Location / <short name>` (public-pages.md, breadcrumbs); the region's group is named at the foot, by the link to its research. Then the four headline facts two by two beside a close locator map (`locatorView()` in `site/lib/location.ts`, a conic centred on the region), then every criterion's score with its evidence, and the sources at the foot.
- globe: the page head's 3D globe (`components/GlobeCanvas.tsx`, `lib/three/globe-scene.ts`), every region a spike as tall as its overall score, the primary and backups labelled; hover names a region, a click opens it. Land dots come from `/globe/land` (static, Natural Earth 110m via world-atlas, about 7,500 points). The same globe sits in Home's Where section.
- parcel checklist: `/location/parcel`, printable, under the trail `Location / Parcel checklist`. Every threshold a parcel must meet (cropland, pasture, woodlot, land, well, stream, hydro, solar, septic) at the planned size and at 100 people, from `parcelSpec()` in `model/src/parcel.ts`; how to check each from `data/parcel.json`, in the chosen region's country (a check's `by_country` entry, else the default with a line saying this country's way is not written yet, and the head's note naming those checks; Uruguay has its own way for all nine); from `data/derived/parcel-facts.json`, the region's creek gauges and soil classes (US) or its CONEAT sections and Dinagua's nearest flow gauges (Uruguay).

## How to reach it

- `/location`, `/location#choice`, `/location#robust`, `/location/us-mo-ozarks`, `/location/uy-sierras`, `/location/au-nsw-new-england`.
- From Home: the Where section's cards and its link.
- `/location/parcel`: from the choice section's button, the Village calculator's "What the parcel must give", and Phase 1 on the roadmap.
- `/location#vote`, and `/location/vote/<n>` from its list of rounds, the members' vote page and the admin's past rounds.

## How to check it

Static: `model/test/sites.test.ts` (gap filling, unknown odds, local severity, legal gate, `chooseSites`); `model/test/schulze.test.ts` and `site/test/vote.test.ts` for the vote; `pnpm check`.

The vote's public side, the round pages and `#vote` before and after a binding close and a founder's change, is driven by `tools/site/vote.ts` (members.md), which needs a local database.

Runtime:

```sh
B=http://localhost:4610
curl -s $B/location | sed 's/<!-- -->//g' | grep -o 'Every region, ranked\|The choice\|in the top five on protection under [0-9]* of the [0-9]*\|By rank alone\|Sources for the choice\|the West Coast falls from [0-9a-z]* to [0-9a-z]*\|Try your own weights\|None is in force' | sort -u
curl -s -o /dev/null -w "%{http_code}\n" $B/location/us-mo-ozarks
node scripts/build-data.ts --offline | grep chosen
node tools/site/shots.ts --url $B --only /location,/location/us-mo-ozarks,/location/parcel
curl -s $B/location/parcel | sed 's/<!-- -->//g' | grep -o 'What a parcel must have\|Well yield, pumped around the clock\|Catastral section 2 (Solís de Mataojo)\|Paso Roldán\|roof facing north\|is not written yet' | sort -u
curl -s $B/globe/land | python3 -c "import json,sys; d=json.load(sys.stdin); print(len(d)//2, 'land points')"
node .claude/skills/verify/scripts/scene.mjs $B/location ".globe.ready" /tmp/globe.png dark
```

Proves it when: the page has the eight strings (`None is in force` only while no setting is; the West Coast line reads `from 4th to 20th` while sites.json says so); the region page is `200`; build-data prints `chosen (protection rule): uy-sierras; named backups nz-west-coast, us-mo-ozarks` with the rule's own runners-up and the balanced rule's pick (`us-mo-ozarks`); shots prints `"ok":true`; the parcel page shows its title, a well-yield row, the CONEAT row for Solís de Mataojo's section, the Paso Roldán gauge and the Uruguayan solar method (`roof facing north`), and no "is not written yet" once every check has a Uruguayan method (while the Ozarks were primary it showed the Bryant Creek gauge instead); `/globe/land` gives about 7,500 points; scene.mjs exits 0 and the screenshot shows the globe with the chosen region's label (Lavalleja).

## Gotchas

- If the rule's primary changes (new data, a new variant), `scripts/build-data.ts` stops with "update the write-up", and `site/lib/choice.ts` throws if `sites.json` and the write-up part. That is deliberate: rewrite `data/site-choice.json` for the new regions rather than silencing the check.
- A dev server that read `sites.json` before `pnpm data` rebuilt it keeps the old copy in its module caches (data files are not in the module graph): restart it, or a page may 500 on a field the old file lacks.
- `check:text` refuses prose calling the Ozarks the chosen or primary site: since 2026-12-01 it is a backup.
- Every claim in `site-choice.json` must match the cited note in `data/sites/*.json`; numbers that change with data (ranks, scores, acres) are computed on the page, never typed in the file.
- The explorer's controls run the model in the browser; curl only sees the default ranking.
- `/location/parcel` throws at build if `data/parcel.json` lacks a check for a threshold `parcelSpec()` returns: add the check, do not filter the threshold.
- The first request for `/globe/land` in dev takes a few seconds (it tests every lattice point against the land polygons); in production it is built once.

## Recipe: from a featured place to a scored region

1. The founder features the place (`/members/admin/candidates` or `feature_proposal`), then hands it to research (`hand_to_research`).
2. `node --env-file=.env scripts/pull-proposals.ts` writes it to `data/proposals.json`; commit that.
3. Research it like every region: a row in `data/regions.csv` (an id such as `uy-lavalleja-east`), its research in `data/sites/<group>.json` with every field's sources, and its country in `data/sites/countries-<group>.json` if new. `node scripts/check-data.ts`.
4. `pnpm data`, then check the region's page at `/location/<id>`. Deploy.
5. Mark it scored with that region id (`mark_scored` or the candidates page). It is refused until the deployed `data/derived/sites.json` holds the region. The public section then links to the region's page instead of showing the point's few criteria.
