# Data contract

Every dataset the site and scripts read, and the rules for writing it. Research tracks run in
parallel, so each writes only the files named for it; scripts merge them.

## Writing rules (all text, data notes included)

- Never use an em dash (U+2014) or an en dash (U+2013) as punctuation. Use commas, colons,
  parentheses or separate sentences. Ranges are written "10 to 100" or "10-100" (hyphen-minus).
- Plain, confident, warm. No fearmongering, no hype.
- Every claim that is a number or a fact about the world cites a source key: `[@key]`.
- Date every time-sensitive fact ("as of 2026-11", "the 2025 register").
- A source nobody opened is not cited. If a number could not be found, say so and leave it null;
  never estimate silently. An estimate is allowed when labelled `"kind": "estimate"` with its
  reasoning.
- Lawful and defensive only. No weapons specifications or offensive capability content.

## Sources: `research/sources/<track>.json`

One file per research track, an array:

```json
{
  "key": "xia2022nuclearwinter",
  "title": "Global food insecurity and famine from reduced crop, marine fishery and livestock production due to climate disruption from nuclear war soot injection",
  "authors": "Xia, L.; Robock, A.; et al.",
  "publisher": "Nature Food",
  "date": "2022-08-15",
  "url": "https://doi.org/10.1038/s43016-022-00573-0",
  "doi": "10.1038/s43016-022-00573-0",
  "type": "paper",
  "accessed": "2026-11-30",
  "note": "optional: what it is used for, caveats"
}
```

`type` is one of: paper, report, dataset, law, government, forecast, survey, news, book, web.
`short` (optional) is the name a citation goes by when its authors would not shorten well, such as
"FRED" for series a central bank publishes through FRED; at most 28 characters.
Key format: first author or organization, year, one or two words, lowercase, no spaces
(`metaculus2026agi`, `usgs2023nshm`). Reuse an existing key when citing the same document.

## Threats: `data/threats/<track>.json`

An array of threat entries. The site reads every track's file (`site/lib/threats.ts`) and serves
them together as `/data/threats.json`.

```json
{
  "id": "nuclear-regional-exchange",
  "category": "ai | bio | war | grid | natural | climate | social",
  "name": "Regional nuclear exchange",
  "summary": "One sentence a reader understands cold.",
  "mechanism": "How it happens and how harm reaches a small rural community. 2 to 5 sentences.",
  "likelihood": {
    "p_low": 0.02,
    "p_high": 0.10,
    "horizon_years": 25,
    "annual_rate": null,
    "basis": "forecast | survey | register | historical-rate | model | expert-judgment | none",
    "note": "Where the range comes from, the original figures and horizons, how they were converted. If no credible forecast exists, p_low and p_high are null and the note says so.",
    "sources": ["key"]
  },
  "horizon": "near | mid | long",
  "severity": 3,
  "severity_note": "Why this level.",
  "warning_signs": ["Observable indicator a village could watch for"],
  "defenses": ["What actually reduces harm, most effective first"],
  "defensibility": {
    "level": 2,
    "village_can_defend": "What 10 to 100 people can fully handle.",
    "village_can_soften": "What they can only reduce.",
    "village_cannot_touch": "What no village can affect."
  },
  "location_sensitivity": {
    "level": 2,
    "criteria": ["nuclear_distance", "fallout_upwind"],
    "note": "How much where the village sits changes the outcome, and through which site criteria."
  },
  "infrastructure": ["water", "food", "energy", "shelter", "health", "comms", "knowledge", "compute", "economy", "security", "governance"],
  "sources": ["key"]
}
```

Scales:

- **likelihood**: probability the event happens at least once within `horizon_years` from 2026
  (default 25, to 2051). Convert annual rates with `1 - (1 - p)^years` and show the arithmetic in
  `note`. Give the original source figures too.
- **likelihood.scope** (optional): `"region"` when the probability is already for the most exposed
  candidate region (a named fault, a fire-prone region's seasons) rather than for the event
  anywhere in the world, which is the default. The site ranking can weigh the two differently, and
  the threat pages mark such a chance "most exposed region".
- **likelihood.high_basis** (optional): the basis of the high end when it differs from the low
  end's, as when a survey sets the low end and the project extrapolates the high one. The threat's
  page says so beside the basis.
- **likelihood.basis** `expert-judgment`: no published estimate exists, so the range is the
  project's own judgment from the evidence it cites. The site says so ("our judgment"); a range
  that is someone else's published judgment is `survey` or `forecast` instead.
- **horizon**: near is 0 to 10 years, mid is 10 to 25, long is 25 to 50.
- **severity** (harm to people if it happens, at its typical serious scale):
  1 local or brief disruption; 2 regional disruption for weeks to months; 3 national-scale
  disruption, significant excess deaths; 4 global catastrophe, over 10% of humanity harmed or a
  lasting civilizational setback; 5 existential or near-total.
- **defensibility.level** (what a well-prepared village of 10 to 100 can do about its harm to its
  own members): 0 cannot touch; 1 can soften; 2 can largely defend; 3 can fully defend.
- **location_sensitivity.level**: 0 location irrelevant; 1 matters a little; 2 matters a lot;
  3 location is the main defense. `criteria` names site criteria from the list below.

Site criteria names (for `location_sensitivity.criteria`): `nuclear_distance`, `fallout_upwind`,
`city_distance`, `seismic`, `volcanic`, `tsunami`, `flood_landslide`,
`wildfire`, `climate_2075`, `nuclear_winter_food`, `water`, `water_rights`, `growing`, `hydro`,
`solar`, `isolation`, `resupply`, `rule_of_law`, `political_stability`, `property_rights`,
`privacy`, `building`, `density_legal`, `tax`, `firearms`, `land_cost`, `residency`,
`foreign_land`, `community`, `healthcare`, `geomagnetic`, `island`.

## Nuclear targets: `data/targets.csv`

```
id,name,country,lat,lon,kind,tier,radius_km,note,sources
us-malmstrom-field,Malmstrom AFB Minuteman III field,US,47.5,-111.2,icbm_field,1,120,"150 silos spread over ~60,000 km2",fas2024usnukes
```

`kind`: icbm_field, bomber_base, ssbn_base, naval_base, c2, early_warning, missile_defense,
weapons_storage, air_base, port, city, industrial, space. `tier`: 1 near-certain in a large
counterforce exchange; 2 likely; 3 plausible. `radius_km` is the spread of a dispersed target
(an ICBM field), else 0. `sources` is space-separated keys.

## Candidate regions: `data/regions.csv`

The fixed longlist, with a representative settlement point for each (a valley floor in the
plausible settling area). Computed criteria (targets, cities, roads, volcanoes, earthquakes,
climate, relief, geomagnetic latitude) come from `scripts/` using those points.
`data/derived/hazards.json` also holds, per region, `coast`: `{ km, lat, lon }`, the straight-line
distance from the point to the nearest sea coast in Natural Earth's 1:10m coastline (lake shores are
not coastline) and the nearest coastal point.

## Region research: `data/sites/<group>.json`

One object per region in the group, keyed by the `id` in `data/regions.csv`. Every scored field
is an object `{ "score": 0-10, "note": "...", "sources": ["key"] }` where 10 is best for the
village. Raw numbers are `{ "value": n, "unit": "...", "note": "...", "sources": [], "date": "" }`.
`pop_density` is for the municipalities, counties or districts the record's `admin_area` names,
together, or for the one of them its note says best stands for where a village would settle;
never for a wider statistical region around them, such as a NUTS 3 region or a whole county.
Units it names only as neighbours (after "with", or as "neighbouring") are context for the note
and are not counted. Population and area come from a statistics office or national mapping
agency, never an encyclopedia or an aggregator (`check:data` fails on one).
The model reads `pop_density` in people/km2, `hospital` in km, `land_cost` in USD/acre and
`frost_free_days` in days, so each is stored in that unit and nothing else (`check:data` fails on
another). A price in another currency is converted, and the note gives the original and the rate.
A `land_cost` range (`low`, `high`) cites its sources like any value.

