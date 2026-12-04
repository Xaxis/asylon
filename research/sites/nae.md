# North American candidate sites

Research track: sites-nae. Current as of 2026-11-30.

This track covers the eleven candidate regions in `data/regions.csv` with group `nae`: the Northeast
Kingdom of Vermont, Coos County in New Hampshire, northern Maine, the Upper Peninsula of Michigan,
the Arrowhead of Minnesota, the Allegheny Highlands of West Virginia, the Cumberland Plateau of
Tennessee, the Missouri Ozarks, the Blue Ridge of western North Carolina, the Annapolis Valley of
Nova Scotia and the Temiskaming clay belt of northern Ontario. The structured data is in
`data/sites/nae.json`, and every source is in `research/sources/sites-nae.json`.

Distances to nuclear targets, cities, highways and volcanoes, earthquake counts, climate normals,
relief and geomagnetic latitude are computed by scripts from each region's point and are not
repeated here. This write-up covers what scripts cannot compute: law, land, hazard history,
hospitals, taxes and the people already living there.

Three notes on the evidence:

- **Search ran out.** The web search budget ran out early in this track. Most facts therefore come
  from primary sources opened directly: state statutes, federal datasets queried through their
  public APIs, Redfin's listing map, NOAA's state climate summaries and Wikipedia's dated pages.
  Several facts that matter could not be read. The biggest are Tennessee's list of counties that
  have opted out of residential building standards, West Virginia's state water and dam rules, and
  most Canadian building and hydro rules. Those gaps are marked unverified, not filled from memory.
- **Some scores are judgment.** Where a score rests on judgment and not on an opened source, its
  note in the data file says so.
- **Background is unsourced.** Descriptions of landscape and soils are background for orientation
  and are not separately sourced. The legal, price, hazard and healthcare facts are sourced.

## At a glance

For a group of ordinary Americans who want 10 to 100 people on one holding, the deciding questions
in this group are not climate or water. Every region here has water. What decides is how the law
treats a village of shared buildings, and how often the valley floods.

- **Strongest: the Missouri Ozarks.** Its counties are third class, which cannot adopt a building
  code at all, and may zone or set subdivision rules only after a public vote
  [@moauditor2023ozarkco] [@morev2026bldgcodeclasses] [@morev2026planningvote]
  [@morev2026countyzoning]. What a village of many homes does need are state sewage and drinking
  water permits [@mocsr2026housingdev] [@mocsr2026pwspermit]. An intentional community, East Wind,
  has lived there since 1974 [@eastwind2026history]. Land-only listings of 20 to 160 acres in
  Ozark and Douglas counties ask a median of about 4,500 USD an acre, and about 3,900 for the 40 to
  120 acres a village needs [@redfin2026ozarks40].
- **Close behind: the Allegheny Highlands of West Virginia and northern Maine.**
  - In West Virginia the state building code reaches only where a county adopts it
    [@wvsfm2022buildingcode]. Pocahontas County publishes no building code, zoning or subdivision
    ordinance [@pocahontas2026ordinances], and property tax is 0.35% [@taxfoundation2026property].
    Landslides and flash floods are the price [@fema2025nri].
  - In Maine towns of 4,000 or fewer need not enforce the code [@mrsa2026mubec], and land is the
    cheapest in the group, about 2,000 USD an acre [@redfin2026nmaine]. Hospitals are far.
- **Good, with one hard constraint each: the Cumberland Plateau of Tennessee and western North
  Carolina.**
  - Tennessee has no income tax and a full hospital in Crossville [@hifld2018hospitals]. Its
    building opt-out has to be renewed after every county election [@tncode2024buildingexempt],
    and its streams fall under TVA's approval rule [@lii2026tva26a].
  - North Carolina has the best intentional community precedents in the country nearby
    [@wiki2026celo] [@earthaven2026home]. Helene showed what its valleys can do [@wiki2026helene].
- **Harder:**
  - Vermont: Act 250 starts at 10 housing units [@vtleg2026act250], and the fire code treats a
    cooperative as a public building [@vtleg2026publicbuilding].
  - Michigan: the state enforces its construction code everywhere [@mcl2026constructioncode].
  - Minnesota: a village of more than 25 people should expect a water permit
    [@mnstat2026appropriation].
- **Hardest for US founders: the two Canadian regions.** They have the best soils and a calm
  society. But they add residency, Crown ownership of water [@nsleg1995environment], non-resident
  property taxes [@ns2026nrdtt] [@ontario2026nrst] and codes enforced everywhere
  [@nsleg1989buildingcode].

## 1. What runs across the regions

### 1.1 Small hydro: the federal layer and the state layer

Every US region shares the same federal layer for a micro hydro plant:

- **Non-navigable streams.** Federal Power Act section 23(b) requires anyone building a dam on a
  non-navigable stream that Congress can reach under the Commerce Clause to file a Declaration of
  Intention with FERC. If FERC finds no effect on interstate commerce, and no public lands are
  involved, "permission is granted to construct such dam or other project works in such stream upon
  compliance with State laws" [@lii2026fpa817]. That is the normal route for an off-grid plant on a
  private brook.
- **Larger projects.** A case-by-case exemption from licensing is available up to 10,000 kW
  [@lii2026purpa2705].

The state layer is what differs:

| Region | State or provincial rule for a small hydro plant |
|---|---|
| Vermont | Any change to a watercourse needs a stream alteration permit [@vtleg2026streamalteration]. |
| New Hampshire | Dam safety starts at 6 feet [@nhrsa2026dams]. |
| Maine | Every hydropower project needs a state permit [@mrsa2026hydro]. |
| Michigan | Any structure on a stream bottom needs a permit [@mcl2026part301]. |
| Minnesota | Any change to public waters needs a permit [@mnstat2026publicwaters]. |
| Tennessee | TVA must approve any obstruction on a Tennessee River tributary [@lii2026tva26a]. |
| Missouri | Dam safety law does not apply below 35 feet [@morev2026dams]. |
| West Virginia | Dam safety starts at 25 feet and 15 acre-feet, or 6 feet and 50 acre-feet [@wvcode2026s22143]. |
| North Carolina | Dams under 25 feet or 50 acre-feet are exempt unless failure could cost lives [@ncgs2026dams]. |
| Nova Scotia | Any dam and any watercourse alteration needs approval, on water owned by the Crown [@ns2026activities] [@nsleg1995environment]. |

The resource itself varies by an order of magnitude. A 2006 Department of Energy assessment of
feasible small and low-power hydro gives, per state and divided by land area by this track's
script, about these figures in average kW per square mile [@doe2006lowpowerhydro]
[@census2024gazetteer]:

| State | Average kW per square mile |
|---|---|
| Vermont | 23.5 |
| West Virginia | 20.1 |
| New Hampshire | 19.4 |
| Tennessee | 15.9 |
| Maine | 14.0 |
| Missouri | 11.6 |
| North Carolina | 7.2 |
| Michigan | 2.3 |
| Minnesota | 1.8 |

Statewide totals include big rivers and flat lowlands, so they are a coarse guide to small streams.
They still separate the mountain states from the Great Lakes states.

### 1.2 How the numbers were gathered

**Land prices.**

- **What was counted.** Active Redfin land listings of 20 to 160 acres, read on 2026-11-30 from
  Redfin's map search (up to 350 listings per county) for the counties around each region point.
- **How they are reported.** As the interquartile range in USD per acre, with the median. A count
  of listings that mention a brook, creek, river, spring or pond is given separately.
