# Model

The `@asylon/model` package: every calculation the scripts and the site share, as pure functions with no I/O.

<!-- covers: export:@asylon/model, export:@asylon/model/canonical, export:@asylon/model/merkle, export:@asylon/model/ots -->

## Sub-features

- scoring (`src/scoring.ts`): criteria, threat-derived weights, the legal gate, ranking variants (`VARIANTS`, `rankUnder`).
- sites (`src/sites.ts`): region facts to scores, gap filling by country medians, `topCount`, `chooseSites`.
- choose (`src/choose.ts`): `chooseUnder(regions, threats, settings)` ranks under either rule (`"protection"`, published: regions that reach `REACH_FLOORS`, on protection over `PROTECTION_VARIANTS`; `"balanced"`: the overall score over `VARIANTS`) and returns both picks; with no settings it reproduces `data/derived/sites.json`. Tested in `model/test/choose.test.ts`.
- skills (`src/skills.ts`): a law rule says where it `governs`; elsewhere the skill is not counted, with its `elsewhere` reason (water treatment counts by Missouri's operator rule only in Missouri).
- capacity (`src/capacity.ts`): `plan(inputs, climate, opts)` sizes and costs a village with ranges and lists what is unpriced. Regional inputs (`REGIONAL_INPUTS`, entries named `<id>_<region>`) stand in for general ones: well depth and casing, the building price factor, woodlot growth, and the smallest septic home site with the number of sites that brings it in (Missouri: 0.92 acre from seven), which the land total counts as `septic_site_acres` inside `built_acres`. Systems run land, water, sanitation, food, energy, shelter, health, comms, knowledge, compute, security, economy, legal. Sanitation (`sanitationPart`): household waste at Uruguay's national rate everywhere; in Uruguay (`lawOf` UY) the shared design of `research/village-sanitation.md` (a septic tank at each home of at least `septic_min_l`, the sewer along the water line's route, one vertical-flow planted filter of `vf_wetland_m2_per_person` never loaded past `vf_max_hydraulic_load_l_per_m2_day`, a tree plot from EPA's Ln = U/(1-f), septage at `septic_pump_at_fraction` by 10 m3 tanker loads, OSE's effluent tests, the professional's design fee), with the liner and the professional's yearly fee null and so unpriced; elsewhere a septic system for each household at `septic_usd_per_household`, which is no longer under land. In Uruguay the land's `built_acres` adds the bed and any plot beyond the woodlot (`land.sanitation_acres`), no septic home site is listed as missing, and `regionalInputsFor(c)` drops the `septic_site_*` inputs, so the site's prices note (`site/lib/regional.ts`) no longer names septic rules there. In Uruguay water also prices OSE's drinking water tests (`uy_water_*`) and a chlorinator at every size (`chlorinated`), with no operator. The data decisions argued for Lavalleja (`data/decisions/systems.json`) set three more country branches: in Uruguay (`HEAT_PUMP_HOMES`) the homes' heat pumps heat them, so the only wood stove is the common house's and the woodlot shrinks to it, while the homes' heat, spread over the months by their degree days at `minisplit_heating_cop`, adds its coldest month's load (`heat_pump_dark_kwh_day`) to the dark-month load that sizes the array, battery and generator; and the shelter note says the stick price stands for Uruguay's masonry homes and the reinforced room is first a fallout refuge (`masonry`). Tested in `model/test/capacity.test.ts` ("sanitation: ...", "in Uruguay the homes' heat pumps heat them...", "in Uruguay the homes are masonry...", and the Uruguayan water checks).
- schulze (`src/schulze.ts`): the founding circle's count. `schulze(candidates, ballots)` takes ballots as groups of candidate ids (first preference first; a group ranks its members level; any candidate left out is tied last) and returns the head-to-head matrix, the strongest paths as `[support, opposition]` under winning votes (`compareStrength`, the paper's section 2.1, Example 3), the full order (sorted by how many others each beats, ties kept in the given order, which is the research's), `decided` (false where that order broke a tie) and the potential winners. `normalBallot` and `ballotFromRanks` read a ballot strictly (an unknown or repeated candidate, or a rank that is not a whole number from 1, throws). `pickFromOrder` in `src/sites.ts` applies the choice rule to a result: the primary, then backups from other countries than its own (`chooseSites`), filled from its own country only when no other is left, with `fromOtherCountries` saying how many were. Tested in `model/test/schulze.test.ts` against the Wikipedia 45-voter example and the paper's Example 1 (section 3.1: both matrices and the order), the winning-votes order, a cycle, an empty round, one ballot, unranked candidates, ties and refusals. Mutation-checked on 2026-12-02: 22 changes each fail it, among them opposition counted the wrong way, a tie stronger than a win or weaker than a loss, margins in place of winning votes, equal ranks counted as a preference, unranked candidates ranked first, no paths through other candidates, a path as strong as its strongest link, ties broken against the given order, `decided` always true, rank 0 allowed, and backups taken from the primary's country first.
- canonical: canonical JSON for hashing records.
- merkle: leaves, trees, proofs and `verifyReceipt`.
- ots: parse OpenTimestamps proofs, find Bitcoin attestations and pending calendar nodes.
- household (`src/household.ts`): `householdMoney({ first, village, inputs, founders })` turns two plans (the first cluster and the village the land is bought for) into what one household pays by step of the money path in `data/money.json`: its part of the founding fund (the plan's legal capital cost plus a survey) and of the land (`escrow_held_usd`), split among the founders; holding the land a month (the entities' upkeep and property tax on the land alone); its share of building the first homes and the later ones; and each plan's running cost per household a month, with what it could lose by each step (`at_risk`). No loan payment: no lender's rate is an input. `HOUSEHOLD_FIGURES` lists the ids `check:data` holds `data/money.json` to. Tested in `model/test/household.test.ts` (the founders, the first cluster and the later households add up to the village's capital cost at each end of its range; twice the founders, half the share; only the founding fund is at risk before closing).
- parcel: `parcelSpec(plan, inputs)` turns a plan into what a parcel must give: land, well yield, dry-season creek flow, the fall times flow that carries the electric load by micro-hydro (the inverse of the model's own hydro credit), panel area, septic sites. Tested in `model/test/parcel.test.ts` (the hydro threshold round-trips to no solar, battery or generator).
- phase0 (`src/phase0.ts`): `phase0Plan(spec, inputs, people, target?)` sizes and prices `data/phase0.json` for one household: each line's quantity (per person or household, times the target's days where it has them, whole packs), its cost range from the price input's low and high, the totals by when (`month`, `quarter`, `year`, `all`, with `optional` kept out), and every unpriced line with its reason. `daysInWords` and `fillTarget` word the target ("two weeks", "three months"). Tested in `model/test/phase0.test.ts` (hand-worked arithmetic on a small spec, then the real checklist against the real inputs).

## How to reach it

- `import { plan, rankUnder, chooseSites } from "@asylon/model"` in `site/` and `scripts/`.
- `import { verifyReceipt } from "@asylon/model/merkle"`, `"@asylon/model/ots"`, `"@asylon/model/canonical"`.

## How to check it

Static: `pnpm --filter @asylon/model test` runs `model/test/capacity.test.ts`, `household.test.ts`, `merkle.test.ts`, `ots.test.ts`, `parcel.test.ts`, `phase0.test.ts`, `schulze.test.ts`, `sites.test.ts`; `pnpm typecheck`.

Runtime:

```sh
pnpm --filter @asylon/model test 2>&1 | grep -E "^ℹ (pass|fail)"
node scripts/build-plan.ts | tail -1
git diff --stat data/derived/costs.csv
```

Proves it when: tests print `pass N` and `fail 0`; build-plan writes `data/derived/plan.json` and `costs.csv`, and `git diff --stat data/derived/costs.csv` is empty unless inputs changed.

## Gotchas

- Node runs the TypeScript directly (type stripping): no enums, no parameter properties, and imports need the `.ts` extension inside `model/` and `scripts/`.
- Every number in the model comes from an input in `data/inputs/` with a source; never put a constant in the model that should be an input.