```json
{
  "id": "us-id-panhandle",
  "admin_area": "Boundary and Bonner counties, Idaho",
  "towns": "Bonners Ferry, Sandpoint",
  "pop_density": { "value": 3.1, "unit": "people/km2", "sources": [] },
  "hospital": { "value": 5, "unit": "km", "note": "Boundary Community Hospital, critical access, Bonners Ferry", "sources": [] },
  "land_cost": { "low": 4000, "high": 12000, "value": 7000, "unit": "USD/acre", "note": "20 to 160 acre rural parcels with water, listings and assessor data", "date": "2026-11", "sources": [] },
  "frost_free_days": { "value": 110, "unit": "days", "sources": [] },
  "soil": { "score": 6, "note": "", "sources": [] },
  "wildfire": { "score": 4, "note": "", "sources": [] },
  "flood_landslide": { "score": 7, "note": "", "sources": [] },
  "tsunami": { "score": 10, "note": "", "sources": [] },
  "seismic_note": "Qualitative only; the number is computed.",
  "volcanic_note": "",
  "water": { "score": 8, "note": "Surface and groundwater availability and reliability, drought exposure.", "sources": [] },
  "water_rights": { "score": 5, "note": "", "sources": [] },
  "hydro_permit": { "score": 5, "note": "", "sources": [] },
  "building": { "score": 7, "note": "", "sources": [] },
  "density_legal": { "score": 5, "note": "", "sources": [] },
  "tax": { "score": 6, "note": "", "sources": [] },
  "firearms": { "score": 9, "note": "Legal context only.", "sources": [] },
  "community": { "score": 7, "note": "", "sources": [] },
  "resupply": { "score": 6, "note": "", "sources": [] },
  "healthcare": { "score": 4, "note": "", "sources": [] },
  "climate_2075": { "score": 6, "note": "Projected change, drought, heat, season shifts, with figures.", "sources": [] },
  "privacy_local": null,
  "strengths": ["..."],
  "weaknesses": ["..."],
  "confidence": "high | medium | low"
}
```

Score rubrics (10 best):

- **soil**: 10 deep prime farmland; 7 good with amendment; 4 thin or acidic, gardens need building;
  1 almost no arable soil.
- **wildfire**: 10 negligible; 7 occasional; 4 frequent large fires in the region; 1 extreme.
- **flood_landslide**, **tsunami**: 10 negligible for a sensibly sited parcel; lower where even
  good siting leaves real exposure (whole valleys, access roads).
- **water**: 10 abundant, reliable year-round surface and groundwater; 1 scarce or drought-prone.
  The criterion averages this with a score of mean annual precipitation (`model/src/sites.ts`),
  which measures the average year, not a dry one. A dry-year measure was not adopted: the site's
  climate comes from NASA POWER's climatology (monthly means, no years) and Open-Meteo's climate
  model runs (simulated years, not observed ones), and POWER's yearly series, which no script
  fetches, disagrees with the nearest gauge in recent years (386 mm at the Lavalleja point in 2023
  against 904 at INIA Las Brujas). So drought counts only through this researched score, which
  should name a region's droughts and what its ground holds in them.
- **water_rights**: 10 a landowner can readily secure domestic, irrigation and non-consumptive
  hydro use; 1 rights are fully appropriated or legally unobtainable.
- **hydro_permit**: 10 small run-of-river on one's own stream is simple to permit; 1 effectively
  impossible.
- **building**: 10 owner-builders may build without a code or with light inspection, off-grid
  permitted; 1 strict codes, off-grid effectively barred.