- **Benchmark.** USDA's 2026 state farm real estate averages [@usda2026landvalues].
- **Canada.** Nova Scotia comes from RE/MAX listings, most of which include a house
  [@remax2026annapolis], converted at the Bank of Canada rate of 1.4247 CAD per USD for 2026-11-27
  [@boc2026fx]. Timiskaming comes from the 2021 Census of Agriculture's value of farm land and
  buildings per acre, because no listing data could be read [@statcan2022farmcapital].

**Hazards.**

- **Risk ratings.** FEMA's National Risk Index, December 2025 release [@fema2025nri].
- **Disaster history.** The count of major disaster declarations naming each county from fiscal
  2010 to November 2026, from OpenFEMA [@fema2026declarations].
- **Wildfire Risk to Communities.** The USDA Forest Service site could not be read by script, so
  FEMA's wildfire rating stands in for it.

**Hospitals.**

- **Source.** Hospitals, beds and trauma levels come from the HIFLD hospital layer (source dates
  2017 to 2018, so some names have changed) [@hifld2018hospitals].
- **Distances.** These are straight-line from the region point. Drive times are longer, often by
  half again in the mountains.

**Taxes.** Tax figures are the Tax Foundation's 2026 tables [@taxfoundation2026income]
[@taxfoundation2026sales] [@taxfoundation2026property].

### 1.3 The climate haven question

Several of these regions are often called climate havens, the Upper Peninsula and the Arrowhead
most of all. NOAA's 2025 state climate summaries support part of the claim and undercut the rest.

The northern states have warmed the most since 1900:

| State | Warming since 1900 |
|---|---|
| Maine | more than 3.5°F |
| New Hampshire | almost 3.5°F |
| Vermont | more than 3°F |
| Michigan | more than 3°F |
| Minnesota | more than 3°F |

Sources: [@noaa2025me] [@noaa2025nh] [@noaa2025vt] [@noaa2025mi] [@noaa2025mn].

The southern states have warmed less: Tennessee a little over 0.5°F, West Virginia and Missouri
more than 1°F, and North Carolina almost 1.5°F [@noaa2025tn] [@noaa2025wv] [@noaa2025mo]
[@noaa2025nc]. The southern states face more intense droughts and heat waves, and in North Carolina
rising hurricane rainfall [@noaa2025tn] [@noaa2025mo] [@noaa2025nc].

**What holds up.** The northern regions will keep their water, and their short seasons will
lengthen. For farming that is mostly a gain.

**What does not.** Haven does not mean safe from extreme rain:

- Vermont and New Hampshire had federal flood and landslide disasters in July 2023 and twice in
  July 2024 [@fema2026declarations].
- Helene dropped more than 30 inches on a North Carolina mountain county far from the coast
  [@wiki2026helene].
- Minnesota's summary warns that rising temperatures will make droughts more intense
  [@noaa2025mn].

The honest reading is that the north gets a longer, wetter season with heavier storms, and the
south gets hotter, drier summers with heavier storms.

## 2. Region by region

### 2.1 Northeast Kingdom, Vermont (`us-vt-nek`)

**The land.** The Kingdom is Orleans, Caledonia and Essex counties, with 63,546 people in 2020
[@wiki2026nek], or 12.4 people per km2 in 2024 [@census2024popest] [@census2024gazetteer]. Glacial
drift gave it "its soil and its surface stones and boulders" [@wiki2026nek]. That means workable
dairy and hay land that must be cleared of stone and limed.

**Strengths.**

- **Land prices.** They are moderate for New England. The middle half of 47 listings ran 2,878 to
  6,000 USD an acre, with a median of 4,372; 29 of them mention water [@redfin2026nek].
- **Wildfire.** Risk is Very Low in all three counties [@fema2025nri].
- **Services.** St. Johnsbury (7,385 people) and Lyndon (5,651) are about 20 km from the point
  [@census2024citypop]. Northeastern Vermont Regional Hospital, a 25-bed critical access hospital,
  is 23 km away [@hifld2018hospitals].
- **Culture.** The Bread and Puppet Theater moved to a farm in Glover in the 1970s
  [@wiki2026breadpuppet].

**Weaknesses.** The law is the problem.

- **Act 250.** It applies to housing of "10 or more units" built by one person within five miles in
  five years. It also applies to commercial use of more than 10 acres in towns without zoning, and
  to any development above 2,500 feet [@vtleg2026act250]. A village is possible, but it needs a
  full Act 250 permit.
- **The fire code.** It treats "a cooperative or condominium", any building where people rent
  accommodations, and any building where two or more people are employed as a "public building"
  [@vtleg2026publicbuilding]. The common house, the workshop and any shared dwelling would all be
  inspected.
- **Water and septic.** Every new building needs a state potable water and wastewater permit
  [@vtleg2026wastewater].
- **What is lighter.** The energy code has an owner-builder exemption [@vtleg2026rbes], and
  groundwater permits start only at 57,600 gallons a day [@vtleg2026groundwater].
- **Taxes.** They are the heaviest in the group: a top income tax of 8.75%, effective property tax
  of 1.43 to 1.61%, and a 6.43% combined sales tax [@taxfoundation2026income]
  [@taxfoundation2026property] [@taxfoundation2026sales].
- **Firearms.** Vermont has a 72-hour waiting period [@vtleg2026waiting] and a magazine limit
  [@vtleg2026magazines]. This is recorded as a legal factor only.
- **Disease.** Lyme disease, once rare in Vermont, is now prevalent [@wiki2026vtclimate].

**The decisive fact: flood history.** Orleans and Essex counties each had 16 federal major disaster
declarations from fiscal 2010 to November 2026, more than any other county in this group, and
Caledonia had 9. These include the July 2023 floods and two separate July 2024 flood and landslide
disasters [@fema2026declarations]. A parcel on a hillside bench is safe from the rivers, but the
roads to it are not.

**Small hydro.** Vermont has the best small hydro resource density in the group
[@doe2006lowpowerhydro]. Permitting, not water, is the limit.

**Search areas.**

- **Burke, Sutton and Lyndon (Caledonia).** The region point, close to St. Johnsbury.
- **Glover and Barton (Orleans).** Dairy land, near Newport's hospital.
- **Brighton and Island Pond (Essex).** The cheapest and emptiest part, at 3.5 people per km2
  [@census2024popest], but more flood exposure and longer drives.

### 2.2 Coos County, New Hampshire (`us-nh-coos`)

**The land.** Coos is New Hampshire's northern county: 31,094 people (2024) at 6.7 per km2
[@census2024popest] [@census2024gazetteer]. It is forest and granite, with farmland mainly in the
upper Connecticut River valley.

**Strengths.**

- **Taxes and firearms.** There is no income tax and no sales tax [@taxfoundation2026income]
  [@taxfoundation2026sales]. Constitutional carry has been law since February 2017
  [@wiki2026nhguns].
- **Building.** The state building code is "effective in all municipalities", but where a town has
  no enforcement, the notice to the fire marshal is required "excluding one- and 2-family
  dwellings". A homeowner may also wire their own single-family house [@nhrsa2026buildingcode]. In
  practice a village of one- and two-family houses in a town without an inspector sees light
  oversight. Larger shared buildings do not.
- **Water.** Rights are easy. Registration starts above 20,000 gallons a day averaged over a week
  [@nhrsa2026wateruse], and a regulated dam begins at 6 feet [@nhrsa2026dams].
- **Services.** Berlin (9,248 people) and Androscoggin Valley Hospital are about 17 km away
  [@census2024citypop] [@hifld2018hospitals].

**Weaknesses.**

- **Land prices.** Land is the dearest in the north: an interquartile range of 4,960 to 12,321 USD
  an acre, median 9,020, from 17 listings [@redfin2026coos].
