# Natural hazards, climate and social breakdown

*Research track: natural hazards, climate to a 50-year horizon, and social and economic breakdown.
Compiled 2026-11-30. Every number cites a source in `research/sources/threats-natural.json`; the
matching threat entries are in `data/threats/natural-social.json`. Where we could not find or open
a figure, we say so rather than fill the gap.*

## In short

- **Most natural hazards here are parcel problems, not civilization problems.** Faults, volcanoes,
  floodplains, slide paths and fire-prone forest can be read off maps, and a parcel that respects
  them removes most of the risk to its own people. The exceptions are rare global events that dim
  the sun, and those are met with food stores and growing capacity, not geography.
- **The largest seismic numbers on the candidate list:**
  - New Zealand's Alpine Fault: a 75% chance of rupture before 2068, with about 82% of such
    ruptures at magnitude 8 or more [@rnz2021alpine].
  - Cascadia: a 10 to 15% chance of a magnitude 9 in 50 years [@usgs2025pnwprob], and 37 to 42%
    for its southern segment [@goldfinger2012cascadia].
  - Alaska: one magnitude 8 or larger every 13 years on average [@dggs2026quakes].
- **A Tambora-sized eruption (VEI 7) has about a 1 in 6 chance this century**
  [@cassidy2022volcanic; @birmingham2022volcano], or 4.5% in the next 25 years. That is the likeliest
  route to a global "year without a summer", and far likelier than a large asteroid impact.
- **Climate to 2075 reshapes the site list more than any other natural factor.**
  - Warming of 2 °C by 2041 to 2060 is more likely than not under middle emissions
    [@ipcc2021ar6spm].
  - Northern sites gain growing season, while fire, heat and heavy rain rise almost everywhere.
  - Places called "climate havens" have already been hit hard: the Pacific Northwest (2021),
    Vermont (2023) and western North Carolina (2024).
- **The AMOC is the one tipping element that changes the European shortlist.**
  - Published views run from "unlikely this century" [@baker2025amoc] to a central tipping date of
    2065 (95% interval 2037 to 2109) [@ditlevsen2025correction].
  - A collapse would make northwest Europe colder and drier, not warmer [@vanwesten2024amoc;
    @ritchie2020amocuk].
  - Iceland put it before its National Security Council in 2025 [@withers2025iceland].
- **Social risk has moved fastest.**
  - In March 2026 V-Dem stopped classing the United States as a liberal democracy, for the first
    time in over 50 years [@vdem2026dr].
  - The 2026 Global Peace Index recorded the largest fall in a political instability score since
    the index began [@iep2026gpi].
  - CFR's experts rate US political violence and unrest in 2026 as high likelihood and high impact
    [@stares2026cfr].
  - No credible numeric forecast of a US civil war exists, and we do not invent one.
- **Supply shocks are happening now.**
  - The Strait of Hormuz carried about 20% of world oil consumption in 2024 [@eia2025hormuz] and has
    been disrupted by war since late February 2026 [@ma2026fortune; @lloydslist2026hormuz].
  - Suez traffic in August 2026 was still 39% below its level before the Houthi attacks
    [@lloydslist2026redsea].
  - The FAO Food Price Index in October 2026 was 5.9% higher than a year earlier [@fao2026ffpi].
- **What a village of 10 to 100 can do is real but bounded.** It can choose its parcel well, store a
  year of food and essentials, grow most of its calories, make its own power and water, hold
  savings that depend on no single bank or currency, and be a good neighbour. It cannot change the
  climate, end a war or stop a national crisis. It can make sure its members are not the ones left
  hungry, cold or unhoused when one comes.

## How to read the numbers

**Likelihood** is the probability that the event happens at least once within a horizon starting in
2026. The horizon is 25 years unless stated.

- **Annual rates.** Where a source gives an annual rate *p*, we convert with 1 - (1 - p)^years and
  show the arithmetic in the data notes.
- **Fixed horizons.** Where a source states a probability for its own horizon, as Cascadia and the
  Alpine Fault do for 50 years, we keep it rather than rescale a time-dependent estimate.
- **Regional hazards.** For wildfire, flood and landslide, the chance of an event somewhere in a
  candidate region is close to certain. The chance that one harms a well-sited parcel is far lower,
  and no source we found quantifies it.

Severity, defensibility ("Defend") and location sensitivity ("Location") use the scales in
`data/SCHEMA.md`.

| # | Threat | Likelihood (horizon) | Severity | Defend | Location | Main site criteria |
|---|---|---|---|---|---|---|
| 1 | Great subduction earthquake and tsunami | 7 to 42% on the zone nearest a coastal candidate (50 y) | 3 | 2 | 3 | tsunami, seismic |
| 2 | Crustal or transform fault earthquake | 17 to 75% (50 y) | 2 | 2 | 2 | seismic, flood_landslide |
| 3 | Regional eruption and ashfall | 82 to 97% in Los Lagos and Andean Patagonia (25 y) | 2 | 2 | 3 | volcanic, water |
| 4 | Volcanic winter (VEI 7 or larger) | about 4.5% (25 y) | 3 | 2 | 2 | nuclear_winter_food, growing |
| 5 | Global-scale asteroid or comet impact | 0.0003 to 0.005% (25 y) | 4 | 1 | 1 | nuclear_winter_food |
| 6 | Floods, landslides and fjord waves | 93 to 99% somewhere in the region (25 y) | 2 | 2 | 3 | flood_landslide |
| 7 | Wildfire | 72 to 93% for a severe regional season (25 y) | 2 | 2 | 3 | wildfire |
| 8 | Extreme heat on the 2021 scale | 2.5 to 93% in the Pacific Northwest (25 y) | 2 | 2 | 2 | climate_2075 |
| 9 | Regional climate change by mid-century | 50 to 90% that 2 °C is reached in 2041 to 2060 | 3 | 2 | 3 | climate_2075, water, growing |
| 10 | AMOC collapse | no credible probability | 3 | 1 | 3 | climate_2075, growing |
| 11 | Multiple breadbasket failure | at least 12% for a severe shock (25 y) | 3 | 2 | 2 | growing, water |
| 12 | Supply chain and chokepoint shock | 82 to 99% (25 y) | 2 | 2 | 1 | resupply, island |
| 13 | Systemic banking crisis in a rich candidate country | 38 to 46% (25 y) | 2 | 2 | 1 | rule_of_law, property_rights |
| 14 | Civil unrest and political violence | 90 to 100% in the US (25 y) | 2 | 2 | 2 | city_distance, political_stability |
| 15 | State failure or civil conflict | no credible probability | 3 | 1 | 3 | political_stability, rule_of_law |
| 16 | Mass displacement and in-migration pressure | no credible probability | 2 | 1 | 2 | land_cost, community |

---

## 1. Great subduction earthquakes and tsunamis

**Mechanism.** Where one plate dives beneath another, centuries of strain release in a magnitude 8
to 9 rupture. The shaking lasts minutes, the coast drops, and the lifted sea floor sends a tsunami
ashore. An inland village on firm ground suffers mainly second-hand: roads, bridges, ports, power
and fuel are cut for weeks to months. A coastal one can be destroyed in minutes.

