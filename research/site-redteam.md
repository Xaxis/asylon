# Site selection: the red team

An independent attempt to break the site ranking. It assumes the ranking is wrong and looks for
where. It covers the three regions ranked first under the default weights (the West Coast of New
Zealand, Northwest Tasmania and Southern Tasmania), the best-placed United States region (the
Missouri Ozarks), and the method. Everything is as of 2026-11-30 unless dated otherwise. A later
section, dated 2026-12-03, tests the primary chosen since then, Uruguay's Lavalleja hills.

How it was tested: the ranking in `data/derived/sites.json` was reproduced exactly from each
region's recorded facts with the model's own functions (`criterionScores`, `fillGaps`,
`threatWeights`, `rank`), then rerun with one assumption changed at a time. No repository data or
code was changed. Facts that carry weight were checked against primary sources; where a source
could not be opened, this document says so and names the region file it relies on instead.

**Read the numbers below as a record.** Every score, rank and weight in the 2026-11-30 review (from
its Verdict to the end of the method, and code and data issues 1 to 6) is the ranking as the red
team found it on 2026-11-30, before the changes it led to. Because of it, the method
changed the same day: a threat with no probability is now a stated assumption with its own variants
rather than a hidden weight; a local hazard is weighed as local; a legal barrier caps practicality
instead of being averaged away; people nearby are counted from the GHS-POP 1 km population grid
rather than a list of towns, on a wider isolation scale; and the order is rerun under ten variants
of these assumptions, with the site chosen by a rule fixed in advance. The current order, computed
from the same data by those rules, is on the [Location](/location) page and in
`data/derived/sites.json`; it differs from the one reviewed here.

**Later the same day, the backups.** When the two backup regions abroad were re-examined, the second
backup proved a near tie between New South Wales' New England Tablelands and this review's
preference, the West Coast. Australia's narrower residence routes decided it: no investor, business
or retiree visa since 2024 and skilled visas only under 45 [@homeaffairs2026biip]
[@homeaffairs2026v189], against New Zealand's skilled routes to 55 [@inz2026skilledmigrant]. The
site rule now picks Uruguay's Lavalleja hills and the West Coast. Within the New England region the
only lawful route to a village on one lot is the rural land sharing schedule of the Primary
Production SEPP, which there applies in Tenterfield and Inverell shires only [@nswlegis2025sepppp]
[@nswlegis2026seppcurrent].

**2026-12-01, the primary.** With the method fixed, the rule put the Missouri Ozarks first, 26th of
52 on protection and first overall because practicality weighs as much as protection. A further
review, [The primary region](/research/sites/primary-review), asked whether that rule fits a village
meant to be as safe as practical. It recommends choosing by protection among the regions every
founding household can lawfully reach, which makes Uruguay's Lavalleja hills the primary, New
Zealand's West Coast the backup for households that qualify there, and the Ozarks the fallback if
Uruguay's law fails. It changed no ranking, weight or role: the choice is the owner's.

**2026-12-03, the primary tested.** Since 2026-12-01 the published choice is Uruguay's Lavalleja
hills, with the West Coast and the Ozarks as backups (`data/decisions/backups.json`). The next
section tests that choice the same way, assuming it is wrong. The sections after it are the
2026-11-30 review, kept as a record.

## The 2026-12 primary: Uruguay, Lavalleja hills

Tested 2026-12-03. Its figures, like the older review's, are the ranking as it stood that day: region
data corrected since, Uruguay's water score among them, has moved some of them, and the current
figures are on the [Location](/location) page. The protection rule (`chooseSites` in `model/src/choose.ts`) keeps the regions
whose residency and land access scores reach 6 and whose "a village is legal here" score reaches 4
(`REACH_FLOORS`), ranks them on resilience under seven weightings (as published, severity step 3,
severity step 30, unknown odds at 1% and at 5%, local hazards as severity 4, equal weights) and
takes the region most often in the top five. Of 52 regions, 21 pass: Uruguay's Lavalleja hills,
Portugal's Centro and 19 of the 22 US regions. Uruguay is first under six weightings and second
under local hazards, where northern Maine leads. Its resilience is 6.33, against 5.80 for the West
Virginia highlands in second place. The rule's own backups are the West Virginia highlands and
Portugal's Centro.

(Later on 2026-12-03 Portugal's Centro fell below the density floor, once its municipal plans were
read: they forbid subdividing rustic land. The rule's own backup is now the West Virginia highlands
alone; see `research/sites/primary-review.md`.)

How it was tested: the published ranks were reproduced exactly from `data/derived/sites.json` with
the model's own `chooseUnder` and `axisScore`, then rerun one assumption at a time (the script is
below). Water needs are the plan's (`data/derived/plan.json`, plant diet). The law was read in
IMPO's consolidated texts and Lavalleja's departmental directives, groundwater in Dinagua's public
well registers, and rain in INIA's daily station records. No repository data or code was changed.

### Verdict

Uruguay stays the rule's choice under every single change to the weights I tried and under every
single downgrade of its own scores that the evidence supports, so it remains a defensible primary
for a village chosen by protection. But its place rests on a legal score that sits exactly on the
rule's floor and on national rather than local advantages, and the two things most likely to stop a
village there, groundwater in crystalline rock and a planning route that needs the Intendencia to
declare the project of departmental interest, can only be settled on a named parcel before it is
bought.

- **The legal floor decides the choice, and Uruguay stands on it.** Raise the floor to 5, or score
  Uruguay 3 as Chile's Los Lagos is scored, and the rule picks West Virginia. Since 2023 the law has
  made Uruguay's route harder than its score's note records.
- **Groundwater sets the village's size.** At 30 people a well of about 1 m3/h serves. At 100 the
  busiest day needs about what the median permitted well in Lavalleja may pump in a day, and the
  model has no way to see it.
- **The housing co-operative cannot form at ten people** if a couple's shared title counts once, as
  the project's own legal research reads it.
- **The protection case mostly holds,** with two limits to state plainly: Uruguay's food in a
  nuclear winter is safe in the model only if trade stops, and its land border with Brazil did not
  close in 2020.

### The case against

**The lead comes from national factors, and the local ones point the other way.** Against the West
Virginia highlands, Uruguay's lead of 0.53 resilience points is made of political stability
(+0.31), food in a nuclear winter (+0.26), fallout (+0.18), flooding (+0.16) and distance from
targets (+0.14), less the nearest large city (-0.32), water (-0.21) and micro-hydro (-0.13). These
are points of ten: each criterion's score difference times its published weight, over the sum of
the weights. The World Bank's 2025 political stability estimate is 1.30 for Uruguay and -0.30 for
the United States [@worldbank2026wgi]. No parcel in West Virginia can buy those national
advantages. They are also the ones a village can least check from the ground, while water, a
city's reach and a stream's power are what it lives with every day. Montevideo is 105 km from the
representative point, and 2.6 million people live within 200 km of it (`data/derived/sites.json`).
Weigh the city criterion three times as heavily and the rule picks West Virginia.

**The legal score sits exactly on the floor.** Uruguay's "a village is legal here" score is 4, and
`REACH_FLOORS` asks for 4. At a floor of 5, or with Uruguay scored 3, the rule picks the West
Virginia highlands. Chile's Los Lagos and Aysén are scored 3 on a comparable footing: rural land may
not be put to residential use, and there is an approval route around it (`data/sites/south.json`).
Score them 4 and Los Lagos becomes first on resilience, 6.45 against 6.33. The rule still picks
Uruguay, but only because Los Lagos falls to 10th under local hazards, which leaves it in the top
five under six weightings to Uruguay's seven. A one-point legal judgment, not a measurement, decides
between Uruguay, Chile and West Virginia.

The score's note says rural land is excluded from urbanisation and residential subdivision and that
a cluster needs recategorisation to suburban land. The consolidated law, read 2026-12-03, makes that
route harder than the note reads [@impo2008ley18308uy]:

- **A declaration of departmental interest.** Since Ley 20.212 (2023), a Programa de Actuación
  Integrada on rural land that the departmental plan has not marked potencialmente transformable is
  a PAI Complementario: "la transformación del suelo deberá ser declarada de interés departamental"
  (the transformation must be declared of departmental interest), and the programme goes through
  every procedure and public participation step in the law. Only a PAI Abreviado, on land already
  marked, is spared the strategic environmental assessment and the ministry's report of
  correspondence. Whether any land in the four search areas carries the mark was not checked, and
  the decree of 2026-06-04 that regulates the article was not read.
- **Urban services at the developer's cost.** New urbanisations and subdivisions must, before final
  approval and at their own cost, build the roads and the services of urban land (a drinking water
  network, stormwater drains, paved roads, sewage, electricity and street lighting) or guarantee
  their value, and cede at least 10 percent of the sector for open space and facilities (8 percent
  where the department allows) (art. 38). Whether a cluster on one title held by one housing
  co-operative counts as a new urbanisation is a question for a Uruguayan urbanist. If it does, none
  of this is in the plan's costs.
- **The farm housing exemption is small.** Lavalleja exempts the producer's and staff housing and
  farm buildings from authorisation only "siempre y cuando el conjunto no exceda en su superficie
  los 250 (doscientos cincuenta) metros cuadrados" (as long as together they do not exceed 250 m2)
  (Decreto 3571 art. 22) [@lavalleja2019directricesdec3571]. The plan's roofs at 10 people cover
  525 m2 (`data/derived/plan.json`), so even the first stage needs building permits, which
  `research/legal-backups.md` already expects.

Size: on the choice, decisive if the score should be 3. On the village, years and unpriced costs
before a cluster is lawful.

**The housing co-operative cannot form at ten people.** A users' housing co-operative needs "un
mínimo de diez socios" (at least ten members) (Ley 18.407 art. 127). The two partners of a couple
who head a household are both members, but they hold "a todos los efectos, una titularidad
compartida" (for all purposes, one shared title) (art. 119) [@impo2008ley18407uy]. The plan's first
stage is 10 people in 5 households (`data/derived/plan.json`). If a shared title counts once, as the
legal research's source notes read it, the co-operative needs about ten households, some 23 people
at the plan's household size, before it can exist. Until then every home is the agrarian
co-operative's farm housing, under art. 39's bar on rural buildings that need urban services
[@impo2008ley18308uy]. If each partner counts, five couples just reach the minimum, and any
departure leaves the co-operative below it. A second question for the notary: Ley 18.092 lets
"cooperativas agrarias comprendidas en el Decreto Ley Nº 15.645" own rural land, and Ley 18.407
repealed that decree-law in 2008 [@impo2007ley18092uy] [@impo2008ley18407uy]. A co-operative under
the current law is presumably meant, but the text does not say so. Size: it shapes the founding
years, not the choice.

**Groundwater in the hills is scarce, and the plan counts one well at any size.** Uruguay's
hydrogeological map finds "acuíferos prácticamente ausentes" (aquifers practically absent) in the
Sierra de Animas, Sierra de los Ríos, Sierra Ballena and Lavalleja-Rocha units and the late
granitoids, and says wells rarely pass 50 m because no water-bearing fractures are found deeper
[@dinamige1986cartahidrouy]. OSE's boreholes in crystalline rock are 35 percent of its boreholes and
give 19 percent of its groundwater [@ose2026aguasubterraneauy]. Around Villa Serrana, one of the
four search areas, the Intendencia's environmental report calls the aquifer's productivity
"extremadamente baja" (extremely low) and OSE's wells there "de muy escaso caudal" (of very low
flow) [@idl2020villaserranauy]. Dinagua's registers for the department give the size of an ordinary
well [@dinagua2026pozosgs]:

| Lavalleja wells, queried 2026-12-03 | Lower quartile | Median | Upper quartile | Under 1 m3/h |
| --- | --- | --- | --- | --- |
| Permitted flow, 181 permitted wells | 1.35 m3/h | 3.5 m3/h | 5.0 m3/h | 26 |
| Pump capacity, 186 declared wells | 1.0 m3/h | 2.0 m3/h | 4.0 m3/h | 43 |

The permitted wells may pump a median of 8 hours a day and 6,480 m3 a year. The 69 permitted wells
within 15 km of Minas have a median of 4.0 m3/h; the 7 declared wells within 15 km of Villa Serrana
have a median of 1.2 m3/h, and 3 of them give under 1 m3/h [@dinagua2026pozosgs]. Neither register
counts dry holes, so these are the wells that worked. Against the plan:

| People | Busiest day (house, animals, garden) | Year | Pumping at 3.5 m3/h | At 2.0 m3/h | At 1.0 m3/h |
| --- | --- | --- | --- | --- | --- |
| 10 | 3.0 m3 | 664 m3 | 0.8 hours | 1.5 hours | 3.0 hours |
| 30 | 8.9 m3 | 1,993 m3 | 2.5 hours | 4.4 hours | 8.9 hours |
| 100 | 29.6 m3 | 6,643 m3 | 8.5 hours | 14.8 hours | more than a day |

At 10 people almost any working well serves, and at 30 a well of about 1 m3/h does, though 26 of
the 181 permitted wells give less. At 100 the busiest day is about what the median
permitted well may pump in its median 8 hours (28 m3), the year's water is about its yearly volume
(6,480 m3), and a well at the declared median must pump for 15 hours, longer than solar pumps run.
So "One well, one UV unit, one hand pump and one fire reserve serve any size here"
(`research/village.md`) holds at 10 and 30 people and is doubtful at 100, where two or three wells,
or a dam for the garden, are the likelier plan. The capacity model has no input for what a well
yields, so it cannot see this. The region's water score (6) cites listings with wells of 10,000 L/h,
about three times the median permitted flow, and none of the hydrogeology above
(`data/sites/south.json`). Size: on the choice, none alone (researched water of 4, 3 or 2 leaves
Uruguay first). On the village, it may set how many people a parcel can hold.

**A drought like 2022 to 2023 halves the rain.** INUMET counts 28 months of drought in 45 between
January 2020 and December 2023, and 17 in a row from April 2022 to September 2023
[@inumet2024finsequiauy]. The INIA stations on either side of the hills, neither of them in the
hills, show how deep it went [@inia2026lasbrujas] [@inia2026treintaytres]:

| Station | From Minas | 1991 to 2020 mean | July 2022 to June 2023 | Driest 12 months on record |
| --- | --- | --- | --- | --- |
| Las Brujas | 106 km south west | 1,185 mm | 548 mm | 479 mm, to February 2023 |
| Treinta y Tres | 157 km north east | 1,371 mm | 770 mm | 511 mm, to October 1989 (727 mm since 2000) |

Las Brujas had 1 mm of rain in June 2022 and 4 mm in September 2022, so the plan's "at least 88 mm
in every month" (`research/village.md`, from NASA POWER normals) describes the average month, not
the dry one. With the plan's capture (95 percent runoff, 85 percent system efficiency) and its roofs
(525, 1,465 and 4,880 m2 at 10, 30 and 100 people), the driest 12 months give 203, 566 and 1,887 m3
at 479 mm, and 308, 860 and 2,865 m3 at 727 mm. The houses and animals need 515, 1,546 and
5,153 m3: the roofs meet 37 to 39 percent of that at the drier station and 56 to 60 percent at the
wetter. The well is the first source and the roof the second, so in a year like that the well
carries the village. The water criterion cannot see this: it scores mean annual rain, which reaches
10 at 1,200 mm, and would score July 2022 to June 2023 at 2.8 and 5.2 at the two stations. Size:
none on the choice. On the village, more storage, more roof or a second source.

**Food in a nuclear winter is safe only if trade stops.** The countries file records no starvation
for Uruguay in the largest case modelled, and labels it as the case with trade cut off. With trade
continuing, the same paper has 1.6 million of Uruguay's 3.4 million without food at 150 Tg when
livestock is kept, 1.0 and 1.3 million in the other two livestock cases, and 0.6 million at 47 Tg
[@xia2022si]. New Zealand is similar, at 2.0 million of 4.4 with trade continuing. Next door, Brazil
has 77.2 million of 195.2 million without food with trade cut off and livestock kept [@xia2022si],
across a land border of 985 km [@wikipedia2026brazilborderuy]. No criterion scores a famine next
door. Size: none on the choice (scored by starvation, with trade cut off or continuing, Uruguay
stays first). On the case, every claim that nobody in Uruguay goes hungry needs "with trade cut
off" beside it, as the primary review already has it.