- **Property tax.** It is 1.64% of home value, the highest rate in the group
  [@taxfoundation2026property].
- **Floods.** Coos had 9 major disaster declarations since fiscal 2010, including July 2023 and July
  2024 [@fema2026declarations].
- **Trauma care.** The nearest Level I centre is about 130 km away [@hifld2018hospitals].
- **Community.** The Free State Project brought about 6,232 participants to New Hampshire by May
  2022 [@wikipedia2026fsp], mostly to the south. Its "Free Town" splinter chose Grafton for its "absence
  of zoning laws". Which Coos towns lack zoning was not verified.

**Small hydro.** The White Mountains give New Hampshire the second-best resource density in the
group [@doe2006lowpowerhydro].

**Search areas.**

- **Colebrook, Columbia and Stewartstown.** Valley farmland and a small hospital.
- **Lancaster and Jefferson.** Next to Weeks Medical Center.
- **Milan and Dummer.** On the Androscoggin, near Berlin.

### 2.3 Northern Maine (`us-me-north`)

**The land.** The point lies in northern Penobscot County near Patten, between the Katahdin woods
and the potato country of southern Aroostook. Piscataquis County has 1.7 people per km2 and
Aroostook 3.9 [@census2024popest] [@census2024gazetteer]. Aroostook "is known for its potato
cultivation" and for its Acadian culture [@wiki2026aroostook].

**Strengths.**

- **Land prices.** The cheapest in the group. Across 65 listings the middle half ran 1,333 to 3,395
  USD an acre, median 1,998, and 44 mention water. Aroostook alone had a median of 1,707
  [@redfin2026nmaine]. Maine's farm real estate averaged 3,400 USD an acre in 2026
  [@usda2026landvalues].
- **Hazards.** They are among the lowest. Wildfire is Very Low in all three counties [@fema2025nri],
  and Aroostook had one major disaster declaration since fiscal 2010, Penobscot two and Piscataquis
  three [@fema2026declarations].
- **Water.** It is plentiful and lightly regulated. Reporting starts at 20,000 gallons a day from a
  stream, and "ordinary household uses" are exempt [@mrsa2026withdrawal].
- **Firearms.** Constitutional carry since 2015 [@wiki2026meguns], with a statutory waiting period
  after sale [@mrsa2026waiting].

**The decisive fact: building law.** The state building and energy code "must be enforced in a
municipality that has more than 4,000 residents", and smaller towns are not required to enforce it
[@mrsa2026mubec]. Patten, near the point, has 894 people [@census2024citypop]. The Fire Marshal's
construction permits reach buildings used by the general public, such as schools, hospitals,
assembly halls and hotels [@mrsa2026firemarshal]. A village's own houses and barns fall outside
that list.

**Weaknesses.**

- **The unorganized territory.** Much of the woods is under the Land Use Planning Commission. There,
  "three or more dwelling units on a single lot within a five-year period creates a subdivision",
  lots need 40,000 square feet per dwelling (20,000 on a shared sewer), and multi-family housing is
  allowed only in development subdistricts near roads and hubs [@lupc2026ch10].
  - A village is still possible, but it is easier in an organized small town.
- **Hydro permits.** Every hydropower project needs a state permit [@mrsa2026hydro].
- **Healthcare.**
  - The nearest hospital is Millinocket Regional, a 25-bed critical access hospital 29 km away.
  - The regional trauma centre in Bangor is 122 km away [@hifld2018hospitals].
- **Towns.** Millinocket has 4,116 people; Houlton (6,005) is about 64 km away
  [@census2024citypop].
- **Taxes.** They are middling: 7.15% top income tax and 0.78 to 1.11% property tax
  [@taxfoundation2026income] [@taxfoundation2026property].

**Climate.** Maine warmed more than 3.5°F since 1900, with winters warming about twice as fast as
summers [@noaa2025me]. The season is lengthening from a short base.

**Search areas.**

- **Patten, Stacyville and Sherman.** The point: organized small towns.
- **Houlton and Hodgdon.** A town with a hospital.
- **Presque Isle to Caribou.** The best potato soils and the largest hospital in the county, The
  Aroostook Medical Center with 89 beds [@hifld2018hospitals].

### 2.4 Upper Peninsula, Michigan (`us-mi-up`)

**The land.** The UP holds 29% of Michigan's land and 3% of its people [@wiki2026up]. An early
federal report called it a "sterile region ... destined by soil and climate to remain forever a
wilderness" [@wiki2026up]. It was wrong about the minerals and only half wrong about the soil.

**Strengths.**

- **Healthcare and supplies.** UP Health System Marquette, a 264-bed Level II trauma centre, is 17
  km from the point [@hifld2018hospitals]. The city of Marquette (21,845 people) supplies everything
  [@census2024citypop]. That is the best combination in the northern group.
- **Land prices.** Cheap: an interquartile range of 1,612 to 2,720 USD an acre, median 2,025, from
  58 listings in Marquette and Alger counties [@redfin2026marquette].
- **Water.** Rules are permissive. Only withdrawals over 100,000 gallons a day get state review
  [@mcl2026withdrawal].
- **Hazards.** Low. There were two major disaster declarations since fiscal 2010, the latest the
  April 2026 storms and flooding [@fema2026declarations]. Wildfire is Relatively Low
  [@fema2025nri].

**Weaknesses.**

- **Building law.** Michigan's state director enforces the construction code wherever a local unit
  has not taken it on [@mcl2026constructioncode]. There is no unenforced county.
- **Hydro.** Any structure on a stream bottom needs a permit [@mcl2026part301]. Michigan's feasible
  small hydro density is the second lowest in the group [@doe2006lowpowerhydro].
- **Soils.** Sandy or rocky.
- **Zoning.** It depends on the township. Mathias, Skandia and West Branch allow one principal
  structure a lot and have no planned unit development route [@mathias2019zoning]
  [@skandia2018zoning] [@westbranch2025zoning]. Rock River allows a planned unit development by
  conditional use in its RR-1 and RR-5 districts, where the Planning Commission may waive lot size
  and density after a public hearing [@rockriver2019zoning]. A village here means Rock River.
- **Firearms.** Michigan requires a licence to purchase a pistol [@mcl2026firearms]. Legal factor
  only.
- **Climate.** The climate-haven case is real but modest. Michigan warmed more than 3°F and is
  projected to get more precipitation, with effects on Great Lakes levels [@noaa2025mi].

**Community.** Finnish, French Canadian, Swedish and Cornish immigrants built the mining and timber
towns [@wiki2026up]. It is a self-reliant culture with a small farming base.

**Search areas.**

- **Skandia and West Branch townships.** Near the point.
- **Chatham and Eben Junction in Alger County.** Alger's median listing is 1,917 USD an acre
  [@redfin2026marquette].
- **Rock and Trenary.** Further south, away from the lakeshore.

### 2.5 Arrowhead, Minnesota (`us-mn-arrowhead`)

**The land.** The point is at Ely. It is a former iron town, now the outfitting base for the
Boundary Waters, inside the Superior National Forest and 16 miles from Canada [@wiki2026ely]. Lake
and Cook counties have 2.0 and 1.5 people per km2 [@census2024popest] [@census2024gazetteer].

**Strengths.**

- **Emptiness and quiet geology.**
- **Land prices.** St. Louis County's inland land is cheap: median 1,760 USD an acre. Lake County's
  median is 3,411 and Cook County's 4,975, where lake frontage drives prices
  [@redfin2026arrowhead].
- **A hospital in town.** Ely has a 25-bed critical access hospital (Level IV trauma), 2 km from the
  point [@hifld2018hospitals].

**Weaknesses.**