- **density_legal**: 10 rules readily allow 10 to 100 people in clustered dwellings on one
  holding; 7 to 9 they allow it with technical permits only; 5 a small number of homes stands as of
  right and a discretionary route reaches the rest; 4 a lawful route to the whole village exists
  but needs a council's discretionary decision (Uruguay's recategorisation); 3 or below no ordinary
  route, so the village must be capped, split across titles or wait on a change to the plan itself;
  1 rural zoning makes it effectively impossible. Housing tied to farm work (a producer's and
  workers' homes) is not counted as homes as of right. The note says which step the score rests on.
- **tax**: 10 low overall burden (income, property, sales) for a village and its members.
- **firearms**: 10 lawful ownership for self-defense is straightforward. Recorded as a legal
  factor only.
- **community**: 10 an existing local community with self-reliance skills, trades and a welcome
  for newcomers.
- **resupply**: 10 a town of 5,000 or more within an hour year-round, with road, port or airport.
- **healthcare**: 10 a full hospital with surgery within 30 minutes.
- **climate_2075**: 10 stable or improving for farming and living to 2075; 1 severe heat, drought
  or loss of season.

## Countries: `data/sites/countries-<group>.json`

```json
{
  "code": "NZ",
  "name": "New Zealand",
  "wjp_rule_of_law": { "value": 0.83, "year": 2025, "sources": [] },
  "wgi_political_stability": { "value": 1.2, "year": 2023, "unit": "estimate, -2.5 to 2.5", "sources": [] },
  "property_rights": { "value": 8.2, "year": 2024, "unit": "IPRI 0-10", "sources": [] },
  "nuclear_weapons_state": false,
  "alliances": "Five Eyes, no NATO",
  "nuclear_winter_food": { "value": -15, "unit": "% change in food calories per capita, 150 Tg case", "sources": ["xia2022nuclearwinter"] },
  "residency": { "score": 2, "note": "Path for a US citizen to live there long term.", "sources": [] },
  "foreign_land": { "score": 2, "note": "Can a non-citizen buy rural land.", "sources": [] },
  "privacy": { "score": 6, "note": "Surveillance law, data protection, intelligence alliance.", "sources": [] },
  "healthcare_quality": { "value": 90, "unit": "HAQ index", "sources": [] },
  "language": "English",
  "notes": "..."
}
```

`nuclear_winter_food.starving_millions_150tg` (optional) holds Xia et al.'s people without food in
Year 2 at 150 Tg, in millions: `population_2010_millions`, then `livestock_case_`,
`partial_livestock_case_` and `no_livestock_case_`, each `no_trade` (Tables S4 to S6) and `trade`
(Tables S7 to S9). Text that quotes one names its trade case.

## Model inputs: `data/inputs/<area>.json`

Every number the capacity and cost model uses. An array:

```json
{
  "id": "kcal_per_person_day",
  "value": 2500,
  "low": 2200,
  "high": 3000,
  "unit": "kcal/person/day",
  "kind": "measured | spec | price | estimate | assumption | design",
  "note": "Moderately active adult mix including children; physical labour raises it.",
  "sources": ["key"],
  "date": "2026-11"
}
```

`kind`: measured (observed in the world), spec (a manufacturer or standard value), price (a
quoted price, with its date), estimate (reasoned, with the reasoning in `note`), assumption (a
choice the plan makes about the world), design (a choice the plan makes about itself).

`restates` (optional) marks an input that repeats others for another use, such as a household's one
signer priced from three signers' listings: `{"value": "<id>", "range": ["<id>", ...]}`. Its value
must equal the named input's value, its low the least low (or value) across `range`, and its high
the most high (or value). `check:data` fails when they part.

A regional input is the general input's id with the region's id after it, dashes as
underscores (`well_yield_m3_h_uy_sierras`), for the ids in `REGIONAL_INPUTS`
(`model/src/capacity.ts`). The well inputs work together: the busiest day's water over
`well_pumping_hours_per_day` is the yield the wells must give, and `well_yield_m3_h` (a region's
measured yield, null in general) sets how many wells that takes. Where no yield is measured the plan
counts one well and lists the rest as unpriced.

## Phase 0: `data/phase0.json`

What one household does now, wherever it lives. `phase0Plan()` in `model/src/phase0.ts` sizes and
prices it for a household of any size; `/roadmap/phase-0` shows it, and the portal's tracker stores
which item ids a member has done, so an id is never renamed or reused.

```json
{
  "note": "The page's lede. {start} and {goal} are filled in with the target in words.",
  "target": { "start_days": 14, "goal_days": 90, "why": "Why these, citing as it goes [@key].", "sources": ["key"] },
  "groups": [
    {
      "id": "home",
      "label": "Your household can ride out {start} alone",
      "items": [
        {
          "id": "water-store",
          "label": "Store {start} of drinking water, and have a way to treat more",
          "why": "One line a reader acts on, citing as it goes [@key].",
          "when": "month",
          "guide": "water",
          "lines": [
            {
              "what": "Stored water",
              "per": "person",
              "amount": "household_water_gal_per_person_day",
              "unit": "gallon",
              "days": "start",
              "pack": "water_container_gal",
              "pack_unit": "container",
              "price": "water_container_usd"
            },
            { "what": "A water filter", "per": "household", "amount": 1, "unit": "filter", "price": "filter_hollowfiber_usd" }
          ]
        }
      ]
    }
  ],
  "household": [
    { "id": "water", "title": "Water", "text": ["Paragraphs, citing as they go [@key]."], "links": [{ "href": "/research", "label": "..." }] }
  ]
}
```

- **target**: `start_days`, the stock a household has this month; `goal_days`, the stock it works up
  to. Whole days, the goal longer than the start. Every page that states the target reads it from here.
  `why` says where the days come from and which part is the project's own choice; `sources` names
  the sources that ground them, each cited in `why`, so a page that states the target can cite them.
- **when**: `month` (this month), `quarter` (within three months) or `year` (this year). The page
  lists items in that order and totals each.
- **lines**: what to have. `amount` is per person or per household (`per`); a number is a whole
  count the plan chooses (one filter a household), anything measured or priced is an input id.
  With `days` (`start`, `goal`, or `rest`, the goal less the start) the amount is per day, or per
  year with `"yearly": true`, and is multiplied by that many days. A line without `days` is a count
  and rounds up to whole things. `pack` (an input id) buys whole packs of that size. The cost is
  exactly one of `price` (an input id: per pack, or per unit), `rate` (an input id priced per person
  or household per day, or per year when yearly, scaled as the amount is), or `unpriced` (why no
  honest price fits). A null price input also leaves the line unpriced. Unpriced lines are listed
  on the page and never counted as zero.
- **no_cost**: `true` for an item with nothing to buy (time, not money); it has no lines.
- **optional**: who needs it ("If you hold bitcoin"). Priced, but kept out of the totals.
- **guide**: the `household` section that says how. **link**: a public page instead. Neither may
  lead to `/members` or `/signin`: a public reader must never land on sign-in.
- **household**: the page's guidance, one section per topic, anchored by `id`. Every section is
  pointed at by an item. A sourced number in it is written `{<input id>}` and printed from
  `data/inputs/`, never typed, so the text cannot drift from the input.

`check:data` validates all of it: the target, ids, `when`, every input a line names, exactly one way
to cost each line, the guides and links, the placeholders and every `[@key]`.

## Parcel checks: `data/parcel.json`

How to check, on a real parcel, each threshold `parcelSpec()` in `model/src/parcel.ts` computes.
The numbers are never written here: the site reads them from the model at build time and fails the
build if a threshold has no check.

```json
{
  "kind": "design",
  "checks": [
    {
      "id": "well",
      "why": "Why the parcel needs it, in a sentence.",
      "how": "What to measure or ask for, and from whom.",
      "sources": ["key"]
    }
  ]
}
```

`id` is a `ParcelNeedId` (`PARCEL_NEED_IDS`): cropland, pasture, woodlot, land, well, stream, hydro,
solar, septic, one check each. `written_for` (`{country, place}`) says whose surveys and rules the
default `why`, `how` and `sources` name. `by_country` writes the same check for another candidate
country, keyed by its ISO code: `{"UY": {"how": "...", "sources": ["key"], "why": "optional"}}`. The
checklist uses the chosen region's country's entry where there is one (its `why` only if given),
else the default with a note that this country's way to check it is not written yet. `check:data`
fails on an unknown id, a missing or repeated check, a method without `how` or sources, or a
`by_country` code that is not another country in `data/regions.csv`.

## The choice: `data/site-choice.json` and `data/derived/sites.json`

`scripts/build-data.ts` ranks every region and writes `data/derived/sites.json`. Beside each
region's scores and its rank on the overall score under every `variants` entry (`rank`,
`variant_ranks`), it writes what the published rule reads: `reaches` (every founding household can
reach it: `residency`, `foreign_land` and `density_legal` each at or above `reach_floors`),
`protection_rank` (its place on protection among the regions that reach the floors, else null) and
`protection_variant_ranks` (that place under each `protection_variants` entry, the variants that
change only how protection is weighed). `rule` names the published rule (`model/src/choose.ts`:
`"protection"` since 2026-12-01, research/sites/primary-review.md). `choices` holds each rule's own
mechanical pick (`chooseSites`: the region in the top five under the most of its variants, then the
next from countries not yet chosen). `choice` is the published decision: the rule's primary, and the
backups `data/site-choice.json` names, in its order. The build stops when the write-up names another
primary, or when a chosen region is unscored or shares a country with another.

`data/site-choice.json` is the write-up: `regions`, in order, each with `role` (`primary` or
`backup`), `headline`, `why` and `against` (each `{text, sources}`), `parcel` and `next` (what to
settle before an offer, each `{text, sources}`: a step that names a law, a figure or a finding cites
it; a plain instruction may cite none). Backups
are judgment, named for the ways the primary could fail; the site shows the rule's own runners-up
beside them.

`data/derived/plan.json` is costed for `choice.primary`. Its `region` says which, and lists the
regional inputs (`REGIONAL_INPUTS` in `model/src/capacity.ts`) the region has `measured` for itself
and those where the general value is `standing_in`; pages that show a cost say which stand in.
Each plan lists `unpriced` (needed, no price, left out of the totals) and `conditional` (priced, but
due only if a reading the research has not settled goes against the village, also left out of the
totals), each with the system, what it is and why or when. Each of its `inputs` carries the `area`
it is written in (`data/inputs/<area>.json`), so a page can say which costs a region prices in its
own currency.

## The founder's settings: `asylon.settings_versions`

Not a file: rows in the database (migration `site/db/migrations/0006_settings.sql`), set from
`/members/admin/settings`. Append-only: each save is a new row (`key`, `value` jsonb, `reason`,
`set_at`, `set_by` member id, `set_by_role`), the latest row per key is in force, and a null
`value` puts the key back to its published default. Each save also writes an audit row and a
`setting` ledger entry (key, version, sha256 of the canonical value and of the reason; no address).
`site/lib/settings.ts` parses every value at the edge and when read back; a row it refuses is not in
force. The keys:

- `location.ranking`: the `LocationSettings` of `model/src/choose.ts`, holding only what differs
  from the published ranking: `rule` (`"protection"` or `"balanced"`), `floors` (any of
  `residency`, `foreign_land`, `density_legal`, whole numbers 0 to 10), `balance` (0.2 to 0.8 in
  steps of 0.05), `gate` (false), `severityStep` (`SEVERITY_STEP_CHOICES`), `unknownP`
  (`UNKNOWN_P_CHOICES`), `equalResilience` (true), `scale` (criterion id to a multiplier, 0 to 3 in
  steps of 0.25) and `exclude` (region ids). The regions the rule may pick (for the protection
  rule, those that reach the floors) must stay in at least three countries: `rankingProblem` in
  `site/lib/settings.ts` says what to change.
- `location.pin`: `{primary, backups: [id, id], reason}`, three different scored regions; the
  reason is shown on the public pages.
- `plan.people`: a whole number from 10 to 100, in place of `plan_people` above.

No page types a setting: each reads it through `readSettings()` (`site/server/settings.ts`) and says
whose choice it is beside the research's.

`set_by_role` is `admin`, `steward` or, since migration 0011, `circle`: a `location.pin` saved by a
binding round of the founding circle's vote, with `set_by` = `vote:<round>` and a reason naming the
round and its turnout. Pages credit it to "the founding circle".

## The founding circle's vote: `asylon.vote_rounds`, `vote_electors`, `vote_ballots`

Not files: rows in the database (migration `site/db/migrations/0011_votes.sql`), written by
`site/server/vote.ts`; what may be on a ballot and how a round is counted is `site/lib/vote.ts`, the
count `model/src/schulze.ts`.

- `vote_rounds`: `id` (the round's number, 1 up), `shortlist` (3 to 60 region ids, in the
  research's order, every one passing `REACH_FLOORS`), `opens_at`, `closes_at`, `opened_by` (the
  founder's member id), and once counted `closed_at`, `result`, `binding` and `pin_version` (the
  settings version a binding result wrote). One round at a time (a unique partial index); a trigger
  keeps the shortlist and dates fixed and a counted round unchanged.
- `vote_electors`: the roll, fixed when the round opens: every member then at `candidate`,
  `founding` or `resident`, with that stage.
- `vote_ballots`: one per member a round, changed in place until it closes: `ranking` (groups of
  region ids, first preference first; a group ranks its regions level; regions left out are tied
  last), `salt` (64 hex), `ballot_sha256` (SHA-256 of the canonical JSON `{ranking, round, salt}`),
  `ledger_seq`, `cast_at`, `changed_at`, `changes`. A trigger refuses a write outside the round's
  window. Only the member's own pages read it.
- `result` (`RoundResult` in `site/lib/vote.ts`): `method` (`"schulze, winning votes"`),
  `candidates`, `roll`, `turnout`, `binding` (turnout more than half the roll), `counted` and
  `advisory` (each: `ballots`, `pairwise`, `paths` as `[support, opposition]` or null, `order`,
  `decided` (false where the research's order broke a tie), `winners`, `leaves` (the ballots'
  ledger leaves, sorted)), and `pick` (`primary`, `backups`, `fromOtherCountries`).

Ledger kinds: `ballot` (`{type, round, ballot_sha256, change, at}`, under the member, never naming
them) for each ballot cast or changed, and `vote` (`vote_opened`: round, shortlist, dates, roll;
`vote_closed`: round, binding, roll, turnout, order, result_sha256) for each round.

## Decisions by consent: `asylon.consent_rounds`, `consent_electors`, `consent_responses`