**Evidence.**
- **Cascadia.** This covers the Olympic Peninsula, southwest Oregon, northwest California and
  Vancouver Island.
  - USGS (September 2025) gives a 10 to 15% chance of a magnitude 9 in 50 years
    [@usgs2025pnwprob].
  - The turbidite record gives 37 to 42% for a southern-segment rupture and 7 to 12% for the full
    margin, with recurrence of about 500 to 530 years in the north and about 240 in the south
    [@goldfinger2012cascadia].
  - A Cascadia tsunami reaches Oregon's coast within 15 to 20 minutes, with waves up to 25 m
    [@dogami2026tsunami]. In Washington it can flood low ground more than a mile inland
    [@wadnr2026tsunami].
- **Alaska.**
  - The 1964 earthquake was magnitude 9.2 [@usgs2019largest].
  - Alaska averages one magnitude 8 or larger every 13 years [@dggs2026quakes]. That is an 86%
    chance in 25 years somewhere in the state, mostly far from the Kenai and Mat-Su candidates.
  - A magnitude 7.3 off Sand Point on 16 July 2025 was the region's fifth above magnitude 7 since
    2020 [@aec2025sandpoint].
- **Southern Chile.**
  - The 1960 Valdivia earthquake (magnitude 9.5), the largest ever recorded, struck the Los Lagos
    candidate region itself [@usgs2019largest].
  - Such giant ruptures recur on average several centuries apart [@cisternas2005chile].
  - We found no published probability for southern Chile.
- **Hokkaido.**
  - The Kuril Trench carries a 7 to 40% chance of a magnitude 8.8 or larger in 30 years
    [@ang2025kuril].
  - A magnitude 7.6 off Aomori on 8 December 2025 prompted Japan's first "subsequent earthquake
    advisory" for Hokkaido and Sanriku. It raised the chance of a larger quake from about 0.1% to
    1% per week [@wiki2026aomori].
  - Japan's official 30-year figure for the Nankai Trough, which would hit the industrial core
    rather than Hokkaido, went from "about 80%" in January 2025 [@jma2025nankai] to two figures
    side by side in September 2025: "60 to 90% or higher" and "20 to 50%" [@uchijo2025nankai].
- **New Zealand.**
  - Some studies give the Hikurangi zone a 26% chance of a magnitude 8 or larger under the lower
    North Island in 50 years [@rnz2025hikurangi].
  - The 2022 national hazard model raised the lower North Island's hazard 1.5 to 2.5 times
    [@rnz2022nshm].
  - No South Island candidate sits on this zone, but the Cook Strait link does.

**Horizon and severity.** It could happen any day; no one can forecast the timing. Severity 3:
national-scale disruption in the country hit.

**Warning signs.**
- Revised long-term probabilities.
- Advisories issued after foreshocks.
- At the moment itself: long, strong shaking near the coast, or the sea drawing back, means go to
  high ground at once.

**Defenses**, most effective first:
1. A parcel well above and inland of mapped inundation zones, on firm ground away from fill and
   steep slopes.
2. Light timber-frame, low-rise buildings with anchored foundations and strapped tanks.
3. Stores, water and power for two to three months alone.
4. First aid and search skills.
5. A plan that assumes the road is gone.

**Village.**
- **Can defend:** its people and buildings, through siting and construction.
- **Can soften:** the isolation.
- **Cannot touch:** the regional death toll, hospitals and supply lines.

**Criteria:** `tsunami`, `seismic`, `resupply`, `healthcare`.

## 2. Crustal and transform fault earthquakes

**Mechanism.** Shallow faults produce violent shaking near their trace. They also trigger landslides
that dam rivers and cut the few roads into mountain and fjord country, and in fjords they can set
off rockslide waves.

**Evidence.**
- **Alpine Fault.** This runs along the West Coast, near the Canterbury, Otago and Nelson-Tasman
  candidates.
  - Its rupture record now gives a 75% chance of a rupture before 2068, up from about 30%. About
    82% of such ruptures would be magnitude 8 or larger [@rnz2021alpine; @howarth2021alpine]. That
    makes roughly 62% for a magnitude 8 by 2068 (our arithmetic).
  - The fault produces a magnitude 8 "every 300 years or so" [@gns2021alpine].