- **Full hospital.** The nearest is St. Mary's in Duluth, 124 km away [@hifld2018hospitals].
- **Towns.** Virginia (8,267 people) is the nearest town of 5,000, about 63 km away
  [@census2024citypop].
- **Taxes.** Minnesota's top income tax is 9.85% [@mnstat2026incometax], the highest in the group.
- **Firearms.** A transferee permit covers pistols and some semiautomatic rifles
  [@mnstat2026transferee]. Legal factor only.
- **Water permits.** A permit is not needed below 10,000 gallons a day and 1,000,000 gallons a
  year. Domestic supply is exempt only for "less than 25 persons" [@mnstat2026appropriation], so a
  village of more than 25 should expect to apply.
- **Building.** The building code "applies statewide". Small municipalities not required to enforce
  it "may choose to" [@mnstat2026buildingcode]. The state inspects electrical work everywhere
  [@mnstat2026electrical].
- **Zoning.** St. Louis County allows up to four detached homes on a lot with a land use permit, and
  a planned development of five or more units by conditional use permit [@stlouis2026zo62]. Lake
  County allows more dwellings on a parcel outside the shoreland by special permit, with the
  district's lot size for each [@lakecounty2026luo12]. Towns with their own zoning were not checked.
- **Soils.** Thin soils over shield bedrock. NRCS soil surveys class none of Lake County as prime
  farmland and 11% as of statewide importance, and 8% to 13% of the St. Louis County parts as prime or
  statewide [@nrcs2026sdaeast].
- **Wildfire.** Relatively Low in St. Louis County, with a national score of 81.7 [@fema2025nri].
- **Hydro.** The lowest small hydro density in the group [@doe2006lowpowerhydro].
- **Drought.** Minnesota's climate summary projects more intense droughts [@noaa2025mn], which
  matters for a boreal forest.

**Search areas.**

- **Ely and the townships around it.** Hospital and stores.
- **Embarrass and Tower.** Cheaper farm clearings.
- **Finland and Isabella in Lake County.** Very low density and steeper North Shore streams.

### 2.6 Allegheny Highlands, West Virginia (`us-wv-highlands`)

**The land.** Pocahontas County has 7,653 people (2024) at 3.1 per km2 [@census2024popest]
[@census2024gazetteer]. It is "the site of the headwaters for eight rivers", and much of it lies in
the Monongahela National Forest [@wiki2026pocahontas]. Its median age was 50.3 in 2020
[@wiki2026pocahontas].

**The decisive fact: building law.** West Virginia's State Building Code is enforced only by local
jurisdictions that adopt it [@wvsfm2022buildingcode]. The State Fire Code "has no application to ...
buildings used wholly as dwelling houses for no more than two families" or to agricultural buildings
[@wvsfm2026faq].

- **Pocahontas has none.** Its county commission publishes seven ordinances: two floodplain
  ordinances (2010 and August 2026), two 911 addressing ordinances, two towing ordinances and a dog
  ordinance. None is a building code, zoning or subdivision ordinance. Its departments include a
  floodplain coordinator but no building or planning office [@pocahontas2026ordinances]. That is
  strong evidence, read on 2026-11-30, though a clerk's written answer should confirm it.
- **Greenbrier, next door, has all three.** It adopted the State Building Code by commission order in
  July 2022 [@greenbrier2022buildingorder]. Permits "must be in place before any type of
  construction can begin", and the same office enforces a subdivision ordinance
  [@greenbrier2026building]. Its zoning covers only the unincorporated Lewisburg and Fort Spring
  tax districts [@greenbrier2026zoning].
- **No vote protects it.** Greenbrier's adoption shows that a West Virginia county commission can
  adopt the code by order. Missouri's third class counties cannot adopt one at all.

**What the state still asks of a village.**

- **Health department approval.** West Virginia's sewage rule counts "the addition of a dwelling(s)
  to a tract of land" as a subdivision. That needs written health department approval before
  building, and each home on its own septic system needs a 10,000 square foot reserve area
  [@wvdh2024subdivision].
- **Shared sewage.** A shared system above 1,000 gallons a day with subsurface discharge is a "public
  sewer system" needing state design approval [@wvdh2025sewage47]. At the rule's design flow of 70
  gallons per resident, that is about 14 people.
- **Against Missouri.** Missouri's rule for housing developments covers any three or more lots
  sold or leased under one plan, but only a development of seven or more lots needs the state's
  approval of its sewage method, and only then do individual systems need lots of at least 40,000
  square feet; lots of five acres or more are exempt [@mocsr2026housingdev]. West Virginia's rule
  starts sooner but asks less land per home. Neither is clearly lighter.

**Strengths.**

- **Taxes and firearms.**
  - Property tax is 0.35% of home value, among the lowest anywhere [@taxfoundation2026property].
  - The top income tax is 4.82% [@taxfoundation2026income].
  - No permit is needed for concealed carry at 21 [@wiki2026wvguns].
- **Land prices.** Cheap but scarce. Pocahontas had only two qualifying listings (3,509 and 4,996
  USD an acre). With Greenbrier County the middle half ran 2,583 to 4,958, median 3,584
  [@redfin2026alleghenies].
- **Small hydro.** The resource density is second in the group [@doe2006lowpowerhydro], and steep
  perennial headwater streams are everywhere. The state's dam safety law starts at 25 feet and 15
  acre-feet, or 6 feet and 50 acre-feet, so a small weir needs no dam certificate
  [@wvcode2026s22143].
- **Water.** No permit is needed to take water. Only a user of over 300,000 gallons in 30 days
  must register, and farm use is excluded [@wvcode2026s22262] [@wvcode2026s22263].

**The National Radio Quiet Zone.** This is the local fact no other region has.

- It covers about 13,000 square miles. The strictest rules apply within ten miles of the Green Bank
  observatory, which polices a 20-mile radius for Wi-Fi and similar emitters [@wiki2026nrqz].
- The observatory has no enforcement power and has pulled back on enforcement [@wiki2026nrqz].
- Fewer towers mean less ambient surveillance. They also mean weaker cell service. The data file
  records this as a local privacy factor.

**Weaknesses: water moving fast.**

- **Landslides.** Greenbrier County's landslide score is 99.0, rated Relatively High and among the
  highest in the country. Pocahontas's is 89.8 [@fema2025nri].
- **The 2016 flood.** The June 2016 flood killed 23 people, at least 15 of them in Greenbrier County
  [@wiki2026wvflood2016].
- **State outlook.** West Virginia's climate summary names flooding from extreme rain as its costliest
  hazard [@noaa2025wv].
- **Healthcare.**
  - Pocahontas Memorial Hospital is a 25-bed critical access hospital 3 km from the point.
  - Larger hospitals of 122 to 205 beds are 50 to 60 km away, and Level I trauma in Roanoke is 109
    km away [@hifld2018hospitals].
- **Towns.** Marlinton has 954 people [@census2024citypop].

**Search areas.**

- **Marlinton and Buckeye.** The point.
- **Hillsboro and the Little Levels.** Farmland toward Lewisburg.
- **Frankford and Renick in northern Greenbrier.** More listings and farmland near Lewisburg, but
  under Greenbrier's building code and subdivision ordinance.

### 2.7 Cumberland Plateau, Tennessee (`us-tn-cumberland`)

**The land.** The plateau rises about 1,000 feet above its surroundings. Its rough ground
historically supported only "subsistence agriculture" [@wiki2026cumberlandplateau]. The point is at
Crossville (12,785 people) [@census2024citypop].

**Strengths.**

