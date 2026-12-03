# Nuclear war, electromagnetic pulse, solar storms and grid collapse

This part of the threat model covers the destructive end of the risk list: nuclear war in its several
sizes, the climate that might follow it, high-altitude electromagnetic pulse, extreme solar storms,
and long failures of the power grid from any cause. It is written for one practical question: where
should a village of 10 to 100 people live, and what should it build, so that these events do as
little harm to its people as possible?

The short answer is encouraging. Most of the harm from these threats reaches a remote village
indirectly, through fallout carried by the wind, through a power grid and supply chain it no longer
needs to depend on, and through hungry years. Each of those paths can be blocked or narrowed by
choices the village controls: where it sits, how far it is from targets and which way the wind
blows from them, a well-built earth-covered shelter, its own power and water, and food stores. What
it cannot change is whether these events happen, and what they would do to the wider world.

Figures are as of 2026-11-30 unless dated otherwise. The datasets built for this track are
`data/targets.csv` (475 likely nuclear targets), `data/inputs/fallout.json` (upper-level winds for
every candidate region and the fallout model's parameters) and `data/threats/nuclear-grid.json`
(seven threat entries).

## What matters most for siting

- **Distance and wind decide nuclear exposure.** Blast and fire from a 1 Mt weapon reach about 7 to
  19 km. Fallout from a large ground burst can require shelter 175 to 460 km downwind, and much
  farther where many bursts overlap, as they would on a missile field. Every candidate point's
  upper-level wind blows from the west (225 to 286 degrees), so the question for each region is
  what lies to its west.
- **The Southern Hemisphere candidates are far from every likely target.** None of the 12 regions
  in New Zealand, Tasmania, New South Wales, Chile, Argentina, Uruguay or southern Brazil has a tier
  1 or tier 2 target within 1,900 km.
- **Nuclear winter is real enough to plan for and uncertain enough to argue about.** In the most
  cited model, a US-Russia war that burns cities leaves near-total starvation in Canada, the Nordic
  and Alpine countries and Japan if trade stops, but almost none in Australia, Iceland or (while it
  keeps its livestock) New Zealand [@xia2022si]. Modelling a regional war, Los Alamos found far less
  smoke reaching the stratosphere, and Livermore found the same only at low fuel loads
  [@reisner2018climate] [@wagman2020multiscale]; the National Academies (2025) could not settle the
  question [@nasem2025environmental].
- **High geomagnetic latitude raises solar storm risk to the grid tenfold or more.** Alaska, Yukon,
  Iceland, the Faroes, Scandinavia and the Scottish Highlands sit at 60 to 70 degrees geomagnetic
  latitude, where the NERC benchmark field is ten times its value at 40 degrees or below
  [@nerc2020tpl007; @noaancei2025poles].
- **A village that makes its own power, water and food turns grid threats into inconveniences.**
  EMP, solar storms, cascading failures and sabotage all harm a self-sufficient village mainly
  through the world around it.

## 1. Arsenals and doctrine, 2026

At the start of 2026 the world held about 12,187 nuclear warheads, 9,745 of them in military
stockpiles, and about 2,100 United States, Russian, British and French warheads on high alert
[@fas2026status; @sipri2026press]. The United States and Russia hold about 86% of all warheads.
SIPRI counts 4,012 deployed, about 100 more than a year earlier, and warns that dismantlement may
soon be outpaced by new warheads entering stockpiles [@sipri2026press]. One inconsistency is worth
knowing: the FAS page's text says 3,912 deployed while its own table and SIPRI give about 4,012
[@fas2026status].

| Country | Stockpile | Total inventory | Latest source |
|---|---|---|---|
| Russia | 4,400 | 5,420 | Nuclear Notebook, 2026-05 [@kristensen2026russia] |
| United States | 3,700 | 5,042 | Nuclear Notebook, 2026-03 [@kristensen2026us] |
| China | 620 | 620 | Nuclear Notebook, 2026-07 [@kristensen2026china] |
| France | 290 | 370 | Nuclear Notebook, 2025-07 [@kristensen2025france] |
| United Kingdom | 225 | 225 | Nuclear Notebook, 2024-11 [@kristensen2024uk] |
| India | up to 190 | 190 | Nuclear Notebook, 2026-09 [@kristensen2026india] |
| Pakistan | 170 | 170 | Nuclear Notebook, 2025-09 [@kristensen2025pakistan] |
| Israel | 90 | 90 | Nuclear Notebook, 2026-11 [@kristensen2026israel] |
| North Korea | about 50 assembled, about 60 by FAS in 2026 | | Nuclear Notebook, 2024-07 [@kristensen2024northkorea; @fas2026status] |

**China** is the fastest-growing arsenal, but the sources disagree on the pace. SIPRI's 2025
yearbook said China was adding about 100 warheads a year from 2023 [@sipri2025press]; its 2026
yearbook shows about 20 added in 2025 [@sipri2026press]. China has built three large silo fields
since 2020: Yumen (about 120 silos over 1,110 km2), Hami (about 110 over 1,030 km2) and Yulin near
Hanggin Banner (about 90 over 830 km2) [@kristensen2026china].

**Arms control has largely lapsed.** New START expired on 2026-02-05. Putin had offered on
2025-09-22 to keep observing its central limits for a year; the United States never formally
answered [@aca2026newstart], and the Arms Control Association described the offer as rejected by
November 2026 [@kimball2026p5]. On 2026-02-11 Lavrov said Russia would keep within the limits for
now if the United States did [@liang2026expires]. None of the sources opened reports either side
exceeding the old limits as of November 2026. Russia could add enough stored warheads to raise its
deployed force by up to 60% [@kristensen2026russia]. The five nuclear-weapon states met in their
P5 process the week of 2026-10-05 [@kimball2026p5].

**Testing and doctrine have moved toward risk.** On 2025-10-30 the US president ordered testing
"on an equal basis" with other countries; the Energy Secretary then said these would be
"non-critical explosions", not nuclear explosions [@bbc2025wright]. In February 2026 the United
States accused China of a yield-producing test in 2020, which China denied
[@liang2026chinatest]. Russia's 2024 doctrine lowered its threshold to aggression that "poses a
critical threat to the sovereignty and/or territorial integrity" of Russia or Belarus
[@moscowtimes2024doctrine]. In Europe, the United Kingdom is buying 12 F-35A aircraft to join
NATO's nuclear mission [@ukgov2025f35a] and agreed with France in the Northwood Declaration that
their forces can be coordinated [@ukgov2025northwood]. In March 2026 France announced it would
enlarge its arsenal, stop disclosing its size, and allow temporary deployment of nuclear-armed
aircraft to European partners [@bbc2026macron]. The US Golden Dome missile defence, ordered on
2025-01-27, is estimated by the Congressional Budget Office at about $1.2 trillion over two decades
[@whitehouse2025irondome; @bbc2026goldendome]. The Doomsday Clock was set to 85 seconds to midnight
on 2026-01-27, the closest ever [@bulletin2026clock].

## 2. Scenarios and their probabilities

There is no good way to forecast a nuclear war from base rates: there has been one, in 1945. What
exists is structured expert judgment, and it spans an order of magnitude. The table converts each
figure to the probability over our 25-year window (2026 to 2051) with 1 - (1 - annual)^25.

| Source (date) | What it estimates | Original figure | Over 25 years |
|---|---|---|---|
| Existential Risk Persuasion Tournament (forecasts 2022) [@karger2023xpt] | Nuclear catastrophe, over 10% of humanity dies, by 2050 | 1.83% superforecasters, 3.4% experts | about 1.6% to 3.0% |
| Same | Nuclear extinction by 2100 | 0.074% superforecasters, 0.55% experts | not converted |
| Rodriguez, Rethink Priorities (2019) [@rodriguez2019likely] | US-Russia nuclear exchange | about 0.38% a year | 9.1% |
| Same | Any nuclear war | about 1.1% a year | 24% |
| Hellman (2008) [@hellman2008risk] | Failure of deterrence | about 1% a year | 22% |
| Barrett, Baum and Hostetler (2013) [@barrett2013inadvertent] | Inadvertent US-Russia war from false alarm | median 0.9%, mean 2% a year | 20% to 40% |
| Samotsvety (2022-10-03) [@samotsvety2022nuclear] | Russian use in Ukraine within a year | 16% | crisis figure, not a rate |
| White House, late 2022, via Woodward [@gangel2024woodward] | Russian tactical use | 50% | crisis figure, not a rate |

The tournament also asked about first use by 2030 against a nuclear-armed adversary or its treaty
ally: experts and superforecasters gave Russia 1.87% and 1%, North Korea 0.89% and 0.35%, and China
0.2% and 0.15% [@karger2023xpt]. A 2025 check found that all of the tournament's near-term nuclear
questions had resolved No through mid-2025 [@kucinskas2025nearterm]. No current Metaculus or Good
Judgment figure could be opened: both sites refused automated access, so none is cited.

We use these ranges in the threat entries: a large war between major powers, 2% to 9% over 25
years; any nuclear use in war, 5% to 24%. The scenarios behind them differ in what they would mean
for a village.

**A large US-Russia exchange** is the case the targeting literature describes: counterforce strikes
on missile silos, submarine and bomber bases, weapons storage and command centres, perhaps followed
by strikes on industry and cities. In the United States, about 98% of the detonations in the
OPEN-RISOP counterforce scenario (998 of 1,018) fall on North Dakota, Montana, Nebraska, Colorado
and Wyoming, where the three Minuteman fields lie [@teter2022openrisop]. Princeton's Plan A
simulation estimates more than 90 million dead and injured in the first hours, not counting fallout
[@princetonsgs2019plana].

**A US-China war** would most likely begin over Taiwan. Its target set is smaller and further from
the North American candidates, but includes US bases in Japan, Korea and Australia (see
`data/targets.csv`); the tournament put Chinese first use by 2030 at 0.15% to 0.2% [@karger2023xpt].

**Limited NATO-Russia use** means one or a few nonstrategic weapons in or near Europe, possibly
followed by a halt or an escalation. The US reportedly prepared "rigorously" for this in late 2022,
when a Russian collapse at Kherson was seen as a possible trigger [@sciutto2024rigorously].

**India and Pakistan** fought from 7 to 10 May 2025, with Indian strikes on bases including Nur Khan
and on the Sargodha complex, which is historically tied to Pakistan's nuclear programme
[@wikipedia2026indopak; @kristensen2025pakistan]. A nuclear war between them is the model case for
regional nuclear winter: 100 to 500 weapons on cities, 5 to 47 Tg of soot [@toon2019arsenals;
@xia2022nuclearwinter].

**North Korea** has fissile material for up to 90 warheads and about 50 assembled, and could reach
about 130 by the end of the decade [@kristensen2024northkorea]. It is the state named in the EMP
Commission's 2017 testimony on the threat of EMP attack [@graham2017statement].

## 3. Effects by distance

A village that is not near a target will not see blast or fire. The table shows how far the direct
effects of a 1 Mt weapon reach, from the Office of Technology Assessment's 1979 study, which gives
explicit distances where Glasstone and Dolan give scaled curves.

| Effect of a 1 Mt weapon | Distance | Source |
|---|---|---|
| 10 psi overpressure, air burst at 8,000 ft | 3.0 mi (4.8 km) | [@ota1979effects] |
| 5 psi overpressure, air burst | 4.4 mi (7.1 km) | [@ota1979effects] |
| 5 psi overpressure, surface burst | 2.7 mi (4.3 km) | [@ota1979effects] |
| 1 psi overpressure, air burst | 11.6 mi (18.7 km) | [@ota1979effects] |
| Third-degree burns to exposed skin | up to 5 mi (8 km) | [@ota1979effects] |
| Second-degree burns, clear day | about 6 mi (10 km) | [@ota1979effects] |
| Lethal prompt radiation, surface burst | about 1.7 mi (2.7 km) | [@ota1979effects] |

The burn distance shrinks sharply in haze: second-degree burns reach 6 miles at 10-mile visibility
but only 2.7 miles at 2-mile visibility [@ota1979effects]. Smaller weapons reach shorter
distances, so these figures are an upper envelope for most single weapons. Anything beyond about 20 km from the nearest
detonation is outside the direct effects; beyond that, fallout is the danger.

## 4. Fallout

**Where it comes from.** A weapon exploded high enough that its fireball does not touch the ground
produces no significant local fallout unless rain brings the debris down [@glasstone1977effects].
A surface burst throws 40 to 70% of its radioactivity back down as local fallout within a day
[@glasstone1977effects]. Planners expect ground bursts on hard targets, above all missile silos;
FEMA's 1990 guide says fallout-producing bursts would generally be limited to hard targets such as
silos [@fema1990risks]. So the map of fallout risk is mostly a map of missile fields and the winds
downwind of them, plus submarine bases, weapons storage and command bunkers.

**How it decays.** Fallout's dose rate falls by a factor of ten for every sevenfold increase in time
after the explosion: one tenth at 7 hours, one hundredth at 2 days, one thousandth at 2 weeks
[@glasstone1977effects; @ota1979effects]. This "7:10 rule" is why a shelter works: most of the dose
arrives in the first day or two, and Kearny's guidance is that within two weeks the occupants of
most shelters could safely stop using them, except in the heaviest fallout areas, where people
should stay several weeks or leave after two weeks for cleaner ground [@kearny1987nwss]. FEMA's
current guidance for a single detonation is to get inside a basement or the centre of a large
building and stay 12 to 24 hours; it names 10 R per hour as the boundary of the Dangerous Radiation
Zone [@fema2022planning].

**How far downwind.** We computed the distance at which an unsheltered person in the middle of the
plume would receive less than about 100 R between the fallout's arrival and two weeks later, the
level at which radiation sickness begins. The calculation uses Glasstone and Dolan's idealized
fallout contours, their wind scaling and the 7:10 decay law, at 50% fission yield; it reproduces the
book's own worked example within 4% [@glasstone1977effects]. The result, in
`data/inputs/fallout.json`:

| Single surface burst | Effective wind | Two-week dose falls below 100 R at | Below 25 R at |
|---|---|---|---|
| 300 kt | 24 km/h (15 mph) | 175 km | 310 km |
| 500 kt | 48 km/h (30 mph) | 290 km | 510 km |
| 1 Mt | 48 km/h | 370 km | 660 km |
| 1 Mt | 72 km/h (45 mph) | 460 km | 820 km |

A missile field is not one burst. The OPEN-RISOP counterforce scenario puts 1,018 detonations
totalling 495.8 Mt on US targets, most of them on silos spread over fields of 16,000 to 30,000 km2
[@teter2022openrisop; @nrdc2001warplan]. Plumes from hundreds of bursts overlap, so doses add, and a
level that one burst reaches at 300 km could be reached two to three times farther away. We carry an
estimate of 1,000 km as the high end of the shelter-requiring distance downwind of a missile field.
Kearny described the areas within the Minuteman fields and a few miles around them as places where
an unsheltered person would receive 10,000 R or more in two weeks [@kearny1987nwss].

**Which way the wind blows.** Fallout falls out of a cloud that, for a large burst, spans several
kilometres up to the lower stratosphere, so the wind that matters is the mid and upper troposphere.
We took the 1991 to 2020 mean winds at 500 and 300 hPa (about 5.5 and 9 km) from the NCEP/NCAR
Reanalysis at each candidate region's settlement point, and the day-by-day winds for 2018 to 2020
to measure how variable they are [@noaapsl2021ncepltm; @noaapsl2021ncepdaily]. Every one of the 52
points has a mean wind from between 225 and 286 degrees: the westerlies dominate both hemispheres at
these latitudes. How steady that wind is varies. At the median point the wind comes from within 45 degrees of its
mean direction on 66% of days; the share ranges from 42% in north Iceland and the
Matanuska-Susitna valley to 90% in the Serra Gaucha. The steadiest belts are southern South America,
eastern North America, Hokkaido and Tasmania; the least steady are Alaska, Iceland, the Faroes,
Scandinavia and the Alps. A steady wind makes the upwind side reliably safe and the downwind side
reliably exposed.

Seasons matter too. OTA found that seasonal winds change US casualties from an attack on silos by
about a factor of three [@ota1979effects], and the OPEN-RISOP fallout rasters for four dates show
the Plains plumes heading east in December and September and south to southeast in March and June
[@teter2022openrisop].

**What the published maps show.** FEMA's 1990 sample patterns, drawn from 1988 planning data, show
the heaviest bands running from the northern Plains missile fields east to the Great Lakes, the Ohio
Valley and the Northeast, with only narrow streaks in the far West, while warning that "no locality
in the U.S. can be said to be free from the risk" [@fema1990risks]. NRDC's 2001 study modelled the
mirror image, a US attack on Russian silos: 3.2 to 17.6 million fallout deaths if people stayed
unsheltered, and 0.8 to 3.8 million if they sheltered indoors for at least two days
[@nrdc2001warplan]. That fourfold difference is the case for a shelter. OTA put US deaths from an
attack on silos at 2 to 20 million within 30 days [@ota1979effects].

**What this means for the candidates.** From the target list and the winds:

- The Pacific Northwest and northern Rockies regions (northeast Washington, the Idaho Panhandle and
  Clearwater, northwest Montana, the Kootenay) have the edge of the Malmstrom missile field 260 to
  445 km to their east, which is downwind: in the mean wind its fallout moves away from them. Their upwind
  exposure is the Bangor submarine base, 370 to 540 km to the west, which is a tier 1 target but not
  a silo field.
- The Arrowhead of Minnesota has the Minot field 636 km upwind and within 14 degrees of the mean
  wind, and the Cavalier early-warning radar 453 km upwind.
- The Swiss and Austrian Alpine regions have French nuclear air bases (Luxeuil, Saint-Dizier), the
  Valduc weapons centre and the Buchel base in Germany 240 to 600 km upwind, and the Austrian
  point lies 142 km from Aviano.
- The Interior Alaska point (Tanana) lies about 10 km from Fort Greely's missile defence site; the
  Matanuska-Susitna point lies about 51 km from Joint Base Elmendorf-Richardson.
- The Scottish Highlands point is 72 km from RAF Lossiemouth and 218 km from Faslane and Coulport.

These are screening results from mean winds; the model in `model/` turns them into scores.

**Shelter.** Protection factor (PF) is the outside dose divided by the inside dose. Values to know:

| Where | Protection factor | Source |
|---|---|---|
| One-storey wood frame house, above ground | 2 to 3 | [@fema2022planning] |
| Home basement | about 10 to 20 | [@fema2022planning; @glasstone1977effects] |
| Large office or apartment building, core or basement | up to 200 | [@fema2022planning] |
| Shelter partly above grade under 2 ft (60 cm) of earth | 50 to 200 | [@glasstone1977effects] |
| Same under 3 ft (90 cm) of earth | 200 to 1,000 | [@glasstone1977effects] |
| Pole-covered trench under 30 in (76 cm) of earth | over 300 | [@kearny1987nwss] |
| Three feet underground | about 5,000 | [@glasstone1977effects] |

Earth is the cheapest shielding. Each 9 cm (3.6 in) of packed earth halves the dose, so 90 cm cuts
it about a thousandfold [@kearny1987nwss]. Kearny calls PF 200 or more "very good" and warns that
PF 40, the old US public shelter minimum, leaves a sizable fraction of occupants with dangerous
doses in heavy fallout [@kearny1987nwss]. For two weeks he advises storing 15 gallons (57 litres)
of water per person [@kearny1987nwss]. We set the village's design target at PF 200 or more, which
an earth-bermed root cellar or an earth-covered building can meet as a normal part of village
life.

## 5. Nuclear winter

**The model results.** Xia and colleagues (2022) ran six soot scenarios through a climate model,
crop and fishery models, and a food trade model [@xia2022nuclearwinter]:

| Soot | Scenario | Direct deaths | People without food at the end of year 2 |
|---|---|---|---|
| 5 Tg | India-Pakistan, 100 weapons of 15 kt | 27 million | 255 million |
| 16 Tg | India-Pakistan, 250 x 15 kt | 52 million | 926 million |
| 27 Tg | India-Pakistan, 250 x 50 kt | 97 million | 1,426 million |
| 37 Tg | India-Pakistan, 250 x 100 kt | 127 million | 2,081 million |
| 47 Tg | India-Pakistan, 500 x 100 kt | 164 million | 2,512 million |
| 150 Tg | US-Russia and allies, 4,400 x 100 kt | 360 million | 5,341 million |

The climate behind these numbers: in the 150 Tg case a modern climate model gives 7 to 8 C of
global cooling persisting for years and still 4 C after a decade, with precipitation down 45%
[@robock2007nuclearwinter]; a second model gives about 9 K of peak cooling, growing seasons under
50 days across much of the interior United States and under 25 days across Russia, and a summer
freezing line reaching northern Texas in year 1 [@coupe2019nuclearwinter]. In the 5 Tg case global
cooling is about 1.8 C, and over five years maize falls 13% and wheat 11%, with the worst losses
poleward of 30 degrees north [@jagermeyr2020food].

**What it means country by country.** The supplementary tables give each country's change in calorie
production in year 2 and the share of people who would be starving with and without trade
[@xia2022si]. For the candidate countries:

| Country | Production change, 5 Tg | Production change, 150 Tg | Starving at 150 Tg, no trade | Starving at 150 Tg, with trade |
|---|---|---|---|---|
| Australia | -7.7% | +24.2% | 0% | 0% |
| New Zealand | -7.9% | -60.9% | 0% (68% if herds are slaughtered) | 45% |
| Iceland | -9.0% | -64.5% | under 50,000 people | 0% |
| Argentina | -2.5% | -73.9% | 3% | 52% |
| Uruguay | -4.2% | -62.1% | 0% | 47% |
| Chile | +16.3% | -63.7% | 65% | 57% |
| Brazil | -5.8% | -67.1% | 40% | 54% |
| United States | -13.8% | -99.7% | 98% | 98% |
| Canada | -32.4% | -99.8% | 100% | 99% |
| Ireland | +9.1% | -97.4% | 67% | 87% |
| United Kingdom | +1.0% | -99.6% | 90% | 87% |
| Norway | -24.0% | -74.7% | 96% | 96% |
| Sweden | -36.6% | -99.2% | 99% | 99% |
| Finland | -48.2% | -98.5% | 98% | 98% |
| Denmark (proxy for the Faroes) | +48.4% | -98.5% | 91% | 96% |
| Japan | -7.3% | -93.4% | 98% | 96% |
| Switzerland | -18.4% | -99.9% | 99% | 99% |
| Austria | -33.9% | -100% | 100% | 100% |
| Portugal | +4.3% | -96.5% | 87% | 83% |

The starving columns use the paper's Livestock case (herds kept and fed as now): Table S4 without
trade, Table S7 with it. Three patterns stand out. Food exporters in the south (Australia, New Zealand, Argentina, Uruguay) come through a
regional war almost untouched and, without trade, even a global one. Continued trade hurts the
exporters in the worst case because their food is shipped away. And the high northern latitudes
fail almost completely in the large war. A separate study of island refuges using the same
reductions ranked Australia, New Zealand and Iceland as the three most resilient islands, with
Australia producing about 16,000 kcal per person per day at 150 Tg, Iceland about 4,100 and New
Zealand about 3,700, all above the 2,200 kcal needed [@boyd2022preprint]. A New Zealand study found
that food exports equal 3.9 times current intake, but that farming depends on imported diesel,
fertiliser and parts [@wilson2023nzfood]. With adaptation (rationing, feeding people before animals,
resilient foods such as seaweed) and continued trade, global calorie supply in the 150 Tg case
could reach 52% to 109% of need, against 15% with no adaptation and no trade [@rivers2024trade].

These are national averages from a single climate run per scenario; they cannot separate Alaska from
the rest of the United States or Tasmania from the rest of Australia, and the Faroes have no row
[@xia2022nuclearwinter; @xia2022si]. Treat them as direction, not forecast.

**The critique.** A Los Alamos team simulated a firestorm in a modern city and found that most of
its black carbon (3.7 Tg in total) never rose above the weather, and that "none of the simulations
produced a nuclear winter effect" [@reisner2018climate]. Robock and colleagues replied that the
simulated target had a fuel load of 0.14 g/cm2, far below the 4 g/cm2 needed for a firestorm
[@robock2019comment]. A Livermore study found the result depends on fuel: with 1 g/cm2 the soot
washes out quickly, while with 16 g/cm2 and 100 simultaneous firestorms it reaches the stratosphere
and cools the planet by about 1 to 1.5 K by year 3 [@wagman2020multiscale]. Later work found that
moist firestorm plumes reach the stratosphere where dry ones do not, which raises doubts about
studies that left out moisture [@tarshish2022latent]. A 2026 analysis of the Hiroshima plume, using
the Enola Gay's flight log, concluded that its soot was lofted well into the upper troposphere,
consistent with nuclear winter scenarios [@romps2026hiroshima].

**The National Academies' 2025 review** did no new modelling. It found that uncertainty "increases
monotonically and accumulates over the entire assessment pathway", that soot emission factors are
"highly uncertain", and that there is "insufficient modeling effort", and it recommended model
intercomparison projects [@nasem2025environmental]. It noted that the Los Alamos estimate assumed
all fuel carbon becomes soot, so it is an upper bound for that study, and that with measured
emission factors that study would have shown negligible global effect. It also found surface
sunlight falls by about 2.7 W/m2 per Tg of soot up to about 5 Tg, that the first year's loss falls
mostly on the Northern Hemisphere, that the two hemispheres even out after two to three years, and
that there is no sign of a runaway ice feedback [@nasem2025environmental]. A UN scientific panel on
the effects of nuclear war reports to the General Assembly in 2027 [@unoda2025panel].

**Honest summary.** Whether a nuclear war causes nuclear winter depends on how many cities burn, how
much fuel they hold, and how high the smoke rises, and the experts have not converged. A regional war
could cut world harvests by around a tenth for several years; a large war on cities could cause
famine on a scale without precedent, or, if the low-soot models are right, much less. The prudent
plan treats the severe case as possible.

**Ozone and ultraviolet.** Soot heats the stratosphere and destroys ozone. Even 5 Tg could remove 50
to 70% of the ozone at high northern latitudes for five years [@mills2008ozone]. At 150 Tg global
ozone loss reaches 75%, and once the smoke clears the UV index could exceed 35 in the tropics
[@bardeen2021ozone]. Oceans change too: fish catch falls 29% at 150 Tg [@scherrer2020fisheries].

**High latitude against the Southern Hemisphere.** For nuclear winter, a high-latitude continental
site is the worst place to be: short seasons get shorter, frosts come in summer, and the national
food system fails first. A Southern Hemisphere site in an ocean-moderated, food-exporting country is
the best: the first year's cooling is smaller there, its farms produce several times what its people
eat, and it is far from the targets that would produce the smoke. New Zealand's case depends on
keeping grass-fed livestock and fuel for farming; frost-resistant crops alone would fall 71% short
of need at 150 Tg [@wilson2023frost].

## 6. High-altitude electromagnetic pulse

**The claim.** A nuclear weapon exploded about 40 km or more above a country produces a pulse that
can disrupt electronics and the grid over a whole region [@whitehouse2019eo13865]. The EMP
Commission's 2004 report said a single attack "may well encompass and degrade at least 70% of the
Nation's electrical service", with recovery taking "months to years" [@empcommission2004executive].
Its 2017 report said a nationwide blackout "could plausibly last a year or longer" and "could
result in the death of a large fraction of the American people", but gave no model
[@empcommission2017executive]. The widely repeated figure that 90% of Americans could die traces to
an answer given in a 2008 congressional hearing, not to any study [@pry2017lifewithout;
@graham2017statement].

**The evidence.** Two 1962 tests are the main real-world data. The Starfish Prime burst at 400 km
over Johnston Atoll caused about 30 strings of streetlights (about 1% of the lights) to fail in
Honolulu, 1,445 km away [@vittitoe1989streetlight]. In the Soviet Test 184 at 300 km over
Kazakhstan, a 550 km overhead telephone line was damaged by currents of 1.5 to 3.4 kA, and a buried
cable switched off [@seguine1995loborev]. Modern simulator tests for the Commission found:

- Of 37 cars exposed to fields up to about 50 kV/m, none that were switched off were affected; 3
  running engines stopped at about 30 kV/m or more, 1 car needed repair, and 25 showed only nuisance
  effects [@empcommission2008infrastructures].
- Of 18 trucks, 3 running engines stopped and 1 had to be towed [@empcommission2008infrastructures].
- Every one of four control systems tested failed in some way, from upsets cleared by a reboot to
  physical damage, and coupling to a 200 ft cable was about 7 times that to a 25 ft cable
  [@empcommission2008infrastructures].

**The critique.** The Electric Power Research Institute's 2019 study, the most detailed public
analysis by the power industry, found that the fast pulse could disrupt or damage a relay at about
5% of transmission line terminals at 25 kV/m and 15% at 50 kV/m, but was "not found to cause
immediate, interconnection-scale disruption". It found that the slow pulse could cause "a regional
blackout (multiple states)", but that "immediate, widespread transformer damage" was not expected,
with 3 to 21 transformers at risk per target location [@epri2019hemp]. The Department of Energy
noted in 2017 that "available models are limited in scope and have not been validated via testing"
[@doe2017emp], and critics such as Philip Coyle argued that the Commission extrapolated extreme
weapons effects as if they were proven fact [@butt2010empone]. Our reading: a HEMP over North
America or Europe would likely cause a large regional blackout and scattered electronics damage, and
recovery would be slow where protections are missing, but the claim of a year-long national collapse
killing most people is not supported by published analysis.

**Practical hardening is cheap at village scale.** The US government's EMP guidelines set out
levels of protection [@cisa2019guidelines]:

- **Level 1:** unplug spare equipment, fit at least lightning-rated surge protectors, keep a week of
  off-grid power, and "wrap spare electronics with aluminum foil or put in Faraday containers".
- **Level 2:** EMP-rated surge protection, an online double-conversion UPS, and "fiber optic cables
  (with no metal)".
- **Level 3:** at least 30 dB of shielding and 30 days of protected power, food and water, at "far
  less than 1%" of system cost.

Because coupling grows with cable length and the village's systems are small, the plan is simple:
short or buried cable runs, fiber between buildings, surge protection on every incoming line, a
second set of critical electronics (radios, inverters, charge controllers, a laptop, medical
devices) kept in metal boxes, and mechanical fallbacks for water and heat.

## 7. Severe solar storms

**The record.** Geomagnetic storm strength is measured by the Dst index, in nanotesla (nT); more
negative is stronger.

| Storm | Strength | What happened |
|---|---|---|
| September 1859 (Carrington) | Dst about -850 nT by the benchmark used in probability studies; about -1,760 nT by one reconstruction | The benchmark extreme storm [@chapman2020aa; @tsurutani2003extreme] |
| May 1921 | -907 nT (plus or minus 132) | New York railroad telegraph and telephone damage [@love2019railroad] |
| March 1989 | -589 nT | Hydro-Quebec grid collapsed within 92 seconds, six million people without power for nine hours; a large transformer at the Salem nuclear plant and two UK transformers damaged [@ornl2010executive; @nerc2012gmd; @kyoto2026dst] |
| October 2003 | -383 nT | One-hour blackout of about 50,000 customers in Malmo, Sweden [@pulkkinen2005sweden] |
| July 2012 | missed Earth | Would have reached about -500 nT, up to -1,182 nT in the worst orientation [@baker2013july] |
| May 2024 | -406 nT (provisional), Kp 9 | New Zealand's grid operator switched out lines as a precaution; farm GPS badly degraded; thousands of satellites manoeuvred; no documented grid outages [@kyoto2026dst; @gfz2026kp; @1news2024transpower; @koebler2024tractor; @parker2024drag] |
| November 2025 | -217 nT, G4 | [@noaa2025g4reached; @kyoto2026dst] |
| January 2026 | -236 nT, G4, with the first S4 radiation storm since 2003 | [@noaa2026s4radiation; @noaa2026g4january; @kyoto2026dst] |

Solar cycle 25 peaked in October 2024 with a smoothed sunspot number of 160.9 and is declining
[@silso2026sunspot]. There has been no G5 storm in 2025 or 2026 to date [@gfz2026kp]. Large storms
can still occur in the declining phase.

**How likely.** The published estimates of a storm at Carrington strength or worse within a decade
span more than an order of magnitude:

| Source | Per decade | Over 25 years |
|---|---|---|
| Morina et al. 2019 [@morina2019probability] | 0.46% to 1.88% (point 0.92%) | 1.2% to 4.6% |
| Riley and Love 2017, lognormal [@riley2017extreme] | 3.0% (0.6% to 9.0%) | 7.3% |
| Kataoka 2013 [@kataoka2013probability] | 4% to 6% | 9.7% to 14% |
| Love 2012, as quoted by Rodger et al. 2017 [@rodger2017newzealand] | 6.3% | 15% |
| Chapman et al. 2020 [@chapman2020aa] | 0.7% a year | 16% |
| Love et al. 2015 [@love2015lognormality] | 1.13 per century | 25% |
| Riley and Love 2017, power law [@riley2017extreme] | 10.3% (0.9% to 18.7%) | 24% |
| Riley 2012 [@riley2012probability] | about 12% | 27% |

The spread comes from a record with one or two such storms in 165 years and from the choice of
statistical tail. A separate study put a once-per-century storm at about -663 nT [@love2021rank].
We carry 1% to 27% over 25 years.

**What it would do.** Lloyd's estimated that a Carrington-class storm would put 20 to 40 million
people in the United States at risk of outages lasting 16 days to 1 to 2 years, at a cost of $0.6
to 2.6 trillion [@lloyds2013solar]. The National Research Council cited $1 to 2 trillion in the
first year and 4 to 10 years of recovery [@nrc2008severe]. A UK engineering review expected about
13 transformers damaged in Britain [@raeng2013extreme]. The daily economic loss of a US blackout of
this kind is estimated at $6.2 to 41.5 billion [@oughton2017daily].

**Why latitude and ground matter.** Storm currents are strongest under the auroral zones. NERC's
standard TPL-007-4, still in force in 2026, scales its benchmark geoelectric field (8 V/km at 60
degrees geomagnetic latitude) by a factor of 0.1 at or below 40 degrees, 0.3 at 50 degrees, 0.5 at
54 degrees and 1.0 at or above 60 degrees, and by a ground-conductivity factor between 0.21 and 1.17
[@nerc2020tpl007; @ferc2026collection]. Hundred-year fields are about 20 V/km on resistive ground and
5 V/km on conductive ground, and drop about tenfold across roughly 50 degrees geomagnetic latitude
[@pulkkinen2012scenarios]. Using the 2025 World Magnetic Model dipole pole [@noaancei2025poles], our
candidate points fall into three groups:

- **60 degrees or more (factor 1.0):** Alaska (61 to 65), Yukon (64), Iceland (70), Faroes (65),
  Norway (62 to 63), Sweden (62), Scottish Highlands (60), and Finland at the boundary (60).
- **43 to 59 degrees (factor 0.15 to 0.9):** the other US and Canadian candidates (44 in Tennessee
  and North Carolina to 59 in the Bulkley valley), Ireland (57), New Zealand (44 to 49), Tasmania
  (48 to 50), the Alps (47) and Portugal (43).
- **40 degrees or less (factor 0.1):** Chile, Argentina, Uruguay, southern Brazil, New South Wales
  and Hokkaido.

New Zealand shows that mid-latitude grids are not immune: a transformer at Halfway Bush in Dunedin
failed beyond repair in a storm in November 2001 [@macmanus2017newzealand], and a 1982 storm tripped
4 transformers and 15 lines in Sweden [@wik2009sweden].

**For a village** none of this is direct danger. A small system with short lines picks up little
induced voltage, because the field is measured in volts per kilometre. The risk is a long regional
blackout, lost GPS and satellite services, and the supply problems that follow.

## 8. Grid collapse

**Cascades** start small and spread in seconds. The 2003 blackout in the US Northeast and Ontario
cut 61,800 MW to about 50 million people, with parts of the United States out for four days
[@uscanada2004blackout]. India lost about 38 GW and then 48 GW on two days in July 2012
[@cerc2012griddisturbance]. On 2025-04-28 at 12:33, an overvoltage cascade blacked out all of
mainland Spain and Portugal, 25,638 MW and 5,900 MW; the final investigation found "multiple
interacting factors", including too little voltage control and protection set below required
limits, and several black-start attempts failed [@entsoe2026final]. Spain's government ruled out a
cyberattack [@lamoncloa2025referencia]. Power was 99.95% restored by 07:00 the next day
[@lamoncloa2025referencia]. Authorities investigated seven deaths in Spain, including three people
killed by carbon monoxide from a generator [@rtve2025apagon]. Chile lost 14 of its 16 regions on
2025-02-25 [@npr2025chile].

**Weather** is the most common cause of long outages. Winter Storm Uri in February 2021 left more
than 4.5 million people in Texas without power, some for four days in freezing weather; operators of the
Texas grid had nine minutes to prevent a trip that could have blacked out the whole interconnection
[@ferc2021coldweather]. Texas confirmed 246 deaths [@dshs2021winterstorm]; an excess-death analysis
estimated 702 (426 to 978) [@buzzfeed2021texas]. Puerto Rico took roughly 11 months to restore power
to all reconnectable customers after Hurricane Maria [@gao2020puertorico].

**Physical attacks** are cheap and rising. A 2013 rifle attack on the Metcalf substation in
California damaged transformers without cutting service and led to a federal physical-security
standard [@crs2015transformer]. In Moore County, North Carolina, a December 2022 attack cut power to
45,000 customers for about four days [@doe2023oe417y2022; @dukeenergy2022moore]. In Berlin, arson on
cables cut about 50,000 customers for about 60 hours in September 2025 and 45,000 households for
more than 100 hours in January 2026 [@stromnetzberlin2026johannisthal; @rbb2026stromausfall;
@bbc2026berlin]. US utilities reported 91 physical attacks in 2024 and 77 in 2025, against 6 in
2021, though the reporting form changed in 2024 [@doe2022oe417y2021; @doe2026oe417y2024;
@doe2026oe417y2025].

**Cyber attacks** cut power to about 225,000 Ukrainian customers for several hours in December 2015
[@eisac2016ukraine] and to part of Kyiv for an hour in December 2016 [@eset2017blog]. In February
2024 US and allied agencies warned that Chinese state-sponsored actors had held access to some energy,
water and communications networks for at least five years, to prepare disruptive attacks in a crisis
[@cisa2024volttyphoon].

**War** is what destroys grids for months: in 2022 and 2023 about half of Ukraine's generating
capacity was occupied, destroyed or damaged, and strikes in spring 2024 destroyed a further 9 GW
[@iea2024ukraine].

**Why recovery can be slow.** Large power transformers take 5 to 16 months to procure in normal
times and up to five years in extreme cases [@doe2014lpt]; in 2019, 82% of those used in the United
States were imported [@doe2022supplychain]. The President's National Infrastructure Advisory Council
defines a catastrophic outage as lasting months and reaching 50 to 75 million people, found that
national plans "would be outmatched", and warned that backup generators break down in events lasting
weeks [@niac2018catastrophic]. The ordinary reliability of the US grid has not changed in a decade
(about 116 to 132 minutes without power per customer per year excluding major events), but major
events swing the total from year to year, to 662.6 minutes in 2024 [@eia2026reliability].

**What makes a small community resilient.** Borrego Springs, a California town at the end of a
single line, runs on a 26 MW solar farm, rooftop solar, batteries and generators and can island the
whole town in daylight [@cec2019borrego]. The National Academies recommend distributed energy and
microgrids for resilience [@nas2017resilience]. The lesson for the village is to need the grid for
nothing essential.

## 9. What a village can defend, soften and not touch

| Threat | Can defend | Can soften | Cannot touch |
|---|---|---|---|
| Large nuclear war | Blast and heat, by distance; local fallout, by a PF 200 shelter and two weeks of supplies | National collapse of supply, medicine and order; cold, short seasons | Whether it happens; global famine |
| Limited or regional nuclear use | Direct effects and fallout, by distance and shelter; a supply shock, by stores | Harvest losses from a regional soot case | Escalation and the end of the nuclear taboo |
| Nuclear winter | The first hungry year, by stored food | Several cold years, by site, crops, greenhouses; ultraviolet, by shade and clothing | The global climate and famine around the village |
| High-altitude EMP | Its own power, water and electronics, by short cables, fiber, surge protection and boxed spares | Loss of the regional grid and supply | The attack and national damage |
| Carrington-class solar storm | Its own power and water, by a small off-grid system | A blackout of weeks to months around it | The storm, the national grid, satellites |
| Prolonged regional grid collapse | Power, water, heat, food and basic medicine for months | Loss of outside supply, income, hospital care | The regional grid and how fast it returns |
| Deliberate attack on the grid | Its own supply, by self-generation and offline controls | Regional outage and disorder | The attackers |

## 10. What this means for choosing a site

- **Nuclear distance and fallout:** the Southern Hemisphere regions are the clear winners, with no
  tier 1 or tier 2 target within 1,900 km. In the north, the best candidates are those far from
  bases and with no missile field, submarine base or weapons store within several hundred km to the
  west. Points close to tier 1 or tier 2 targets (Interior Alaska, Mat-Su, the Scottish Highlands,
  Trondelag, the Cumberland Plateau near Oak Ridge) carry a direct-effects risk that a shelter does
  not remove.
- **Nuclear winter food:** Australia, New Zealand, Argentina and Uruguay are strongest; Iceland is
  strong on production per person but cold; the Nordic, Alpine, Canadian and Japanese candidates
  are weakest.
- **Geomagnetic:** the South American, New South Wales and Hokkaido points are lowest risk; Alaska,
  Yukon, Iceland, the Faroes, Scandinavia and the Scottish Highlands highest.
- **Grid threats** are answered by self-sufficiency more than by location; sites with micro-hydro
  potential and gravity water are the easiest to make independent.

## 11. How the data were built

**Targets (`data/targets.csv`, 475 rows: 95 tier 1, 205 tier 2, 175 tier 3).** Built by
`scripts/targets/build.py`, only from published open sources:

- **United States:** coordinates from the OPEN-RISOP target database, matched to each installation
  by its exact name. The three Minuteman fields are the centroid of their 150 silo coordinates each,
  with a radius covering 95% of the silos [@teter2022openrisop]. Roles come from the 2026 Nuclear
  Notebook [@kristensen2026us].
- **Other countries:** roles come from the Nuclear Notebooks [@kristensen2026russia;
  @kristensen2026china; @kristensen2025europe; @kristensen2024uk; @kristensen2025france;
  @kristensen2026india; @kristensen2025pakistan; @kristensen2026israel; @kristensen2024northkorea]
  or from the Wikipedia article on each facility, whose title is named in every row's note
  [@wikipedia2026facilities]. Coordinates come from that article's primary coordinate, and in three
  cases from OpenStreetMap [@osm2026nominatimgeocoder].
- **Cities:** every city of a million or more within 2,000 km of a candidate region, from Natural
  Earth [@naturalearth2022places], dropping any city within 30 km of a larger one or of a
  command-centre row. Cities in nuclear-armed
  states are tier 2 and others tier 3.

Coordinate checks:

- Every non-city point was reverse-geocoded with OpenStreetMap and its country compared with the row.
  A first pass found two mismatches: one real error, the Don-2N radar placed in Kazakhstan because
  its article lists a test site first (corrected by taking the article's primary coordinate), and the
  Falklands base, now coded FK. On the final list all 303 non-city points match.
- 23 US installations were compared with their Wikipedia coordinates: all agree within 8 km, most
  within 2 km.
- The Chinese silo fields, Vologda-20 and the Neixiang bomber base have no published coordinates in
  the sources opened, so they sit on the nearest named town with a widened radius, and their notes
  say so. The Chinese sites are 2,800 km or more from any candidate; Vologda-20 is about 690 km
  from the Savo point, so its position matters and should be refined.

**Fallout inputs (`data/inputs/fallout.json`).** Winds are from NCEP/NCAR Reanalysis 1 at 500 and
300 hPa, bilinearly interpolated to each region's point: the 1991 to 2020 mean for direction, and
2018 to 2020 daily values for the median speed and the interquartile spread of direction
[@noaapsl2021ncepltm; @noaapsl2021ncepdaily]. The daily circular mean agreed with the long-term mean
within 12 degrees at every point. The shelter-distance and plume-width parameters are estimates
derived from Glasstone and Dolan, with the arithmetic in each entry's note [@glasstone1977effects].
The plume half-angle (45 degrees, 30 to 60) is set from the day-to-day wind spread, not from the
narrow width of a single plume.

## Gaps

- No current Metaculus or Good Judgment nuclear forecasts could be opened; nor could the Pentagon's
  China reports, which are quoted here through the Nuclear Notebook and SIPRI.
- No published estimate of how often multi-week regional blackouts occur, or how often a given
  region suffers an attack-caused outage, was found.
- Nuclear winter results exist only at national level, from essentially one modelling group; there
  is no row for the Faroes.
- Field centroids for China's three silo fields and the exact location of Vologda-20 were not found.
- The target list covers China's silo fields, submarine and bomber bases and command centre but not
  its road-mobile missile brigades, whose garrisons were not located in the sources opened. Russian
  road-mobile divisions are placed at their garrison towns with a 60 km radius.
- The 1,000 km high estimate for overlapping missile-field fallout is reasoned from single-burst
  scaling, not modelled; a proper laydown model with real winds would sharpen it.
- No source documents grid outages from the 2024 to 2026 storms; their absence is itself evidence
  that modern operating practice copes with storms of that size.