**The land border did not close in 2020.** In March 2020 Uruguay closed its borders to foreigners
except residents, transit passengers and the cities on the border with Brazil. President Lacalle Pou
called closing that border "a little more complex" because it is a dry land border along which
people live a "binational life", and in March 2021 the P.1 variant was confirmed in seven
departments [@wikipedia2026covid19uruguay]. Uruguay's excess deaths to mid 2024 were 259 per
100,000: about 40 percent below Brazil's and the United States' (434 each), and far above New
Zealand's (19) [@owid2025excessdeaths]. The model already gives Uruguay 0 for an island, so this is
a limit to state rather than a score to change: Uruguay can slow a pandemic, but it cannot close
as an island can.

**Fuel and parts are imported.** Uruguay imports all its crude oil (1,916.9 ktep in 2025), oil is
about a third of its primary energy, and its refinery stopped in September 2025 when the oil buoy
broke [@miem2026balancepreliminar2025uy]. Its electricity is almost all renewable, but in the
drought year 2023 it imported 120.2 ktep of electricity, against 0.6 in 2024
[@miem2026balancepreliminar2025uy]. I found no source on where Uruguay's solar panels, batteries,
inverters or medicines come from, so that dependence is not measured here. Size: none on the score,
because resupply is a practicality criterion. For the plan, it argues for stores of spares and
medicines sized to a long interruption.

**Practicality.** Spanish is the language of every law, register and report above. Land is cheap
(US$1,658 an acre in `data/sites/south.json`). Permanent residence is for a foreigner who comes "con
el ánimo de establecerse definitivamente" (intending to settle for good), and it can be cancelled
after more than three years abroad (Ley 18.250 arts. 32 and 47) [@impo2008ley18250uy]. That matters
for members who keep a home elsewhere.

**What held up.** The nearest first or second tier target in the model's list is Miami, 7,190 km
away, and the fallout sources are Montevideo (101 km) and Buenos Aires (291 km), both third tier
(`data/derived/sites.json`); I found nothing to add. Ley 18.092 sets no nationality condition for a
natural person owning rural land [@impo2007ley18092uy]. For wildfire (7) the region file finds no
large fire in the Sierras de Minas, and I found nothing against it. Climate to 2075 (7) and
firearms (5) were not re-examined: the reruns show climate matters only together with water, and
firearms is a practicality score the protection rule does not read.

### What would make the choice wrong

- **A legal score of 3.** If no land in the search areas is marked potentially transformable and the
  Intendencia will not declare a cluster of departmental interest, or if art. 38's urban services
  apply to it, Uruguay's 4 should be 3, and the rule itself picks the West Virginia highlands.
- **No parcel with water for the size intended.** A tested yield of about 1.1 m3/h meets 30 people's
  busiest day in 8 hours of pumping; 100 people need about 3.7 m3/h, from one well or several. If
  the search areas cannot offer that, Uruguay is a place for a village of 30, not 100.
- **Two honest local downgrades together.** Researched water of 4 with climate of 5, or water of 3
  with climate of 6, hand the rule to West Virginia, though Uruguay stays first under the published
  weights.
- **A change in the law.** A limit on foreign ownership of rural land, or on co-operatives with
  foreign members, would bear on the land access score (9) that the rule requires to be 6. The
  status of the 2020 bill could not be checked.

### What a parcel would need

- **Water proved before purchase.** A site chosen by a hydrogeologist away from the units the map
  calls practically without aquifers; neighbouring wells checked in Dinagua's registers first; a
  well drilled and pump-tested late in a dry summer, as a condition of the contract, yielding about
  1.1 m3/h for 30 people or about 3.7 m3/h, from one well or several, for 100; and Dinagua's permit
  for the volume.
- **Rain counted at a dry year.** Roofs and tanks sized to 480 to 730 mm in 12 months, the range at
  the two stations in 2022 to 2023, not to the 1,228 mm average.
- **Planning settled first.** Land beside an existing centre, ideally already marked potentially
  transformable so that a PAI Abreviado applies, with the Intendencia's written view on
  departmental interest, on art. 38's services and cession, and on the timeline, before the contract
  goes unconditional.
- **Ten member titles, or a plan for the years before them.** Farm housing, with permits above
  250 m2, until the housing co-operative can form.
- **Room from plantations.** Defensible space from eucalyptus and pine, since grass and plantation
  fires are common nationally (`data/sites/south.json`).

[A target parcel in the Lavalleja hills](sites/uruguay-parcel.md) sets the farms for sale on
2026-12-03 against these needs and the plan's thresholds, and names one to visit first and a runner
up. Neither meets the first need yet: no listing proves a well or a stream's dry-season flow.

### Robustness under reruns

