# Location

Where the village goes, why, what argues against it, and every region's scores and evidence.

<!-- covers: page:/location, page:/location/[id] -->

## Sub-features

- choice: the primary region and two backups, each with reasons, the case against (with its weakest protection scores computed), parcel conditions and land from the capacity model. Text in `data/site-choice.json`; regions picked by `chooseSites` in `model/src/sites.ts`.
- explorer: map and ranking table; controls for protection vs practicality balance, severity step, and unknown odds (client side, `components/SiteExplorer.tsx`).
- robust: the table of top-five finishes under the ten ranking variants.
- region page: every criterion's score with its evidence and sources.

## How to reach it

- `/location`, `/location#choice`, `/location#robust`, `/location/us-mo-ozarks`, `/location/uy-sierras`, `/location/au-nsw-new-england`.
- From Home: the Where section's cards and its link.

## How to check it

Static: `model/test/sites.test.ts` (gap filling, unknown odds, local severity, legal gate, `chooseSites`); `pnpm check`.

Runtime:

```sh
B=http://localhost:4610
curl -s $B/location | sed 's/<!-- -->//g' | grep -o 'The choice\|In the top five under [0-9]* of the [0-9]*\|Sources for the choice' | sort -u
curl -s -o /dev/null -w "%{http_code}\n" $B/location/us-mo-ozarks
node scripts/build-data.ts --offline | grep chosen
node tools/site/shots.ts --url $B --only /location,/location/us-mo-ozarks
```

Proves it when: the page has the three strings; the region page is `200`; build-data prints `chosen: us-mo-ozarks; backups uy-sierras, au-nsw-new-england` (or the rule's current pick); shots prints `"ok":true`.

## Gotchas

- If the rule's pick changes (new data, a new variant), `site/lib/choice.ts` throws at build with "update the write-up". That is deliberate: rewrite `data/site-choice.json` for the new regions rather than silencing the check.
- Every claim in `site-choice.json` must match the cited note in `data/sites/*.json`; numbers that change with data (ranks, scores, acres) are computed on the page, never typed in the file.
- The explorer's controls run the model in the browser; curl only sees the default ranking.
