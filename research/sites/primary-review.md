# The primary region: a review

The owner does not believe the Missouri Ozarks should be the first village's home. This review
treats that doubt as a reason to look hard, not as a conclusion to confirm. It asks which region
should lead for the project's stated purpose, a village as safe as practical from the end games of
advanced AI, from pandemics and from large-scale destruction, and whether the rule that now picks
the Ozarks is the right rule. Everything is as of 2026-12-01 unless dated otherwise.

**Read the numbers below as a record.** Every score and rank is the model's, as built on 2026-12-01
from the committed data (`data/derived/sites.json`), and every alternative was computed with the
model's own functions (`threatWeights`, `rank`, `axisScore` and `feasibilityScore` in
`model/src/scoring.ts`, `chooseSites` in `model/src/sites.ts`) with one rule changed at a time. The
published ranking reproduced exactly. "Protection" is the model's resilience axis and
"practicality" its feasibility axis. No model code, weight or region role was changed by this
review, so the choice of primary stays with the owner. The only data it added are two New Zealand
building price inputs (section 6), which do not touch the ranking.

## The answer

- **Primary: Uruguay's Lavalleja hills.** Of the regions every founding household can lawfully
  live in, buy land in and build a village in, it is the best protected under six of the seven ways
  the model weighs the threats. It is thousands of kilometres from every likely (tier 1 or 2)
  nuclear target; in
  the largest nuclear-winter case modelled, with trade cut off, nobody in Uruguay goes without food
  whether or not livestock is kept [@xia2022si]; its government is the most stable of the three
  countries compared here [@worldbank2026wgi]; and it grants permanent residence to any foreigner
  with an income sufficient for upkeep, at any age [@gubuy2026residenciapermanenteuy].
- **First backup: New Zealand's West Coast, for the households that qualify.** It is the best
  protected region with a lawful route to a village, and it should lead instead if nearly every
  founding household can win New Zealand residence on its own (section 5). Nelson-Tasman is its
  alternative inside New Zealand.
- **Second backup: the Missouri Ozarks.** The fallback if Uruguay's law fails, and the place
  American households can start now. It is one of the two most practical regions for US citizens,
  and among the less protected from the threats the project exists for.
- **The rule:** protection decides, among the regions every founding household can lawfully reach.
  Weighing practicality equal to protection does not match "as safe as practical", and it lets
  advantages that serve only US citizens outweigh national exposures no parcel can fix.
- **What it hinges on:** two facts nobody has yet. Will Lavalleja recategorise farmland for a
  co-operative's cluster of homes? How many founding households could win New Zealand residence on
  their own? Section 5 says how each answer moves the choice.

## 1. Is equal weighting right?

### What the purpose asks

"As safe as practical" is the language of safety regulation. The principle known as ALARP, so far
as is reasonably practicable in UK and New Zealand law, holds that risk is reduced until the cost
of reducing it further would be disproportionate to the benefit [@wikipedia2026alarp]. Safety is
the aim and practicality the limit on it. The published rule is different: overall is a weighted
geometric mean of protection and practicality with equal shares, so a point of practicality buys a
point of protection. Read literally, the purpose asks for protection first and practicality as a
constraint.

There is a fair argument for the equal rule. A village that is never built protects nobody, so
practicality is partly the chance the village exists at all, and ranking by the geometric mean
ranks by the product of the two axes, which behaves like protection times the chance of success. The argument holds for
the parts of practicality that decide whether a village can exist. It does not hold for the rest.

### What practicality is made of

The model's practicality has two kinds of criteria (`FEASIBILITY_WEIGHTS` in `model/src/scoring.ts`):

- **Gates:** whether the members may live there (`residency`), may own the land (`foreign_land`)
  and may build a village on it (`density_legal`). These decide whether the village exists. They
  carry 9 of the 23.5 practicality weight points.
- **Conveniences:** land cost, freedom to build, water rights, hydro permits, property rights,
  community, healthcare, resupply, tax and firearms law. They make a village easier or cheaper.
  They carry the other 14.5.

