# Site selection: the red team

An independent attempt to break the site ranking. It assumes the ranking is wrong and looks for
where. It covers the three regions ranked first under the default weights (the West Coast of New
Zealand, Northwest Tasmania and Southern Tasmania), the best-placed United States region (the
Missouri Ozarks), and the method. Everything is as of 2026-11-30 unless dated otherwise.

How it was tested: the ranking in `data/derived/sites.json` was reproduced exactly from each
region's recorded facts with the model's own functions (`criterionScores`, `fillGaps`,
`threatWeights`, `rank`), then rerun with one assumption changed at a time. No repository data or
code was changed. Facts that carry weight were checked against primary sources; where a source
could not be opened, this document says so and names the region file it relies on instead.

**Read the numbers below as a record.** Every score, rank and weight in this document is the ranking
as the red team found it on 2026-11-30, before the changes it led to. Because of it, the method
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
Production SEPP, which there applies in Tenterfield Shire alone [@nswlegis2025sepppp]
[@nswlegis2026seppcurrent].

**2026-12-01, the primary.** With the method fixed, the rule put the Missouri Ozarks first, 26th of
52 on protection and first overall because practicality weighs as much as protection. A further
review, [The primary region](/research/sites/primary-review), asked whether that rule fits a village
meant to be as safe as practical. It recommends choosing by protection among the regions every
founding household can lawfully reach, which makes Uruguay's Lavalleja hills the primary, New
Zealand's West Coast the backup for households that qualify there, and the Ozarks the fallback if
Uruguay's law fails. It changed no ranking, weight or role: the choice is the owner's.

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
Livestock case gives New Zealand, Australia, Iceland and Uruguay 10 and the US 0.2. That lifts the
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
modelled starvation in the largest nuclear-winter case [@xia2022si], and a low score mainly because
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

The transcribed values themselves check out: Xia et al. Table S2 gives New Zealand -60.9,
Australia +24.2, the United States -99.7 and Iceland -64.5 at 150 Tg, and the World Bank's 2025
political stability estimates are United States -0.30, New Zealand 1.18, Australia 0.78 and
Iceland 1.32 [@xia2022si] [@worldbank2026wgi]. The problems are in what those numbers are made to
mean.