- **Services.** Cumberland Medical Center (189 beds) is 1 km away. Cookeville Regional (247 beds)
  is 50 km away, and Level I trauma in Knoxville is 98 km away [@hifld2018hospitals]. Only Marquette
  matches this in the group.
- **Taxes.**
  - No income tax [@taxfoundation2026income].
  - Cumberland County's effective property tax is 0.29% [@taxfoundation2026property].
  - The combined sales tax is 9.61%, the highest in the group [@taxfoundation2026sales].
- **Firearms.** Permitless carry since July 2021 [@wiki2026tnguns].
- **Water.** A withdrawal averaging 10,000 gallons a day or more must be registered, a filing rather
  than a permit, and farm use needs no registration [@tdec2012rule04004508]. The inter-basin
  transfer permit reaches only public suppliers [@tdec2013rule04004013].

**The decisive fact: the opt-out has to be renewed.** Tennessee lets a county exempt itself, outside
its towns, from the one- and two-family building standards. It takes a two-thirds vote of the county
commission and a notice to the state fire marshal. But the resolution "shall expire one hundred
eighty (180) days following the date of the election for the local legislative body next occurring"
[@tncode2024buildingexempt].

- An exemption must be renewed after every county election.
- The state's current list of exempt counties could not be read.
- So the plateau's building freedom is real but must be checked county by county and cannot be
  counted on forever.

**Weaknesses.**

- **Hydro.** Streams that drain east through the Obed and Emory [@wiki2026obed] belong to the
  Tennessee River system. There no dam or obstruction may be built on the river "or any of its
  tributaries" without TVA section 26a approval [@lii2026tva26a].
- **Stream flow.** Plateau streams cut gorges so deep that the Obed is "scarcely visible" from its
  bridges except at very high flow, and its tributaries are whitewater runs "during periods of high
  flow" [@wiki2026obed]. Head is good, but summer flow is uncertain.
- **Land prices.** Higher than the plateau's reputation suggests. The middle half of 45 listings
  ran 5,250 to 11,521 USD an acre, median 9,031. Fentress County is the cheapest, with a lower
  quartile of 2,937 [@redfin2026cumberland].
- **Wildfire.** Relatively Low in Cumberland County [@fema2025nri].
- **Climate.** Tennessee has warmed only a little over 0.5°F since 1900. But droughts and heat
  waves are projected to intensify [@noaa2025tn].

**Precedent.** The Farm in Lewis County, founded in 1971 and still running as an ecovillage
[@farm2026], shows that a large community can endure in Tennessee.

**Search areas.**

- **Crossville's outskirts.** Hospital and stores.
- **Jamestown and Allardt in Fentress County.** Cheaper land.
- **Pikeville in the Sequatchie Valley.** Better soil below the escarpment.

### 2.8 Missouri Ozarks (`us-mo-ozarks`)

**The land.** Douglas and Ozark counties have 5.3 people per km2 [@census2024popest]
[@census2024gazetteer]. They sit on "a dissected plateau of limestone and dolomite, with some shale,
sandstone and chert", whose streams have "baseflows sustained by many seeps and springs"
[@wiki2026ozarks].

**The decisive facts: the county law, now checked.** The first pass left the county class and
county rules to confirm. As of 2026-11-30:

- **County class.** Ozark and Douglas are county-organized third class counties
  [@moauditor2023ozarkco] [@moauditor2020douglasco] [@mdnr2026countyclass]. Class
  follows assessed valuation: third class means below the second class floor of 600 million dollars,
  a floor that now rises with inflation [@morev2026countyclass].
- **No county building code.** Missouri's county building code powers apply only to first and
  second class counties [@morev2026bldgcodeclasses], and even those need voter approval if they had
  no code by August 28, 2001 [@morev2026buildingcode]. A third class county cannot adopt one.
- **Zoning, plans and subdivision rules only after a vote.** By either route the statutes offer, a
  third class county may adopt a plan, zoning or subdivision rules (which may set minimum lot sizes)
  only after a majority of its voters approve [@morev2026zoning] [@morev2026planningvote]
  [@morev2026subdivisionregs] [@morev2026countyzoning] [@morev2026altplanning]. District zoning
  near Bull Shoals and Norfork lakes needs a vote too [@morev2026lakeplanning].
- **No sign of either here.** The State Auditor's accounts of both county governments cover roads,
  law enforcement, taxes and records, and name no planning, zoning or building office
  [@moauditor2023ozarkco] [@moauditor2020douglasco]. Outside their towns neither county takes part
  in the federal flood insurance program [@fema2026nfipcsb], so there is no county floodplain permit
  either. An audit's silence is not proof, so each clerk's written answer is still the first step.
- **The vote cuts both ways.** In Stone County, a third class county two counties west of Ozark
  County beyond Taney [@mdnr2026countyclass], voters narrowly kept their county zoning in April 2026
  after residents petitioned to end it [@ksmu2026stonecountypz]. A county here could adopt
  zoning the same way.
- **Precedent.** East Wind was founded in Ozark County on May 1, 1974. It grew "from eleven to over
  thirty in a small amount of time" and has run a nut butter business since 1981
  [@eastwind2026history]. A village of dozens on one holding has lived there for over 50 years.

**What the state requires for 10 to 40 homes on one parcel.** County law is open; state health and
environmental law is not. A co-op can lawfully do it, through state permits judged against written
rules. In order:

1. **Before an offer.**
   - Ask each county clerk, in writing, whether any zoning, subdivision, building or floodplain rule
     applies.
   - Get the sewage authority's rules. Ozark County has its own onsite wastewater ordinance, and
     Douglas County uses the state health department [@modhss2026owtspermits]. The Ozark County
     ordinance itself could not be read.
   - Commission a soil scientist's test pits, and request the Missouri Geological Survey's
     geohydrologic evaluation. It answers within 45 days and sets minimum site sizes where the
     ground lets sewage reach groundwater [@mocsr2026housingdev].
2. **Sewage.** A co-op that gives members exclusive use of home sites creates "lots" in the
   Department of Natural Resources' sense, even on one deed. With seven or more, DNR must approve the
   sewage method before any site is leased or built on [@mocsr2026housingdev]. Two routes:
   - **A septic system per home.** Sites of at least 0.92 acre on deep, gentle soil, rising to 2 to 5
     acres or more on shallow or steep ground [@mocsr2026housingdev]. Each system needs a
     construction permit and a registered installer, because the state's exemption covers only a
     home on 3 acres, or homes at one per 10 acres with systems 360 feet apart
     [@morev2026owtsexemption] [@modhss2026owtspermits].
   - **One central system.** This lets homes cluster. Up to 3,000 gallons a day into the soil it
     stays with the health department; above that (design flow is 120 gallons a day per bedroom) it
     needs DNR construction and operating permits. Where no sewer district is within 2,000 feet, the
     co-op can hold them itself as the "continuing authority" [@morev2026owtsdefs]
     [@mocsr2026owtsstandards] [@mocsr2026wwpermits].
3. **Drinking water.**
   - One well may serve up to 8 homes and fewer than 25 people as a "multifamily well", built to
     the state well code by a permitted driller, or by an owner on their own land for their own use
     [@mocsr2026wellconstruction] [@morev2026welldrillerdefs].
   - A system for 15 or more home sites, 15 connections or 25 year-round residents needs an
     engineer's plans, DNR construction authorization, final approval and a permit to dispense
     water, issued to a permanent operating authority [@morev2026publicwater] [@mocsr2026pwsdefs]
     [@mocsr2026pwspermit] [@mocsr2026pwsauthority].
4. **Build.** No county building permit applies.