The model already caps practicality at twice the weakest gate (`LEGAL_GATES`), but that cap does
not bind where it matters: New Zealand's land access scores 3, which caps practicality at 6, above
the West Coast's 5.29. So under the published rule conveniences can buy back protection, and
they do. The Ozarks rank 26th of 52 on protection (5.48) and 2nd on practicality (8.21), and lead
overall by 0.07. Their practicality is built on residency 10, land access 9, building 9, water
rights 9, firearms 9, density 8, tax 8, community 8 and resupply 8.

### Who the founders are

Three facts about the likely founding group decide how practicality should count.

1. **Most are US citizens, but not all.** The residency criterion is scored for US citizens (its
   rule says so: 10 for a US citizen in the US). For a member who is not American, the United
   States is among the harder countries to settle in: its employment routes are for priority
   workers, members of the professions, skilled workers, special immigrants and investors, and the
   investor route asks US$1,050,000, or US$800,000 in a targeted employment area
   [@lii2026usc1153]. Uruguay's income route is open to every nationality
   [@gubuy2026residenciapermanenteuy]. Much of the Ozarks' practicality is nationality, not place.
2. **Every member must already live there before an emergency.** Refuges close their borders: New
   Zealand shut its border to all but citizens and residents in March 2020 [@nzherald2020border],
   and the island refuge literature argues for full closure against the worst pathogens
   [@boyd2020borderclosure]. Residence is a precondition of protection, not a convenience.
3. **They are of ordinary means and every age.** In the United States the households with the most
   to put into land are the older ones: median net worth was US$364,500 for families headed by
   someone aged 55 to 64 and US$409,900 at 65 to 74, against US$135,600 at 35 to 44 (2022)
   [@fed2023scf]. New Zealand's skilled routes close at 55 [@inz2026skilledmigrant], its investor
   route asks NZ$5 million [@inz2026aipvisa], and its retirement visa is temporary
   [@inz2026retirementvisa]. A co-operative there can buy rural land without consent only once at
   least three quarters of it is held by citizens or ordinarily resident members
   [@linz2026whoneedsconsent] [@linz2026ordinarilyresident]. Uruguay granted permanent residence
   to 205 US citizens in 2025, 48 of them over 65 [@dnm2026residenciasconcedidas2025uy].

So the gates should be floors that every founding household must clear, and once a region clears
them, protection should decide. That is the rule this review proposes.

### The rules compared

Each row is one rule; the columns give the region it puts first and where it puts the three that
matter most.

| Rule | First | Uruguay | West Coast | Ozarks |
| --- | --- | --- | --- | --- |
| Published: equal shares, legal cap | Ozarks | 2 | 4 | 1 |
| Protection share 0.4 | Ozarks | 3 | 12 | 1 |
| Protection share 0.55 | West Coast | 2 | 1 | 3 |
| Protection share 0.6 | West Coast | 3 | 1 | 5 |
| Protection share 0.7 | West Coast | 5 | 1 | 12 |
| Protection alone | Northwest Tasmania | 12 | 2 | 26 |
| Protection first, practicality at least 5, no legal cap binding | West Coast | 4 | 1 | below 8 |
| Protection first, practicality at least 6, no legal cap binding | Uruguay | 1 | out | 7 |
| **Protection first among regions open to every founding household** | **Uruguay** | **1** | **out** | **5** |
| The same, counting households that qualify on their own | West Coast | 3 | 1 | below 8 |
| The same, requiring a village without a change of land category | West Virginia highlands | out | out | 4 |

"Open to every founding household" means residency at least 6, land access at least 6 and a
village not barred (density at least 4). The cut points sit in gaps in the data, so small changes
to them change nothing:

- **Residency** scores fall in two clusters: 8 to 10 where any ordinary household has a route (the
  United States for its citizens, Uruguay, Chile, Argentina, Brazil, Portugal) and 5 or below where
  routes are selective (Ireland, New Zealand, Sweden, Australia, Japan, Canada and the rest). Any
  cut from 6 to 8 gives the same list.
- **Land access:** among the regions that pass on residency, it leaves out only Argentina (3: caps
  on foreign rural ownership, in flux) and Brazil (5: only residents may buy rural land), and both
  rank below Uruguay on protection anyway. Every other region that passes scores 9, so any cut
  from 6 to 9 gives the same list.