The red team saved this as `rerun-uy.mjs` in the repository root, not committed, and ran it with
`node rerun-uy.mjs` (Node strips the model's TypeScript types itself):

```js
import { readdirSync, readFileSync } from "node:fs";
import { chooseUnder } from "./model/src/choose.ts";

const sites = JSON.parse(readFileSync("data/derived/sites.json", "utf8"));
const threats = readdirSync("data/threats").flatMap((f) =>
  JSON.parse(readFileSync(`data/threats/${f}`, "utf8")),
);
const fresh = () => sites.regions.map((r) => ({ id: r.id, country: r.country, scores: { ...r.scores } }));
const set = (scores) => (rs) => {
  for (const [id, s] of Object.entries(scores)) Object.assign(rs.find((r) => r.id === id).scores, s);
};
const byCountry = (food) => (rs) => {
  for (const r of rs) if (r.country in food) r.scores.nuclear_winter_food = food[r.country];
};
const choose = (settings = {}, edit = () => {}) => {
  const rs = fresh();
  edit(rs);
  return chooseUnder(rs, threats, settings);
};
const run = (label, settings, edit) => {
  const o = choose(settings, edit);
  const uy = o.ranked.find((r) => r.id === "uy-sierras");
  const first = o.ranked.find((r) => r.protection_rank === 1).id;
  const ranks = uy.protection_variant_ranks.join(" ") || "out";
  console.log(`${label} | ${o.choice.primary} | ${first} | ${uy.resilience.toFixed(2)} | ${ranks}`);
};
run("As published");
run("Cluster floor 5", { floors: { density_legal: 5 } });
run("Uruguay cluster 3", {}, set({ "uy-sierras": { density_legal: 3 } }));
run("Chile cluster 4", {}, set({ "cl-los-lagos": { density_legal: 4 }, "cl-aysen": { density_legal: 4 } }));
// The water criterion is the mean of the researched score and a rain score of 10 here.
for (const w of [4, 3, 2, 1]) run(`Uruguay water research ${w}`, {}, set({ "uy-sierras": { water: (w + 10) / 2 } }));
run("Uruguay climate 5", {}, set({ "uy-sierras": { climate_2075: 5 } }));
run("Uruguay wildfire 5", {}, set({ "uy-sierras": { wildfire: 5 } }));
run("Uruguay water 4, climate 6", {}, set({ "uy-sierras": { water: 7, climate_2075: 6 } }));
run("Uruguay water 4, climate 5", {}, set({ "uy-sierras": { water: 7, climate_2075: 5 } }));
run("Uruguay water 3, climate 6", {}, set({ "uy-sierras": { water: 6.5, climate_2075: 6 } }));
run("Food by starvation, trade cut off", {}, byCountry({ UY: 10, NZ: 10, AU: 10, IS: 10, US: 0.2 }));
run("Food by starvation, trade continuing", {}, byCountry({ UY: 5.29, NZ: 5.45, AU: 10, IS: 10, US: 0.21 }));
run("City distance weight x3", { scale: { city_distance: 3 } });
const crit = sites.criteria.filter((c) => c.axis === "resilience").map((c) => c.id);
for (const k of [0, 2, 3]) {
  const moved = crit.filter((c) => choose({ scale: { [c]: k } }).choice.primary !== "uy-sierras");
  console.log(`Any one resilience weight x${k} | changes the primary for: ${moved.join(", ") || "none"}`);
}
```

| Change | Primary chosen | First on resilience | Uruguay's resilience | Uruguay's rank under the seven weightings |
| --- | --- | --- | --- | --- |
| As published | Uruguay | Uruguay | 6.33 | 1 1 1 1 1 2 1 |
| Floor for "a village is legal here" at 5 | West Virginia highlands | West Virginia highlands | 6.33 | out |
| Uruguay's legal score 3 | West Virginia highlands | West Virginia highlands | 6.33 | out |
| Chile's legal scores 4 | Uruguay | Los Lagos | 6.33 | 2 1 2 2 2 2 1 |
| Uruguay's researched water 4 | Uruguay | Uruguay | 6.14 | 1 1 1 1 1 4 1 |
| Uruguay's researched water 3 | Uruguay | Uruguay | 6.05 | 1 1 1 1 3 4 1 |
| Uruguay's researched water 2 | Uruguay | Uruguay | 5.96 | 1 1 1 1 3 5 1 |
| Uruguay's researched water 1 | West Virginia highlands | Uruguay | 5.87 | 1 3 1 1 4 8 1 |
| Uruguay's climate 5 | Uruguay | Uruguay | 6.19 | 1 1 1 1 1 4 1 |
| Uruguay's wildfire 5 | Uruguay | Uruguay | 6.25 | 1 1 1 1 1 3 1 |
| Water 4 and climate 6 | Uruguay | Uruguay | 6.07 | 1 1 1 1 3 4 1 |
| Water 4 and climate 5 | West Virginia highlands | Uruguay | 6.00 | 1 1 1 1 3 6 1 |
| Water 3 and climate 6 | West Virginia highlands | Uruguay | 5.98 | 1 1 1 1 3 6 1 |
| Food scored by starvation, trade cut off | Uruguay | Uruguay | 6.76 | 1 1 1 1 1 2 1 |
| Food scored by starvation, trade continuing | Uruguay | Uruguay | 6.43 | 1 1 1 1 1 2 1 |
| City distance weight x3 | West Virginia highlands | Klamath, California | 5.90 | 4 6 6 7 10 2 1 |

The seven ranks are in the order given at the top of this section. Food scored by starvation is
10 x (1 - share without food) at 150 Tg with livestock kept: with trade cut off, Uruguay, New
Zealand, Australia and Iceland score 10 and the United States 0.2; with trade continuing, Uruguay
5.29, New Zealand 5.45 and the United States 0.21 [@xia2022si]. Setting any one resilience weight to
zero, or doubling it, never changes the primary; tripling it does so only for the city criterion.

Two things stand out. Uruguay survives each single downgrade the evidence supports, but not two
together. And the rule counts top-five places, not first places: with water at 4 and climate at 5,
Uruguay is still first under five of the seven weightings, yet the rule picks West Virginia, because
Uruguay is sixth under local hazards while West Virginia is in the top five under all seven. That is
the rule working as designed, rewarding a region no weighting pushes down. It also shows where
Uruguay is weak: the local hazards weighting, where water, climate, fire and flood count most.

### What I could not verify

- Whether any land near Minas, Solís de Mataojo, Villa Serrana or Aiguá is marked potentially
  transformable, and what the regulating decree of 2026-06-04 (Decreto 128/026) adds to art. 21-BIS.
- Whether art. 38 applies to a cluster on one title, and whether art. 127 counts a couple's shared
  title once or twice.
- The status of the 2020 bill on foreign ownership of rural land, because parliament's site refused
  automated requests; and Chile's DL 3516 itself, because Chile's law library refused them too, so
  the comparison of the two legal scores rests on the region file's notes.
- Fire history in the sierras: SINAE's open fire records were too few to judge by.
- Where solar panels, batteries, inverters and medicines reach Uruguay from, and how long stocks
  last.
- Rain and well yields inside the search areas themselves: the INIA stations are 106 and 157 km
  away, and Dinagua's query by department leaves out the Maldonado side of the Aiguá area.

**Answered since (2026-12-03), by the plan's authors rather than the red team.** Lavalleja's
planning decree marks some rural land as potentially transformable to suburban tourist and
residential use: three areas and a list of padrones by number, whole or in part, drawn on its plan
no. 23, "Fajas de Rutas Potencialmente Transformables" (road bands) (Decreto 3571 art. 35)
[@lavalleja2019dec3571gubuy]. Decreto 3854 of 2023 amends other articles, not that one. On art. 38,
Ley 20.446 of December 2025 added that the article reaches developments in horizontal property as
well as ordinary subdivisions [@impo2008ley18308uy]; whether it reaches one undivided title held by
a co-operative is still open. The urban works it would ask, from a paved 7 m road surface to street
lights, are now priced beside the plan's totals, with the ceded land (`research/village.md`).

## Verdict

- **The top four are a tie, ordered by assumptions rather than evidence.** Overall scores are 6.66,
  6.48, 6.47 and 6.39: 0.27 points on a ten-point scale separate first from fourth. Across the
  shipped run and thirteen single-assumption variants, the West Coast and the Ozarks each come
  first seven times; Northwest Tasmania never does.
- **The largest single driver is a threat with no probability.** Mirror bacteria have no credible
  probability in the threat model, so the method assigns 5%; at severity 5 that one entry supplies
  about a fifth of all resilience weight, all of it on "island" and "isolation". Remove it, set
  unknown probabilities to 1%, or use the severity step of 3 that the committed model used, and the
  Ozarks rank first while Southern Tasmania falls to 10th, 5th or 19th respectively.
- **West Coast, New Zealand: a top-five region, not a secure first.** It sits on the country's most
  likely great earthquake and the method gives earthquakes almost no weight. On a parcel 30 km or
  more from the Alpine Fault, on an old terrace and off active fans, the case against it mostly
  fails. Of the four, it is the one I would choose for the project's purpose, under the conditions
  in its section.
- **Northwest Tasmania: does not deserve second.** Under the Tasmanian Planning Scheme, many
  dwellings on one rural holding are prohibited (a reading since confirmed against the provisions
  themselves; see its section). The method averages that
  away; treated as a gate, the region falls to 23rd.
- **Southern Tasmania: does not deserve third.** The same legal barrier, the worst fire history of
  the four and the weakest water. It is the least robust of the four.
- **Missouri Ozarks: the right best US region, for feasibility rather than safety.** It is 2nd of 52
  on feasibility and 31st on resilience, and no parcel fixes its main weaknesses: nuclear targets
  upwind, near-total national crop loss in a nuclear winter, and falling political stability.
- **Method flaws, worst first:** the unknown-probability default under a tenfold severity step;
  local hazards discounted twice; legal barriers averaged instead of applied; a corridor criterion
  that measures how a map codes roads (and a code path that contradicts its own script); gap-filling
  with what are effectively US values; a nuclear-winter food rule that measures the wrong quantity;
  uneven population counts.

## How robust is the order?

Each row changes one thing. "Density gate" caps a region's feasibility at twice its "a village is
legal here" score, so a place where a village is barely legal cannot be carried by its other
feasibility scores.

| Variant | West Coast NZ | Tasmania NW | Tasmania S | MO Ozarks | First |
| --- | --- | --- | --- | --- | --- |
| As shipped | 1 | 2 | 3 | 4 | West Coast |
| Severity step 3 (the committed model's value) | 4 | 13 | 19 | 1 | Ozarks |
| Severity step 30 | 1 | 4 | 3 | 15 | West Coast |
| Unknown probabilities at 1% instead of 5% | 2 | 4 | 5 | 1 | Ozarks |
| Mirror bacteria threat removed | 2 | 5 | 10 | 1 | Ozarks |
| Corridor by the nearer road class | 1 | 2 | 3 | 4 | West Coast |
| Island criterion weight 0 | 11 | 16 | 17 | 1 | Ozarks |
| Seismic weight 5 (of about 100) | 3 | 2 | 4 | 1 | Ozarks |
| Resilience share 0.4 | 6 | 11 | 9 | 1 | Ozarks |
| Resilience share 0.6 | 1 | 2 | 3 | 11 | West Coast |
| Arithmetic instead of geometric mean | 1 | 2 | 4 | 3 | West Coast |
| Equal resilience weights | 5 | 7 | 9 | 1 | Ozarks |
| Residency and land access weight 0 | 1 | 5 | 4 | 9 | West Coast |
| Density gate | 1 | 23 | 29 | 2 | West Coast |

The four sit at opposite ends of the two axes. The island regions rank 1st, 2nd and 3rd on
resilience but 35th, 41st and 37th on feasibility; the Ozarks rank 2nd on feasibility and 31st on
resilience. A geometric mean of two axes picks whichever extreme the weights favour, so the order
flips with modest changes. Only the West Coast and the Ozarks stay near the top under every
variant.

## 1. West Coast, New Zealand (Grey Valley)

Ranked 1st: resilience 7.99, feasibility 5.54, overall 6.66.

### The case against

**It sits on New Zealand's most likely great earthquake, and the score barely notices.** The Alpine
Fault has a 75% probability of an earthquake in the next 50 years, with a four in five chance it is
magnitude 8 or larger [@af82026alpinefault]. It last ruptured in about 1717 at Mw 8.1 and runs just
west of the Southern Alps to near Lewis Pass [@wikipedia2026alpinefault]. The official planning
scenario describes an Mw 8.2 rupture over 400 km long, ground acceleration above 1 g near the
trace, more than three minutes of shaking across the island, rockfall wherever shaking reaches 0.3
to 0.4 g, surface faulting that breaks the West Coast highway into 10 to 30 km lengths with no road
access, and landslide dams and river aggradation that stay hazardous for months to years
[@orchiston2016af8scenario]. The model scores the region's seismic exposure 0.04 of 10, but the
criterion's weight is 0.59 of 100, so the whole difference from earthquake-free Tasmania is worth
0.06 points of resilience.

**Distance from the fault varies a great deal inside the region.** From GNS Science's active fault
database (1:250,000, so regional rather than parcel accuracy), measured from approximate town
centres [@gns2026af250]:

| Locality | Alpine Fault trace | Nearest other mapped fault |
| --- | --- | --- |
| Ahaura (the representative point) | 31.7 km | Big River Fault 9.9 km |
| Ngahere | 30.9 km | Montgomerie Fault 4.0 km |
| Totara Flat | 32.4 km | Big River Fault 8.3 km |
| Ikamatua | 33.6 km | Big River Fault 10.7 km |
| Reefton | 38.6 km | Giles Creek Fault 9.0 km |
| Inangahua | 44.6 km | Inangahua Fault 1.4 km |
| Blackball | 35.4 km | Montgomerie Fault 0.2 km |
| Moana (Lake Brunner) | 12.5 km | Hope Fault 17.3 km |
| Kumara | 20.9 km | Hope Fault 24.8 km |
| Hokitika | 23.5 km | Hura Fault 23.9 km |

The database puts the Alpine Fault in its most frequent recurrence class (I) and most of the Grey
valley's local faults in much longer classes or none [@gns2026af250]. The Arnold valley and Lake
Brunner search area in the region file is less than half as far from the Alpine Fault as the Grey
valley proper.

**The flat land is built by earthquakes, and keeps building after them.** A study of range-front
fans at Whataroa, which its authors consider representative of much of the central West Coast,
found that great Alpine Fault earthquakes release landslide debris that builds up fans and plains
for decades: at least 2 to 4 m over 130 to 400 years and up to 10 m in under 129 years in places,
while West Coast lakes take in three times their normal sediment in the 50 years after
[@af82024fans]. A parcel on a young fan or a flat below a steep catchment can be buried, flooded or
cut off long after the shaking stops. Greymouth and Westport are already known to be prone to
liquefaction [@orchiston2016af8scenario].

**Flooding is chronic.** In July 2021 about 2,000 Westport residents were evacuated and 563 homes
damaged, Buller declared another state of emergency in February 2022, and in late December 2025 AA
Insurance temporarily stopped writing new home and business policies in Westport
[@wikipedia2026westportnz]. The region's flood score (3) is fair; its weight (2.3) is small beside
island (17.7) and isolation (16.3).

**The "as of right" village is smaller and less certain than the region file says.** The region
file reads rule GRUZ-R3 of the West Coast's combined district plan as one home per 4 ha plus three
minor units per 10 ha, so a 40 ha block holds about 10 homes and 12 minor units as of right, and
scores density 7. The hearing panel's recommended text applies one home per 10 ha in the Highly
Productive Land overlay; ties minor units to within 20 m of the principal dwelling (sharing its
driveway) or to primary production buildings as worker housing; and says that where a site already
existed and complied with the previous plan's density, "the residential unit density is no more
than one unit per site" [@ttpp2025ruralzonesdecision]. Read literally, that limits most existing
rural titles to one home. It may be meant only as relief for undersized lots, but the text does not
say so, and the plan is under appeal.

**The district already has a famous closed community.** The same plan creates a Community Living
Precinct for both sites of Gloriavale, which the panel describes as home to some 600 people and
first established by resource consent [@ttpp2025ruralzonesdecision]. Employment Court rulings in
May 2022 and July 2023 found Gloriavale's members, including women and girls, were employees
subjected to prolonged labour exploitation, and two of its leaders have been convicted of sexual
offences against members [@wikipedia2026gloriavale]. That proves a community of hundreds can be
consented here, and shows the route (consent first, a precinct at plan review). It also means a
new intentional community will be compared with Gloriavale and should expect its governance,
schooling and treatment of leavers to be scrutinised. The community score (6) does not capture
this.

**Getting in is slow for the expected members.** A non-resident needs Overseas Investment Office
consent to buy non-urban land of 5 ha or more [@linz2026sensitivelandnz] until holding a residence
class visa and having lived in New Zealand for the previous 12 months, more than 183 days of them
[@linz2026ordinarilyresident]. The scores reflect this (residency 4, land access 3).

**An island border closes both ways.** New Zealand has refined none of its own fuel since Marsden
Point closed in 2022, and in 2026 the government funded new diesel storage after a war-related oil
shortage [@wikipedia2026marsdenrefinery]. The island criterion rewards a border the sea can close;
nothing counts what an island must import to keep farming.

**A map artefact helps it.** The region scores 10 for being off the main corridors because Natural
Earth codes South Island state highways as "Secondary Highway"; the nearest "Major Highway" is 296
km away while a state highway passes 1 km from the point [@naturalearth2022roads]. Scored by the
nearer class, as the computing script intends, it loses 0.26 resilience points and leads by 0.07.

### Verdict

It deserves a top-five place on its merits: abundant water, the best micro-hydro terrain of any
candidate, very low density, cheap land and a plan that contemplates more than one home per
holding. It does not deserve a confident first. Its lead is smaller than the effect of weighting
earthquakes as a site hazard (3rd at a seismic weight of 5, 5th at 10), cutting the island weight
(11th) or tilting toward feasibility (6th at a resilience share of 0.4). It loses its place if
GRUZ-R3 allows only one home per existing title, or if no suitable parcel exists 30 km or more
from the Alpine Fault.

### What a parcel would need

- **30 km or more from the Alpine Fault trace**: the Grey valley between Ngahere, Ahaura, Totara
  Flat and Ikamatua, or the Inangahua valley near Reefton (Grey and Buller districts). Not the Lake
  Brunner and Arnold valley area (about 12 km), and not the Kumara or Hokitika hinterland (21 to 24
  km), where the fault and the coast draw together.
- **Clear of local faults' avoidance zones**: at least a few hundred metres from the Montgomerie
  (by Blackball), Big River and Inangahua fault traces, checked against the high-resolution fault
  avoidance zones GNS prepares for councils [@gns2026af250].
- **On an old river terrace** several metres above the Grey, Ahaura and Inangahua flood flats,
  outside mapped flood overlays, not on or below an active fan, not below a cliff or steep slope,
  and not on fill, swamp or young sediment that could liquefy.
- **Zoning confirmed before purchase**: General Rural Zone outside the Highly Productive Land
  overlay, 40 ha or more, with Grey or Buller District Council's written view of how many principal
  units GRUZ-R3 allows on that title, and a consent plan for the rest.
- **Its own water and power**: a permanent bush-fed stream with fall for a micro-hydro intake that
  can be rebuilt after floods and sediment pulses, and stores for months without Lewis, Arthur's or
  Haast pass.

## 2. Northwest Tasmania

Ranked 2nd: resilience 7.99, feasibility 5.26, overall 6.48.

### The case against

**A village is not legal on the land it would buy.** The region file reads the State Planning
Provisions as allowing, in the Rural Zone, only a single dwelling or a secondary residence of 90 m2
or less (both discretionary) and prohibiting every other residential use including multiple
dwellings, and in the Agriculture Zone allowing homes only where agriculture needs them
(`data/sites/south.json`, density score 2). I could not open the provisions independently: the
state's scheme viewer serves its text only through a script, and the planning sites refused
automated access on 2026-11-30. The reading has since been confirmed against the State Planning
Provisions themselves (version 19.1, read through the scheme's own download service the same day):
in the Rural Zone multiple dwellings are prohibited, and in the Agriculture Zone a home is
discretionary only where it is required as part of an agricultural use [@tpc2026spp]. An amendment
effective 2026-11-25 raised the limit for a secondary residence from 60 to 90 m2 and made one
permitted beside an existing house, but did not open the door to many dwellings [@tpc2026spp]. It
is close to a veto for 10 to 100 people. The method treats it as one of thirteen feasibility
criteria, 3 of 23.5 weight points, so
the region loses about 0.9 feasibility points and stays second. Under the density gate it is 23rd.

**It is never first in any variant**, and falls to 5th without the mirror-bacteria weight and 13th
at the committed severity step.

**Its food score is Australia's, not Tasmania's.** In the largest nuclear-winter case, Australia's
calorie production from maize, rice, soybean, spring wheat and marine fish rises 24.2% in year two
[@xia2022si], so every Australian region scores 10. That gain comes from cooling a hot continent's
grain belt. Tasmania is already cool (about 1,600 growing degree days in the model's own climate
data), and no source opened here estimates what nuclear-winter cooling would do to its crops.

**Land is cheaper than scored, which helps it.** The rule takes the midpoint of the cheapest and
dearest listings (US$5,700 and US$17,300 an acre); the same note records a 2026 transaction median
of about US$7,175. At the median, land cost scores 4.2 instead of 2.8.

**The rest is mild.** In June 2016 the Mersey and Forth peaked and more than 100 homes were
inundated in northern Tasmania, and the larger 2016 fires were in the far north west (both from the
region file). Valley floors below the Mersey-Forth hydro dams carry a dam-failure exposure no
criterion scores.

### Verdict

Strong on resilience, legally blocked on the thing the project most needs. It deserves its place
only if a lawful route to ten or more dwellings on one holding is secured before purchase; without
that it belongs well below the West Coast and the Ozarks.

### What a parcel would need

- **Zoning first**: land already in a zone that permits multiple dwellings, or a scheme amendment
  or site-specific provision approved before any contract goes unconditional. Kentish and Central
  Coast councils cover the Leven valley (Gunns Plains, Castra, Nietta) and Kentish (Sheffield,
  Barrington, Wilmot).
- **Krasnozem benches above the Leven, Forth and Mersey flats**, and above any reach a failure of
  the Forth and Mersey dams could flood.
- **Cleared land** with defensible space from plantations and forest, and two access routes.
- **Stream frontage** for the riparian domestic take, and a tributary with fall on the parcel's own
  land, sized to late-summer flow.

## 3. Southern Tasmania (Huon Valley)

Ranked 3rd: resilience 7.66, feasibility 5.46, overall 6.47.

### The case against

**The same legal barrier** (density 2, `data/sites/south.json`); under the density gate it is 29th.

**The worst fire history of the four.** On 7 February 1967, 110 fire fronts burned about 2,640 km2
of southern Tasmania in five hours, with heavy damage along the Channel, the Derwent Valley and the
Huon Valley; 64 people died in a single day and 1,293 homes were destroyed
[@wikipedia2026tasfires1967]. The region file adds the 2019 Riveaux Road fire, which ran into Huon
towns. Projections for the Southern Slopes cluster find consistent increases in fire weather for
Tasmania, with severe fire danger days up about 20% by 2030 and about 40% (RCP4.5) to 100% (RCP8.5)
by 2090 across the cluster [@grose2015southernslopes]. The fire score (4) is honest; its weight
(2.1) is small.

**The weakest water of the four.** Huonville averages about 745 mm of rain a year, and the region
file records that southern farmland trades at a discount over water security. Its computed water
score (7.2) is the lowest of the four.

**A city of a quarter of a million is 30 km away, and the model barely sees it.** Hobart had 254,930
people in 2024 [@wikipedia2026hobart]. The city criterion counts only metropolitan areas over
500,000, and the isolation criterion uses Natural Earth's figure for Hobart, 80,870
[@naturalearth2022places]. The larger figure would cut the region's isolation score by about 0.8
and its lead over the Ozarks from 0.08 to 0.03.

**The least robust of the four**: 10th without the mirror-bacteria weight, 19th at the committed
severity step.

### Verdict

Does not deserve third. It is there because it shares Tasmania's island and national food scores;
on everything the parcel itself would face (fire, water, a nearby city, zoning) it is weaker than
the north west.

### What a parcel would need

- **The north west's zoning condition**, met before purchase.
- **Cleared farmland on benches above the Huon flats**, not backing onto continuous eucalypt forest
  to the west (where the 2019 fire came from), with two access routes and a low bushfire attack
  level.
- **Secured water**: a licensed allocation or permitted dam, and a measured dry-season flow before
  any micro-hydro is counted on.

## 4. Missouri Ozarks

Ranked 4th and best of the US regions: resilience 4.91, feasibility 8.32, overall 6.39.

### The case against

**It is the easiest place to build, not the safest.** Feasibility is 2nd of 52, resilience 31st.
Six US regions are more resilient (Lynn Canal in Southeast Alaska, northwest California, the West
Virginia highlands, northern Maine, Wallowa County and the Upper Peninsula). Its strengths are
building codes and county planning that need a public vote (Missouri lets a second or third class
county adopt a plan only "after approval by vote of the people of the county" [@morev2026zoning]),
light water rules [@morev2026majorwaterreg], cheap land and no immigration step for US citizens.

**Nuclear exposure no parcel fixes.** Whiteman Air Force Base, a likely target, is 241 km from the
representative point, and the region lies downwind of the F. E. Warren Minuteman III field (1,016
km) and of Whiteman; its upwind fallout score is 0.99 of 10 (`data/derived/sites.json`). In the
largest nuclear-winter case, US calorie production from the modelled crops and fish falls 99.7% in
year two, and with trade cut off and livestock production continuing, 305.9 million of a 2010
population of 312.2 million would starve [@xia2022si]. A village's stores soften this; the
national figure still describes its neighbours and supply chain.

**Political stability is low and falling.** The World Bank's 2025 estimate for the United States is
-0.30, down from -0.11 in 2024 [@worldbank2026wgi], and its rule-of-law estimate (0.79) is well
below New Zealand's (1.66) or Australia's (1.46) [@worldbank2026wgirl].

**The earthquake score misses New Madrid.** Counting earthquakes since 1900 gives the Ozarks a
perfect 10. The New Madrid zone, about 250 km east, produced the 1811-12 sequence and several
magnitude 7 to 8 earthquakes over the past 4,500 years; in 2009 the US Geological Survey put the
chance of an earthquake like one of the 1811-12 shocks within 50 years at about 7 to 10%, and of a
magnitude 6 or larger at 25 to 40% [@frankel2009newmadrid]. FEMA's National Risk Index (December 2025) rates earthquake risk Relatively
Low in Douglas and Ozark counties and Relatively Moderate in Howell [@fema2025nri]. Moderate, not
severe, but not nil.

**Hazards no criterion scores.** The same index rates ice storm risk Relatively High in Ozark and
Howell counties and Relatively Moderate in Douglas, and tornado risk Relatively Low to Relatively
Moderate [@fema2025nri]. In fairness, its overall risk rating for Douglas and Ozark counties is Very
Low [@fema2025nri].

**Water is less certain than scored.** This is karst: surface water drains through sinkholes into the
aquifer, so springs are "susceptible to contamination" from miles away [@usgs1997ha730d], and
Missouri's climate summary projects more intense droughts and heavier extreme rain [@noaa2025mo].

**"A village is legal here" (9) leaves out drinking water law.** A system serving an average of 25
people for 60 days a year, or 15 connections, is a regulated public water system [@epa2026publicwater].
New Zealand likewise exempts from registration only domestic supplies serving 25 or fewer
[@taumataarowai2026suppliers]. It does not change the order, but no density score mentions it.

**The isolation score is probably generous.** Natural Earth lists Springfield, 100 km away, at
210,939 [@naturalearth2022places] against a metropolitan population of 475,432
[@wikipedia2026springfieldmetro], and omits most small towns.

### Verdict

The Ozarks deserve their place as the best US option and are, with the West Coast, the most robust
region in the ranking: first in seven of the fourteen runs in the table and never below 15th. But the reason is
feasibility, and its resilience weaknesses are national. It is the right place for a first US
household or founding circle to build skills and capital, and the wrong place to call "as safe as
practical" from nuclear war or its aftermath. It would not deserve 4th if resilience counted more
than feasibility (11th at a resilience share of 0.6, 15th at a severity step of 30).

### What a parcel would need

- **Ozark County or southern Douglas County**, along Bryant Creek or the North Fork of the White
  River (Tecumseh, Sycamore, Ava), with each county clerk confirming in writing whether any county
  zoning or building code applies.
- **A ridge or bench site** above hollow floors and outside mapped flood zones, with access that
  does not depend on one low-water crossing.
- **A spring or creek with measured dry-season flow**, a properly cased well as backup, setbacks
  from sinkholes and losing streams, and a water system designed from the start to meet public water
  system rules once 25 people live there.
- **Storm and ice resilience**: a tornado shelter, trees cleared back from buildings and power runs,
  and heat that works through a week-long ice storm without the grid.

## The method

### 1. A threat with no probability sets a fifth of the weights

`threatWeights` (model/src/scoring.ts) gives each threat an importance of its midpoint 25-year
probability x `SEVERITY_STEP` ^ (severity - 1) x location sensitivity / 3, with `unknownP` = 0.05
where no probability exists. At a step of 10, severity 5 is multiplied by 10,000 and severity 2 by
10.

The mirror bacteria entry (`data/threats/bio.json`) has no probability; its own note says none
credible exists and creation by 2051 is "low but not zero". It has severity 5 and location
sensitivity 1, names only "island" and "isolation", and says "location is not a defense". Its
importance is still 166.7 of 644.1 across all threats, more than twice the next largest (regional
climate change, 60.8). It supplies 20.7 of the 100 resilience points, 58% of the island weight and
63% of the isolation weight. Island alone then accounts for 1.77 of the 3.09-point resilience gap
between the West Coast and the Ozarks. The same default gives AI bioweapon uplift and AI power
concentration (severity 4, no probability) 33.3 each.

The step was 3 in the committed model and is 10 in the working copy. At 3, island and isolation
carry about 6 points each and the Ozarks rank first with Tasmania 13th and 19th. The shipped top
three are largely the output of one number nobody estimated. Keep threats without a probability
out of the weights and show them beside the ranking, or require a sourced range before they carry
weight, or at least cap them at the largest estimated threat's importance. Show the step's range (3
to 30 moves the Ozarks from 1st to 15th) on the page.

### 2. Local hazards are discounted twice

The step is meant to turn a probability "for the event anywhere" into the chance it reaches the
village. But some probabilities are already local: the crustal earthquake range
(`data/threats/natural-social.json`) is anchored on the Alpine Fault's own 75% in 50 years, the
subduction range on the zone nearest a coastal candidate. These are multiplied by 10 or 100 where a
global threat gets 1,000. Seismic ends up with 0.59 of 100 points, volcanic 0.43 and tsunami 0.49.

For a West Coast village the 25-year chance of an Alpine Fault rupture is about 50% (75% over 50
years at a constant rate) [@af82026alpinefault], with roads cut in many places and landslide and
river hazards lasting months to years [@orchiston2016af8scenario]. Treating that probability as
local, with harm comparable to a severity 4 event for the village, gives seismic a weight of
roughly 5 to 10; at 5 the West Coast is 3rd, at 10 it is 5th. The single severity number carries
two things that should be separate: the chance an event reaches a given village, and how badly it
hurts that village.

### 3. Legal barriers are averaged, not applied

Feasibility is a weighted arithmetic mean of thirteen criteria, so a density score of 2 costs
Tasmania about 0.9 points and can be offset by good healthcare or resupply. A village that cannot
legally be built is not a slightly worse village. The geometric mean was chosen so a region
"cannot win on one axis while failing the other"; the same logic belongs inside feasibility for
density, residency and land access. The density gate moves Tasmania from 2nd and 3rd to 23rd and
29th and leaves the West Coast first. A residency gate would treat Iceland and the Faroes
(residency 1) the same way, which is right for a group move.

### 4. The corridor criterion measures map coding, and the code contradicts its script

The rule claims "the same standard worldwide", but in Natural Earth's roads the South Island has
112 "Secondary Highway" segments and 1 "Major Highway", Tasmania 34 major and 9 secondary, Iceland
no major highway, and South America no secondary class at all [@naturalearth2022roads]. So South
Island regions and North Iceland score 10 beside state highways and the Ring Road, while the
Tasmanian regions score 0.8 and 3.4 and Finland and Portugal 0. `scripts/geo-cities.ts` says the
criterion "uses the nearer" class and writes `corridor_km`; `criterionScores` reads
`major_highway_km`. The fix does not change the top four, and South America would stay
miscoded, so a single consistent source (such as OpenStreetMap trunk roads) is the real remedy.

### 5. Gap-filling uses what are effectively US values

`fillGaps` fills a missing score with the median across regions "so a gap in the research neither
helps nor hurts a region". But 22 of 52 regions are in the US, so country-level medians sit on the
US value: rule of law is filled at 5.11 (7.44 across countries), political stability at 3.35 (6.48)
and nuclear-winter food at 0.03, the worst possible. North Iceland gets the US rule-of-law score
though Iceland's World Bank estimate (1.61) is close to New Zealand's (1.66) [@worldbank2026wgirl];
the Faroes get the US food score though their countries entry says their fish-based system is
closer to Iceland's, which has zero modelled starvation in every case [@xia2022si]. Filling from
comparable countries moves the Faroes from 21st to 15th and Iceland from 6th to 5th.

### 6. The nuclear-winter food rule measures the wrong quantity

The rule scores the percentage change in national production of four crops and marine fish (Xia et
al. 2022, Table S2, 150 Tg). New Zealand falls 60.9% and scores 3.9, yet has zero starvation deaths
in the same paper's Livestock case; Iceland falls 64.5% and also has zero; Algeria's figure at 47 Tg
is +312.5%, which shows the measure's noise [@xia2022si]. Scoring 10 x (1 - share starving) in the
Livestock case gives New Zealand, Australia, Iceland and Uruguay 10 and the US 0.2. (Corrected
2026-12-03: those are the paper's cases with trade cut off. With trade continuing, 2.0 million of
New Zealand's 4.4 million and 1.6 million of Uruguay's 3.4 million starve in the Livestock case,
which scores them 5.5 and 5.3 [@xia2022si]; see the Uruguay section.) That lifts the
New Zealand regions slightly and leaves the top three unchanged; the larger problem is applying
national figures to regions unlike their country's grain belt.

### 7. Smaller points

- **Population counts are uneven.** `pop_within_200km` sums Natural Earth places, which omit most
  small towns and mix city and metro figures (Hobart, Springfield above). Isolation carries 16.3
  points; a gridded population dataset would apply one standard everywhere.
- **The earthquake catalogue starts in 1900**, missing New Madrid's 1811-12 sequence and the Alpine
  Fault's 1717 rupture. Long-recurrence faults need a hazard model, not a count.
- **Land cost is computed three ways** (interquartile ranges of asking prices for the West Coast and
  the Ozarks, extremes of a few listings for Tasmania). Priced at its recorded transaction median
  (US$3,566 an acre rather than a midpoint of US$8,675), Southern Tasmania edges above the north
  west.
- **Overlapping threats are counted separately** (a large nuclear exchange and the nuclear winter
  it causes; three engineered-pandemic entries). Merging the nuclear pair changes nothing at the
  top, but duplicates inflate whatever criteria they share.
- **Missing hazards**: ice storms, tornadoes, extreme heat, dam failure and post-earthquake
  sediment.
- **The geometric mean is not the problem**; an arithmetic mean barely changes the order. The
  weights are what move it.

### What a defensible order looks like

Fix the corridor field, fill gaps from comparable countries, price Tasmania at transaction medians
and treat density as a gate, keeping everything else as shipped: the West Coast leads (6.55), then
the Ozarks (6.31), Hokkaido, North Iceland, Nelson-Tasman and the New England Tablelands. Add unknown
probabilities at 1% and the order becomes the Ozarks (6.62), the West Coast (6.55), Uruguay's
interior hills, the West Virginia highlands and Hokkaido. Uruguay (14th as shipped) is the region
the method buries most: no listed targets and an easy residency route (per its region files), zero
modelled starvation in the largest nuclear-winter case if trade is cut off (1.6 million of 3.4
million if it continues, a correction of 2026-12-03) [@xia2022si], and a low score mainly because
it is not an island. The site should present the ranking as bands with the assumptions that move
them, and show each region's rank under the variants above.

## Code and data issues found

1. **Corridor criterion reads the wrong field.** `model/src/sites.ts`, `criterionScores`,
   `corridor_distance` reads `major_highway_km`; `scripts/geo-cities.ts` says the criterion uses
   the nearer class and writes `corridor_km`, which `scripts/build-data.ts` never passes on.
   nz-west-coast scores 10 (296 km) where the stated method gives 0 (1 km); is-north 10 (1,212 km)
   where it gives 0.26 (3 km). The rule text in `model/src/scoring.ts` ("the same standard
   worldwide") is also wrong. Source: [@naturalearth2022roads].
2. **Gap-filling median dominated by one country.** `model/src/sites.ts`, `fillGaps`: fo-faroe
   `nuclear_winter_food` filled 0.03 (US value) where Iceland's would give 3.55; fo-faroe
   `political_stability` 3.35 where Denmark's 2025 estimate (0.79) gives 6.5; fo-faroe and is-north
   `rule_of_law` 5.11 where Denmark's WJP score (0.90, recorded in the countries file) gives 10 and
   Iceland's parity with New Zealand suggests about 8.4. Sources: [@worldbank2026wgi]
   [@worldbank2026wgirl] [@xia2022si].
3. **Te Tai o Poutini density reading.** `data/sites/south.json`, nz-west-coast `density_legal`
   (7): the note's "about 10 units plus 12 minor units as of right" on 40 ha conflicts with GRUZ-R3
   clause 3(i) (one unit per existing compliant site), the minor-unit siting rule and the 10 ha
   Highly Productive Land density. Hold the score at 5 or below until the council confirms. Source:
   [@ttpp2025ruralzonesdecision].
4. **City populations feeding isolation.** `data/derived/cities.json`, `pop_within_200km`: Hobart
   counted at 80,870 (254,930 in 2024) for both Tasmanian regions; Springfield at 210,939 (metro
   475,432) for us-mo-ozarks. Sources: [@naturalearth2022places] [@wikipedia2026hobart]
   [@wikipedia2026springfieldmetro].
5. **Tasmanian land cost midpoints.** `data/sites/south.json`, `land_cost`: au-tas-northwest
   5,700 to 17,300 (midpoint 11,500) and au-tas-south 2,350 to 15,000 (midpoint 8,675) are listing
   extremes; the same notes record 2026 H1 transaction medians of about 7,175 and 3,566 US dollars
   an acre, the better central values.
6. **One document, two keys.** `xia2022si` (threats-nuclear.json) and `xia2022supplement`
   (sites-naw.json) are the same supplementary PDF; one should be retired.

Found 2026-12-03, testing the Uruguay primary:

7. **No well yield in the capacity model.** `model/src/capacity.ts`, the water system: one well
   (`well_depth_m`) at any size, and `solar_pumps` counted as the busiest day over
   `pump_solar_kit_l_per_day`, with no input for what the well yields. For uy-sierras at 100 people
   the busiest day is 29.6 m3, 8.5 hours of pumping at the median permitted Lavalleja well (3.5
   m3/h) and 15 at the median declared one (2.0 m3/h). A regional well yield input with a low case,
   and wells counted as the busiest day over yield times pumping hours, would show it; the sentence
   in `research/village.md` that one well serves any size should follow. Source:
   [@dinagua2026pozosgs].
8. **The water criterion scores average rain, not a dry year.** `model/src/sites.ts`,
   `criterionScores`, `water`: the mean of the researched score and a linear score of mean annual
   rain from 300 to 1,200 mm, so uy-sierras (1,228 mm) gets 10 on that half. The nearest INIA
   stations had 548 and 770 mm from July 2022 to June 2023, which the same rule scores 2.8 and 5.2.
   A dry-year figure (the driest 12 months in 30 years, or a low percentile) would measure what a
   village lives through. Sources: [@inia2026lasbrujas] [@inia2026treintaytres].
9. **Uruguay's water note leaves out the hydrogeology.** `data/sites/south.json`, uy-sierras `water`
   (6): it cites the Santa Lucía headwaters, the drought and listings with wells of 10,000 L/h, but
   not the hydrogeological map's "acuíferos prácticamente ausentes" in the sierra units, OSE's 19
   percent, the Villa Serrana report or Dinagua's median permitted flow of 3.5 m3/h, all of which
   `research/village.md` already cites. On that evidence 4 fits better than 6 until a parcel's well
   is tested; alone it does not change the choice. Sources: [@dinamige1986cartahidrouy]
   [@ose2026aguasubterraneauy] [@idl2020villaserranauy] [@dinagua2026pozosgs].
10. **The legal floor sits on Uruguay's score, and Chile is scored differently.** `model/src/choose.ts`,
    `REACH_FLOORS.density_legal` (4) equals uy-sierras `density_legal` (4), while cl-los-lagos and
    cl-aysen `density_legal` (3) in `data/sites/south.json` rest on a comparable situation: rural
    land barred from residential use, with an approval route. Score both on one written rubric and
    show the choice at floors of 3, 4 and 5. The uy-sierras note should also record Ley 18.308 art.
    21-BIS (a PAI Complementario on rural land without the potentially transformable mark needs a
    declaration of departmental interest and the full procedure) and art. 38 (urban services at the
    developer's cost and at least 10 percent ceded). Source: [@impo2008ley18308uy].
11. **Nuclear-winter starvation is recorded for trade cut off only.** `data/sites/countries-south.json`,
    UY `nuclear_winter_food.starving_millions_150tg` holds the two cases with trade cut off (0.0 and
    0.0). The cases with trade continuing (1.6, 1.0 and 1.3 million of 3.4) belong beside them, and
    the same holds for NZ. Source: [@xia2022si].
12. **The housing co-operative's minimum is not set against the plan.** `data/entities.json`
    (housing co-operative, "At least ten members") and `data/derived/plan.json` (5 households at 10
    people): under Ley 18.407 arts. 119 and 127 a couple's shared title may count once, so the
    co-operative may need ten households. Nothing in the plan says when the village reaches ten
    member titles. Source: [@impo2008ley18407uy].

The transcribed values themselves check out: Xia et al. Table S2 gives New Zealand -60.9,
Australia +24.2, the United States -99.7 and Iceland -64.5 at 150 Tg, and the World Bank's 2025
political stability estimates are United States -0.30, New Zealand 1.18, Australia 0.78 and
Iceland 1.32 [@xia2022si] [@worldbank2026wgi]. The problems are in what those numbers are made to
mean.