Because of step 2 and step 3, this track now scores "a village is legal here" 8 rather than 9.
These are permits from state departments, which decide whether the soils, the design and an
accountable operator meet each rule's written requirements [@mocsr2026housingdev]
[@mocsr2026pwspermit]. Without county zoning, no local land-use vote applies to them
[@morev2026planningvote].

**Water and hydro are light.**

- **Water law.** Missouri is a riparian state: every landowner touching or lying above a water
  source has a right to its reasonable use, and no law sets a quantity [@mdnr2025majorwaterfaq].
  Only a "major water user", one able to withdraw 100,000 gallons a day or more, must register
  [@morev2026majorwater] [@morev2026majorwaterreg].
- **Wells.** Domestic wells in Ozark and Douglas counties report a median of 30 gallons a minute at
  completion, and only 17 of 4,685 report under 5 [@mdnr2026wellyield].
- **Dams.** The state dam safety law "shall not apply to any dam which is not or will not be in
  excess of thirty-five feet in height" [@morev2026dams].
- **Hydro resource.** Statewide small hydro density is middling [@doe2006lowpowerhydro]. The asset
  here is steady spring flow at low head, the kind that once turned mills like Hodgson Mill on
  Bryant Creek [@wiki2026sycamore].

**Taxes and firearms.**

- Taxes are low: a 4.70% top income tax, 0.38 to 0.44% property tax and 8.44% combined sales tax
  [@taxfoundation2026income] [@taxfoundation2026property] [@taxfoundation2026sales].
- Farmland is valued at what it is worth in farming and assessed at 12% of that; homes are assessed
  at 19% and commercial property at 32% [@morev2026aguse] [@morev2026assessment].
- Permitless carry is law [@wiki2026moguns].

**Land.** The search area is Ozark and Douglas counties. The middle half of 71 land-only listings
of 20 to 160 acres there, the size band every region here is compared on, ran 3,535 to 5,294 USD an
acre, median 4,500, and 47 mention a creek, spring, river or pond. For the 40 to 120 acres a village
needs, the middle half ran 3,498 to 5,000 USD an acre, median 3,915, and 29 of 44 mention water
[@redfin2026ozarks40]. These are asking prices on 2026-11-30, not sales. Howell County asks more, a
median of 6,478 on the first page of its listings [@redfin2026ozarks], and is left out of the search
for now: its well records and county audit were not checked here. Its farmland is much better, 30%
of its acres prime against 5 to 6% in Ozark and Douglas [@nrcs2026sdafarmland], and that is the
reason to check it next.

**Broadband.** White River Valley Electric Cooperative has been building fiber across its service
areas in Ozark and Douglas counties with ARPA grants, planned in 2023 to reach its first customers in 2024
[@ozarkcountytimes2023fiber], and won a provisional award in Missouri's federal broadband (BEAD)
plan, which gives 14% of its locations to low-orbit satellite [@moded2026bead]. Whether fiber
reaches a given parcel has to be checked on the provider's map.

**Weaknesses.**

- **Fallout.** Several likely targets lie west and northwest, upwind under the prevailing westerlies:
  Whiteman, the Kansas City sites, McConnell, Tinker, Offutt, Pantex and the F. E. Warren missile
  field, all in the OPEN-RISOP target database [@teter2022openrisop] from which `data/targets.csv`
  takes them. The computed upwind fallout score is very low, and no parcel changes it.
- **Floods.** Ozark County had 11 major disaster declarations since fiscal 2010 and Douglas 9,
  mostly severe storms with flooding. The March 2025 declaration included wildfires
  [@fema2026declarations].
  - Ridge and bench sites are safe; hollows and low-water crossings are not.
  - Outside the towns, Ozark County is not in the National Flood Insurance Program: FEMA lists it
    with no date of entry and under sanction since 2008, and unincorporated Douglas County has no
    record in it [@fema2026nfipcsb]. The program sells flood insurance only where a community has
    joined [@usc2026nfip4012], and no federal agency may approve financial help to buy or build in a
    mapped flood hazard area there [@usc2026nfip4106].
- **Karst.** Surface water drains into sinkholes and solution channels, so springs are
  "susceptible to contamination": in 1978 a sinkhole opened under the West Plains sewage lagoon and
  sewage reached a spring 36 miles away [@usgs1997ha730d]. Missouri has about 16,000 known
  sinkholes [@modnr2026sinkholes].
- **Earthquakes.** The USGS 2023 hazard model gives the region point, on rock, a peak ground
  acceleration of about 0.28 g with a 2% chance of being exceeded in 50 years, against about 0.80 g
  at Memphis and 0.14 g in the West Virginia highlands [@usgs2026nshmozarks]. Moderate, not
  negligible, though the computed earthquake score treats it as nil.
- **Climate.** Summers already reach the low 90s °F in southern Missouri, and droughts are
  projected to intensify [@noaa2025mo].
- **Healthcare.**
  - The nearest hospital is in West Plains (114 beds), about 40 km away.
  - Baxter Regional in Mountain Home, Arkansas (268 beds, Level III) is 52 km away, and Level I
    trauma in Springfield is 96 km away [@hifld2018hospitals].

**Against the other US candidates.** In the ranking as computed on 2026-11-30, only Alaska's Mat-Su
valley scored higher than the Ozarks on feasibility, and the West Virginia highlands and northern
Maine scored higher on resilience, with less upwind fallout, more water and better hydro. Rerun
with this track's changes, the ranking still put the Ozarks first overall and the highlands close
behind; the current order is on the [Location](/location) page. Two findings could have reversed that, and the evidence checked on
2026-11-30 supports only half of one:

- **County codes.** Pocahontas County's published ordinances include no building code, zoning or
  subdivision ordinance [@pocahontas2026ordinances], so it can match these counties. Greenbrier
  cannot: it adopted the State Building Code by commission order in 2022 and enforces a subdivision
  ordinance [@greenbrier2022buildingorder] [@greenbrier2026building]. That order needed no public
  vote, so a West Virginia county's code-free status is a commission's choice. In a third class
  Missouri county it is the law.
- **Sewage for clustered homes.** West Virginia's rules are not lighter, only different. Adding a
  dwelling to a tract counts as a subdivision needing health department approval before
  construction, and each home on septic needs a 10,000 square foot reserve area
  [@wvdh2024subdivision]. A shared system over 1,000 gallons a day is a public sewer system under the
  state's design standards [@wvdh2025sewage47]. Missouri's approval starts at seven home sites and
  its shared-system line at 3,000 gallons a day, but asks more land per home on septic
  [@mocsr2026housingdev] [@morev2026owtsdefs].

So the highlands remain the strongest US alternative, chiefly Pocahontas County, but on this
evidence they do not displace the Ozarks.

**Search areas.**

- **Bryant Creek and North Fork valleys around Tecumseh.**
- **Ava and southern Douglas County.**

West Plains, in Howell County, stays the nearest hospital and market town, about 40 km from the
region point, but is not a land search area (see Land above).

### 2.9 Blue Ridge, western North Carolina (`us-nc-blue-ridge`)

**The precedents.** No region has better ones.

- **Celo Community.** A land trust in the South Toe valley of Yancey County since 1937. Members own
  their homes and the community owns the land, and it had 79 adult members in 2021
  [@wiki2026celo].
- **Earthaven Ecovillage.** About 75 adult members and residents plus about 25 children in 14
  neighbourhoods since 1995 [@earthaven2026home].

**Strengths.**

- **Healthcare.** Blue Ridge Regional in Spruce Pine (46 beds) is 21 km from the point. Mission
  Hospital in Asheville (763 beds, Level II) and Johnson City Medical Center (514 beds, Level I) are
  42 to 46 km away [@hifld2018hospitals].