- **Density** at 4 means a lawful route to a cluster exists but needs a council's discretionary
  decision (Uruguay's recategorisation); at 3 or below the rules leave no ordinary route: Chile's
  rural subdivision law voids any arrangement that puts rural land to residential use, and
  Tasmania prohibits multiple dwellings in its Rural Zone (the region files,
  `data/sites/south.json`). This line is the one that decides between Uruguay and a US
  region, so section 5 treats it as the first thing to settle.

No rule without a threshold settles it either. Choosing the region whose worst shortfall from the
leader is smallest (minimax regret over every threat weighting and a range of protection shares)
picks Uruguay when the protection share ranges from 0.4 to 0.6 and the West Coast when it ranges
from 0.5 to 0.7. The choice turns on a judgment about the founders, which is why section 5 names
the facts that would change it.

## 2. Head to head

### Protection

| | Missouri Ozarks | Uruguay, Lavalleja | NZ West Coast | NZ Nelson-Tasman |
| --- | --- | --- | --- | --- |
| Nearest likely nuclear target (tier 1 or 2) | Whiteman AFB, 241 km | Miami, 7,190 km | Pine Gap, 4,035 km | Pine Gap, 4,101 km |
| Targets upwind | F. E. Warren and Minot Minuteman III fields, Whiteman | Montevideo (about 100 km) and Buenos Aires (about 290 km), both tier 3: plausible only in the broadest exchanges | Australian cities 2,000 km away | the same, and Auckland (tier 3) |
| Without food in year 2 of the 150 Tg nuclear-winter case, trade cut off | 305.9 of 312.2 million (livestock kept) | none of 3.4 million, livestock kept or not | none of 4.4 million with livestock kept; 3.0 million without | as West Coast |
| The same, trade continuing | 305.6 of 312.2 million (livestock kept) | 1.6 of 3.4 million with livestock kept; 1.3 million without | 2.0 of 4.4 million with livestock kept; 1.2 million without | as West Coast |
| Pandemic record: cumulative excess deaths per 100,000, 2020 to mid 2024 | 434 (United States) | 259 | 19 (New Zealand) | 19 |
| Border | continental | land borders with Brazil and Argentina | sea only | sea only |
| Political stability, WGI 2025 (scale about -2.5 to 2.5) | -0.30 | 1.30 | 1.18 | 1.18 |
| Rule of law, WJP 2025 (0 to 1) | 0.68 | 0.72 | 0.83 | 0.83 |
| Homicides per 100,000 (UNODC) | 5.8 (2023) | 11.2 (2023) | 1.5 (2022) | 1.5 |
| Great earthquakes | New Madrid, about 250 km east: about 7 to 10% chance of an 1811-12 sized shock in 50 years | intraplate, low probability | Alpine Fault: 75% chance of rupture in 50 years, 4 in 5 of them magnitude 8 or more; the Grey valley point is about 32 km from the trace | strong Alpine Fault shaking and long road closures expected; the 1929 Murchison earthquake struck the district's south |
| Weather and water hazards | ice storms rated Relatively High; floods in most disaster declarations; karst springs open to contamination | the 2020 to 2023 drought lasted 28 of 45 months | Westport floods of 2021; an insurer paused new Westport policies in December 2025 | the 2025 floods, the worst in 150 years; the 2019 Pigeon Valley fire |
| Rain at the representative point (NASA POWER normals) | 1,245 mm | 1,228 mm | 1,943 mm | 1,053 mm |
| Model protection rank of 52 (record) | 26 | 12 | 2 | 4 |

Sources, row by row: target distances and upwind targets are computed (`data/derived/sites.json`)
from the target list, whose tiers the nuclear track sets [@fas2026status]; nuclear winter from Xia
et al.'s Supplementary Tables S4 to S6 [@xia2022si]; excess deaths from The Economist's model as
published by Our World in Data [@owid2025excessdeaths]; stability [@worldbank2026wgi]; rule of law
[@wjp2025ruleoflaw] [@wjp2025ruleoflawindex]; homicides [@owid2026homicide]; New Madrid
[@frankel2009newmadrid]; Ozarks storms, floods and karst [@fema2025nri] [@fema2026declarations]
[@usgs1997ha730d]; Uruguay's earthquakes and drought [@ogu2022raspberryshakeuy] [@inumet2024finsequiauy]; the Alpine Fault
[@af82026alpinefault] [@gns2026af250] [@wikipedia2026alpinefault]; New Zealand floods and fire
[@wikipedia2026nzfloods2021] [@wikipedia2026westportnz] [@rnz2025tasmanfloodcost]
[@wikipedia2026pigeonvalleyfire]; rain from the model's climate data (`data/derived/climate.json`).

What the rows say, threat by threat:

- **Nuclear war and its winter.** This is where the Ozarks are weakest and no parcel helps. A
  shelter and stores can carry a village through fallout and a hungry first year, but not through
  a country where almost everyone around it is without food. Uruguay and New Zealand are both far
  from every likely target, and with trade cut off both stay fed in the models. Uruguay holds up
  even without livestock, where New Zealand does not, but it shares a land border with Brazil,
  where 77.2 of 195.2 million would be without food in the same case [@xia2022si]: a real source
  of pressure across a land border. If trade continues, both fare worse: 1.6 of Uruguay's 3.4
  million and 2.0 of New Zealand's 4.4 million go without food with livestock kept
  [@xia2022si]. New Zealand's weakness is fuel: it has refined none since 2022, and
  onshore diesel would last about 28 days at normal use [@boyd2023islandrefuge] [@boyd2024nzfuel].
- **Pandemics.** New Zealand is clearly the strongest: an island border its government closed early
  [@nzherald2020border], and the lowest excess deaths of the three countries by far
  [@owid2025excessdeaths]. Uruguay did better than the United States but has land borders. Inside
  any country, the village's own quarantine is what protects it most (`research/threats/bio.md`).
- **AI end games.** The threat research finds that location matters for AI mostly through the
  state: rule of law, stability and privacy (`data/threats/ai.json`). The United States hosts about
  three quarters of the world's AI cluster computing power (May 2025) [@epoch2025gpuclusters]. That
  makes it the country most directly caught up in whatever the race brings, good or bad; it is
  also where citizens have the most say over it. Uruguay and New Zealand are small, stable
  democracies outside the race.
- **State failure and unrest.** The United States has the lowest measured stability of the three
  and the largest recent fall [@worldbank2026wgi]. Uruguay's weak point is crime: its homicide rate
  is about twice the US rate and more than seven times New Zealand's [@owid2026homicide],
  concentrated in Montevideo [@presidencia2026homicidiosuy].
- **Natural hazards.** The West Coast carries the largest single hazard of the four: a great
  Alpine Fault earthquake in the next 50 years is more likely than not, and would cut its roads for
  a long time [@af82026alpinefault] [@orchiston2016af8scenario]. A village can largely defend
  against it by siting and building, which is why the natural hazards track treats seismic risk as
  a weight, not a veto (`research/threats/natural-social.md`). Uruguay has the fewest hazards; its
  real one is drought, which deep wells and stored water soften.

Where the model's protection gaps come from (published weights, points of the 0 to 10 score):

- **Uruguay over the Ozarks, 0.85:** political stability +0.31, food in a nuclear winter +0.26,
  fallout +0.20, climate to 2075 +0.14, distance from targets +0.12; against it, distance from large
  cities -0.39 (Montevideo is about 100 km away).
- **West Coast over Uruguay, 1.66:** the sea border +0.83, distance from large cities +0.46, water
  +0.37, hydro +0.19, rule of law +0.13; against it, flood and landslide -0.20 and earthquakes -0.10.
- **West Coast over Nelson-Tasman, 0.31:** water +0.43 and wildfire +0.11, against growing -0.24.

The model's nuclear-winter rule scores the change in crop and fish production, which rates Uruguay
and New Zealand alike and well below Australia; scored by the share of people left without food
with trade cut off instead, as the red team proposed, both would score 10 and the United States
almost nothing (with trade continuing, about half of each country goes without food in the same
case [@xia2022si])
(`research/site-redteam.md`, method point 6). That change would raise Uruguay and New Zealand
alike and widen their lead over the Ozarks.

### Practicality for a founding group

| | Missouri Ozarks | Uruguay, Lavalleja | NZ West Coast | NZ Nelson-Tasman |
| --- | --- | --- | --- | --- |
| Right to live there | US citizens: none needed. Others: an employer, family or investor route (US$800,000 or more) | any foreigner with income sufficient for upkeep, no fixed minimum, any age | skilled workers to 55 with an accredited employer's offer; business investors to 55 (NZ$1 million and reserves); NZ$5 million investors; the retirement visa is temporary | the same |
| Buying rural land | free for US citizens; Missouri limits aliens and foreign businesses | no nationality bar on individuals; a 2020 bill from the governing party would have limited it | Overseas Investment Office consent for 5 ha or more until three quarters of the co-operative is resident | the same |
| A lawful cluster of homes | no county code or zoning without a public vote; state approval of the sewage plan from 7 home sites; a public water system from 15 connections or 25 people | rural land excluded from residential subdivision; a cluster needs a discretionary recategorisation; no Lavalleja precedent found | one home per 4 ha plus minor units, though one clause may cap an existing title at one home; more by discretionary consent; under appeal | "cooperative living" written into the plan as a discretionary activity |
| Land price | about US$3,900 an acre asking, 40 to 120 acres (2026-11) | US$4,097 a hectare (about US$1,660 an acre) average sale, 2025 H1 | about US$2,800 to 5,000 an acre asking | about US$2,700 to 8,500 an acre asking |
| Language | English | Spanish | English | English |
| Order of steps to the first homes | buy; up to six home sites under the state thresholds at once | apply for residence (an identity card is issued while it is pending); buy through an agrarian co-operative; farm and staff housing first; the cluster after recategorisation | residence; a year ordinarily resident; buy; a household cluster as of right; consent for the rest | the same, with the cooperative living consent |
| Model practicality rank of 52 (record) | 2 | 15 | 37 | 38 |

Sources, row by row: residence [@lii2026usc1153] [@gubuy2026residenciapermanenteuy]
[@gubuy2026residencialegaluy] [@inz2026skilledmigrant] [@inz2026businessinvestor] [@inz2026aipvisa]
[@inz2026retirementvisa];
land [@morev2026foreignag] [@impo2014ley19283uy] [@lamanana2020extranjerizacionuy]
[@linz2026sensitivelandnz] [@linz2026whoneedsconsent]; clusters [@morev2026planningvote]
[@mocsr2026housingdev] [@morev2026publicwater] [@impo2008ley18308uy]
[@lavalleja2019directricesdec3571] [@ttpp2025ruralzonesdecision] [@ttpp2026consentorders]
[@tasman2023trmpzonerules]; prices [@redfin2026ozarks40] [@diea2025compraventas1semuy]
[@realestatenz2026rurallistings]. The legal-backups track gives the detail
(`research/legal-backups.md`), including that no Programa de Actuación Integrada for a rural
cluster was found in Lavalleja.

## 3. The recommendation and the rankings behind it

### The rule

1. **Gate.** Every founding household can win the right to live there, can own the land, and can
   reach a village lawfully (residency at least 6, land access at least 6, density at least 4).
2. **Protection decides** among the regions that pass, under the published threat weights.
3. **Robustness.** The pick must hold across the model's ways of weighting the threats.
4. **Backups answer the ways the primary could fail**, each from another country: one for a failure
   of law, one for the households that can reach a better protected place.

### Top eight under the rule (ranked by protection; record)

| | Region | Protection | Practicality | Top five under the threat weightings |
| --- | --- | --- | --- | --- |
| 1 | Uruguay, Lavalleja hills | 6.33 | 6.98 | 7 of 7 |
| 2 | West Virginia highlands | 5.80 | 7.46 | 7 of 7 |
| 3 | Northern Maine | 5.73 | 7.05 | 7 of 7 |
| 4 | Klamath, California | 5.68 | 5.98 | 4 of 7 |
| 5 | Missouri Ozarks | 5.48 | 8.21 | 1 of 7 |
| 6 | Idaho panhandle | 5.47 | 7.08 | 2 of 7 |
| 7 | Coos County, New Hampshire | 5.44 | 7.09 | 2 of 7 |
| 8 | Lynn Canal, Southeast Alaska | 5.41 | 7.45 | 3 of 7 |

Uruguay comes first under six of the seven threat weightings (the published one, severity steps of
3 and 30, unknown odds at 1% and 5%, and equal weights) and second, behind northern Maine, when
local hazards count as severity 4. The best protected regions the gate leaves out are Northwest
Tasmania, the West Coast, southern Tasmania, Nelson-Tasman, New England in New South Wales and
Canterbury: all because their residence routes are selective, and Tasmania and Canterbury also
because their rural rules leave no ordinary route to a cluster.

Since 2026-12-03 the record above has moved, though the choice has not. The red team's findings
lowered Uruguay's researched water score from 6 to 4 (crystalline hills with little groundwater)
and raised northern Vermont's density from 3 to 4 (a lawful route through an Act 250 permit), which
brings Vermont through the gate. Uruguay still comes first under six of the seven weightings, but
when local hazards count as severity 4 it now sits at the edge of the top five rather than second
(data/derived/sites.json, `protection_variant_ranks`).

Later the same day, Portugal's Centro fell below the gate. Its municipal plans forbid subdividing
rustic land, and Fundao allows one building with at most two homes on each plot, so a village there
must be split across plots, rebuild a hamlet that already stood, or wait on a new plan; its "a
village is legal here" score went from 4 to 3 [@fundao2023pdm] [@manteigas2023pdm] [@dre2025rjigt].
The regions that pass are now Lavalleja and 20 of the 22 US regions, and since the rule takes each
backup from another country, its own list holds only the West Virginia highlands.

### Why these backups, and not the next on the list

Run mechanically, the published choosing rule over this list would give the West Virginia
highlands as its only backup (until 2026-12-03 it also gave Portugal's Centro). That answers the
wrong question. A backup exists for
the case where the primary fails, so each should cover a different failure:

- **If Uruguay fails on law** (Lavalleja will not recategorise, or a law closes rural land to new
  arrivals before the co-operative buys), the fallback must be where the law is surest. That is the
  Ozarks: one of the two most practical regions for US citizens, with the county and state law already
  researched (`data/decisions/ozarks.json`). West Virginia's highlands rank 0.32 above it on
  protection, mostly on hydro, water and growing, which a parcel search can win or lose; both share
  the national exposures that matter more; and the earlier decision kept the Ozarks for their law.
- **If the founding households can reach somewhere better protected,** the place is New Zealand.
  The West Coast ranks above Nelson-Tasman on protection under all seven threat weightings, and far
  above it when local hazards weigh as severity 4. Nelson-Tasman's advantages are a plan that
  names cooperative living as a consent it can grant, a surgical hospital 37 km away and sunnier
  farming [@tasman2023trmpzonerules] [@wikipedia2026nmdhbhospitals]; it is the better pick if the
  West Coast council confirms the one-home-per-title reading of its rural rule
  [@ttpp2025ruralzonesdecision].

## 4. The strongest case for the Ozarks, and against Uruguay

**For the Ozarks.** They work now, in English, for every American household, with no visa, cheap
land, no county code or zoning, light water law and a working precedent: East Wind has run in Ozark
County since 1974 [@eastwind2026history] [@morev2026planningvote] [@redfin2026ozarks40]. They are
in the top five under all ten published ranking variants. A village with a fallout refuge and
stores can defend against local fallout and soften the first hungry year
(`research/threats/nuclear-grid.md`).
A foreign group abroad stands on weaker legal ground in a crisis: Uruguay's governing party proposed
in 2020 to limit rural land to citizens and long-term residents [@lamanana2020extranjerizacionuy],
and Uruguay's legal citizens are not treated as nationals [@minterior2025pasaporteuy]
[@mrree2025comunicado61uy]. If most founding households will not leave the United States, the
Ozarks are the right first village.

**Against Uruguay.** The cluster needs a discretionary recategorisation that the owner cannot
demand, and none has been found in Lavalleja [@impo2008ley18308uy]. The sierra soils are shallow
and drought-prone, the 2020 to 2023 drought lasted 28 of 45 months, and Montevideo's 2023 water
emergency saw tap water supplied with up to 700 mg/L of chloride [@mgap2019pnaagrouy]
[@inumet2024finsequiauy] [@presidencia2023sodiocloruroauy]. No small hydro scheme was found to learn
from [@miem2026balancepreliminar2025uy]. Montevideo is about 100 km away, the homicide rate is about
twice the US rate [@owid2026homicide], members must learn Spanish, and the land borders make a
pandemic closure harder than New Zealand's. On protection alone it ranks 12th; New Zealand's two
regions are far better protected.

**Against the West Coast as the primary.** Its protection lead is real and holds under most
weightings, but the village could only be founded by households that each win selective residence
and live in New Zealand for a year before the co-operative buys [@linz2026whoneedsconsent]
[@linz2026ordinarilyresident], on ground with a better-than-even chance of a great earthquake in
the next 50 years [@af82026alpinefault].

## 5. What would change the recommendation

- **To the West Coast:** a count of committed founding households showing that nearly all can win
  New Zealand residence on their own (at least three quarters must be resident before the
  co-operative can buy without consent [@linz2026whoneedsconsent]), or New Zealand opening a
  residence route on proof of income. Its protection lead would then decide.
- **To the Ozarks:** a written refusal from Lavalleja to consider a recategorisation for a
  co-operative's cluster near an existing centre; a Uruguayan law limiting rural land to citizens or
  long-term residents passed before the land is bought; or founding households unwilling to live
  outside the United States.
- **Within the United States, to the West Virginia highlands:** evidence that a code-free highland
  county lets a cluster share wells and septic systems under lighter state review than Missouri's
  (the test `data/decisions/ozarks.json` already sets).
- **Not enough to change it:** a better Uruguayan drought score or a cheaper New Zealand parcel.
  The choice turns on the gate, not on those margins.

## 6. Readiness: what the site and model need to treat each as the primary

The site and model are built around the Ozarks today. This section lists what would have to change
before another region could be shown as the primary. Apart from the two price factors named at the
end, this review changed none of it.

### Shared pieces any other primary needs first

- **The ground.** `scripts/geo-terrain.ts` reads elevation only from the US 3D Elevation Program
  [@usgs2026_3dep]. It centres on the Bryant Creek gauge and writes `site/public/terrain/ozarks.bin`
  and `ozarks.json`. The 3D village scene and the contour drawing read those files by name, and the
  village calculator tells readers the ground stays the Ozarks whichever region sets the climate.
  The script needs a region argument, an elevation source and a centre point for each region. The
  site needs to read the primary's file. Copernicus GLO-30 is the global fallback: 30 m, free, and
  its public tiles include the Uruguay, West Coast and Nelson-Tasman points [@copernicus2024copdem]
  [@awsopendata2026copdem]. Both other countries have far finer national models, listed below.
- **The parcel facts.** `scripts/geo-parcel.ts` knows one region, the Ozarks. It reads two USGS
  stream gauges [@usgs2026nwis] and two soil survey areas in the US soil database
  [@nrcs2026sdafarmland], and `data/derived/parcel-facts.json` holds that region alone. Each new
  region needs its own soil and river-flow sources, listed below.
- **Prices.** The capacity model already runs for whichever region the choice names
  (`scripts/build-plan.ts`), so the plan follows the owner's choice. A region uses its own value of
  an input only where `data/inputs/` holds a matching `<input>_<region>` entry. Six inputs are read
  that way (`REGIONAL_INPUTS` in `model/src/capacity.ts`): well depth, well casing, woodlot growth,
  the septic site area, the septic site count and the building price factor. Before this review
  they existed only for US regions. Of 373 priced inputs, 322 are in US dollars (a count of
  `data/inputs/` on 2026-12-01), so a region outside the United States is priced at US prices with
  US well depths.
- **The parcel checklist** (`data/parcel.json`) names Missouri's public well map, its sewage rule
  for housing developments and its design flow per bedroom. The roadmap's gates name the same
  Missouri rules. Each would be rewritten for the new country.
- **The money and contracts** (`data/money.json`, `data/contracts.json`) assume the Missouri
  structure: a land trust that owns the land, a cooperative that holds a ground lease, and a US
  securities lawyer's sign-off (`research/legal-governance.md`). Neither other country uses that
  structure.

### Uruguay, Lavalleja hills (recommended primary)

| Need | What to use |
| --- | --- |
| Terrain | the national terrain model from the 2017 to 2018 survey: a 2.5 m grid with 1.5 m vertical accuracy, open licence, downloadable by sheet (sheet G26D4 covers Minas) [@ideuy2019mdtminas] |
| Soil | CONEAT, the national productivity index for each rural padrón, mapped at 1:20,000 [@mgap2026coneatuy] [@mgap2026consultaconeat]; a public map service returns each padrón's index, so `geo-parcel.ts` can query it the way it queries the US soil database [@mgap2026coneatservice] |
| River flow | the weakest input. Dinagua's Observatorio Hidrológico shows live levels and rain [@ma2026herramientashidricas], but it refused automated requests, and the open catalogue holds only water levels for 2017 to 2019, not flows [@dinagua2022nivel2019]. Plan on measuring the candidate farm's streams and wells, or asking Dinagua for the nearest gauge's record |
| Building prices | no factor yet. The national building cost index tracks change, not level [@ine2026iccvoct], and no official cost per square metre was found. A builder's quote in Minas, converted at `fx_uyu_per_usd` [@bcu2026cotizaciones], would set `build_cost_region_factor_uy_sierras` |
| Well depth, woodlot, septic | none measured; until they are, US values stand in |
| Legal structure | an agrarian co-operative that owns and farms the land, then a housing co-operative of users for the cluster (`research/legal-backups.md`, section 2.11) [@impo2008ley18407uy]. Members' money must be raised as homes at cost, never as a return, because the Central Bank's charter reaches public calls for investment [@impo2025ley16696art37uy] |
| Money and contracts | the same flows rewritten for the two co-operatives, with notarised rights of use for the homes. Formation and running costs are already inputs in pesos (`uy_coop_formation_uyu`, `uy_coop_annual_uyu`) |
| Write-up | `data/site-choice.json` was updated by this review. The parcel and plan pages need a Uruguayan candidate farm, and the roadmap's first gate becomes Lavalleja's written reading |

### New Zealand, West Coast (first backup)

| Need | What to use |
| --- | --- |
| Terrain | the national 1 m LiDAR models, open licence [@linz2026nzelevation]; the West Coast survey (captured 2020 to 2024) covers the model's Grey valley point [@linz2026westcoastdem] |
| Soil | S-map, the national soil map, has covered the Grey valley since 2018 [@mwlr2026smapreleases]. Its full soil-class layer is no longer free for commercial users [@mwlr2026smap], so use it under its non-commercial licence or buy access. National Land Use Capability classes give a coarser 1:50,000 check [@mwlr2026nzlriluc] |
| River flow | the regional council's public data server: the Ahaura River at the Gorge has a flow record from 1968 [@wcrc2026hilltopflow] |
| Building prices | added by this review: `build_cost_region_factor_nz_west_coast` = 0.8937, from Stats NZ consents for the year to September 2026 [@statsnz2026consentssep], converted at `fx_nzd_per_usd` [@fed2026h10] |
| Well depth, woodlot, septic | none measured; until they are, US values stand in |
| Legal structure | a co-operative company that owns the holding, with households holding licences tied to their shares (`research/legal-backups.md`, section 3.10) [@nzleg1996cca]. It may buy only once three quarters of the members are resident [@linz2026whoneedsconsent]. Formation and filing costs are already inputs in New Zealand dollars |
| Money and contracts | rewritten for the co-operative company and its licences, with a New Zealand lawyer's advice on how members' money may be raised |
| Write-up | this review added the pandemic record, the residence limit and, as the next step, a count of qualifying households |

Nelson-Tasman, the alternative inside New Zealand, draws on the same national LiDAR and soil
sources [@linz2026nzelevation]. S-map has mapped the Motueka hill country
[@mwlr2026smapreleases], and the Motueka at Woodstock has a flow record from 1969
[@tdc2026hilltopflow]. This review also added `build_cost_region_factor_nz_nelson_tasman` = 0.9593,
from the same Stats NZ release.

### Missouri Ozarks (second backup)

It is ready now. Terrain, parcel facts, regional inputs, legal structure, money, contracts and the
write-up are all built for it. As a fallback it needs nothing new. If it returns as the primary,
the open item is the one `data/decisions/ozarks.json` already names: the state's review of
sewage and water for a cluster.

### What this review added

- Two building price factors, `build_cost_region_factor_nz_west_coast` (0.8937) and
  `build_cost_region_factor_nz_nelson_tasman` (0.9593), in `data/inputs/shelter.json`. Each divides
  a region's consented dwelling value by its floor area, converts it to US dollars per square foot
  and divides by the 178 USD/ft2 base [@statsnz2026consentssep] [@fed2026h10]
  [@census2026soccontract]. They change only those regions' building costs in the calculator. The
  primary's plan is unchanged.
- The sources above, so that whoever wires a new primary starts from opened, dated pages.