Not files: rows in the database (migrations `0017_consent.sql`, `0018_roll_notices.sql`,
`0019_decision_terms.sql` in `site/db/migrations/`), written by `site/server/consent.ts`; the rules
are `site/lib/consent.ts` (the charter's sections 4 and 15).

- `consent_rounds`: `id` (the proposal's number, 1 up across every kind), `kind` (`decision`,
  `amendment` or `vote`), `title`, `body`, `reasons`, `protected` (an amendment to the purpose,
  leaving or due process, which needs 90 percent), `follows` (the round it revises or puts to a
  vote; at most one follows each), `terms` (a decision's spend terms for the treasury, one per line:
  `Pay N sats to <address>` and `Fee at most N sats`, test networks only, read by
  `site/lib/terms.ts`; never on an amendment), `proposal_sha256` (SHA-256 of the canonical JSON of
  `proposalRecord`, which carries `terms_sha256`), `opens_at`, `closes_at`, `opened_by` (null once
  that account is erased), and once closed `closed_at`, `outcome` (`adopted`, `objected`,
  `too-few`, `rejected` or `withdrawn`) and `result` (the published `Tally`, or who withdrew it). A
  trigger keeps the text, terms and dates fixed once open and the outcome fixed once closed.
- `consent_electors`: the roll, fixed when the round opens: every member then at `founding` or
  `resident`, with that stage, `told_at` and `reminded_at` (when the roll notice and the one
  reminder were sent; migration 0018).
- `consent_responses`: one per member a round, changed in place until it closes: `response`
  (`consent` or `object`, in a vote `yes` or `no`), `reason` (an objection's, required),
  `salt`, `response_sha256` (of the canonical JSON of `responseRecord`), `ledger_seq`, `given_at`,
  `changed_at`, `changes`.

Ledger kinds: `consent` (`consent_opened`, `consent_withdrawn`, `consent_closed`, under no member)
and `response` (`{type, round, response_sha256, change, at}`, under the member). The public pages
(`/ledger/decisions`) show a closed round's words, reasons, count and outcome, a terms' hash but
never the terms, and never who brought it or who answered how.

## The spend dossier: `asylon.treasury_spends`

Not a file: rows in the database (migration `site/db/migrations/0020_treasury_spends.sql`), written
by `site/server/spends.ts` after `readRecord` in `site/lib/check.ts` reads the signed PSBT against
the resolution's terms. One row per spend: `round_id` (an adopted decision with terms; a trigger
refuses any other), `network` (`signet`, `testnet4`, `testnet` or `regtest`), `txid` (unique),
`psbt_sha256`, `fee_sats`, `signers` (`fingerprint <hex>` from the PSBT's key origins, else
`key <first 8 hex>`), `recorded_by` (null once that account is erased), `recorded_at`,
`ledger_seq`. A recorded spend never changes. Ledger kind `spend` (`spend_recorded`: round,
`terms_sha256`, network, txid, `psbt_sha256`, `fee_sats`, signers joined), under no member. Only
the founding circle and the founder see a spend's details; the public record of the decision gives
only how many and when.

## The circle's parcel checks: `asylon.parcel_shortlist`, `parcel_findings`

Not files: rows in the database (migration `site/db/migrations/0021_parcel_checks.sql`), written by
`site/server/parcel-checks.ts`; the written checks and how a farm stands are
`site/lib/parcel-checks.ts`, the thresholds `model/src/parcel.ts`.

- `parcel_shortlist`: `parcel` (a farm's id in `data/parcel-candidates.json`), `reason`,
  `added_by`, `added_at`, `added_seq`, and once dropped `dropped_reason`, `dropped_by`,
  `dropped_at`, `dropped_seq`. At most one row per farm is on the shortlist at a time (a unique
  partial index), three at most (`SHORTLIST_MAX`, checked under a lock). A trigger keeps a
  shortlisting fixed but for its one drop.
- `parcel_findings`: `parcel`, `item` (a threshold's id, or a written check's: `title`, `water`,
  `soil`, `rules`, and in Uruguay `category` and `supply`), either `value` and `unit` (a
  measurement, in the plan's unit for that threshold) or `outcome` (`clear` or `problem`), `note`,
  `evidence_sha256` (of the document it rests on, taken in the member's browser; the document is
  never sent), `recorded_by`, `recorded_at`, `ledger_seq`. A trigger refuses a finding on a farm off
  the shortlist and any change to one; the latest finding on an item counts.

Ledger kind `parcel` (`parcel_shortlisted`, `parcel_dropped`, `parcel_finding` with the value as a
string), under no member. Only members at founding or resident and the founder read any of it.

## The exchange: `asylon.exchange_accounts`, `exchange_entries`

Not files: rows in the database (migration `site/db/migrations/0022_exchange.sql`), written by
`site/server/exchange.ts`; the rules are `site/lib/exchange.ts` (research/bitcoin-contracts.md 2.8),
the limits the design inputs `exchange_debit_limit_hours` and `exchange_credit_limit_hours` in
`data/inputs/economy.json`.

- `exchange_accounts`: `member_id`, `joined_at`. Members at candidate, founding or resident join at
  zero; leaving, only at zero with nothing waiting, deletes the row.
- `exchange_entries`: `payer` (who received the work, debited) and `payee` (who gave it, credited),
  each null once that account is erased; `minutes` (quarter hours, at most 40 hours), `done_on`,
  `what`, `recorded_side` (`payer` or `payee`; the other side answers), `recorded_at`, `status`
  (`pending`, `confirmed`, `declined` or `cancelled`; a pending entry older than 14 days reads as
  lapsed), `answered_at`, `salt` (64 hex, never public), `entry_sha256` (SHA-256 of the canonical
  JSON of `entryRecord`, fixed when recorded), `ledger_seq` (once confirmed), `told_at` and
  `reminded_at` (when the member who answers it was emailed, and reminded two days before it lapses;
  migration 0023). A trigger refuses an entry recorded other than pending, any change to one but its
  one answer or an erased side's link, and a confirmation after 14 days or with a side gone.

A balance is the sum of a member's confirmed entries; an erased side's sum is shown as former
members', so every balance together is zero. Ledger kind `exchange` (`exchange_confirmed`: entry,
`entry_sha256`, at), under no member. Every member in the exchange sees every balance; only an
entry's two sides read what it says.

## Refresh reminders: `asylon.refresh_reminders`

Not files: rows in the database (migration `site/db/migrations/0024_refresh_reminders.sql`), written
by `site/server/reminders.ts`; the rules are `site/lib/reminders.ts` (research/bitcoin-contracts.md
2.11), the schedule the treasury's `refresh` in `data/contracts.json` scaled to each lock.

- `refresh_reminders`: `member_id` (deleted with the account), `label` (the member's own name for
  the wallet, 3 to 60 characters, shown in the portal only), `lock_blocks` (the wallet's shortest
  relative lock, 1,008 to 65,535 blocks), `moved_on` (the day its coins last moved, set again by a
  refresh), `sent` (how many of this `moved_on`'s reminders were emailed), `next_due_at` (when the
  next falls due; null once the last is sent), `created_at`, `refreshed_at`. At most 10 a member.
  Nothing that finds the wallet: no address, descriptor or amount.

A reminder's dates are the rule's planned refresh and alerts at the same shares of its lock, then
the lock's estimated opening, each counted at 144 blocks a day from the start of `moved_on` in UTC.
A run emails only the latest one due and moves `sent` on only if no other run has. The emails name
the dates, never `label`.

## Parcel facts: `data/derived/parcel-facts.json`

Written by `scripts/geo-parcel.ts`, per region, with the region's own `sources`. In the United
States, from USGS NWIS gauges and NRCS soil survey farmland classes: `regions.<id>.gauges[]` (site,
drainage, monthly median and lowest flow in L/s, the driest month) and `regions.<id>.soils[]` (survey
area, percent prime, prime if drained, statewide importance, not prime). In Uruguay, from MGAP's
CONEAT map service and Dinagua's station catalogue: `regions.<id>.coneat[]` (each catastral section
that holds a search place, then the whole department: padrones, hectares, the area-weighted mean
index, the percent of land rated 100 or more and under 50) and `regions.<id>.flow_gauges[]` (the
nearest open flow gauge to each search place: station, river, drainage, first year, distance; no
flows, which are not published openly). The parcel checklist compares the model's thresholds with
them.

## Parcel candidates: `data/parcel-candidates.json`, `data/derived/parcel-candidates.json`, `data/derived/parcel-checks.json`

Farms for sale in the primary region, read from listing sites on `as_of`, measured from public data
and set against the parcel thresholds. Listings change by the week; the date says when these were
true. No seller's or agent's name, phone or address is ever recorded: a listing's source names only
the site (`authors`: "Gallito listing"), and its title has reference codes removed.

```json
{
  "kind": "research",
  "region": "uy-sierras",
  "as_of": "2026-12-03",
  "research": "research/sites/uruguay-parcel.md",
  "search": { "text": "How the listings were gathered.", "sources": ["key"] },
  "counts": { "gallito": 95, "infocasas": 224, "candidates": 95, "copies": 36, "set_aside": {} },
  "transformable": {
    "department": "LAVALLEJA",
    "rule": "Decreto 3571 art. 35",
    "text": "What the mark means for rezoning.",
    "sources": ["key"],
    "whole": [1234],
    "part": [5678]
  },
  "candidates": [
    {
      "id": "minas-25-7ha-g29640200",
      "name": "25.7 ha, Camino Paso Espiga, Minas",
      "place": "the place in words",
      "area_ha": 25.7117,
      "cadastral": { "ha": 25, "m2": 7117 },
      "padron": { "department": "LAVALLEJA", "number": 17111 },
      "at": { "near": "Minas", "lat": -34.3774, "lon": -55.2382, "radius_km": 20 },
      "price_usd": 190000,
      "flags": ["gated development"],
      "listings": [
        { "source": "key", "site": "Gallito", "price_usd": 190000, "first_seen": "2026-08-22", "updated": "2026-08-22" }
      ],
      "stated": [{ "about": "water", "es": "the listing's words", "en": "in English", "source": "key" }],
      "sources": ["osm2026parcelplacesuy"]
    }
  ],
  "set_aside": [{ "what": "Smaller than the first village needs", "text": "...", "sources": ["key"] }],
  "choice": {
    "summary": { "text": "Whether any farm is good enough, and how the two were chosen.", "sources": [] },
    "target": { "id": "candidate id", "why": [{ "text": "...", "sources": [] }], "gaps": [] },
    "runner_up": { "id": "candidate id", "why": [], "gaps": [] },
    "visit": [{ "check": "well", "text": "What to check on this farm.", "sources": [] }]
  }
}
```

- `listings` holds every copy of the same land, on either site, with its own price and dates.
- `stated` quotes the listing in Spanish with its English, for its claims of area, place, padrón,
  soil, water and flags.
- `cadastral` is the area to the square metre when the listing gives one.
- `padron` is set only when the listing itself states the number.
- `at` is the place the listing names, geocoded in `osm2026parcelplacesuy`, and how far from it the
  land could lie.
- `transformable` copies the padrón numbers a department's planning decree lists as rural land
  potentially transformable to suburban (Lavalleja's Decreto 3571 art. 35), `whole` or `part` as
  the decree marks them with "(p)". No padrón is in both lists.
- `research` is the note under `research/` that explains the search and the choice; the parcel page
  links to it.
- `choice.summary` says plainly whether any farm is good enough; `target` and `runner_up` are the
  two to visit, each with why and what it fails or leaves open. Each `visit` check names the
  `ParcelNeedId` whose method in `data/parcel.json` it applies, or null.

`scripts/geo-parcel-candidates.ts` measures each farm and writes
`data/derived/parcel-candidates.json`: `candidates.<id>` with:

- `location`: `basis` is `padron-listed`, `padron-area` (the one rural padrón in Lavalleja or
  Maldonado whose cadastral area equals the listing's to the square metre, whose centroid lies
  within the radius plus 5 km; its number is not written) or `place`. Also `near`,
  `match_rejected`, `lat` and `lon` rounded to 0.01 degree, `radius_km` (0 for a padrón),
  `section` and `outline_ha`.
- `transformable`: for a padrón in `transformable.department`, `whole`, `part` or `no` as the list
  has it; null for a padrón elsewhere and for a farm known only by a place.
- `coneat`: the padrón's index, or the area-weighted mean of the rural padrones within the radius.
- `terrain`: elevation, slope and the share of ground facing each quarter, from IDE Uruguay's
  2.5 m model inside a padrón or Copernicus GLO-30 over the radius.
- `streams`: a padrón only. The length of mapped stream lines inside it, the fall along them, and
  the named streams on or within 500 m of it.
- `road` (a padrón only, from MTOP's network), `national_route` and `paved` (OpenStreetMap).
- Straight-line distances: `minas_km`, `montevideo_km`, `carrasco_km`, `hospital` (tagged with an
  emergency department), `fire_station`, `target` (the nearest tier 1 or 2 row of
  `data/targets.csv` less its radius) and `nearest_listed` (any tier).
- `gauge`: the nearest open Dinagua flow gauge.
- `wells`: the Dinagua-registered wells within 5 km and their permitted flow. Owners' names are
  never read out.

`scripts/build-parcel-checks.ts` runs after `build-plan.ts` and writes
`data/derived/parcel-checks.json`:

- each farm's area against `parcelSpec()` at `plan_people` and at 100, on both diets, through
  `checkParcel()` and `listedParcelFacts()` in `model/src/parcel.ts`;
- the threshold verdicts: `meets` (the high end), `central`, `short` or `unknown`;
- the asking price per hectare and its ratio to the plan's land price.

The parcel page computes the same checks live at the size in force. It shows the farms only while
the primary in force is `region`.

`check:data` fails on:

- a region not in `data/regions.csv`;
- a missing `as_of`, or a `research` note that does not exist;
- a duplicate or malformed id;
- a farm without area, listing, first-seen date, or a padrón, cadastral area or point with a radius;
- a listing or quote whose source does not exist (every `sources` list is checked with the other
  data files);
- a quote without both languages;
- a target or runner up that is not a candidate, or the same farm as the other;
- a visit check that is not a `ParcelNeedId`;
- either derived file holding other farms than the data file, or citing an unknown source.

## Terrain: `site/public/terrain/<region id>.{bin,land.bin,json}` and `index.json`

Written by `scripts/geo-terrain.ts` for every region in `data/derived/sites.json`, so whichever
region is chosen, and whichever a visitor picks in the village calculator, has its own ground: a 2.4 km square around the region's scored point (the Missouri Ozarks: around the USGS gauge
on Bryant Creek; Uruguay's Lavalleja hills: around Solís de Mataojo, its parcel search area). Heights
come from USGS 3DEP in the United States, Uruguay's national terrain model (IDE Uruguay, bare earth,
2.5 m, each cell the mean of the pixels inside it) in Uruguay, the West Coast LiDAR survey (LINZ,
bare earth, 1 m, the same mean) for the New Zealand West Coast, and the Copernicus DEM GLO-30
elsewhere (a surface model that includes trees and buildings). The `.bin` is heights in decimetres
above `min_m` (Uint16, little-endian, row 0 north), then one flow byte a cell; the `.json` gives
`region`, `source` (a source key), `attribution` (the notice the data's licence asks for, or null),
`point` and `place` (where, in words), the grid size, cell size, bounding box and the `bench` the 3D
village stands on (`above_creek` false where no village-sized square stands 12 m above a creek;
`open_land` false where no square is open land, at most 10% of it water or built-up in WorldCover,
so the village is never drawn on a town or in the sea).
`index.json` lists the regions built. The village drawn there illustrates the plan's size; it is not
a parcel.

The land cover and the land around the square are in `<id>.land.bin`, described by the `.json`'s
`land` and `ring`. Land cover is ESA WorldCover 10 m 2021 v200 everywhere (`esa2026worldcover`): each
cell takes the class most of the 10 m pixels in it have, stored in four bits (two cells a byte, the
low half first) as an index into `land.classes`, WorldCover's codes in order (0 no data, 10 tree
cover, 20 shrubland, 30 grassland, 40 cropland, 50 built-up, 60 bare or sparse vegetation, 70 snow
and ice, 80 permanent water, 90 herbaceous wetland, 95 mangroves, 100 moss and lichen); a cell
under a tile ESA did not publish (no land) is 80. `land.attribution` is the notice WorldCover asks
for; `land.share` is each class's part of the square. The ring is `ring.n` (121) cells a side of
`ring.cell_m` (150 m), about 18 km, centred on the square, whose edges fall on ring cell centres.
Its heights come from 3DEP in the United States and Copernicus GLO-30 elsewhere (Copernicus also
fills any cell 3DEP lacks), each cell the mean of the finer heights in it, as decimetres above
`ring.min_m` (Uint16, little-endian, row 0 north); `ring.sources` names them, `ring.attribution`
carries the Copernicus notice when it is used, and `ring.share` is each class's part. The file is
the square's classes (`ceil(n * n / 2)` bytes), then the ring's heights (`ring.n * ring.n * 2`),
then the ring's classes (`ceil(ring.n * ring.n / 2)`): 69,371 bytes for the sizes above. The `.bin`
is unchanged by any of this.

`check:data` fails if a candidate has no terrain, a file is the wrong size, a Copernicus
square lacks its notice, an IDE Uruguay square does not name the provider, the licence and the
sheets, a LINZ square does not name the survey, its licensor and host, CC BY 4.0 and the change, a
square has no `land` or `ring`, its land cover lacks WorldCover's notice or its codes, a ring source
is not in `research/sources/`, or a ring read from Copernicus lacks its notice.

## Contract tests: `data/derived/contract-tests.json`

Written by `tools/contracts/regtest.ts --write`, not by `pnpm data`: it needs a Bitcoin Core binary.
It records the last run of every non-malleable spending path of every contract in
`data/contracts.json` that has `onchain.miniscript`, on a private regtest node: `tested` (date),
`node` (the node's version string), `libraries` (pinned versions), `paths`, `timelocked`,
`refused_relative` and `refused_absolute` (timelocked paths the node refused while closed, by kind),
`byContract` (paths per contract id), `failures` (empty when `ok`) and a `note` on what the test
does not cover. Rerun it and commit the file whenever a policy changes. The contract lab page
(`/treasury/lab`) prints its numbers.

## Skills: `data/skills.json` and `data/derived/skills.json`

`data/skills.json` is the catalog members rate themselves against (ids are stored in the portal, so
keep them stable). Each group names the roadmap phase its skills are first needed in and why; a skill
may name an earlier `phase` with its `phase_why`, and a `not_counted` reason where the catalog's
general `not_counted` is not the whole story. No numbers go here.

```json
{ "id": "law", "label": "Law", "why": "Entities, land, contracts, and staying lawful.",
  "phase": "1", "phase_why": "Why it is needed that early.", "not_counted": "Why no number is given." }
```

`scripts/build-skills.ts` runs `skillMatrix` (`model/src/skills.ts`) over the chosen region's plans
in `data/derived/plan.json` and writes `data/derived/skills.json`: `sizes`, `phases`, `groups`, and
one entry in `rows` per skill, in catalog order, with `basis` (`plan`, `labour`, `law` or
`not-counted`), `level` (2 or 3, null when not counted), `text` (where the number comes from),
`inputs` and their `sources`, `quantities` read from the plan, `phase` and `phase_why`, and `cells`,
one per size: `count` (whole members at level 2 or 3, or null: needed, not counted), `low`, `high`,
`hours` for a labour basis, and a `note`. A skill gets a count only from a plan quantity, sourced
hours (`data/inputs/skills.json`) or a law; never from a number typed into the catalog.

## Decisions: `data/decisions/<track>.json`

The plan's main recommendations, each as last re-examined. One file per research track, each an
array; a track writes only its own file and the site merges them (`/decisions`). An entry:

```json
{
  "id": "site-primary",
  "area": "place",
  "question": "Where should the first village be built?",
  "recommendation": "One or two plain sentences: what the plan does.",
  "verdict": "refined",
  "reviewed": "2026-11-30",
  "why": [{ "text": "One reason, in a sentence or two.", "sources": ["key"] }],
  "alternative": { "text": "The strongest alternative weighed, and why it lost.", "sources": ["key"] },
  "would_change": "The evidence that would flip the recommendation.",
  "changed": "What the last review changed. Omit when it changed nothing.",
  "link": { "href": "/location", "label": "The location" }
}
```

- `area` is one of `place`, `law`, `money`, `systems`, `plan`, shown in that order.
- `verdict` is `stands` (held up unchanged), `refined` (still the recommendation, details corrected)
  or `changed` (the plan moved to something else). `changed` text is required unless `stands`.
- `why` has one to four reasons, each citing at least one source that was opened.
- No model outputs typed into the text (costs, scores, sizes, ranks): link to the page that shows
  them. Sourced facts, such as a statute's threshold or a quoted price, are fine with their source.
- `link.href` is a page of the site.

A decision that rests on one country's climate, law, prices or institutions says where it was
argued, as `data/parcel.json` does for its checks; every `systems` decision must:

```json
"written_for": { "country": "UY", "place": "Uruguay and the Sierras de Minas", "also": ["NZ"] },
"by_country": {
  "US": {
    "place": "the Missouri Ozarks",
    "recommendation": "...", "verdict": "refined", "reviewed": "2026-11-30",
    "why": [{ "text": "...", "sources": ["key"] }],
    "alternative": { "text": "...", "sources": ["key"] },
    "would_change": "...", "changed": "..."
  }
}
```

- `written_for.country` is the candidate country (ISO code, a country in `data/regions.csv`) whose
  facts the default text argues from; `place` names it in words. `also` (optional) lists other
  candidate countries the same text already argues for in brief, such as the sanitation decisions'
  lines on New Zealand and Missouri.
- `by_country` argues the same decision for another candidate country, keyed by its ISO code, for a
  backup that needs its own facts. Each entry has `place` and the decision's own fields
  (`recommendation`, `verdict`, `reviewed`, `why`, `alternative`, `would_change`, `changed`) under the
  same rules. A country may not be both the default's, in `also` and in `by_country`.
- The site shows each decision for the country of the region in force (the research's primary, or
  the one the founder's settings choose: `choice()` in `site/lib/choice.ts`): its `by_country` entry
  there, else the default. Where the default was not argued for that country, `/village` and
  `/decisions` say it was argued for `place` and is not rewritten for that country yet.
- `check:data` fails on a `systems` decision with no `written_for`, a code that is not a candidate
  country, a country listed twice, or a `by_country` entry missing a field or a cited reason.

## Roadmap: `data/roadmap.json`

The phases, in order, each with its goal, checklist and gates (`text`, `basis`, `sources`).

- `months` is how long the phase takes once the phase before it ends, `[shortest, longest]`, or
  `null` for Phase 0, which runs alongside everything. Start and end dates are never written: the
  site adds the lengths up (`site/lib/roadmap.ts`), shortest with shortest and longest with longest,
  counted from the day the founding circle forms, and words the timing from them. `timing_note`
  adds a sentence after it.
- `households` (Phase 1 only) is the founding circle's size, `[fewest, most]`; `people` must read
  "6 to 12 households" to match, and the gate that opens Phase 1 names the same numbers in words.
- `plan_size` (and `plan_size_full`) is the village size the capacity model prices for the phase.
- `forms` (optional) lists the bodies in `data/entities.json` with a legal minimum (`min_members`)
  that the phase forms. `check:data` fails unless the phase's fewest households (`households`, else
  `plan_size` over `floor_cohousing_persons_per_unit`, rounded up as the model rounds) reach each
  minimum, so a stage cannot found a body below the size its law requires.
- Text may name a model input as `{input_id}` (for example `{pws_people_threshold}`); the site
  writes in the input's value, so a threshold the model uses is typed once. `check:data` fails on a
  name with no numeric input.
- `releases` (optional, on a gate) names the contract in `data/contracts.json` whose money the gate
  holds back, for example `founding-escrow`. That contract's `agreement` must state the gate's
  conditions: `check:data` splits the gate's text (after its first colon, if it has one) at commas,
  semicolons and "and", and fails unless every piece appears in the agreement's latest version. A
  published version never changes, so rewording such a gate means a new version of the agreement.

## Legal entities: `data/entities.json`

The forms a village could take, one object each: `id`, `name`, `jurisdictions`, then a sentence or
two for each question the charter asks (`holds_land`, `liability`, `entry_exit`,
`transfer_restrictions`, `governance`, `tax`, `securities_risk`, `financing`, `bitcoin`,
`onchain_recognition`, `cost_to_form`, `annual_cost`, `examples`), a `verdict` and `sources`.
`min_members` (optional) is the fewest members the law lets it form with: `{ "value", "counts":
"members" | "households", "input"? }`. `counts` says what a member is for the plan (a housing
co-operative where a couple holds one title counts households). Where `input` names a model input,
`check:data` fails unless the two values agree, and a roadmap phase that `forms` the entity must
have at least that many households.

## Phase 0 target: `target` in `data/phase0.json`

`{ "start_days": 14, "goal_days": 90 }`: how long a household should manage on its own, first
and in time. /join says it in words (14 days is two weeks, 90 is three months); the checklist
itself belongs to the Phase 0 track. The target's `why` and `sources`, which ground the days, are in
the Phase 0 section above; a page that states the target can cite `sources`.

## The path to join: `data/pathway.json`

The published steps ("quests") each stage asks of everyone before they can apply for the next, the
questions an application asks, and how long a declined applicant waits. A design file: the portal's
member home, its application form and the stewards' queue read it, and /join shows it as "How
joining works", so the bar a person meets is the one anyone can read. `site/lib/pathway.ts` parses
it (`PathwayFile`) for the site and for `check:data` alike.

```json
{
  "kind": "design",
  "note": "The paragraph that opens How joining works.",
  "fairness": { "text": "Why the criteria are the same for everyone, citing [@key].", "sources": ["key"] },
  "who_decides": { "text": "Who decides, what an acceptance gives, and how to ask again, citing [@key].", "sources": ["key"] },
  "never": { "text": "What no decision may rest on, citing [@key].", "sources": ["key"] },
  "accommodation": { "text": "How a step is adjusted for a disability, citing [@key].", "sources": ["key"] },
  "cooling_days": 90,
  "cooling_why": "Why that long, and that it is the project's choice.",
  "stages": [
    {
      "stage": "correspondent",
      "next": "candidate",
      "advance": "application",
      "summary": "One or two sentences: where this stage is, and what finishing it opens.",
      "quests": [
        {
          "id": "skills",
          "title": "Rate yourself on at least {n} skills",
          "why": "Why it matters, in one sentence.",
          "how": "How it is completed, in the person's words.",
          "evidence": { "kind": "skills", "at_least": 3 },
          "criteria": ["skills"]
        }
      ]
    }
  ],
  "questions": [
    { "id": "means", "criterion": "means", "label": "The question as asked", "hint": "One line under it." }
  ]
}
```

- **stages** follow the path in order from `interested`, each `next` the stage after it; `alumni`
  is never a next stage. `advance` says how the stage moves on once its steps are done:
  `automatic` (the portal moves the person, as interested becomes correspondent), `application`
  (they apply, and the stewards decide) or `stewards` (the stewards move them; no steps).
- **evidence** is how the portal knows a step is done, always from the member's own records:
  `profile` (the profile is complete), `signed` with `doc` (an `agreements/<doc>/` document signed
  and not withdrawn, any version), `skills` or `phase0` with `at_least` (that many skills
  self-assessed, learning counts; that many Phase 0 items ticked), `key` (a Bitcoin key proven
  and not revoked) and `steward` with `mark` (a step a steward records, such as a call or a visit;
  the mark is stored in `asylon.member_marks`). A counted step says `{n}` in its title and the
  page writes in `at_least`, so the number is typed once.
- **criteria** are the written criteria the step bears on, ids of `CRITERIA` in
  `site/lib/stages.ts`. Never "fit".
- Step `id`s and steward `mark`s are stored, so each is unique and never renamed or reused.
- **questions** word each field of the application form (`Answers` in `site/lib/pathway.ts`)
  exactly once, with the criterion it bears on, or `null` for a free note. They ask only what the
  lawful criteria need (`law-fair-housing` in `data/decisions/legal.json`): nothing scored on a
  belief, and nothing about what a household owns beyond the share at cost.
- **who_decides** says who decides before the co-operative exists (the stewards, the founder among
  them), that an acceptance is a place in the founding group and never membership of the
  co-operative, and that a decline can be reconsidered once. **never** lists what no decision may
  rest on. Both show on /join and, without their citation marks, at the head of the stewards'
  queue.
- **cooling_days**: after a decline, the same stage can be applied for again once this many days
  have passed, and until then the applicant may ask the stewards, once, to reconsider it (a new
  application naming the declined one, `reconsiders` in `asylon.applications`). A withdrawn
  application waits for nothing.

`check:data` fails on anything the parser refuses, a cited text that does not list exactly what it
cites, and a `signed` step whose document has no `agreements/` folder.

## Money path: `data/money.json`

The one path a household's money takes, in the order it moves, shown by the site's money path on
/join, /roadmap, /treasury and the portal's pledges page. A design file: it follows the decisions
it names and never types an amount.

```json
{
  "id": "escrow",
  "phase": "1",
  "title": "Pledge your share of the land into escrow",
  "what": "What the step is, in plain words.",
  "pays": "none | once | month",
  "size": ["land"],
  "risk_at": "founding_fund",
  "holds": "Who holds the money, and on what terms.",
  "refund": "Whether and until when it can come back.",
  "risk": "When and how it is at risk.",
  "contract": "founding-escrow",
  "agreement": "escrow",
  "decisions": ["plan-gates"],
  "sources": ["key"]
}
```

- `phase` is a roadmap phase id; steps follow the roadmap's order. Nothing is paid in Phase 0.
- `size` names the household figures the step shows, ids of `householdMoney()` in
  `model/src/household.ts` (`founding_fund`, `land`, `holding`, `build_first`, `build_later`,
  `dues_first`, `dues`); empty exactly when `pays` is `none`. `risk_at` names the figure whose
  `at_risk` (what a household could lose by then) the step shows, or `null`.
- `contract` is an id in `data/contracts.json` or `null`; `decisions` are ids in
  `data/decisions/*.json`, at least one.
- `agreement` is the Register document that governs the step, an id with a folder
  `agreements/<id>/` holding at least one `v<n>.md`, or `null` where none does (nothing is paid, or
  no agreement is drafted yet). Where the step's contract names an agreement too, the two are the
  same. The money path links it to `/charter/<id>`.
- The steps `join`, `founding-fund`, `escrow`, `closing` and `build` must appear in that order: the
  cooperative forms before any money moves, and capital waits in escrow before the land is bought.
- `terms` defines, in a sentence each, every word a household might not know (`term`, `means`).

## Contracts: `data/contracts.json`

Every money arrangement, one object each, read by /treasury, /treasury/<id>, the contract lab and
`tools/contracts/regtest.ts`. The on-chain fields (`policy`, `miniscript`, `descriptor_wsh`,
`taproot`, `compile`) are proven by the regtest run and change only with it. Each contract also has:

- `agreement` (optional): the Register document that governs the contract, an id with a folder
  `agreements/<id>/` holding at least one `v<n>.md`. /treasury/<id> links it to `/charter/<id>`.
  The documents are drafts until a lawyer where the land lies has reviewed them and the cooperative
  adopts them; an arrangement no agreement governs yet has none.
- `short`: the arrangement's name in plain words, at most 60 characters, for lists a household
  reads (the roadmap's phases); `name` stays the technical title. `check:data` refuses one that is
  missing, longer, or uses a term such as `multisig`, `timelock` or `Merkle`.
- `plain`: one sentence a household can read before anything technical, shown first on
  /treasury/<id>. It says who can move the money and when, in words. `check:data` refuses a
  contract without one, or one that uses `P2WSH`, `SIGHASH`, `miniscript`, `descriptor`, `wsh(` or
  `tr(`.
- `onchain.paths[].signers`: who signs on a path, in words; key names in it (`member_r`, `C1..C5`)
  are put in plain words by `site/lib/keys.ts`.
- `refresh` (optional): for a contract whose coins must be moved before a timelock opens,
  `{ "every_days", "alert_days", "older" }`. `older` is the relative lock the refresh keeps closed, in
  blocks, and must be the shortest `older(n)` in `onchain.miniscript`; `every_days` is the planned
  self-transfer interval; `alert_days` are when the portal warns that a refresh was missed, counted
  from the day a coin confirmed, ascending, after `every_days` and before the lock opens (144 blocks
  a day). `check:data` also fails unless the contract's `mitigations` name every alert day, so the
  prose and the numbers cannot drift. The watch page (`/treasury/watch`) scales these days to the
  shortest relative lock of whatever descriptor it watches.

## Proposed places: `data/proposals.json`

Written by `scripts/pull-proposals.ts` from `asylon.proposals` (migration 0008), never by hand:
the places members proposed that the founder featured or handed to research. It is a starting
point for research, not a dataset any page or score reads. `pulled` is the date it was written,
`note` says what it is, and `proposals` holds one object each, with exactly these fields:

- `id`: the proposal's id, `p_` and 14 letters or digits.
- `name`, `country` (ISO two-letter code), `status` (`featured` or `researching`), `featured` (the
  date it was featured, or null).
- `lat`, `lon`: the point to one decimal place, about 11 km. A proposal names an area, never a home,
  and the precise point stays in the database.
- `reason`: the founder's public reason for featuring it, as shown on /location.
- `why`: the proposer's case, as they wrote it.
- `leads`: up to ten `{url, says}`, the pages the proposer offered. They are leads, not citations:
  nothing in them is cited until research has read the page and added it to
  `research/sources/<track>.json`.

Nothing identifying the proposer is written. `check:data` refuses the file if it holds an email
address, a field beyond these, or a point given more precisely than one decimal place. A long dash
in the text is written as a comma, as the writing rules ask. A place becomes a region only when it
has a row in `data/regions.csv` and research in `data/sites/<group>.json`, like every other
(`.claude/skills/verify/features/location.md`, "from a featured place to a scored region").