- **Taxes.** Low: a 3.99% top income tax, 0.45 to 0.54% property tax and 7.10% combined sales tax
  [@taxfoundation2026income] [@taxfoundation2026property] [@taxfoundation2026sales].
- **Water.** Registration starts only at 100,000 gallons a day [@ncgs2026waterreg].
- **Dams.** Dams under 25 feet are exempt from dam safety unless failure could cost lives
  [@ncgs2026dams].
- **Firearms.** Handgun purchases need a background check through a licensed seller unless the
  buyer holds a concealed handgun permit [@wiki2026ncguns]. Legal factor only.

**The decisive fact: Helene.** In September 2024 Helene dropped 30.78 inches of rain at Busick and
26.65 at Celo itself [@wiki2026helene].

- In Yancey County about 1,400 homes were destroyed and 2,300 badly damaged. More than 200
  landslides struck, and ten people died. Across the region 400 roads closed [@wiki2026helene].
- Landslides cut off access to I-40 and I-26, leaving Asheville "largely isolated", and its municipal water system was "catastrophically damaged" [@wiki2026asheville].
- FEMA's landslide scores for Yancey (96.7) and Mitchell (94.5) are among the highest in the
  country [@fema2025nri].
- North Carolina's climate summary projects rising hurricane rainfall rates [@noaa2025nc].
- A village here must be sited on stable benches well above streams, and must plan to be cut off
  for weeks.

**Other weaknesses.**

- **Land prices.** The highest in the group. The middle half of 36 listings in Yancey and Mitchell
  ran 7,034 to 17,175 USD an acre, median 9,883. Madison County is a little cheaper, median 8,152
  [@redfin2026blueridge].
- **Building law.** The owner-builder exemption from contractor licensing covers only a building
  "intended solely for occupancy by that person and his family" [@ncgs2026contractor]. Shared or
  rented village buildings need licensed builders.
- **Ridges.** Ridges above 3,000 feet and 500 feet above the valley floor are protected
  [@ncgs2026ridges]. The Black Mountains rise to Mount Mitchell's 6,684 feet [@wiki2026yancey].

**Search areas.**

- **The South Toe valley.** Beside Celo, but on high ground.
- **The Bakersville uplands.**
- **Mars Hill and Marshall in Madison County.**

### 2.10 Annapolis Valley, Nova Scotia (`ca-ns-annapolis`)

**The land.** The valley floor has "fertile glacial sedimentary soils" and more than 1,000 mostly
small family farms. It is sheltered between North Mountain and South Mountain
[@wiki2026annapolisvalley]. Annapolis County has 7.3 people per km2 of land (2025)
[@statcan2026t17100152] [@statcan2022t98100007]. It has the best soils of any region in this group.

**Services.**

- Soldiers' Memorial Hospital in Middleton is 14 km from the point [@osm2026nominatim].
- Valley Regional Hospital in Kentville, the referral hospital for Kings and Annapolis with surgery,
  is 33 km away [@nshealth2026valley].
- Kentville has 6,630 people [@wiki2026kentville].

**The legal doors are what hold it back.**

- **The federal purchase ban.** It is still in force (its repeal is listed as not yet in force,
  current to 2026-11-12). But it excludes property outside census agglomerations and metropolitan
  areas [@canada2023nonres]. Kentville is a census agglomeration [@wiki2026kentville],
  while rural Annapolis County near Middleton is outside it.
- **Deed transfer tax.** Nova Scotia charges a 10% non-resident deed transfer tax on residential
  property and vacant residential land. It is exempt if the buyer moves to the province within 12
  months, for transfers from 6 August 2026 [@ns2026nrdtt].
- **Water.** Every watercourse and its water belong to the Crown [@nsleg1995environment].
  Withdrawals over 23,000 litres a day, any dam, and any watercourse alteration need provincial
  approval [@ns2026activities].
- **Building code.** Every municipal council must enforce it and appoint building officials
  [@nsleg1989buildingcode].
- **Several homes on one lot.** Two main buildings stand on a lot as of right, and more by site plan
  approval [@annapolis2025lub], which the development officer must grant when the by-law's criteria
  are met, subject to appeal to council [@nsleg2026mga].
- **Residency.** Residency for US citizens belongs to the country track.

**Hazards.**

- **Wildfire.** Nova Scotia had large fires in Canada's record 2023 season, with 16,400 people
  displaced around Halifax [@wiki2026canada2023].
- **Floods.** In July 2023 up to 250 mm of rain fell in 24 hours, damaging 500 road sections and 48
  bridges [@wiki2026nsfloods2023].

**Land.** Prices are uncertain. Most of the 30 listings of 20 to 160 acres include a house: lower
quartile 4,600 and median 11,839 CAD an acre [@remax2026annapolis], or about 3,229 and 8,310 USD
[@boc2026fx]. The cheapest bare parcel, 72.7 acres at Bear River East, was about 2,750 CAD an acre. Farm Credit
Canada reported Nova Scotia farmland values up 1.6% in 2025, with no public per-acre figure
[@fcc2026farmland].

**Search areas.**

- **Middleton and Torbrook.**
- **Bear River and Clementsport.**
- **Lawrencetown and Paradise.**

### 2.11 Temiskaming, northern Ontario (`ca-on-north`)

**The land.** The Little Clay Belt runs from Englehart to the Wabi River and is "a vast tract of
fertile soil" [@wiki2026claybelt]. Settlers at New Liskeard took "advantage of the rich soil"
[@wiki2026temiskamingshores]. Farming in the Clay Belt failed historically "because of the short
growing season" [@wiki2026claybelt]. That is the one constraint a warming climate relaxes, which
makes this one of the few regions where climate change may help farming.

**People and services.**

- The district has 2.5 people per km2 of land (2025) [@statcan2026t17100152]
  [@statcan2022t98100007].
- Farm land and buildings were worth CAD 3,891 an acre across the district in 2021, from 2,122 in
  the unorganized West Part to 7,866 in Casey township [@statcan2022farmcapital]
  [@statcan2022landuse]. Ontario's average rose 46% from 2021 to 2025 [@statcan2026valueperacre].
- Temiskaming Shores (9,634 people) serves about 32,500 in the region, and 28.4% of its residents
  have French as their mother tongue [@wiki2026temiskamingshores].
- A hospital stands in New Liskeard at the point [@osm2026nominatim]. Its services were not
  verified.

**Legal doors.**

- Ontario's 25% non-resident speculation tax applies "anywhere in Ontario" to land with one to six
  single-family residences, but not to agricultural land [@ontario2026nrst].
- A permit to take water is needed above 50,000 litres a day [@ontario2026pttw].
- Temiskaming Shores is not a census agglomeration [@wiki2026calist], so the federal purchase ban
  does not reach it [@canada2023nonres].

- No one may build without a municipal permit [@ontario1992bca].
- Armstrong's rural zone allows at most 3 dwelling units a lot [@armstrong2026zbl], and its official
  plan needs an amendment for any plan of subdivision or condominium and bars homes on a communal
  system [@armstrong2018op]. Harley's agricultural zone allows one dwelling a lot other than a farm
  lot [@harley2004zbl]. A village would need the plan itself changed.
- A dam that raises a water level or diverts flow needs the Minister's approval of its location and
  then its plans [@ontario1990lria].

**Water and floods.** Most wells reach bedrock through the clay, at a median depth of 54 m, and few
found anything but fresh water [@mecp2026wellrecords]. Lake Timiskaming, which supplies Haileybury,
is a reservoir held by federal dams [@temiskamingshores2026hbwater] [@pspc2025timiskamingdam].
Floods and slides come from the lake and the rivers: Temiskaming Shores may require geotechnical
studies along the Wabi River and Mill Creek [@temiskamingshores2015op].

