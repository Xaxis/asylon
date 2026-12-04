# European candidate sites

Research track: sites-eu. Current as of 2026-11-30.

This track covers the eleven European candidate regions in `data/regions.csv` (group `eu`): North
Iceland, two in Norway, Jamtland in Sweden, North Savo in Finland, Sutherland in the Scottish
Highlands, the west of Ireland, the Faroe Islands, Graubunden in Switzerland, Pinzgau in Austria and
the interior of central Portugal. The structured data is in `data/sites/eu.json` (regions) and
`data/sites/countries-eu.json` (countries); every source is in `research/sources/sites-eu.json`.

Distances to nuclear targets, cities, highways and volcanoes, earthquake counts, climate normals,
relief and geomagnetic latitude are computed by scripts from each region's coordinates and are not
repeated here. This write-up deals with what scripts cannot compute: law, land, hazards that need
judgment, services and culture.

Two warnings about the evidence. First, the web search budget for this track ran out partway
through, so several facts that matter (planning law in Ireland, Graubunden's own water and building laws) are marked
unverified rather than filled in from memory. Second, where a score in the data file rests on
judgment instead of an opened source, its note says so. Treat those scores as a first pass for a
lawyer and a site visit to confirm, not as findings. Descriptions of landscape, soils and geology in
the regional sections are background for orientation and are not separately sourced; the legal,
price, index, hazard-event and healthcare facts are.

## At a glance

For a group of ordinary Americans who want to live together on one holding, the deciding question in
Europe is not land or climate. It is whether the founders can legally live there at all, and then
whether the law lets ten to thirty households build homes on one farm. On those two tests:

| Region | Can US citizens live there? | Can they buy rural land? | Can 10 to 100 people live on one holding? | Biggest physical risk |
|---|---|---|---|---|
| West of Ireland | Yes, with EUR 50,000 a year each, no work | Yes | Hard, rural housing policy | AMOC tail risk, wet ground |
| Jamtland, Sweden | Founders, via self-employment | Yes; companies need a permit | Needs a detailed plan | Cold, short season |
| Central Portugal | Yes, cheaply (D7) | Yes | Hard on rustic land; reuse villages | Extreme wildfire |
| North Savo, Finland | Only to work or run a business | Yes, after defence screening | Needs a detailed plan | Proximity to Russia |
| North Iceland | Only with an Icelandic job | Only once domiciled | Needs a plan change | Short season, AMOC |
| Inner Trondelag, Norway | Only with a job or business | Yes, under concession rules | Very hard | Quick clay |
| Sutherland, Scotland | Only with a sponsored job | Yes, freely | Needs planning consent | Poor soil, moor fires |
| Sogn, Norway | Only with a job or business | Yes, under concession rules | Very hard | Slides and rockfall |
| Pinzgau, Austria | Quota-limited, German A1 | Rarely, needs consent | Very hard | Torrents, avalanches |
| Faroe Islands | Only with a Faroese job | After five years in the Kingdom | Hard | Almost no arable soil |
| Graubunden, Switzerland | Only with a qualified job, or retired at 55 with Swiss ties | Main residence only, once resident | Near impossible outside zones | Rockfall, landslides |

**Strongest for a US-founded group:** the west of Ireland, Jamtland and, with strict site
selection, central Portugal. **Weakest:** Graubunden, the Faroe Islands and Pinzgau, all for legal
reasons. North Iceland is the most interesting physically (best modelled food security in a
nuclear winter, best healthcare score in the world) and the hardest to enter.

## 1. The legal doors

### 1.1 Residency for US citizens

Europe has no general right of settlement for Americans. Each country decides, and the answers
divide into three groups.

**Open to people of independent means.** Portugal's D7 passive-income visa requires income at the
national minimum wage, EUR 920 a month in 2026, and EUR 11,040 in savings for one person; a couple
needs EUR 1,380 a month and EUR 16,560 in savings; holders must rent or buy housing before moving
and may work once the residence card is issued [@portugalist2026d7]. This is a secondary source,
checked against the 2026 minimum wage decree by its author, because the official Portuguese visa and
immigration agency sites could not be reached from this machine. Ireland's Stamp 0 for people of
independent means asks far more: an individual income of EUR 50,000 a year, access to a lump sum
comparable to the price of a house, full private medical insurance, no recourse to state benefits,
and no right to work [@irishimmigration2025retire]. Austria's "settlement permit, gainful
employment excepted" is quota-limited each year and in 2026 requires a regular monthly income of EUR
2,616.78 for a single person or EUR 4,128.24 for a couple, plus EUR 403.76 per child, German at
level A1 before arrival, and a lease or deed [@migrationgvat2026settlement].

**Open to founders of a real business.** Sweden grants a self-employment residence permit to a
non-EU citizen who owns at least 51 percent of a viable business, with maintenance funds of SEK
200,000 for the applicant (about USD 19,600 at the ECB rate of 2026-11-27 [@ecb2026fx]), SEK
100,000 for a spouse and SEK 50,000 per child; the first permit lasts at most two years
[@migrationsverket2025selfemployed]. Norway's immigration service lists permits for skilled workers,
seasonal workers, self-employed persons and staff of non-profit organisations and nothing for people
who simply want to live there [@udi2026work]. Norway's self-employed income test was not retrieved.

**Open only through a local employer.** Iceland's work-based residence permits all start from "a job
offer on the Icelandic labour market" [@island2026workpermit]. The Faroe Islands give free movement
to Nordic citizens only; everyone else, EU citizens included, needs a work and residence permit
before moving [@faroegov2026permits]. The United Kingdom has no retirement or passive-income visa;
the Skilled Worker route needs a licensed sponsor and a salary of at least GBP 41,700 or the going
rate [@govuk2026skilledworker], and the government's response to its earned-settlement consultation
raises the baseline wait for permanent settlement from 5 to 10 years
[@homeoffice2026earnedsettlement].

Switzerland admits non-EU workers only at an employer's request, when no Swiss or EU worker is
found, and only as managers, specialists or other qualified workers [@fedlex2026aig]. People who no
longer work may be admitted from age 55 with special personal ties to Switzerland, means that will
last for life and no work anywhere; owning property does not count as a tie, the federal migration
office must approve, and the canton decides at its discretion [@fedlex2026aig] [@fedlex2026vzae]
[@sem2026weisungenaig]. Finland's Aliens Act grants permits for work,
business, Finnish descent or another special reason, and has no ground for people of independent
means [@finlex2026ulkomaalaislaki]; the immigration service's own pages could not be read.

Portugal's citizenship rules are moving: the reform passed in 2025 proposes 10 years of legal
residence for most nationals and 7 for Portuguese-speaking and EU citizens, while the old 5-year rule
remained in force after the Constitutional Court ruling and presidential veto of December 2025
[@chambers2026ptnationality]. Whether a revised law is now in force was not confirmed by a primary
source. For Asylon this matters less than it seems: a resident does not need citizenship to live in
the village, but a citizen cannot lose the right to live there.

### 1.2 Buying rural land

The countries where residency is hard are also the ones that restrict land, and the logic is the
same: land follows people who live there and farm it.

- **Norway.** The concession act has no nationality test. A built property of up to 100 decares (10
  ha) with no more than 35 decares (3.5 ha) cultivated can be bought without concession. Anything
  larger needs municipal concession, with price control on farmland and weight on settlement and
  farming competence. Concession "should generally not be granted" where co-ownership arises or the
  number of co-owners increases, though limited companies and foundations can receive it
  [@lovdata2025konsesjonsloven]. The Land Act adds a duty to farm, protection of cultivated land, and
  consent for any division of a farm [@lovdata2025jordlova].
- **Sweden.** No nationality test. The Land Acquisition Act requires a permit for agricultural
  property in designated sparsely populated areas, unless the buyer has been registered in such an
  area in the same municipality for a year, and whenever a legal person buys from a private person or
  estate. Until 2027 a legal person usually gets the permit only by giving up comparable farmland
  [@riksdagen2026jordforvarvslag]. In practice individuals can buy; a cooperative buying a farm from a
  family faces a permit test it will often fail.
- **Finland.** Every purchase by a non-EU or non-EEA buyer needs a permit from the Ministry of
  Defence, refused if it could threaten national security, defence, border control or security of
  supply. Since 15 July 2025 citizens of states named by government decree are barred outright unless
  they hold permanent residence [@finlex2025kiinteistonhankinta]. Americans are not in that group,
  but each purchase is screened.
- **Iceland.** Citizens and foreign nationals domiciled in Iceland may own real property; anyone
  else from outside the EEA needs a permit from the Minister of Justice for a specific property
  [@govis2026realproperty].
- **Faroe Islands.** Since a 2021 law, a foreign buyer needs government permission unless they have
  lived in the Kingdom of Denmark for at least five years in total [@kvf2021propertyties].
- **Switzerland.** Under Lex Koller, a non-EU national living in Switzerland without a C settlement
  permit may buy a home at their actual place of residence without authorisation; everyone else
  outside the EU is a "person abroad" who needs authorisation, and holiday homes may be bought only in
  one's own name, not through a company [@gr2025lexkoller] [@bj2026lexkollerfaq]. Swiss farmland
  may be sold only to people who farm it themselves, with exceptions, and a price more than 5 percent
  above the local average of the last five years counts as excessive [@blw2025bodenrechtfaq].
- **Austria (Salzburg).** Every transfer of farm or forest land needs the consent of the land
  transfer authority, normally given only to a working farmer who keeps it as a farm, and refused for
  large-estate formation or speculation. Non-EU foreigners need separate consent, available only for
  purposes such as permanently establishing a business [@ris2025sbggvg].
- **Scotland.** No nationality restriction. The Land Reform (Scotland) Act 2025 adds management
  obligations, prior notice and possible lotting only for holdings over 1,000 hectares
  [@lra2025scotland], far above any village holding.
- **Ireland.** The Land Act 1965 once required the Land Commission's consent before anyone who was
  not an Irish citizen or a resident of seven years could buy farmland [@isb1965landact]; the Land Act
  2005 repealed that section [@isb2005landact]. Investment screening reaches only deals of EUR 2
  million or more that touch security matters [@isb2023screening].
- **Portugal.** The Constitution gives foreigners in Portugal the rights of citizens, political
  rights and a few others aside, and guarantees everyone private property [@dre2005crp]. The Civil
  Code treats foreigners as nationals in civil rights, but not in a right that the foreigner's own
  state denies to Portuguese in like circumstances [@dre2026codigocivil]; how that reciprocity rule
  applies to land was not researched. The only screening found lets the government oppose non-EU
  control of strategic defence, energy, transport and communications assets, and rural land is not
  named [@dre2014dl138]. Since October 2023 buying property no longer earns a residence permit
  [@dre2024lei56]. No rule on purchases near the border was found.

### 1.3 Building a village on one holding

Every European country here zones rural land far more tightly than a typical rural US county.
Ownership is only half of feasibility; the other half is permission for ten to thirty homes.

Wales is the instructive contrast. Its One Planet Development policy, which grew out of the Lammas
ecovillage in Pembrokeshire, gives low-impact, land-based smallholdings and ecovillages a defined
route to planning consent in open countryside [@wikipedia2026lammas]. Wales is not a candidate
region, and Scotland, Ireland and the other countries here have no equivalent route that this
session found. Ireland's Cloughjordan ecovillage shows a different path: buy land beside an existing
village and build under a normal plan. Its land was bought in 2005 and its first residents arrived in
December 2009 [@wikipedia2026cloughjordan]. Four years from purchase to first homes is a realistic
expectation for any European site.

Norway is the hardest case: agricultural zoning, protection of cultivated land and consent for any
farm division [@lovdata2025jordlova], plus a concession act that leans against co-ownership
[@lovdata2025konsesjonsloven]. A Norwegian village would need a municipal zoning plan and a willing
municipality, and would likely be owned by a company or foundation rather than by members together.
Outside building zones, Switzerland's planning act allows only buildings that farming needs or whose
purpose requires a site there, and every building permit needs serviced land [@fedlex2026rpg],
which makes a new village there close to impossible. Austria's Salzburg regime reserves
farmland for farmers [@ris2025sbggvg]. Scotland's crofting system is a partial model for a
settlement of smallholdings with shared grazings, and requires crofters to live within 32 km of the
croft [@wikipedia2026crofting].

The practical European pattern is not a new village on a greenfield farm. It is the restoration of
an existing hamlet, a group of houses bought one by one in a settled valley, or a plan agreed with a
small municipality that wants people. Central Portugal and inland Sweden have the most empty houses
to work with.

## 2. Risks that cut across the regions

### 2.1 The AMOC question for the North Atlantic sites

Seven of the eleven regions (Iceland, both Norwegian sites, Scotland, Ireland, the Faroes, and to a
lesser degree Jamtland) owe their mild climate for their latitude partly to the Atlantic Meridional
Overturning Circulation, the ocean circulation that carries warm water north. The question is
whether it could weaken or collapse within the life of a village built now, roughly to 2075.

The literature from 2023 to 2025 does not agree, and it is honest to say so.

- The IPCC's 2021 assessment judged the AMOC very likely to weaken over this century under all
  emissions scenarios, with medium confidence that it will not collapse abruptly before 2100, and
  said a collapse would very likely bring abrupt shifts in weather patterns and drying in Europe
  [@ipcc2021spm].
- Ditlevsen and Ditlevsen (2023), using early-warning statistics on a sea-surface temperature
  fingerprint, estimated a transition most likely between 2037 and 2109 (95 percent interval),
  "around mid-century" under current emissions; the paper's numbers were corrected in August 2025
  [@ditlevsen2023amoc].
- Van Westen and colleagues (2024) produced a collapse in a full climate model and found surface
  temperatures over a broad area of north-western Europe falling by more than 1 C per decade, with
  some European cities cooling by 5 to 15 C, and February in Bergen cooling by about 3.5 C per
  decade [@vanwesten2024amoc]. That experiment ran on a pre-industrial background, without the
  greenhouse warming that would partly offset it.
- Baker and colleagues (2025) found the AMOC resilient across 34 climate models even under extreme
  forcing, because upwelling in the Southern Ocean keeps a weakened circulation going, and concluded
  that a collapse is unlikely this century [@baker2025amoc].
- Drijfhout and colleagues (2025), extending models beyond 2100, found a weak and shallow AMOC in all
  high-emission runs and in some moderate ones, with northward heat transport falling to 20 to 40
  percent of today's and strong cooling of the subpolar North Atlantic and north-western Europe;
  this was preceded, around mid-century, by a collapse of deep winter mixing in the Labrador,
  Irminger and Nordic Seas [@drijfhout2025amoc].

Governments are treating the tail seriously. In November 2025 Iceland's National Security Council
formally listed a possible AMOC collapse as an existential threat, the first time a specific climate
phenomenon had been brought before it, citing energy, food security, infrastructure and transport;
Ireland's weather service briefed the prime minister and Norway's government said it was deepening
its understanding [@reuters2025icelandamoc].

What this means for site choice. The central expectation for 2075 is a weakened AMOC whose cooling
is outweighed by greenhouse warming, so the Atlantic sites stay roughly as they are or get milder and
wetter. The tail, a collapse or near-collapse within the century, would hit Iceland, the Faroes,
western Norway, Scotland and Ireland harder than anywhere else in this study: colder winters, more sea
ice to the north, shorter seasons and possibly drier summers. A village on the Atlantic edge should
be designed for that tail (greenhouses, heat from hydro or wood, stored grain, livestock that can
winter indoors) rather than bet against it. Jamtland and North Savo, inland and more continental,
are probably less exposed (judgment: no source read measures how much), though SMHI reports that a
tipping point before 2100 is now a real possibility and would cool Jamtland relative to the warming
reached by then [@smhi2026amoc]; Graubunden, Pinzgau and Portugal face the opposite problem, heat and drought, with
the IPCC listing the Mediterranean and Western and Central Europe among regions where agricultural
and ecological drought is projected to increase [@ipcc2021spm].

### 2.2 Food in a nuclear winter

Xia and colleagues (2022) modelled national food production after nuclear wars that loft from 5 to
150 teragrams (Tg) of soot [@xia2022nuclearwinter]. Their supplementary tables give each country's
change in calorie production in the second year from maize, rice, soybean, spring wheat and marine
fish [@xia2022si]. For this track:

| Country | 47 Tg case | 150 Tg case |
|---|---|---|
| Iceland | -35.6% | -64.5% |
| Norway | -53.6% | -74.7% |
| Portugal | -62.0% | -96.5% |
| Ireland | -68.3% | -97.4% |
| Switzerland | -75.5% | -99.9% |
| United Kingdom | -82.0% | -99.6% |
| Austria | -91.9% | -100.0% |
| Denmark (proxy for the Faroes) | -97.4% | -98.5% |
| Finland | -97.3% | -98.5% |
| Sweden | -98.6% | -99.2% |
| Global average | -48.0% | -81.6% |

Source: [@xia2022si], Table S2.

Iceland is the outlier: it shows zero modelled starvation deaths in every scenario and trade
assumption, because its food is fish [@xia2022si]. Norway does better than its neighbours for the
same reason. Inland Nordic and Alpine countries lose almost all modelled crop production even in the
47 Tg case.

Three cautions. These are national figures for four staple crops plus marine fish; they leave out
potatoes, grass and hay for livestock, greenhouses and stored food. A village of 100 people is not a
country, and what keeps it alive through two bad years is stored grain, greenhouses with heat and
light, livestock it can feed, and fish if it has access to them. And the tables say nothing about
the Faroe Islands, whose fish-based diet is closer to Iceland's than to Denmark's. The lesson for
site choice is narrower than it looks: maritime sites with fish, hydro and geothermal heat hold up
best, and continental sites need deeper stores.

### 2.3 Military targets: Kola, Kaliningrad, the Clyde and closer to home

The scripts compute each region's distance to known targets. The qualitative picture:

- **The Kola Peninsula** holds the Russian Northern Fleet, with its headquarters at Severomorsk and
  its ballistic-missile submarine division at Yagelnaya Bay and Sayda Inlet near Gadzhiyevo
  [@wikipedia2026northernfleet]. In our judgment Kola would be among the first targets in any NATO
  and Russia nuclear exchange. None of the eleven regions is near it, but Norway and Finland would be front-line states in such a war,
  and their own bases near the candidate regions matter more than distance to Kola.
- **Kaliningrad**, the Russian exclave on the Baltic, has had Russian missiles installed since
  October 2016, after Russian officials said from 2007 that nuclear weapons might be deployed there
  [@wikipedia2026kaliningrad]. It is far from every candidate here; its significance is for the
  Baltic as a whole and for Swedish and Finnish mobilisation.
- **Faslane and Coulport** on the Firth of Clyde are the home of the United Kingdom's Trident
  submarines; Coulport stores, maintains and issues the missiles [@wikipedia2026clyde]. Sutherland is
  in the far north of Scotland, well away from the Clyde, but any nuclear exchange involving the UK
  would include the Clyde, and fallout direction depends on the winds of the day.
- **Closer targets.** Inner Trondelag lies near Orland, Norway's principal air base with its F-35
  fleet, at the mouth of the Trondheimsfjord [@wikipedia2026orland], and near Vaernes, where the US
  Marine Corps prepositions equipment [@wikipedia2026vaernes]. Kuopio's airport is home to Finland's
  Karelian Air Command and a fighter squadron [@wikipedia2026kuopioairport]. A Savo site should be
  well away from Kuopio itself, which is why the search areas point east and north.

The non-NATO countries (Ireland, Austria and Switzerland) [@wikipedia2026neutral] and Portugal,
which hosts no US nuclear weapons [@wikipedia2026nuclearsharing], carry the least direct military
exposure. The United Kingdom is a nuclear-weapon state and is listed as hosting US aircraft-delivered
nuclear weapons [@wikipedia2026nuclearsharing].

### 2.4 Civil defence culture

Three of these countries have something no US county has: a national culture of household and
community preparedness that a village would join rather than build alone. Switzerland's federal
policy is a protected shelter place for every inhabitant, backed by a duty to build shelters
[@babs2025schutzbauten]. Sweden mailed every household the booklet "If Crisis or War Comes" in
autumn 2024, and its civil-defence agency became the Swedish Civil Defence and Resilience Agency on
1 January 2026 [@mcf2026booklet] [@wikipedia2026mcf]. Finland's authorities and volunteer
organisations promote a 72-hour household preparedness standard [@72tuntia2026]. For an Asylon
village these are assets: neighbours who already keep stores, a municipal plan that expects
self-reliance, and a state that respects it.

## 3. Region by region

### 3.1 North Iceland (Eyjafjordur), `is-north`

Eyjafjordur is the long fjord that runs north from Akureyri, the largest town outside the capital
region. Its valleys hold the best dairy farms in the north. Akureyri, Eyjafjardarsveit
and Horgarsveit together have 8.0 people per square kilometre (2026), nearly all of them in
Akureyri; the farm municipalities have about one [@hagstofa2026man02005] [@natt2026is50vmork],
so land is empty but services are close: Akureyri Hospital has an emergency department [@wikipedia2026akureyrihospital],
and Iceland had the highest healthcare access and quality score of 195 countries in 2016, 97.1
[@gbd2018haq].

Physically it is one of the strongest sites in this study. Snowmelt rivers and springs give water and
micro hydro; geothermal heat exists in parts of the region; the fjord gives fish. Soils are thin and
volcanic and the season is short, so food means hay, livestock, greenhouses and fish rather than field
crops. The active volcanic zones lie to the east, so lava is not a threat to the valley, though ash
can fall anywhere downwind of an eruption. The coast faces the offshore Tjornes Fracture Zone, which
produces occasional damaging earthquakes. In a nuclear winter Iceland is the best-placed country in
the Xia tables [@xia2022si]. Under an AMOC collapse it is among the worst, which its own government
now treats as a security threat [@reuters2025icelandamoc].

The valleys lie in a rain shadow: Akureyri's yearly precipitation averaged 573.9 mm in 1991 to 2020,
and Torfur in inner Eyjafjardarsveit 367.9 mm in 1998 to 2013 [@vedur2026akureyri422]
[@vedur2026torfur425], so water comes from springs and snowmelt, and Akureyri's main springs cannot
meet its demand [@nordurorka2026vatn]. The water act gives every landholding the right to use its
water, for power too [@althingi2026vatnalog], and a hydro plant of 100 kW or less needs no licence
[@althingi2026raforkulog]. A 2026 draft survey by the Icelandic Met Office found none of the 43
farms it examined in Eyjafjardarsveit in obvious avalanche danger, though landslides are possible at
19 [@vedur2026ofanflodeyjafjardarsveit]; Horgardalur is more exposed [@vedur2016ofanflodoxnadal].
About 7,000 years ago a rockslide into the fjord at Vikurholar probably raised a wave
[@vedur2017flodbylgjur], but Eyjafjardarsveit barely touches the sea [@esveit2019adalskipulag].

Legally it is nearly closed. There is no residence permit without an Icelandic job offer
[@island2026workpermit], and land ownership follows domicile [@govis2026realproperty]. A US group
could reach North Iceland only one recruited professional at a time. Every building needs the
building officer's permit and a licensed construction manager [@althingi2026mannvirki], and
Eyjafjardarsveit's plan allows up to three house plots per farm without a detailed plan but puts new
housing outside Hrafnagil only on residential areas already zoned [@esveit2019adalskipulag]. Taxes
are high: a top combined rate of 46.29 percent and 22 percent on capital income
[@pwc2026iceland]. Iceland is not covered by
the WJP index; its political stability estimate for 2025 is the highest of the ten countries, 1.32
[@worldbank2026wgi].

**Search areas:** Eyjafjardarsveit south of Akureyri for the best farmland; Horgardalur for steep
streams; Fnjoskadalur for woodland and shelter; Svarfadardalur near Dalvik for isolation with a
harbour.

**Verdict:** the best physical refuge in Europe and the hardest legal door. Keep it on the list for
a second-wave or partner settlement led by people who can earn Icelandic residence.

### 3.2 Western Norway (Sogn), `no-vestland`

Inner Sogn is a landscape of deep fjords, glacier rivers and narrow farm valleys with orchards on
south-facing slopes. Water is plentiful but not unlimited: precipitation below 300 m averages 626 mm a
year at Laerdal and 1,517 mm at Sogndal (1991 to 2020), by the climate service's municipal profiles,
still a test version [@kss2026klimaprofiler]. Norway licenses small hydro routinely: the
water authority decides whether a scheme could appreciably harm public interests and, if not, it is
handled under the planning act; withdrawals that cut flow below ordinary low flow always need a
licence, and groundwater use above 100 cubic metres a day must be reported
[@nve2026konsesjonsplikt]. Few places in Europe are better for micro hydro.

The costs are slope hazards and distance. Rockfall, debris flows and avalanches threaten steep
slopes and the roads along the fjord: falling rock killed a person in a car on road 55 in 2007 and
again in 2013, and a slush avalanche destroyed a house at Flesje in 2011, killing two
[@nve2026skredhendelser]. The mapped rockslide wave zones lie at Flam and around the lake
Veitastrondsvatnet in Luster, and Sogndal lies in none [@nve2026fjellskred] [@kartverket2026stedsnavn].
The main acute hospital for the old Sogn og Fjordane
county is at Forde [@wikipedia2026forde], which from Sogndal is roughly one and a half to two hours by
road (estimate). Statistics Norway reports an average price of NOK 3,080,000 for farm properties
sold on the open market in Vestland in 2025, about USD 316,000 per property at the ECB rate of
2026-11-27, with no area recorded [@ssb2026farmprices] [@ecb2026fx]. Climate change should lengthen
the season and increase heavy rain [@kss2026klimaprofiler]. Western Norway is the place van Westen's collapse experiment
singles out, with February in Bergen cooling about 3.5 C per decade during a collapse
[@vanwesten2024amoc].

The law is the larger obstacle: no residence without a job or a viable business [@udi2026work],
concession rules that lean against co-ownership [@lovdata2025konsesjonsloven], and farmland
protection that resists housing clusters [@lovdata2025jordlova]. Norway ranked 2nd of 143 countries
on the WJP Rule of Law Index 2026 [@wjp2026index], and taxes include a net wealth tax
[@pwc2026norwayother].

**Search areas:** Luster (Gaupne and the Jostedalen side valleys), Sogndal (Kaupanger, Fjaerland),
Leikanger.

**Verdict:** superb water and shelter, high slope hazard, and legally among the hardest places in
Europe to build a village.

### 3.3 Inner Trondelag, `no-trondelag`

The farmland around the inner Trondheimsfjord (Steinkjer, Inderoy, Verdal, Levanger, Snasa) is
some of Norway's best, on marine clays: of the farmland NIBIO has soil-mapped, 86 percent in
Steinkjer and 87 in Inderoy is rated very good or good, though most of Steinkjer's does not drain
naturally [@nibio2026jordsmonn]. The five municipalities have 10.7
people per square kilometre of land (2026) [@ssb2026t11342]. Levanger Hospital serves the area [@wikipedia2026levanger], and the E6,
the railway and Trondheim airport make resupply easy: Steinkjer has 13,146 people
[@ssb2026urbansettlements], and the train from there to the airport takes 89 minutes
[@entur2026trondelag]. Farm properties sold in Trondelag in 2025
averaged NOK 3,340,000, about USD 343,000 per property, again with no area recorded
[@ssb2026farmprices] [@ecb2026fx].

The marine clays carry quick clay, which can liquefy and slide without warning; any parcel must be
checked against the national quick-clay maps before purchase. NVE has mapped 143 quick-clay hazard
zones in Steinkjer and 77 in Verdal [@nve2026kvikkleire], where the slide of May 1893 killed 116
people [@nve2026skredhendelser]. The region also has two plausible
wartime targets: Orland air base at the mouth of the fjord [@wikipedia2026orland] and the US Marine
Corps prepositioning sites around Vaernes [@wikipedia2026vaernes]. Snasa, inland and quieter, is
the better search area for that reason.

The legal position is the same as Sogn's: no passive residence [@udi2026work] and concession and
farmland rules that make a village hard [@lovdata2025konsesjonsloven] [@lovdata2025jordlova].

**Search areas:** Snasa, Inderoy, the upper Verdal valley.

**Verdict:** better farmland and services than Sogn, more military exposure, the same legal wall.

### 3.4 Jamtland, `se-jamtland`

Jamtland is a vast, quiet county of forest, fells and lakes, with 4.7 people per square kilometre of
land across Ostersund, Krokom, Are and Berg (2025) [@scb2026befarealtathetkon] and one real
town, Ostersund, on the Great Lake Storsjon, with 64,963
people in 2025 [@scb2026tab5557], the county hospital and its round-the-clock emergency department
[@regionjh2026sjukhus] [@vardguiden2026akutenostersund], and an airport on Froson
[@swedavia2026ostersund]. The ground around the lake is clay till and till [@sgu2026jordarter], and
its farms grow mostly ley: 8,207 of Ostersund municipality's 10,018 ha of arable land in 2025
[@sjv2026jo0104b2]. The plain lies in a rain shadow, with 500 to 700 mm of precipitation a year
[@smhi2026jamtlandsklimat], and days of dry soil are projected to roughly triple by the century's end
[@smhi2015klimatologi34]. None of Sweden's 26 areas of significant flood risk is in the county
[@mcf2026oversvamning].

Land is cheap. Eurostat's 2024 prices for Mellersta Norrland (Jamtland and Vasternorrland) are SEK
16,100 per hectare for permanent pasture and SEK 30,300 for arable land [@eurostat2026landprices],
about USD 637 and 1,199 per acre at the ECB rate of 2026-11-27 [@ecb2026fx]. Wildfire is occasional rather than frequent, though
the 2018 fire season was severe enough that Sweden asked the EU for help and received firefighters
and water-bombing aircraft from eight countries [@wikipedia2026mcf].

The legal path is narrow but real. Founders who run a genuine business, a farm, a guest operation or
a workshop, can apply for self-employment permits with SEK 200,000 in maintenance funds each
[@migrationsverket2025selfemployed]. Individuals can buy farmland without nationality limits, but a
cooperative or company buying a farm from a private seller in a sparsely populated area needs a permit
[@riksdagen2026jordforvarvslag]. The workable structure is individual founders buying first, with a
village entity formed later. A hydro scheme needs a permit from the land and environment court, since
the notification route stops at about 7 litres a second [@riksdagen2026miljobalk]
[@riksdagen2026vattenverksamheter], so power is more likely solar, wood and small wind than water.
Household water needs no permit, but a shared village well does. Homes need building permits, with
a certified control supervisor on the work, and shoreline protection keeps new buildings 100 m from
most lakes and streams [@riksdagen2026pbl] [@riksdagen2026miljobalk]. Taxes are high: municipal income tax
around 32 percent plus 20 percent national tax above SEK 643,000, and 30 percent on capital income
[@pwc2026sweden]. Sweden ranked 4th on the WJP index in 2026 [@wjp2026index].

**Search areas:** Storsjobygden (Brunflo, Lit, Hallen), Krokom, Berg.

**Verdict:** one of the three strongest European candidates. Cheap land, a hospital town, a
preparedness culture [@mcf2026booklet], low density and inland distance from the Atlantic tail risk,
offset by long winters, high tax and a residence path that only suits entrepreneurs.

### 3.5 North Savo (Kuopio), `fi-savo`

North Savo is Finnish lakeland: forest, water and small fields. Kuopio, Siilinjarvi and Tuusniemi have 35.9
people per square kilometre of land (2025), most of them in Kuopio, while Tuusniemi has 4.2
[@statfin2026vaesto]. Kuopio has a university hospital [@wikipedia2026kys], and Finland's
healthcare quality score was 95.9 in 2016 [@gbd2018haq]. Arable land in Eastern and Northern Finland
sold for EUR 5,482 per hectare in 2024 [@eurostat2026landprices], about USD 2,431 per acre
[@ecb2026fx]. Finland ranked 3rd on the WJP index in 2026 [@wjp2026index].

Finland has the most serious civil-defence culture in Europe, from the 72-hour household standard
[@72tuntia2026] to its volunteer rescue services. It also has the longest exposure to Russia: every
non-EU land purchase is screened by the Ministry of Defence, and since July 2025 citizens of
designated states are barred [@finlex2025kiinteistonhankinta]. Kuopio's airport is shared with the
Karelian Air Command [@wikipedia2026kuopioairport], so the village should be well away from the city.
The lakeland is flat and every hydropower plant needs a permit whatever its size
[@finlex2025vesilaki], so wood, solar and heat storage fit better.

An owner may take water for ordinary use on the property without a permit [@finlex2025vesilaki].
Outside a detailed plan a house site must be at least 1,000 m2 and handle its own water and
wastewater without harm [@finlex2026rakentamislaki]. Precipitation is 550 to 650 mm in an average
year and the growing season 155 to 180 days [@ilmastoopas2026pohjoissavo]. None of Finland's 18 areas
of significant flood risk is in North Savo [@syke2024tulvariskialueet].

The Aliens Act has no residence ground for people of independent means: permits serve work,
business, Finnish descent or another special reason [@finlex2026ulkomaalaislaki]. Taxes include
municipal income tax of 4.70 to 10.90 percent on top of the national scale [@pwc2026finland].

**Search areas:** Tuusniemi, Nilsia, Rautavaara or Vierema.

**Verdict:** strong services, cheap land and a resilient society, set against front-line geography
and a residence path open only to workers and entrepreneurs.

### 3.6 Sutherland, Scottish Highlands, `uk-sco-highlands`

Sutherland is the emptiest of the European candidates: its two council wards have 2.2 people per
square kilometre of land (mid-2024) [@nrs2026wardestimates] [@sg2026landarea].
It is English-speaking, rainy, and full of burns falling off the moors, ideal for small hydro.
None of the land around Lairg, Rosehall and Bonar Bridge is prime: the best is class 3.2 near Ardgay
and class 4 in places, fit mainly for grass with short arable breaks, and most is improved grassland
or rough grazing [@hutton2026lcasoil] [@soils2024lcanational]. The season is short, and the nearest
full acute hospital is Raigmore in Inverness [@wikipedia2026raigmore], roughly an hour to an hour
and a half from Lairg (estimate). Moorland fires in dry springs are a real hazard: from 2009 to 2020
the Highland council area had more wildfires than any other in Scotland, and 43 percent of its
larger ones came in April [@govscot2022wildfireirs].

The rivers are large, the Oykel's lowest daily flow in 48 years still about 27,000 m3 a day, but
the rock holds little groundwater [@nrfa2026sutherland] [@bgs2026hydrogeology]. Taking under
10 m3 of water a day needs no application and up to 50 m3 only a registration [@easr2018sch9]
[@sepa2026easrsc043], but a hydro scheme needs a full SEPA permit, which stops abstraction below a
hands-off flow, and planning permission [@sepa2026hydropermit] [@sepa2025watg043] [@tcpsa1997s28].
Homes need a building warrant before work and a completion certificate after it [@bsa2003s8]
[@bsa2003s17]. Alness and Dingwall, each over 5,000 people in mid-2020 [@nrs2022settlements], are
under an hour from Lairg on routing estimates, though the direct road, the B9176, had a landslide
at its North Struie junction in 2023 [@osrm2026sutherland] [@bgs2026landslides].

Land is open to anyone; the 2025 land reform touches only holdings over 1,000 hectares
[@lra2025scotland]. Crofting, with its shared grazings and residence duty within 32 km
[@wikipedia2026crofting], is a living model of a dispersed smallholding community. Farmland in the
Highlands and Islands sold for an average of GBP 7,578 per hectare over 2020 to 2024 and GBP 9,497 in
2024, the lowest of Scotland's five regions in every year [@slc2025landmarket].

The obstacle is residency: a sponsored job at GBP 41,700 or more [@govuk2026skilledworker] and a
settlement wait rising to 10 years [@homeoffice2026earnedsettlement]. The UK is also the only
nuclear-weapon state among these countries, with its Trident force on the Clyde [@wikipedia2026clyde].
Its political stability estimate for 2025, 0.29, is the lowest of the ten [@worldbank2026wgi], and
it slipped from 14th on the WJP index in 2025 to 18th in 2026 [@wjp2025index] [@wjp2026index].

**Search areas:** Strath Oykel and Rosehall, the Kyle of Sutherland (Bonar Bridge and Ardgay),
Strathnaver.

**Verdict:** free land market, poor soils, and a residency door that is effectively shut for
ordinary Americans.

### 3.7 West of Ireland (Mayo and Galway), `ie-west`

South Mayo and east Galway are green, wet, gently rolling country with lakes (Mask, Corrib, Carra)
and small towns. Mayo and Galway, with Galway City, have 35.4
people per square kilometre (2022), and Mayo alone 24.7 [@cso2025cpni06].
Mayo University Hospital in Castlebar [@wikipedia2026mayohospital] and University Hospital Galway
[@wikipedia2026uhg] are within reach, and Ireland's healthcare quality score was 94.6 in 2016
[@gbd2018haq].

Land in the Northern and Western region cost EUR 14,851 per hectare for grassland in 2024 and EUR
25,919 per hectare for arable land in 2023 [@eurostat2026landprices], about USD 6,585 and 11,493 per
acre [@ecb2026fx]. The old consent rule for non-Irish buyers of farmland was repealed in 2005
[@isb2005landact]. Ireland is neutral, outside NATO [@wikipedia2026neutral], and has no major military targets.

Residency is possible for people of means through Stamp 0 [@irishimmigration2025retire], which
suits retirees and remote-income households that do not need Irish jobs, but bars work. Planning is
the harder problem. Mayo presumes in favour of single rural houses outside the areas of strong urban
influence around its larger towns, Ballinrobe among them, but asks for a long-standing local link on
lakeshores, coasts and scenic routes [@mayo2025cdpvol1]; Galway asks applicants in Tuam's urban
fringe to come from within 8 km [@galway2022cdpch4]. Both policies are written for one house at a
time, so a cluster of new homes needs a special case. Building control lets a single new dwelling
opt out of statutory certification and its owner act as builder [@isb2015si365], and a house may
have its own well and treatment system [@epa2021dwwtscop], but a shared system discharging more than
5 cubic metres a day needs a licence [@lrc2024lgwp1977].

Water is easy to hold and hard to use for power. A well for one dwelling is exempt, and abstractions
under 25 cubic metres a day need neither registration nor licence [@isb2024si419]
[@epa2026abstractionlicence]. Hydro is the opposite: no exempted development class covers it
[@isb2007si83], diverting a stream is an abstraction under the 2022 act, whose section 87 lets only
the ESB apply for a hydro-electric licence [@isb2022act48abstractions], and the Erriff and Doo Lough
waters that give the best head are a special area of conservation for salmon and freshwater pearl
mussel [@npws2021sy001932]. The ground splits the same way: fine loamy soils over limestone around
Ballinrobe and Tuam, podzols and peat in the mountain valleys [@teagasc2026isis], and landslide
records that cluster near Erriff and Doo Lough but not near Ballinrobe [@gsi2026geohazardsrest].
Rain is reliable (about 1,343 mm a year at Ballinrobe) [@met2023rainfallgrid9120], but the limestone
is karst, where well yields vary [@gsi2026aquifercats]. Cloughjordan's route, land next to an existing
village developed under a plan, took four years [@wikipedia2026cloughjordan]. The climate is mild
and likely to stay so, with the AMOC tail as the long-term risk that Ireland's weather service has
already raised with the government [@reuters2025icelandamoc]. Ireland's modelled crop and fish
production falls 97.4 percent in the 150 Tg case [@xia2022si], so food stores matter.

Ireland ranked 8th on the WJP index in 2026 [@wjp2026index]. Income tax is 20 and 40 percent plus
the Universal Social Charge [@pwc2026ireland].

**Search areas:** south Mayo around Ballinrobe and Lough Mask, the Erriff and Doolough valleys for
micro hydro, north-east Galway near Tuam.

**Verdict:** the strongest European option for a US-founded group: English-speaking, neutral, an
open land market and a real (if expensive) residence path. Planning and the cost of Stamp 0 are the
constraints to solve.

### 3.8 Faroe Islands, `fo-faroe`

The Faroes are steep, treeless basalt islands with rain on most days, tight-knit villages and an
economy built on fish. Almost nothing grows in fields beyond grass and small potato plots; hydro
and wind already feed the grid. The islands are self-governing within the Kingdom of Denmark and
outside the EU [@faroegov2026permits].

They are closed in both directions that matter: non-Nordic citizens need a work and residence permit
[@faroegov2026permits], and foreign buyers need government permission unless they have lived five
years in the Kingdom [@kvf2021propertyties]. The Faroes are not covered by the WJP index, WGI, IPRI
or the Xia tables, and the Faroese immigration site could not be reached from this machine, so
confidence in this entry is low. Their position in the North Atlantic puts them at the
centre of the AMOC tail risk [@vanwesten2024amoc] [@drijfhout2025amoc].

Only 3 ha of the islands grow annual crops, and 5 to 6 percent of the land is cultivated, mostly for
hay [@dce2022sr518]. Rain falls on 245 to 273 days a year at Sandur and Torshavn [@dmi1998tr9814],
but dry spells come: in 2019 Vaga and Kvivik municipalities ran short of water [@kvf2019vatntrot],
and November 2023 was the driest since 1875 [@vedur2026nov]. Slides are the main natural hazard:
the islands are highly susceptible to them [@dahl2010faroelandslides], slides closed roads in 2021,
2022, 2024 and 2026 [@kvf2021hulkavegur] [@kvf2022elduvik] [@kvf2024kollafjordur]
[@kvf2026fuglafjordur], and a 2024 summary by Faroese agencies recommended a preparedness plan for
them [@us2024vedurlagsdagur]. Groundwater is public
property, used even in one's own household only under licence [@logir2023grundvatn], and a hydro
plant above 11 kW needs a licence weighed against SEV's right to the water power
[@logir2024elveiting]. Inside a building bylaw area nothing may be built or subdivided except as the
bylaw allows [@logir2025byarskipanir], and the bylaw for Kirkjubour and Velbastadur allows one house
per farm tenancy in its farmhouse zone [@torshavn1987byggisamtykt]. The National Hospital in
Torshavn has an emergency department and operating theatres [@sjukrahus2026deildir]; the Eysturoy
tunnel puts Runavik and Strendur 16 minutes from Torshavn [@tunnil2026eysturoy], and the bus from
Sandur takes under an hour [@ssl2026route650].

**Search areas:** southern Streymoy, Eysturoy, Sandoy.

**Verdict:** a remarkable community, not a realistic home for a US-founded village.

### 3.9 Graubunden, Switzerland, `ch-graubunden`

The Domleschg, Schams and Lumnezia valleys are sunny, terraced and close to Chur. Surselva and Viamala
have 18.3 people per square kilometre (2025), though about two fifths of the land is rock, scree,
glacier or water [@bfs2026statpop] [@bfs2026arealstatistik]. Switzerland has the highest property-rights
score of the ten, 8.008 in the 2025 IPRI [@pra2025ipri], a policy of a shelter place for every
inhabitant [@babs2025schutzbauten], and long-standing armed neutrality [@wikipedia2026neutral].

The mountains are moving. Above the village of Brienz/Brinzauls in the canton a large rock mass is
sliding, and the village was evacuated in May 2023 and again in 2024 [@wikipedia2026brienz]. Rockfall,
debris flows and landslides are a central hazard here, and warming adds glacier loss and summer
drought in inner valleys.

Snowmelt gives about 40 percent of Switzerland's yearly runoff [@bafu2026trockenheit], but dry years
come: 2018 was extraordinarily dry [@gr2019awnwaldbrand2030], and at the end of November 2026 the
national drought platform put its Surselva and northern Mittelbunden regions at a dryness seen every
5 to 10 years [@bafu2026trockenheit]. Springs and groundwater belong to the land they rise from
[@fedlex2026zgb], but taking water from a stream needs a permit and must leave water in it
[@fedlex2025gschg], and every hydro plant, however small, needs a concession from its municipality
and the cantonal government's approval [@gr2026aevverfahren]. Spital Thusis, 2.9 to 10.5 km in a
straight line from the Domleschg and Schams villages, runs an emergency station around the clock and
puts trauma surgery first [@spitalthusis2026notfall] [@spitalthusis2026chirurgie], and Lumnezia is
7.0 to 15.7 km from the regional hospital in Ilanz [@rss2026ilanz], distances computed from
swisstopo coordinates [@swisstopo2026alpscoords]. Chur, with 39,753 people in 2025
[@bfs2026statpop] and the canton's central hospital [@ksgr2026], is 21 to 43 minutes away on
routing estimates [@osrm2026alps].

For a US group, Lex Koller decides it: without a C settlement permit, a non-EU resident can buy only
a main residence where they actually live, and non-residents need authorisation
[@gr2025lexkoller] [@bj2026lexkollerfaq]. Residence itself is open to non-EU nationals only through
a qualified job or, from age 55, a retirement permit for people with ties to Switzerland, granted at
the canton's discretion [@fedlex2026aig] [@fedlex2026vzae] [@sem2026weisungenaig]. Outside building
zones only buildings that farming needs or that must stand there can be allowed, every permit needs
serviced land [@fedlex2026rpg], and farmland may be sold only to people who farm it themselves
[@blw2025bodenrechtfaq]. The canton publishes no farmland prices [@gralg2026bodenrecht]. Cantons and
the federal level tax income and net wealth [@pwc2026switzerland] [@pwc2026swissother].

**Search areas:** Domleschg, Schams, Lumnezia.

**Verdict:** an exemplary civil-defence state that a foreign group cannot practically settle in.

### 3.10 Pinzgau, Austria, `at-alps`

Pinzgau is an alpine district of hay meadows, dairy farms and steep side valleys around Zell am See
and Saalfelden. The district has 34.1 people per square kilometre (2026), but only 15 percent of it
is fit for farms, homes and roads, which puts 228 people on each square kilometre of that
[@statistikat2026bevbezirke] [@statistikat2026dsr]. Austria is neutral and outside NATO
[@wikipedia2026neutral], and its
healthcare quality score was 93.9 in 2016 [@gbd2018haq].

Land is the most expensive in this study: grassland EUR 59,100 and arable land EUR 90,900 per hectare
in Salzburg state in 2024 [@eurostat2026landprices], about USD 26,205 and 40,306 per acre
[@ecb2026fx]. Every farmland transfer needs consent and usually goes to a working farmer, and non-EU
buyers need further consent [@ris2025sbggvg]. Residency is quota-limited with German required
[@migrationgvat2026settlement]. Taxes reach 55 percent above EUR 1 million [@pwc2026austria].
Torrents, debris flows and avalanches are mapped hazards, and side valleys need careful checking.
The valley floors flood: the summer 2021 flood in upper Pinzgau was the third in 16 years
[@sbg2026hwoberpinzgau], and the 2020 draft of the national flood-risk plan lists the Saalfelden
basin, Mittersill and Rauris among its areas of significant flood risk [@bmlrt2020rmp2021].

A landowner may use groundwater for house and farm needs without a permit when the take is in
proportion to the land, and the district authority permits hydro plants of up to 500 kW
[@ris2026wrg1959]; 291 of Salzburg's 510 hydro plants are under 100 kW [@sbg2024wasserkraft]. In
green land a building is allowed only if the zoned use needs it [@ris2026sbgrog2009]. The
Tauernklinikum's Zell am See site, a certified trauma centre with intensive care
[@tauernklinikum2026trauma] [@tauernklinikum2026standorte], is 9.9 to 11.8 km in a straight line
from the Saalfelden basin and 22.3 to 30.7 km from Stuhlfelden and Hollersbach, which lie 3.5 to
4.9 km from its smaller Mittersill site, distances computed from OpenStreetMap coordinates
[@osm2026alpsnominatim]. Every municipality without a professional brigade must keep a volunteer
one, and the law ties active service to age, fitness and reliability, not nationality
[@ris2026sbgfwg].

**Search areas:** upper Pinzgau side valleys (Hollersbach, Stuhlfelden), the Saalfelden basin, the
Rauris valley.

**Verdict:** neutral and well run, but priced and regulated for farmers, not for incoming villages.

### 3.11 Central Portugal (Cova da Beira and Serra da Estrela), `pt-centro`

Below the Serra da Estrela, the Cova da Beira around Covilha and Fundao is an irrigated orchard
valley, and the mountain valleys above it (Manteigas in the Zezere glacial valley, the Gouveia
uplands) have streams, terraces and many abandoned stone hamlets. The five municipalities have 54.5
people per square kilometre (2025), from Covilha's 91.9 to Manteigas's 24.2
[@ine2026pop0012918] [@ine2026area0011866].

Portugal is the easiest legal door in Europe for ordinary Americans: the D7 at EUR 920 a month and
EUR 11,040 in savings [@portugalist2026d7], and foreigners hold the civil and property rights of
citizens [@dre2005crp] [@dre2026codigocivil]. Eurostat's provisional 2024 prices for the Centro
region are EUR 30,089 per hectare for grassland and EUR 57,907 for arable land, against EUR 36,067
and 76,556 nationally [@eurostat2026landpricespt]. The regional average includes the coast, so
interior mountain land likely costs less (estimate).

Building is the hard part. Subdivision is forbidden on rustic land, Fundao allows one building with
at most two homes on each plot [@fundao2023pdm], and Manteigas admits new rural homes only for people
who farm [@manteigas2023pdm]. Making rustic land urban is exceptional and needs a detailed plan
[@dre2025rjigt]. A new house needs a full licence and a registered builder [@dre2026rjue]
[@dre2018lei41construcao], and high fire-hazard zones bar new building outside rural settlements
[@dre2026sgifr]. Rebuilding an existing house needs neither licence nor notice [@dre2026rjue], so the
lawful village here is a restored hamlet, capped by what stood before. Water from one's own spring or
well needs only a notice with a small pump [@dre2023lei58agua] [@dre2023dl226a2007], while hydro needs
a concession awarded by competition, and Manteigas forbids it in the park's highest protection level
[@manteigas2023pdm]. The nearest medical-surgical emergency departments are in Covilha and Guarda
[@sns2026urgencias].

Fire is the reason this region is not the first choice. The Pedrogao Grande fires of June 2017 killed
66 people [@wikipedia2017pedrogao]. In August 2025 the Piodao and Arganil fire burned 64,721 hectares,
the Sabugal fire 27,387 hectares and a Covilha fire 1,022 hectares, and over 200,000 hectares, 2.3
percent of the country, had burned by 17 August [@wikipedia2025ptfires]. The Mediterranean is among
the regions where drought is projected to increase [@ipcc2021spm], and droughts already recur: by
area the one of 2005 was the worst in 60 years [@ipma2006clima2005], and at the end of August 2022,
with soils in the Guarda district at wilting point [@ipma2022verao], the Serra's irrigated meadows
were mostly dry while farms in the Cova da Beira irrigation scheme kept irrigating without
restriction [@gpp2022seca], on water from the Sabugal dam [@dgadr2024covadabeira]. Fire also brings
floods: after the August 2022 fire, flash floods hit Sameiro and Vale de Amoreira in Manteigas
[@icnf2023reepnse], and in November 2025 APA proposed the Zezere floor below Manteigas town as an
area of significant flood risk [@apa2025aprirh5a]. A village here is viable only on
irrigated valley-floor land with cleared, grazed surroundings, stone buildings, defensible space and
its own water reserves, and even then evacuation plans are part of daily life.

Portugal's modelled crop and fish production falls 96.5 percent in the 150 Tg case [@xia2022si];
its healthcare quality score was 85.7 in 2016, the lowest of the ten [@gbd2018haq]. Income tax runs
from 12.5 to 48 percent [@pwc2026portugal]. Portugal ranked 27th on the WJP index in 2026
[@wjp2026index].

**Search areas:** Manteigas, the Gouveia and Folgosinho uplands, the Cova da Beira floor toward
Fundao.

**Verdict:** the easiest place for Americans to arrive and the hardest to keep safe from fire. A
strong second-tier option if the site is chosen for fire first.

## 4. Comparison

### 4.1 Country indicators

| Country | WJP 2025 score (rank) | WJP 2026 rank | WGI political stability 2025 | IPRI 2025 | HAQ 2016 |
|---|---|---|---|---|---|
| Iceland | not covered | not covered | 1.32 | 7.523 | 97.1 |
| Switzerland | not covered | not covered | 1.12 | 8.008 | 95.6 |
| Norway | 0.89 (2) | 2 | 1.08 | 7.347 | 96.6 |
| Finland | 0.87 (3) | 3 | 0.96 | 7.538 | 95.9 |
| Sweden | 0.85 (4) | 4 | 0.85 | 7.561 | 95.5 |
| Ireland | 0.82 (8) | 8 | 0.75 | 7.594 | 94.6 |
| Portugal | 0.67 (29) | 27 | 0.70 | 7.102 | 85.7 |
| Austria | 0.79 (12) | 11 | 0.53 | 7.741 | 93.9 |
| United Kingdom | 0.78 (14) | 18 | 0.29 | 7.438 | 90.5 |
| Faroe Islands | not covered | not covered | not covered | not covered | not reported |

Sources: [@wjp2025ruleoflawindex] [@wjp2026index] [@worldbank2026wgi] [@pra2025ipri] [@gbd2018haq].
WJP ranks are of 143 countries; its 2026 country releases give ranks but not scores, so the data file
records the 2025 score. For comparison, the United States scored 0.68 (27th) on the 2025 WJP index
[@wjp2025ruleoflawindex] and 7.655 on the 2025 IPRI [@pra2025ipri].

On governance and healthcare all ten are strong, and the spread among them is smaller than the gap
between any of them and most of the world. The deciding differences are elsewhere.

### 4.2 Land prices

| Region | Price basis | USD per acre |
|---|---|---|
| Jamtland | Mellersta Norrland pasture to arable, 2024 | 637 to 1,199 |
| North Savo | Eastern and Northern Finland arable, 2024 | 2,431 |
| Sutherland | Highlands and Islands farmland sales, mean of 2020 to 2024 and of 2024 | 4,024 to 5,043 |
| West of Ireland | Northern and Western grassland (2024) to arable (2023) | 6,585 to 11,493 |
| Central Portugal | Centro grassland to arable, 2024 (provisional) | 13,342 to 25,677 |
| Pinzgau | Salzburg grassland to arable, 2024 | 26,205 to 40,306 |
| Sogn, Trondelag | Average farm property, 2025 (no area) | about 316,000 and 343,000 per property |
| Iceland, Faroes, Switzerland | None published or retrieved | unknown |

Sources: [@eurostat2026landprices] [@eurostat2026landpricespt] [@slc2025landmarket]
[@ssb2026farmprices], converted at ECB reference rates of 2026-11-27 [@ecb2026fx]. Norway reports
almost no sales of bare land [@eurostat2026lprmetano], and Graubunden publishes no farmland prices
[@gralg2026bodenrecht].

### 4.3 Ranking for a US-founded group

1. **West of Ireland.** The only English-speaking, neutral option with an open land market and a
   residence path that does not depend on a local job. Weaknesses: Stamp 0 costs EUR 50,000 a year
   per person and bars work, rural planning resists clusters, and the AMOC tail.
2. **Jamtland.** Cheapest good land, a hospital town, deep preparedness culture, low density and less
   Atlantic exposure. Weaknesses: residence only for entrepreneurs, permits for company purchases,
   high tax and long winters.
3. **Central Portugal.** Easiest residence and land, mild winters and many hamlets to restore.
   Weakness: wildfire at a scale that can overwhelm any village, and a drying climate.
4. **North Savo.** Cheap land, a university hospital and the best preparedness culture in Europe.
   Weaknesses: defence screening of every purchase, a front-line geography and an air command in
   Kuopio, and residence only for workers and entrepreneurs.
5. **North Iceland.** The best physical refuge for a nuclear winter and outstanding healthcare.
   Weakness: residency and land both require an Icelandic job first.
6. **Inner Trondelag** and 7. **Sogn**. Excellent state and water; residency and concession law make a
   village very hard, and Trondelag has nearby military targets while Sogn has slope hazards.
8. **Sutherland.** Open land, English, superb hydro; poor soils and no realistic residency route.
9. **Pinzgau.** Expensive land reserved for farmers and quota-limited residency.
10. **Faroe Islands.** Closed to non-Nordic settlement and purchase.
11. **Graubunden.** Lex Koller and Swiss zoning close the door.

Against the North American benchmark used across Asylon (an inland Northwest US county scoring about
8 to 9 on building and density rules), every European region scores lower on the legal fields. The
European sites win instead on healthcare, on rule-of-law and stability indicators, on preparedness
culture, and in the case of Ireland, Austria and Switzerland on distance from the nuclear-weapons
system. A US-founded group that wants a European presence should plan for one of two shapes: a small
founding household or two in Ireland, Sweden or Portugal that grows as members secure their own
residence, or a partnership with a European entity whose members already have the right to live
there.

## 5. Gaps and what to verify next

- **Switzerland:** Graubunden's own water and building laws, which could not be opened; winter road
  closures on the routes to Chur and Ilanz; farmland prices, which the canton does not publish.
- **Austria:** soil and drought data for Pinzgau itself (only state-wide figures were found);
  hazard-zone maps for the search areas; whether the Mittersill hospital runs an emergency
  department; Austria's data retention rules and military intelligence law.
- **Finland:** the immigration service's own permit guidance (its site refused automated reads);
  Kuopio's building ordinance, which sets local site sizes.
- **Sweden:** police practice on protection permits under the 2026 weapons act; landslide maps for
  the Storsjon plain.
- **Norway:** the income test for self-employed permits (regulation section 6-18); per-hectare farm
  prices, which no official series gives; quick-clay and avalanche maps for the search areas (only zone counts per municipality were
  read); soil quality in inner Sogn, where too little farmland is mapped for NIBIO to report it; and a
  direct measure of how newcomers are welcomed, for which only volunteering figures were found.
- **Scotland:** land prices for Sutherland itself rather than the Highlands and Islands as a whole; NPF4 and Highland rural housing policy for clustered
  homes; whether ground near Lairg lies in a Loch Shin reservoir inundation area; winter drive times
  over the Struie and rail times from Lairg.
- **Ireland:** whether section 87 of the 2022 abstractions act bars a private micro hydro licence;
  which Galway rural housing zone covers the country around Tuam (Map 4.1 was not read); how Mayo
  or Galway would treat a cluster of homes on one holding.
- **Portugal:** land prices for the interior rather than the whole Centro region; which RAN, REN and fire-hazard zones
  cover a given parcel, and whether Covilha's 2026 plan revision has been approved; confirmation of the D7 figures on the official visa
  site; the nationality period now in force; whether the Civil Code's reciprocity rule has ever been
  applied to a purchase of land; whether snow closes the EN 232 to Manteigas; a direct measure of how
  newcomers are welcomed, for which only census figures were found; how often the police grant a
  self-defence licence; and military signals intelligence.
- **Iceland and the Faroes:** land prices; Iceland's building regulation (only the act was read),
  soil surveys, drive times and winter road closures; the final Met Office hazard survey for
  Eyjafjardarsveit (only a 2026 draft was read) and the plan's printed pages 68 to 69, missing from
  the scan; Faroese population density, wealth and property tax; an official Faroese landslide
  hazard map, fire records, a Faroese Storegga run-up height and the Storegga papers themselves
  (only abstracts were read); the 2023 Torshavn rainfall, on which Hagstova's table and a talk
  drawing on the Met Office archive disagree; whether EU decision 2010/146 still covers the Faroes'
  2020 data protection act; and what the Danish military intelligence act says and whether it
  reaches the Faroes.
- **All regions:** every score now cites a source, and the data check fails on one that does not;
  firearms entries are legal context only, and hospital distances are estimates.
