# Skills matrix

How many members a village of 10, 30 and 100 needs in each skill of `data/skills.json`, the phase each is first needed in, and where each number comes from.

<!-- covers: page:/roadmap/skills, cli:build-skills -->

## Sub-features

- model: `skillMatrix(catalog, inputs, plans, phases, context)` in `model/src/skills.ts` (exported from `@asylon/model`) gives one row per skill with a cell per plan size. Basis `plan` reads a capacity quantity (`health.wfr`, `knowledge.teachers`, `comms.ham_handhelds`...) or the treasury's council (`councilSigners` of its policy in `data/contracts.json`); `labour` multiplies plan quantities by sourced hours (`labour_*` in `data/inputs/skills.json`) over `work_hours_per_fte_year`, rounded up; `law` counts a rule only where it governs (`governs`, else the rule's `elsewhere` reason): Missouri's certified chief operator once the plan is a public water system (25 people or 15 homes), and in Uruguay the competent professional registered with the environment ministry that Decreto 226/025 requires at all times for a group of homes without a public sewer (`wastewater`, one at every size, `wastewater_competent_professionals_min`); every other skill is `not-counted` with the catalog's reason. Phase: the group's, a skill's own earlier one, or the phase of the first size the plan counts it at, whichever is earliest (`phasesFromRoadmap` maps sizes to `data/roadmap.json` phases).
- build-skills: `scripts/build-skills.ts` runs it for the chosen region's plant-diet plans in `data/derived/plan.json` and writes `data/derived/skills.json` (rows with their sources). Part of `pnpm data`, after build-plan.
- check-data: its "Skills matrix" section checks the catalog (roadmap phases, reasons) and that the derived rows match it, with whole or null counts and known sources.
- page: `/roadmap/skills` (`site/app/(site)/roadmap/skills/page.tsx`, styles in `skills.module.css`), under the trail `Roadmap / Skills`: what to learn first and the link to Phase 0, the four bases with how many skills each, then a table per group (skill, first needed, the three counts or "Needed", and a basis `<details>` with the text, citations, per-size notes, the phase reason and a link to `/village` or `/treasury/treasury`). Under 40rem each row is a card. Sources listed at the foot.
- portal: `/members/skills` links to the page under its lede.

## How to reach it

- `node scripts/build-skills.ts` (or `pnpm data`).
- `http://localhost:4610/roadmap/skills` (in a worktree, your own port).
- `pnpm --filter @asylon/model test` runs `model/test/skills.test.ts`.

## How to check it

Static: `pnpm check` (model tests, check-data's section, text, lint, types).

Runtime:

```sh
node scripts/build-skills.ts | tail -2
git status --short data/derived/skills.json
B=http://localhost:4610
curl -s $B/roadmap/skills | sed 's/<!-- -->//g' | grep -o 'At 30 people the matrix counts [0-9]* of the [0-9]* skills'
curl -s $B/roadmap/skills | grep -o 'id="skill-[a-z-]*"' | wc -l
curl -s $B/roadmap/skills | sed 's/<!-- -->//g' | grep -o 'one registered professional, retained or a member\|No Uruguayan rule found certifies\|id="skill-solid-waste"' | sort -u
heavy node tools/site/shots.ts --url $B --only /roadmap/skills
```

Proves it when: build-skills, for the chosen region (Uruguay's Lavalleja hills since 2026-12-01), prints the counts at 30 people (`first-aid 3`, `wastewater 1`, `radio 13`...) and `57 skills, 12 counted, 45 needed but not counted`; `skills.json` is unchanged unless an input, the plan or the catalog changed; the page says it counts 12 of 57 at 30 people, has 57 `skill-` rows (`skill-solid-waste` among them), shows `wastewater` as Law in Phase 1 with the registered professional, and says no Uruguayan rule certifies the water's operator; the `first-aid` row is named "Wilderness first responder", the certificate it counts, and the lede asks every adult first for Stop the Bleed and CPR, as Phase 0 does; shots prints `"ok":true` and the 390 px shots show cards, not a table. Open a basis in a browser: it holds the text, the citation links (they jump to the source list) and the per-size notes.

## Gotchas

- A labour note's hours never read "0" for work that exists: under one hour reads "under an hour a year", a range end "under 1"; "1 hour" is singular; a range whose ends read the same is left out. The midwife row names the US training it prices and says the route to practise in Uruguay is not yet researched.
- Counts are floors, per skill and never summed: one member holds several skills, and a labour count is the work of full-time members, not the hands a harvest needs.
- build-skills reads `data/derived/plan.json`; run build-plan first when the inputs change, or the matrix describes the old plan.
- A skill added to `data/skills.json` with no rule shows as not counted with the general reason; a rule naming a skill the catalog lacks, or a skill with both a rule and a `not_counted` reason, throws.
- Each law rule governs only where it was read: Missouri's water operator rule counts only for `us-mo-*`, Uruguay's wastewater professional only for country `UY`; elsewhere the skill is not counted and the rule's `elsewhere` text says why.
- The page's numbers come only from `data/derived/skills.json`; never type a count into its prose.