**What is unknown.** Land prices, whether an owner may build their own home and whether a house may
stand off the grid. No floodplain is mapped (Armstrong's creek has none [@armstrong2018op]).
This region's scores are among the least certain in the group.

**Search areas.**

- **Earlton and Armstrong Township.**
- **The townships around New Liskeard.**
- **Englehart.**

## 3. Comparison

### 3.1 The numbers side by side

Land is the interquartile range of listings in USD per acre; the other columns are the researched
scores from the data file (10 best).

| Region | Land, middle half | Building | Village legal | Flood and landslide | Tax | Healthcare | Hydro permit |
|---|---|---|---|---|---|---|---|
| Vermont NEK | 2,878 to 6,000 | 3 | 3 | 5 | 2 | 5 | 4 |
| Coos NH | 4,960 to 12,321 | 6 | 5 | 6 | 7 | 5 | 5 |
| Northern Maine | 1,333 to 3,395 | 7 | 5 | 8 | 4 | 3 | 4 |
| Upper Peninsula | 1,612 to 2,720 | 3 | 4 | 8 | 6 | 9 | 5 |
| Arrowhead MN | 1,686 to 8,691 | 5 | 5 | 7 | 3 | 4 | 5 |
| Allegheny WV | 2,583 to 4,958 | 8 | 7 | 4 | 8 | 4 | 6 |
| Cumberland TN | 5,250 to 11,521 | 6 | 6 | 7 | 8 | 9 | 4 |
| Missouri Ozarks | 3,535 to 5,294 | 9 | 8 | 6 | 8 | 6 | 7 |
| Blue Ridge NC | 7,034 to 17,175 | 3 | 7 | 3 | 8 | 7 | 6 |
| Annapolis NS | about 3,229 to 8,310 | 3 | 6 | 7 | 3 | 7 | 4 |
| Temiskaming ON | about 1,489 to 5,521 (2021 census) | 3 | 3 | 7 | 3 | 5 | 4 |

### 3.2 Ranking on the researched criteria

This ranking uses only what this track researched. Fallout, distance to targets and the computed
climate normals will move it.

1. **Missouri Ozarks.** Its third class counties cannot adopt a building code and need a public
   vote to zone, it has a 50-year intentional community precedent, cheap watered land and
   permissive water and dam law. A clustered village needs state sewage and water permits. Plan for
   storm floods without flood insurance, karst and hotter summers.
2. **Allegheny Highlands, West Virginia.** Pocahontas County has no building code, zoning or
   subdivision ordinance on its books. The region has the lowest property tax, cheap land, the best
   hydro streams after Vermont, and the Quiet Zone. State health approval still covers every added
   home. Unlike Missouri, no vote stops a future county code. Plan around landslides and floods,
   and build in Pocahontas, not code-enforcing Greenbrier.
3. **Northern Maine.** It has the cheapest land, the lowest hazards and no required code enforcement
   in small towns. The costs are distance from hospitals and a short season. Choose an organized
   town to avoid the unorganized territory's subdivision rules.
4. **Cumberland Plateau, Tennessee.** It has the best services and taxes of the southern regions.
   But its building freedom must be renewed by each county commission, TVA governs dams, and land
   costs about twice as much as in the Ozarks.
5. **Coos County, New Hampshire.** It has no income or sales tax and light oversight of small
   houses, but costly land and high property tax.
6. **Blue Ridge, North Carolina.** It has the strongest precedents and hospitals, but Helene-scale
   rain, the dearest land and a narrow owner-builder exemption.
7. **Upper Peninsula, Michigan.** It has a city and trauma hospital close by and cheap land, but the
   state code applies everywhere.
8. **Northeast Kingdom, Vermont.** It has good water and culture, but Act 250, a fire code that
   covers co-ops, the highest taxes and the worst recent flood record.
9. **Arrowhead, Minnesota.** It offers emptiness and lakes, but poor soil, high taxes, a water
   permit for a village of more than 25, and a full hospital 124 km away.
10. **Annapolis Valley, Nova Scotia.** It has the best soil and a calm valley, but Crown water,
    codes enforced everywhere and the legal doors of another country.
11. **Temiskaming, Ontario.** It has fertile clay and a climate that improves for farming, but the
    most unknowns.

### 3.3 Facts that surprised this track

- **Missouri's codes and zoning need a public vote.** A Missouri county with no building code by
  2001 cannot adopt one without a public vote [@morev2026buildingcode], and a third class county
  cannot adopt one at all [@morev2026bldgcodeclasses].
- **Missouri counts a co-op's home sites as lots.** Exclusive use of a site, even for a term,
  makes it a lot under the state's sewage rule for housing developments [@mocsr2026housingdev].
- **No federal flood insurance outside the Ozark towns.** Unincorporated Ozark County is not in
  the National Flood Insurance Program: FEMA lists no date of entry, and it has been under the
  program's sanction since 2008 [@fema2026nfipcsb]; the program sells insurance only where a
  community has joined [@usc2026nfip4012].
- **Tennessee's opt-out lapses.** Tennessee's opt-out lapses after each county election
  [@tncode2024buildingexempt].
- **Vermont's flood record.** Vermont's two most rural counties had 16 federal major disasters each
  since fiscal 2010 [@fema2026declarations]. That is more than any county in the Ozarks or in
  Helene's path in this group.
- **Coos land costs.** Coos land costs about twice as much an acre as the Northeast Kingdom's,
  across the river [@redfin2026coos] [@redfin2026nek].
- **Minnesota's 25-person line.** Minnesota's domestic water exemption ends at 25 people
  [@mnstat2026appropriation], which happens to fall inside the village's planned size.
- **Greenbrier's landslide score.** Greenbrier County's landslide score of 99.0 is higher than
  either Helene county's [@fema2025nri].

## 4. Gaps and what to verify next

- **Missouri Ozarks.** The text of Ozark County's onsite wastewater ordinance (the website the state
  lists for it has lapsed). Each clerk's written answer on zoning, subdivision and building rules.
  Whether a Missouri lawyer reads a co-op's occupancy agreements as "lots" under the DNR housing
  rule. What permits East Wind holds for its water and sewage. The drilling area map for a chosen
  parcel.
- **Tennessee.** The current list of counties exempt from one- and two-family building standards.
  Cumberland, Fentress and Bledsoe county zoning, and state stream permits.
- **West Virginia.** The Pocahontas County clerk's written confirmation that no building code,
  zoning or subdivision ordinance applies. The state public water system rule for a shared well. The
  state water withdrawal threshold, and state dam and stream rules (the state code site refused
  connections).
- **County and town zoning.** Unchecked in the Northeast Kingdom, Coos, Yancey and Mitchell, and in
  the Arrowhead towns that zone for themselves. North Carolina county building code enforcement was not
  opened.
- **Canada.**
  - Current land prices in Timiskaming; only the 2021 census value was found.
  - Ontario's owner-builder and off-grid rules.
  - Which Annapolis County zone each search area falls in.
  - Hospital services at Soldiers' Memorial and Temiskaming Hospital.
  - Canadian income tax and firearms licensing (scored by judgment and labelled).
- **Wildfire Risk to Communities.** It could not be read; FEMA's National Risk Index is used
  instead.
- **Frost-free days.** Left null, since the computed climate normals cover them.
- **Soils.** Most soil scores rest on judgment plus a dated encyclopedia fact. County soil surveys
  would sharpen them.
- **Hospital names.** These come from a 2017 to 2018 dataset, and several have since been renamed
  or merged.