- **Queen Charlotte-Fairweather.** This fault lies off the Lynn Canal candidate.
  - It slips about 50 mm a year. It produced a magnitude 8.1 in 1949 (Canada's largest recorded), a
    7.8 in 1958 and a 7.5 in 2013 [@usgs2020seak].
  - The 1958 rupture loosed the rockslide whose wave ran 1,720 feet up the walls of Lituya Bay, the
    highest runup ever documented [@aec2018lituya].
  - Three such quakes in 77 years gives about 63% in 25 years and 86% in 50 somewhere along the
    fault (our arithmetic). Any one site sees a fraction of that.
- **Puget Sound.** There is a 17% chance of a magnitude 6.5 or larger crustal quake in 50 years
  [@usgs2025pnwprob].

**Severity 2.**

**Warning signs.** Updated fault probabilities, swarms and slow slip, and new slope-movement
mapping.

**Defenses.**
- Set back from fault traces.
- Stay off slopes and valley floors that a quake-triggered slide could bury or dam.
- Use the same construction and stores as in section 1.

**Village.**
- **Can defend:** its parcel.
- **Can soften:** weeks without a road.
- **Cannot touch:** the region's dependence on a handful of roads.

**Criteria:** `seismic`, `flood_landslide`, `resupply`.

## 3. Regional eruptions and ashfall

**Mechanism.** An explosive eruption within a few hundred kilometres:
- drops ash that collapses roofs, fouls water, smothers grazing, wrecks engines and closes airports;
- sends lahars down valleys that drain the volcano.

**Evidence.**
- **Andes.**
  - The 2011 Puyehue-Cordón Caulle eruption (VEI 5) dropped ash on Villa La Angostura and
    Bariloche across the border. It closed their airports and led Argentina to declare an
    agricultural emergency covering 750,000 sheep [@wiki2026puyehue].
  - Calbuco (VEI 4), in the Los Lagos candidate region, erupted from 22 to 30 April 2015
    [@wiki2026calbuco].
  - Two significant events in 15 years gives an 82 to 97% chance of at least one ash event in 25
    years for the Los Lagos and El Bolsón candidates (our arithmetic).
- **Iceland.**
  - The Reykjanes peninsula has had nine eruptions since December 2023, the latest from 16 July to
    5 August 2025. Magma was still accumulating as of August 2026 [@wiki2026sundhnukur].
  - These are effusive eruptions in the southwest, far from Eyjafjörður. We did not quantify North
    Iceland's own volcanic systems.
- **New Zealand.**
  - Taupō last produced a VEI 8 about 25,500 years ago and a major eruption around 232 CE
    [@wiki2026taupo].
  - It is at alert level 0 [@geonet2026taupo], and the South Island candidates are far from it.

**Severity 2.**

**Warning signs.** Observatory alert levels, earthquake swarms, uplift and changes in gas
emissions.

**Defenses.**
- A site upwind of the arc and outside any valley that drains a volcano.
- Strong or steep roofs, and tools to clear them.
- Covered cisterns that divert the first flush of rain.
- Stored fodder, spare filters, masks and eye protection.

**Village.**
- **Can defend:** its people and buildings against a few centimetres of ash.
- **Can soften:** months of fouled pasture.
- **Cannot touch:** a lahar it has built in front of.

**Criteria:** `volcanic`, `water`, `growing`.

## 4. Volcanic winter: VEI 7 and larger

**Mechanism.** A very large eruption puts sulfur into the stratosphere. The aerosol that forms there
reflects sunlight for one to three years, bringing frost into the growing season and cutting
harvests across the mid-latitudes.

Tambora in 1815 was a VEI 7 [@birmingham2022volcano]:
- It cooled the globe 0.4 to 0.7 °C [@wiki2026yearwithoutsummer].
- Estimates of the deaths differ. One compilation gives 10,000 to 11,000 direct deaths plus 49,000
  to 90,000 from famine and disease [@wiki2026tambora]. A university summary gives about 100,000
  dead locally [@birmingham2022volcano].

**Likelihood.**
- **VEI 7.** Cassidy and Mani give a 1 in 6 chance this century and argue the world is unprepared
  [@cassidy2022volcanic]. That is 1 - (5/6)^0.25, about 4.5%, in 25 years, and 8.7% in 50.
- **VEI 8.** Super-eruptions have a return period of about 17,000 years (95% interval 5,200 to
  48,000) [@rougier2018eruptions]. That is about 0.15% in 25 years.
- **Yellowstone.** The USGS gives about 1 in 730,000 a year and warns this rests on only two
  intervals [@usgs2026supervolcano; @stelten2024yellowstone].

**Severity 3.** A VEI 8 would be a 4.

**Warning signs.**
- Unrest at the large caldera systems.
- After an eruption, the satellite measurement of its sulfur plume, which tells how much cooling to
  expect.

**Defenses.**
- A year or more of stored staples.
- Seed for short-season and cold-tolerant crops.
- Greenhouses and cold frames.
- Varied livestock.
- The skills to switch crops quickly.

Work on feeding everyone through catastrophes that "kill crops or obscure the sun" starts from the
same idea [@denkenberger2015feeding].

**Village.**
- **Can defend:** its members, given stores and a mild, ocean-buffered site.
- **Can soften:** price spikes and unrest.
- **Cannot touch:** the world's harvest.

**Criteria:** `nuclear_winter_food`, which the nuclear track scores and which is the best proxy for
sunlight loss; `growing`; `isolation`.

## 5. Asteroid and comet impact

**Mechanism.** The damage depends on size:
- **About 140 m:** devastates a region, by blast on land or by tsunami at sea.
- **About 1 km or more:** dims sunlight worldwide, which is a volcanic winter or worse.

**Evidence.**
- **How often.**
  - Average intervals are about 20,000 years for 140 m objects and about 520,000 years for 1 km
    objects [@nasem2019neo].
  - A 2025 reanalysis raises the 140 m rate to 9.1 × 10⁻⁵ a year, about once in 11,000 years
    [@nugent2025neo].
- **What has been found.**
  - As of December 2025 NASA counted 11,343 known asteroids of 140 m or larger, with about 14,000
    still unfound. For 1 km or larger it counted 873 found and about 50 left [@nasa2026neas].
  - The 2024 YR4 scare ended with Earth ruled out for 2032, and in March 2026 the Moon too
    [@nasa2026yr4].
- **What is coming.** Rubin Observatory released its first images on 23 June 2025
  [@rubin2025firstlook]. NEO Surveyor launches no earlier than September 2027
  [@nasa2026neosurveyor].

**Likelihood (our arithmetic).**
- 140 m anywhere on Earth: 0.12 to 0.23% in 25 years.
- 1 km or larger: about 0.005%.
- With about 95% of 1 km asteroids found and none on course, the residual risk from undiscovered
  ones is about 0.0003%. Long-period comets are outside this arithmetic.

**Severity 4** for the global case.

**Warning signs.** Survey alerts. Asteroids usually give years of notice: 2024 YR4 was flagged in
early 2025 for 2032 [@nasa2026yr4]. Comets would give much less.

**Village.**
- **Can soften:** the food crisis, with the same stores and covered growing as in section 4.
- **Location:** matters little.

**Criteria:** `nuclear_winter_food`, `tsunami`.

## 6. Floods, landslides and fjord waves

**Mechanism.**
- Saturated slopes fail.
- Rivers leave their floodplains.
- Glacier-dammed lakes burst.
- Unstable fjord walls fall into the water and send waves hundreds of metres up the far shore.
- The heaviest rains are getting heavier: extreme precipitation events in the US Northeast have
  increased by about 60% [@nca5ch21].

**Evidence from Southeast Alaska** (the Lynn Canal candidate).
- **Landslides.**
  - Sitka, August 2015: about 60 slides, one of which killed three [@usgs2019sitka].
  - Haines, 2 December 2020: the Beach Road slide killed two [@usgs2020haines].
  - Wrangell, 20 November 2023: five dead, and a twelve-year-old never found [@adn2023wrangell].
  - Ketchikan, 25 August 2024: one dead [@cbs2024ketchikan].
  - In total, at least a dozen people have been killed since August 2015
    [@bentley2026landslides].
- **Warnings.**
  - Sitka has a rainfall-based landslide warning dashboard [@sssc2026landslide].
  - Haines has mapping but, as far as we found, no warning system [@dggs2026haines].
- **Fjord waves.**
  - On 10 August 2025, a landslide of more than 64 million m³ into Tracy Arm sent water 481 m up
    the opposite wall; no one was hurt [@shugar2026tracyarm; @usgs2026tracyarm].
  - Barry Arm holds about 500 million m³ of slowly moving slope [@dggs2026barryarm].
- **Glacial outburst floods.** Juneau's Mendenhall River set records three years running: 14.97 ft
  in 2023, 15.99 ft in 2024 and 16.65 ft in 2025 [@jacobs2025mendenhall]. The 2024 flood damaged
  more than 100 homes [@maguire2024juneau].

**Evidence elsewhere.**
- **Vermont.**
  - July 2023: up to 9.20 inches of rain in 48 hours, and the Winooski at Montpelier crested second
    only to 1927 [@nws2023vermont].
  - July 2024: up to 7.1 inches again, with nearly 700 damage reports [@nws2024vermont].
- **Western North Carolina.** Helene in September 2024 dropped up to 30.78 inches and killed at
  least 250 people in the US [@nhc2026helene], 107 of them in North Carolina
  [@ncdhhs2025helene].
- **Nelson-Tasman.** States of emergency ran from late June to mid July 2025 in what was described
  as a one-in-100-year flood [@brunton2025nelson].
- **British Columbia.** The November 2021 floods were the costliest insured disaster in the
  province's history [@wiki2026pnwfloods2021].
- **Switzerland.** A glacier collapse buried about 90% of the village of Blatten on 28 May 2025,
  nine days after it was evacuated [@wiki2026blatten].
- **Southern Brazil.** The Rio Grande do Sul floods of 2024 killed 181 [@ocha2024brazil].
- **Austria.** Storm Boris killed five in Lower Austria in 2024 [@wiki2026boris].

**What siting can and cannot do.**
- Almost a third of US flood insurance claims come from outside mapped high-risk zones
  [@fema2026floodsmart], so the map is a floor, not a guarantee.
- Slide runout reaches flat ground well below the slope, and USGS advises a geologist with
  landslide experience [@usgs2026landslideprep].

**Severity 2.**

**Warning signs.**
- Rainfall above local thresholds.
- Cracks and tilting trees upslope.
- Rising glacial lakes.
- Agency alert levels.

**Defenses.**
- Build above the highest recorded and modelled flood, with margin.
- Stay away from steep slopes, debris fans, runout paths and fjord-wave runup zones.
- Get a geotechnical review.
- Provide good drainage.
- Keep two access routes.
- Set rain-threshold rules for leaving low ground.

**Village.**
- **Can defend:** its parcel.
- **Can soften:** cut roads.
- **Cannot touch:** the rain.

**Criteria:** `flood_landslide`, `resupply`, `water`.

## 7. Wildfire

**Mechanism.** Heat and drought dry fuels until fires outrun suppression. Homes are lost mostly to
embers and to neighbouring buildings burning, and smoke spreads across whole regions for weeks.

**Evidence.**
- **The trend.**
  - UNEP projects extreme fires up by as much as 14% by 2030, 30% by 2050 and 50% by 2100, with
    "elevated risk even for the Arctic" [@unep2022wildfire].
  - Climate change roughly doubled forest fire area in the western US between 1984 and 2015, adding
    about 4.2 million hectares [@abatzoglou2016wildfire].
  - Fire is likely increasing in the Pacific Northwest [@halofsky2020pnw].
- **Canada.**
  - The 2023 season burned about 15 million hectares [@jain2024canada]; other tallies say 18.5
    million [@wiki2026canada2023].
  - The 2025 season, about 8.8 million hectares, was more than double the ten-year average
    [@wells2025canada].
  - Under high emissions, Canada burns 10.2 to 11.7 million hectares a year by the 2090s. Holding
    warming below 2 °C keeps it near 2004 to 2014 norms [@curasi2024canada].
- **Elsewhere.**
  - Chile's February 2024 fire around Viña del Mar killed 138 [@latercera2025valparaiso].
  - The Los Angeles fires of January 2025 killed 31 and destroyed 16,264 structures
    [@calfire2025eaton; @calfire2025palisades].
  - In 2025 the EU burned over a million hectares, the most in two decades, about 278,000 of them in
    Portugal [@wiki2026eufires2025].

**Likelihood (our arithmetic).** Fire-prone candidates include the inland Northwest, the northern
Rockies, interior British Columbia, Chile, Portugal and Tasmania. For these, one severe regional
season every 10 to 20 years gives 72 to 93% in 25 years, and the rate is rising.

**What protects a house.**
- Defensible space works out to about 5 to 20 m, and more than 30 m adds nothing
  [@syphard2014defensible].
- In the 2018 Camp Fire, only 11.5% of homes built before 1997 survived. Distance from burning
  neighbours mattered, and so did clearing the first 1.5 m around the house [@knapp2021campfire].
- A new home built to wildfire code costs about the same as a standard one [@pohl2018codes].
- No single measure is enough on its own [@ibhs2026wildfire].
- For a clustered village there is a real design tension: compactness saves walking and heat, while
  spacing saves the village in a fire.

**Severity 2.**

**Warning signs.**
- Drought indices.
- Low snowpack.
- Fire-weather forecasts.
- Recent burn scars nearby.

**Defenses.**
- A site with low fire history and pasture or water to windward.
- Non-combustible roofs and vents.
- A clear 0 to 1.5 m zone around each building, and defensible space to 30 m.
- Space between buildings.
- Gravity-fed water storage.
- Clean-air rooms for smoke.
- Two ways out.

**Village.**
- **Can defend:** its buildings and people.
- **Can soften:** smoke and lost forest.
- **Cannot touch:** the regional fire regime.

**Criteria:** `wildfire`, `climate_2075`, `resupply`.

## 8. Extreme heat

**Mechanism.** Days of heat far outside local experience kill mainly older and isolated people,
indoors. Places that never needed cooling are the least ready.

**Evidence.**
- **The 2021 Pacific Northwest heat dome.**
  - Lytton, British Columbia reached 49.6 °C on 29 June 2021. The event was "virtually impossible"
    without climate change, which made it at least 150 times likelier. It is about a 1-in-1,000-year
    event today, and would recur roughly every 5 to 10 years at 2 °C of warming
    [@philip2022heatdome].
  - British Columbia counted 619 heat deaths, 98% of them indoors [@bccoroners2022heat]. Oregon
    counted at least 116 and Washington at least 112 [@wiki2026heatwave2021].
- **Europe, summer 2022:** about 61,672 heat deaths (95% interval 37,643 to 86,807)
  [@ballester2023heat].
- **US Northeast:** dangerous heat-index days are projected to triple by mid-century
  [@nca5ch21].

**Likelihood (our arithmetic).** For a recurrence in the Pacific Northwest:
- 2.5% in 25 years at today's rate.
- 93% at the 2 °C rate.
- About 70% if the rate climbs steadily from one to the other.

**Severity 2.**

**Defenses.**
- Shade, thermal mass, night ventilation and a cool room.
- Water.
- A rule that nobody spends a heat wave alone.
- Outdoor work at dawn.
- Shade and irrigation for crops.

**Village.**
- **Can defend:** its people, since heat deaths are among the most preventable.
- **Can soften:** crop losses.

**Criteria:** `climate_2075`, `water`.

## 9. Regional climate change by mid-century

**Global frame.** Warming above 1850-1900 from IPCC AR6: best estimate, with the very likely range
in brackets [@ipcc2021ar6spm].

| Scenario | 2021-2040 | 2041-2060 | 2081-2100 |
|---|---|---|---|
| SSP1-2.6 (strong mitigation) | 1.5 (1.2 to 1.8) °C | 1.7 (1.3 to 2.2) °C | 1.8 (1.3 to 2.4) °C |
| SSP2-4.5 (middle) | 1.5 (1.2 to 1.8) °C | 2.0 (1.6 to 2.5) °C | 2.7 (2.1 to 3.5) °C |
| SSP3-7.0 (high) | 1.5 (1.2 to 1.8) °C | 2.1 (1.7 to 2.6) °C | 3.6 (2.8 to 4.6) °C |
| SSP5-8.5 (very high) | 1.6 (1.3 to 1.9) °C | 2.4 (1.9 to 3.0) °C | 4.4 (3.3 to 5.7) °C |

**Crossing 2 °C.** Crossing 2 °C in 2041 to 2060 is "very likely" under SSP5-8.5, "likely" under
SSP3-7.0 and "more likely than not" under SSP2-4.5 [@ipcc2021ar6spm]. That is the 50 to 90% range in
the data. It is unlikely under SSP1-2.6.

**Observed warming.** The two main records differ slightly:
- WMO: 2024 at 1.55 ± 0.13 °C [@wmo2025decadal]; 2025 at about 1.43 °C, second or third warmest
  [@wmo2026sogc].
- Copernicus: 2024 at 1.60 °C; 2025 at 1.47 °C, third warmest [@copernicus2026gch].

**Near term.** WMO gives a 91% chance that at least one year from 2026 to 2030 exceeds 1.5 °C, and
less than 1% that any year exceeds 2 °C [@wmo2026decadal].

**The candidates.**
- **Alaska** has warmed 2.4 to 6.2 °F since 1971. It is projected to add 8.1 °F (SSP2-4.5) to
  14.2 °F (SSP5-8.5) by 2081-2100, with a longer growing season [@nca5ch29].
- **US Northwest** has warmed almost 2 °F since 1900. It adds 4.7 °F to 10.0 °F by the 2080s,
  depending on the scenario [@nca5ch27].
- **US Northeast** has seen the country's largest rise in extreme rain (about 60%), and is projected
  to have triple the dangerous heat days by mid-century [@nca5ch21].
- **Central Chile** has had rainfall deficits of 25 to 45% since 2010, with river flows and
  reservoirs down by as much as 90% [@garreaud2017megadrought]. The megadrought sits north of the
  Los Lagos and Aysén candidates. Whether it moves south is a question for site scoring.
- **High latitudes gain season.**
  - By 2099, about 76% (55 to 89%) of the boreal region may be warm enough for crops, against 32%
    now. By 2055 the warm-enough share rises from 8% to 41% in Sweden and from 51% to 83% in
    Finland [@king2018northward].
  - New farming frontiers could exceed 30% of today's farmland, including 4.2 million km² in Canada
    under high emissions, at real environmental cost [@hannah2020frontiers].

**"Climate havens".** Maps showing the most habitable climate moving north
[@shaw2020climatemaps] have substance: water-rich northern regions do gain relative to the hot,
dry South. But no place escapes:
- The Pacific Northwest had its heat dome.
- Vermont flooded twice. Lamoille County, rated the safest county in the US on those maps, flooded
  in 2023; "just being more sheltered from certain dangers does not make you a haven"
  [@yoder2023havens].
- Helene struck the mountains of North Carolina.
- Duluth, promoted as a Great Lakes haven, has had damaging floods of its own [@house2021duluth].

Havens are relative: the Northeast trades fire and drought for heavier rain and more humid heat
[@nca5ch21].

**Severity 3.**

**Warning signs.** Each decade's observed trend at the nearest long-record station, compared with the
projections.

**Defenses.**
- A site with surplus water, moderate summers and low fire exposure.
- Buildings and crops designed for 2075, not 2000.
- Diverse seed.
- Covered growing.

**Village.**
- **Can defend:** itself, by choosing well and adapting early.
- **Cannot touch:** the global trajectory.

**Criteria:** `climate_2075`, `water`, `growing`, `wildfire`, `flood_landslide`.

## 10. AMOC weakening or collapse

**Mechanism.** The Atlantic overturning circulation carries warm water north and is a large part of
why northwest Europe is mild for its latitude. Freshening and warming of the North Atlantic could
tip it into a much weaker state that persists for centuries. Northwest Europe would then grow colder
and drier even as the world warms.

**The spread of evidence.**

| Direction | Finding |
|---|---|
| Higher risk | A statistical early warning put collapse "around mid-century" [@ditlevsen2023amoc]. A 2025 correction moved the central estimate to 2065, with a 95% interval of 2037 to 2109 [@ditlevsen2025correction]. |
| Higher risk | A physics-based indicator shows the AMOC "on route to tipping" [@vanwesten2024amoc]. |
| Higher risk | In CMIP6 runs extended past 2100, the northern AMOC shuts down by 2300 in 67% of runs under SSP5-8.5, 30% under SSP2-4.5 and 21% under SSP1-2.6. Each shutdown follows a collapse of deep mixing around mid-century [@drijfhout2025amoc]. |
| Higher risk | Random variability alone can tip it even under mitigation, and delay raises the odds [@oh2025amoc]. |
| Higher risk | The Global Tipping Points Report 2025 places its tipping point "likely" around 2 °C and says it cannot be ruled out at current warming [@lenton2025gtpr]. |
| Higher risk | Climate scientists told the Nordic Council of Ministers in October 2024 that tipping is "a serious possibility already in the next few decades" [@amocletter2024]. |
| Lower risk | IPCC AR6: very likely to weaken, with medium confidence of no abrupt collapse before 2100 [@ipcc2021ar6spm]. |
| Lower risk | 34 models stay resilient even under extreme forcing, making collapse "unlikely this century" [@baker2025amoc]. |
| Lower risk | No decline at 26.5°N between 1963 and 2017 [@terhaar2025amoc]. |

No source supports a probability for collapse by 2051 or 2076, so the data entry leaves it null. A
fair reading: unlikely but not remote within 50 years, highly uncertain, and now in the range that
governments plan for.

**What it means for the European candidates.**
- **Cold.** In one collapse simulation, February temperatures in Bergen fall about 3.5 °C per
  decade, and several European cities cool 5 to 15 °C [@vanwesten2024amoc].
- **Cold extremes, even with global warming.** A 2025 study finds harsher cold extremes in
  northwest Europe after a collapse even under intermediate warming [@vanwesten2025europe].
  Reported once-in-ten-year lows are about -19 °C in London, -30 °C in Edinburgh and -48 °C in
  Oslo. The author calls the forcing used to trigger the collapse unrealistic, so treat these as
  illustrations, not forecasts [@keating2025carbonbrief].
- **Farming.** Great Britain's arable land would fall from 32% to 7% of land area, more from drying
  than from cooling [@ritchie2020amocuk]. The 2024 letter warns of a threat to "the viability of
  agriculture in northwestern Europe" [@amocletter2024]. We found no comparable study for Ireland,
  Norway or the other Nordic countries.
- **Iceland.** Its climate minister called a collapse "a direct threat to our national resilience
  and security" [@withers2025iceland]. In October 2026 the country held a national exercise on it
  [@phelan2026iceland].

**Who is exposed.** The Norway, Iceland, Faroes, Scotland and Ireland candidates sit in the cooling
zone, and for them the season gains in section 9 could reverse. Sweden and Finland are probably
less affected; we found no figures.

**Severity 3** (continental).

**Warning signs.**
- Collapse of winter deep mixing in the Labrador and Irminger seas.
- Monitoring-array trends.
- A run of cold winters in northwest Europe while the globe warms.

**Defenses.**
- Mainly, a site outside the zone, or a plan that can move.
- In place: greenhouses, cold-hardy crops and stock, superinsulation and stored grain.

**Village.**
- **Can soften:** the colder seasons.
- **Location:** this is the main defense.

**Criteria:** `climate_2075`, `growing`.

## 11. Multiple breadbasket failure

**Mechanism.** Drought or heat strikes several major grain regions in one year. Stocks fall,
exporters ban sales, and prices spike for every buyer.

**Evidence.**
- **The joint risk is rising.** From 1967-1990 to 1991-2012, the joint climate risk to wheat rose
  16.8%, to maize 9.9% and to soybean 6.5%, while for rice it fell 17% [@gaupp2020breadbasket].
- **Models understate it.** Some jet-stream patterns make simultaneous low yields 1.6 times likelier,
  and models mostly underestimate the losses [@kornhuber2023yields].
- **An insurance benchmark.** An insurance stress scenario has maize falling 10%, soybean 11%, and
  wheat and rice 7% each, with prices up to quadrupling. Its authors call it "well within" the
  1-in-200-year benchmark insurers must withstand [@lloyds2015foodshock]. Even at exactly 1 in 200 a
  year, that is 12% in 25 years, so 12% is a floor. Climate change pushes the true figure higher by
  an amount nobody has pinned down.
- **Milder spikes are common.**
  - The FAO Food Price Index peaked at 132.7 in June 2008, 137.7 in February 2011 and 160.2 in March
    2022 [@fao2026ffpi].
  - Export bans amplify the spikes. By the end of April 2008, 19 countries had restricted exports,
    covering 15.3% of traded calories; in 2022, 23 countries covered about 17%
    [@glauber2023restrictions].
  - India's and Vietnam's rice bans drove the 2008 overshoot [@headey2010trade].

**Severity 3.**

**Warning signs.**
- Drought in two or more breadbaskets at once.
- Falling stocks.
- New export bans.

**Defenses.**
- Grow staples locally, not just vegetables.
- Keep a year of rotated stores.
- Save seed.
- Choose a host country that grows more food than it eats.

**Village.**
- **Can defend:** its members.
- **Can soften:** price shocks.
- **Cannot touch:** hunger elsewhere.

**Criteria:** `growing`, `water`, `nuclear_winter_food`.

## 12. Supply chain, chokepoint and input shocks

**Mechanism.** Supply runs through a few straits, fabs and factories on thin inventories. Disruption
at one point empties particular shelves thousands of kilometres away. A small farm feels it first in
diesel, fertilizer, parts, medicines and electronics.

**Evidence. This is happening in 2026.**
- **Hormuz.**
  - In 2024 it carried about 20 million barrels a day, about 20% of world petroleum consumption, and
    about a fifth of LNG trade. Pipelines can bypass only about 2.6 million barrels a day
    [@eia2025hormuz; @iea2026hormuz].
  - When war between the US, Israel and Iran broke out in late February 2026, Brent rose 10% and
    hundreds of tankers anchored [@ma2026fortune].
  - After fighting resumed in July, tracked transits fell from about 130 a day to five
    [@power2026hormuz]. Brent topped $107 in September [@siddiqui2026hormuz].
  - October was the busiest month since the war began, with 550 transits
    [@lloydslist2026hormuz]. That is about 18 a day, roughly a seventh of the pre-war rate (our
    arithmetic).
- **Red Sea.**
  - Houthi attacks halved Suez trade volume in early 2024 [@imf2024redsea].
  - In August 2026 Suez transits were still 39% below their pre-crisis level
    [@lloydslist2026redsea].
- **Taiwan.**
  - Taiwan makes over 70% of the most advanced chips [@sia2024resilience].
  - Bloomberg Economics puts a US-China war over Taiwan at about $10.6 trillion, 9.6% of world GDP,
    in its first year, and a blockade at 5.3% [@welch2026taiwan]. Its 2024 version gave about $10
    trillion and 5% [@welch2024taiwan].
- **Black Sea.** In 2021 Russia and Ukraine supplied a quarter of world wheat exports between them,
  and close to 72% of sunflower oil exports [@fao2022ukraine].
- **Inventories.**
  - UK food supply runs on a "prevailing 'Just in Time' (JIT) model and low stock approach"
    [@defra2024foodsecurity].
  - A US study finds store stocks have thinned over 50 years. It warns that without resupply within
    about 48 hours, the risk of unrest rises [@palin2017groceries].
  - We found no credible source for the claim that cities hold "three days of food", so we do not
    use it.
  - The Ever Given's 2021 grounding held up about $9.6 billion of trade a day
    [@aljazeera2021evergiven].
- **Fertilizer.**
  - Synthetic nitrogen fed an estimated 48% of humanity in 2008 [@ritchie2017fertilizer;
    @erisman2008ammonia].
  - Russia and Belarus supply two-fifths of potash exports. Fertilizer prices rose nearly 30% in
    early 2022, after 80% in 2021 [@baffes2022fertilizer].

**Likelihood (our arithmetic).** There have been at least five major disruptions since 2020. Even at
one every 15 years, the chance in 25 years is 82%.

**Severity 2.** A Taiwan war would be a 3.

**Warning signs.**
- Transit counts and war-risk insurance premiums at the chokepoints.
- Export bans.
- Diesel and fertilizer prices.

**Defenses.**
- Rotating stores of fuel, lubricants, medicines, filters, bearings, seed and salt.
- Spare parts, and machines simple enough to fix.
- Legumes, manure and compost instead of bought urea.
- Local hydro and solar.
- Repair skills.

**Village.**
- **Can defend:** its essentials for a year or more.
- **Can soften:** inflation.
- **Cannot touch:** world trade.

**Criteria:** `resupply`, `island`, `hydro`, `growing`.

## 13. Banking, currency and sovereign debt crises

**Mechanism.** A crisis can take several forms:
- Banks freeze deposits.
- A currency loses much of its value.
- A government cannot roll over its debt.

When that happens, savings and prices move faster than wages.

**Evidence.**
- **Base rates.**
  - From 1970 to 2017 there were 151 systemic banking crises, 236 currency crises and 74 sovereign
    debt crises worldwide. Those in high-income countries lasted longer and cost more output
    [@laeven2018crises].
  - Banking crises are about as frequent in rich countries as in poorer ones
    [@reinhart2008menace].
  - Every rich candidate country we checked has had at least one. The database dates systemic
    banking crises to the United States (1988, borderline; 2007), the United Kingdom (2007), Sweden
    (1991; 2008, borderline), Norway and Finland (1991), Japan (1997), and Iceland, Ireland, Austria,
    Portugal and Switzerland (2008, Switzerland borderline). For the Latin American candidates it
    lists Argentina four times, and Brazil, Chile and Uruguay twice each [@laeven2018crises]. The
    paper says "most countries have experienced at least one" since 1970.
  - Crises arrive together: seven of those eleven rich countries were hit in the one wave of
    2007-2008.
- **Iceland, 2008.**
  - Its three largest banks collapsed "in the span of a week".
  - The krona fell more than 70% offshore and the stock market more than 80%.
  - External debt had reached 551% of GDP [@imf2008iceland].
- **Argentina.**
  - December 2001 brought the deposit freeze, the corralito. Output fell 11% in 2002 and
    unemployment passed 20% [@imfieo2004argentina].
  - Monthly inflation peaked at 25.5% in December 2023 and annual inflation at 289.4% in April 2024.
    It was still 33.1% a year in October 2026 [@indec2026ipc].
  - Argentines received about $91 billion in crypto in the year to mid-2024, but stablecoins carried
    61.8% of the volume [@chainalysis2024latam]. Under inflation, people reached first for a digital
    dollar rather than bitcoin, which is a useful corrective for this project.
- **United States.**
  - CBO's February 2026 projections take federal debt held by the public from 99% of GDP in 2025 to
    175% in 2056, with net interest reaching 6.9% of GDP, or 37% of revenues [@crfb2026cbo].
  - Moody's removed the last AAA rating in May 2025 [@pbs2025moodys].
  - The IMF warns that high debt and short-term issuance "heighten rollover risks in core sovereign
    bond markets" [@imf2026gfsr].

**Likelihood (our arithmetic).** The eleven rich candidates above had 10 clear systemic banking
crises in 1970 to 2017, or 13 counting borderline cases. Over 528 country-years (11 countries, 48
years), that is 1.9 to 2.5% a year, so 38 to 46% for a given country within 25 years. The four
Latin American candidates had 10 crises in 192 country-years: 5.2% a year, or about 74% in 25
years. Canada, Australia, New Zealand and Denmark were not checked. Currency and debt crises
would add to these figures.

**Severity 2.** Argentina in 2002 came close to a 3.

**Warning signs.**
- Interest taking a rising share of revenue.
- Weak bond auctions.
- Bank runs.
- Capital controls.
- Inflation above wage growth.

**Defenses.**
- No debt on the land.
- Real assets: land, tools, stores and skills.
- Savings split across currencies, self-custodied bitcoin and goods.
- A members' exchange.
- An economy that earns outside while needing little from it.

**Village.**
- **Can defend:** its members' livelihoods.
- **Can soften:** lost outside savings.
- **Cannot touch:** the national economy.

**Criteria:** `property_rights`, `rule_of_law`, `tax`, `political_stability`.

## 14. Civil unrest and political violence

**Mechanism.** Polarization, contested elections or economic shocks lead to riots, targeted killings
and troops on the streets. The harm falls mostly on cities and on politically visible people. Rural
areas feel it through supply disruption, friction between neighbours and, occasionally, armed
groups.

**The United States, as of late 2026.**
- **Attitudes.**
  - In May 2025, 21.4% agreed that force is justified to remove President Trump, and 12.3% that he
    is justified in using the military against protests [@pape2025cpost].
  - The share agreeing that "true American patriots may have to resort to violence" was 20% in late
    2025, roughly stable since 2021 [@prri2026violence], and 17% in October 2025
    [@prri2025avs].
  - Another poll found three in ten saying violence may be needed, up 11 points since April 2024
    [@montanaro2025npr].
  - Still, 72% say political violence is never justified [@montgomery2025yougov].
  - Two-thirds worry about violence in their own community because of political beliefs
    [@lange2025reuters].
- **Events in 2025.**
  - Minnesota legislators were shot on 14 June [@wiki2026mnshootings].
  - Charlie Kirk was killed on 10 September [@wiki2026kirk].
  - Guard and federal forces were deployed to Los Angeles, Washington, Memphis, Portland, Chicago
    and New Orleans [@wiki2026deployments].
- **Experts.**
  - After the Kirk killing, the share of political scientists saying the US fully or mostly prevents
    political violence fell from 52% to 29% [@blw2025violence].
  - Their overall democracy rating has since risen from 53 to 61, "a partial democratic rebound"
    [@blw2026rebound; @blw2026midterms].
  - CFR's experts moved US unrest from moderate likelihood for 2025 [@stares2025cfr] to high
    likelihood and high impact for 2026 [@stares2026cfr].
- **Indices.**
  - The Global Peace Index 2026 ranks the US 134th of 163 and finds political violence at "its
    highest level since the 1970s" [@iep2026gpi].
  - ACLED's index for December 2024 no longer rated the US as "turbulent" [@acled2024index]. The
    measures move, and most daily life is untouched.

**Elsewhere.** Iceland, New Zealand, Switzerland, Ireland, Austria, Portugal, Finland and Japan hold
the top ten places in the 2026 Global Peace Index [@iep2026gpi]. See the table in section 15.

**Likelihood.** For the US, 90 to 100% in 25 years, because serious episodes are already happening.
Far lower for the top-ranked candidates, but we found no numeric forecast for them.

**Severity 2.**

**Warning signs.**
- Contested results.
- Troops used against protest.
- Political killings.
- Militia activity in the county.
- Local officials taking sides.

**Defenses.**
- Distance from cities and corridors.
- A low profile.
- Strict non-partisanship.
- Deep ties with neighbours and local services.
- Lawful community vigilance.

**Village.**
- **Can defend:** its members, in a rural setting.
- **Can soften:** supply disruption.
- **Cannot touch:** national politics.

**Criteria:** `city_distance`, `corridor_distance`, `political_stability`, `rule_of_law`,
`community`.

## 15. State failure and civil conflict

**Mechanism.** Institutions lose the capacity or legitimacy to keep order. Courts, elections,
police and services stop working evenly, and organised armed conflict or long emergency rule
follows.

**What the research says.**
- Coherent democracies and hard autocracies have few civil wars; intermediate regimes have the most
  [@hegre2001civilpeace].
- A US government-commissioned model found regime type "the most powerful predictor of instability
  onsets", with over 80% accuracy two years ahead [@goldstone2010instability].
- Insurgency also needs poverty, instability, rough terrain and large populations
  [@fearon2003insurgency].

**The US has moved toward the middle.**
- V-Dem reclassified it from liberal to electoral democracy. Its liberal democracy index fell from
  0.75 in 2024 to 0.57 in 2025, "the largest drops in United States history going back to 1789"
  [@vdem2026v16], and its world rank from 20th to 51st [@vdem2026dr].
- The EIU scored the US 7.65 for 2025, its lowest since 2006. Pew reports that the Polity project
  places it "at the cusp of autocracy" [@schulman2026pew].
- The World Bank's political stability estimate fell from -0.11 to -0.30 [@worldbank2026wgi].

**What no one can tell you.** We found no credible numeric forecast of civil war or state failure
for any candidate. We could not open the prediction-market questions, so we do not quote them. The
base rate for a rich, established democracy is very low [@hegre2001civilpeace]; the indicators say
it fits the US less well than it did a decade ago. The data entry is null.

**The candidate countries, latest values as of 2026-11.** Lower is better for the Fragile States
Index (FSI) and the Global Peace Index (GPI); higher is better for the World Bank's political
stability estimate (WGI).

| Country | FSI 2024 score (rank of 179) | GPI 2026 score (rank of 163) | WGI 2025 (2024) |
|---|---|---|---|
| Iceland | 15.2 (177) | 1.161 (1) | 1.32 (1.21) |
| New Zealand | 15.9 (175) | 1.343 (2) | 1.18 (1.25) |
| Switzerland | 16.2 (174) | 1.363 (3) | 1.12 (1.01) |
| Ireland | 18.6 (172) | 1.371 (5) | 0.75 (0.76) |
| Austria | 23.1 (167) | 1.421 (6) | 0.53 (0.59) |
| Portugal | 25.9 (164) | 1.427 (7) | 0.70 (0.65) |
| Finland | 14.3 (178) | 1.478 (9) | 0.96 (0.87) |
| Japan | 30.2 (160) | 1.489 (10) | 1.26 (1.25) |
| Denmark (no separate Faroes data) | 15.9 (175) | 1.504 (11) | 0.79 (0.81) |
| Canada | 18.6 (172) | 1.525 (14) | 0.81 (0.64) |
| Australia | 19.6 (169) | 1.602 (20) | 0.78 (0.88) |
| Norway | 12.7 (179) | 1.688 (33) | 1.08 (0.96) |
| United Kingdom | 40.8 (148) | 1.730 (39) | 0.29 (0.37) |
| Sweden | 20.6 (168) | 1.732 (40) | 0.85 (0.66) |
| Uruguay | 33.7 (157) | 1.754 (43) | 1.30 (1.31) |
| Chile | 41.1 (146) | 1.826 (52) | 0.17 (0.28) |
| Argentina | 44.2 (142) | 1.922 (72) | 0.16 (0.01) |
| Brazil | 70.3 (78) | 2.333 (124) | -0.38 (-0.39) |
| United States | 44.5 (141) | 2.535 (134) | -0.30 (-0.11) |

Sources: [@fsi2025report; @iep2026gpi; @worldbank2026wgi]. The Fund for Peace had published no 2025
edition when we checked.

**Severity 3** for the country concerned.

**Warning signs.**
- Courts defied.
- Elections not accepted.
- The military policing at home.
- Armed groups holding territory.
- Services failing.
- Capital fleeing.

**Defenses.**
- Choose the country; this decision matters most.
- Hold residency or citizenship in a second stable country.
- Keep skills and savings portable.
- Stay small and self-reliant enough to interest no one.

**Village.**
- **Can soften:** the effects.
- **Cannot defend:** itself from inside a failing state. Country choice is the defense.

**Criteria:** `political_stability`, `rule_of_law`, `residency`, `property_rights`, `isolation`.

## 16. Mass displacement and migration pressure on rural areas

**Mechanism.** Conflict, disasters and slow climate change move people. Most move within their own
country, toward places that look safer and have room. There, prices rise, services stretch, and
newcomers and locals can grate on each other. A refuge village is both a destination and a
newcomer.

**Evidence.**
- **Worldwide.**
  - More than 82.2 million people were internally displaced at the end of 2025: 68.6 million by
    conflict and 13.6 million by disasters. That was the first fall in a decade [@idmc2026grid].
  - In 2024, disasters caused 70% of new displacements [@idmc2025grid].
  - The World Bank projects up to 216 million internal climate migrants by 2050
    [@worldbank2021groundswell].
- **United States.**
  - One projection has 1 in 12 Americans in the southern half of the country moving toward
    California, the Mountain West or the Northwest [@lustgarten2020migration].
  - Frequent flooding cuts projected local population growth by 2 to 7% [@shu2023flood].
- **The pandemic test.**
  - Idaho was the fastest-growing state in 2021, at 2.9% [@census2021pop].
  - Rural net migration turned positive in 2020 to 2021 after a decade of losses
    [@cromartie2024rural].
  - From late 2019 to mid 2022, house prices rose 69.7% in Idaho, 59.7% in Montana and 46.2% in
    Vermont, against a 40.1% median across states (our calculation) [@fhfa2026hpi].
- **Not used.** We could not open UNHCR's 2026 Global Trends report, so we do not cite it.

**Likelihood.** No source gives a probability for a given region, so the entry is null. The
direction is clear: the shortlist's regions are where migration models point
[@shaw2020climatemaps; @lustgarten2020migration].

**Severity 2.**

**Warning signs.**
- Rapid price rises.
- Strained schools and clinics.
- Resentment of newcomers.
- Crises in nearby populous regions.

**Defenses.**
- Buy early, on clear title.
- Join the existing community rather than set up beside it.
- Hire and buy locally.
- Write a charter that answers "what do we do when people arrive in need?"
- Keep spare capacity so that generosity is possible.

**Village.**
- **Can soften:** the pressure, and help its neighbours.
- **Cannot touch:** the scale of the movement.

**Criteria:** `city_distance`, `corridor_distance`, `land_cost`, `community`, `climate_2075`.

---

## What this changes in the site decision

1. **Parcel-scale exclusions.** These cost little to respect at purchase and are expensive or fatal
   afterwards:
   - tsunami inundation zones;
   - active fault traces;
   - floodplains, with margin;
   - debris fans and slide runout zones;
   - fjord-wave runup zones;
   - lahar valleys;
   - dense fire-prone forest without a defensible clearing.
2. **Seismic hazard is a regional weight, not a veto.** Any West Coast, Canterbury, Otago or
   Nelson-Tasman plan should assume an Alpine Fault magnitude 8 and weeks of isolation within the
   village's lifetime. Southeast Alaska, the Cascadia coast, southern Chile and Hokkaido share that
   assumption at lower odds.
3. **Ash is near-certain for Los Lagos and Andean Patagonia** over 25 years. It is manageable by
   design and is not a reason to exclude them.
4. **Climate to 2075 favours water-surplus sites with moderate summers and low fire history.** It
   counts against hot, dry interiors and fire-prone forest.
5. **The AMOC is the European tail risk.** Do not put the whole weight on Norway, Iceland, the
   Faroes, Scotland or Ireland without a cold-climate food plan. The Alpine and Portuguese
   candidates are least exposed to it, though they bring heat and fire instead.
6. **Social risk is about the country.** Among the candidates, the United States shows the largest
   measured decline since 2024, and Brazil scores weakest on fragility. Iceland, New Zealand,
   Switzerland, Ireland, Austria, Portugal, Finland and Japan lead the tables. Whether a founding
   household can live there is for the residency track.
7. **The same few things soften almost every shock on this list:**
   - a year of stores;
   - local calories;
   - local power and water;
   - no debt;
   - good neighbours.

   That is the case for Phase 0, wherever the village goes.

## Gaps we could not close

- **Earthquakes:** no probability for a great earthquake in southern Chile, and no AF8 scenario
  figures, because the page did not load.
- **Volcanoes:** no hazard numbers for the Cascade volcanoes, Hokkaido's volcanoes or North Iceland.
- **Wildfire:** no numeric 2050 projection of burned area for the US Northwest or the northern
  Rockies.
- **AMOC:** no crop-impact study of a collapse for Ireland, Norway or the other Nordic countries.
- **Conflict:** no credible numeric forecast of US civil war; the prediction markets could not be
  opened.
- **Indices and reports:** no 2025 Fragile States Index existed; UNHCR's 2026 report could not be
  opened.
- **Secondary sources:** several disaster figures rest on Wikipedia articles that we opened but
  whose underlying sources we did not. These cover Canada 2023, Blatten, Storm Boris, the Puyehue
  ash, the Tambora deaths, and the Oregon and Washington heat deaths.
- **Banking crises:** we did not check the crisis record for Canada, Australia, New Zealand or
  Denmark, and the base rate counts banking crises only.
