# The village: what it needs and what it costs

This is the design of Asylon's village, system by system, for 10 to 100 people. It explains how
each system is sized, what we chose and why, what is likely to fail first, and what changes as the
village grows from 10 people to 30 and then 100. It does not quote totals. Every total comes from
the model in `model/src/capacity.ts`, which reads the sourced inputs in `data/inputs/` (each
explained in [the infrastructure inputs](/research/infrastructure-inputs)) and the climate of a
region. The calculator on the [Village page](/village) runs that model for any size, diet and region,
and shows the result with its range. Prices were read in November 2026.

**How the model thinks.** Every system starts from people and climate. Floor area comes from room
sizes per person, with a minimum for each shared room. Food comes from the calories people need,
then the land those calories take. Water comes from people, animals, the garden and fire.
Electricity comes from per-person loads plus the shared equipment the other systems list. The solar
array is sized for the darkest month. Heat comes from floor area, the building envelope and the
site's heating degree days, and the firewood and woodlot follow from the heat. Nothing is a
lump sum typed in by hand.

**Where climate acts.** Climate enters only where it really changes the answer:

- *Growing season.* Field and garden yields fall in proportion to a site's growing degree days
  (above 5 C) when it has fewer than the places our cool-climate yields were measured: Maine and the
  Nordic countries [@fao2026qcl; @nass2026cropan]. A warmer site keeps those yields and gets no
  credit for more, so the plan never counts on a harvest nobody measured.
- *Monthly mean temperature* sets how long animals live on stored hay: the months too cold for
  pasture to grow.
- *The darkest month's sun* sets the solar array, and its swing up to the annual mean sets how much
  the generator runs in the months between.
- *Heating degree days* set space heat, firewood and the woodlot.
- *Annual rain* sets how much roof a rain-only water supply would need.
- *The region's land price* sets what the land costs.

The climate comes from NASA POWER monthly normals. Degree days computed from monthly means
undercount a little, because cold nights and cold spells inside a mild month average away.

**How the ranges work.** Each input has a central value and, where sources disagree, a low and a
high. The model computes the plan from the central values, then sets each input it read to its low
and then its high, one at a time, and records how every output moves. The swings are combined by
root-sum-square, which assumes the inputs vary independently. A low or high that describes a
different case rather than doubt about this one, such as another diet, the rain-only storage rule or
a power supply's rating, is left out, and the model says why for each. The result is a fair picture
of the uncertainty in each number, not a statistical interval. The inputs that swing the total most are
shown as a tornado chart on the Village page. Some of them are choices rather than unknowns: floor
area per person, above all, is something the members decide.

**Land.** The village's land is four parts: cropland and pasture to feed it, a woodlot to heat it,
and the footprint of its buildings. Where a state sets the smallest home site that may have its own
septic system, the homes take that much ground each: in Missouri 0.92 acre once members hold seven
or more home sites, and 2 to 3 acres on thinner soil [@mocsr2026housingdev], so the model counts
the home sites at that size there and lists the ground as unpriced where no such rule has been
read. Paths, yards, wild margins and streamside buffers come on top, and a real parcel will be
larger. Buying it means a boundary survey, priced for the 40 to 80 acres a
village is likely to buy [@fixr2025survey]. Preparing it means clearing and grading the building
footprint [@fixr2025siteprep] and a gravel road, priced from a 2022 guide [@fixr2022gravel] and brought to 2026 with the producer price index
for crushed stone [@bls2026ppistone]. The road's length belongs to the parcel; until a planner gives
it, the model prices a design length of 0.4 km, a quarter-mile lane from the county road to
buildings set back from it, with 0.1 and 1 km as its range.

**What the totals leave out.** Where no input prices a thing, the model lists it as unpriced and
leaves it out of the totals rather than count it as zero. Today that includes title insurance, and
outside Uruguay the other closing costs and the buried power cable to the homes; the slow sand filter beds; dressings and clinic
supplies beyond protective gear (in Uruguay, beyond the dressings); digging the root cellar below grade; and farm tools and the first
year's seed, which the model cannot list until it plans crop by crop. Outside the United States and
Uruguay it adds property tax, whose inputs are those two countries' law; legal costs, except where a country's own fees for
the co-operative are priced and only lawyers' fees are left out; what the law asks of a shared
drinking water supply once 15 connections or 25 people share it; where a region has no measured
wells, drilling and casing the well, and where it has no measured yields, any wells beyond the
first. Each plan lists them all, so a reader knows exactly what a total does and does not include.

Two costs in Uruguay are priced but kept beside the totals, because each is due only if a legal
reading goes against the village: if the cluster of homes counts as a new urbanisation under art. 38
of Ley 18.308. Since Ley 20.446 of December 2025 the article names developments in horizontal
property as well as ordinary subdivisions, so choosing that form of title no longer escapes it
[@impo2008ley18308uy]. The first is the land it would have the village cede to the Intendencia, at
least a tenth of the sector it transforms. The second is the urban works it would have the village
build at its own cost: Lavalleja asks a road surface at least 7 m wide on a granular base, paved,
with kerb and gutter, culverts and drains, all built by the developer (Decreto 3571 arts. 64, 79 and
95) [@lavalleja2019dec3571gubuy], and the national law adds street lighting. The model paves the
road it already prices to that width with a double bituminous treatment over its gravel, whose
5 m leaves the base under the other 2 m uncounted, at
Paysandú's award for the streets of a rural housing scheme [@arce2024paysandula40uy], kerbs it on
both sides at Colonia's award [@arce2025coloniala11uy], and lights one side at Maldonado's award for
an avenue with Salto's luminaire price added [@arce2026maldonadola28uy; @arce2024saltola29919uy].
Each is one award, not a market range; the kerb's price leaves out social charges and the lights are
an avenue's, so the figure is an order of size, not a quote.

**What a review added, and what is still unsized.** A careful reviewer would expect four things the
first version of the model left out, and it now counts all four. A safe room against tornadoes that
doubles as a fallout refuge, in the common house and partly below grade beside the root cellar, one
for each roomful of people at the 5 square feet an occupant FEMA allows: all of Missouri lies in the
highest wind zone, where gusts can pass 250 mph [@muext2017saferooms], and FEMA's designs for a room
built with a new building meet the ICC 500 standard [@fema2014p320; @fema2026saferoomfaq]; in
Lavalleja the same room is first a fallout refuge (see Shelter). A small heat pump in every home for
summer cooling, which in Lavalleja heats the home too (see Energy). The battery as a contractor installs it,
not as bare modules (see Energy). And, in the United States, running a public water system once 15
homes or 25 people draw from it (see Water). Two things remain unsized: low-output wood stoves made
for Passive House homes outside Uruguay, which no opened source prices, and a grid-tied system that
islands in an outage, a planner's choice described under Energy.

## Water

**How it is sized.** Four demands, counted separately so a planner can see which one drives the
system. People use 140 L each a day, the figure measured in North American homes with efficient
fixtures [@deoreo2016reu]. Animals drink at Ontario's per-head rates, a quarter litre for a hen
[@omafa2023livestock] and an estimated 8 L for a milking goat [@nswdoe2026goats]. The garden takes
about 25 mm a week [@miles2013wsu], planned at the dry-summer case of 350 mm a season. Fire gets its
own reserve of 37,854 L (10,000 gal) for a common-house-sized building, following practice under
NFPA 1142 [@pfpd2021d003]. With a well and a hand pump the village stores a week of treated water
[@readygov2026water]; a village that lives on roof rain alone stores the dry season, 120 days, plus
the garden's season [@twdb2005rainwater]. Treatment is a slow sand filter, sized at 0.28 m2 of bed
for each cubic metre a day [@ndwc2000slowsand], then UV at 40 mJ/cm2 [@greene2013uv], with a ceramic
gravity filter in every household as a backup [@doulton2026catalog]. Solar pumps on their own
panels lift the busiest summer day's water, each about 6,000 L a day from 300 ft
[@rps2026solarpumps], and a buried line carries it to every home, as long as the spacing between
homes: a home's width plus the lean ground kept around it against fire. That line is priced at a
contractor's rate for a house's water line, trench included [@fixr2025waterline], which is set by
town lots and likely errs high in open ground. The roof a rain-only supply
would need comes from the site's rain, a metal roof's 95 percent runoff [@nmose2009rrl] and an 85
percent system efficiency [@twdb2005rainwater].

**What we chose and why.** A well with a hand pump is the default, because the hand pump keeps water
coming when every other system has failed [@simplepump2026deep]. Roof rain adds to it everywhere,
and on a wet coast it could carry the village alone; the calculator compares the roof needed with
the roof the village will have. Slow sand is chosen because it needs no power and no chemicals and,
once mature, removes most viruses [@ndwc2000slowsand]. It matters most where the water comes from a
spring, a creek or a roof. In karst a spring can be ruled groundwater under the direct influence of
surface water, which Missouri holds to the surface water rules for disinfection contact time and
removal credits [@mo2019csr604].

**Water in Lavalleja.** The first choice's hills are crystalline rock. Uruguay's hydrogeological map
finds aquifers "prácticamente ausentes" (practically absent) in several of their units, and wells
there rarely pass 50 m, because deeper down there are no water-bearing fractures
[@dinamige1986cartahidrouy]; OSE's wells in crystalline ground are 35 percent of its wells but give 19
percent of its groundwater [@ose2026aguasubterraneauy], and its drilling around Villa Serrana found
too little water for a network [@idl2020villaserranauy]. DINAGUA's records of 359 wells in Lavalleja
give a median depth of 45 m with water standing a median 6 m down [@dinagua2026pozosgs], which suits
a hand pump. So in Lavalleja a geologist sites the well, a registered firm drills it
[@impo2004dec86pozosuy], and a pumping test proves its yield before the land is bought. Rain is the
second source, and the holding's own: rain that falls on a holding belongs to its owner while it runs
over it [@impo1978codigoaguasart19uy], and it may be stored in cisterns and used for "bebida e higiene
humanas, bebida del ganado, ... riego de jardines y pequeñas huertas cuya producción se destine a
consumo doméstico" (drinking and hygiene, livestock, and watering gardens and small household plots)
without the ministry's authorisation [@impo1995dec432pluvialesuy], where a well needs a permit for
anything beyond drinking, hygiene and livestock [@impo2004dec86pozosuy]. Minas gets about 1,228 mm of
rain a year and at least 88 mm in every month [@nasa2026powerminasprecip].

Uruguay's drinking water standard, adopted by decree, asks for no E. coli in 100 ml and caps free
chlorine at 2.5 mg/L, but sets no minimum residual [@unit2008aguapotableuy; @impo2011dec375uy]; the
regulator's 2011 draft that would have set one, 0.2 mg/L anywhere in the network, was not found in
force [@ursea2011recapouy]. WHO asks a piped supply for at least 0.2 mg/L at the point of delivery
[@who2022gdwq], and UV leaves none. The village's water runs through a buried line to every home, so
in Lavalleja it is chlorinated at every size, with UV behind it, and the model prices the
chlorinator there as well as the laboratory's tests at OSE's prices [@ose2026tarifasuy]. No
Uruguayan rule certifies an operator, so none is priced. What stays open is the law of the pipes
themselves: water carried to others falls under the regulator URSEA at any size
[@impo2002ley17598uy], and the Constitution reserves the public drinking water service to the state
[@impo2004constitucionart47uy]; whether a members' network counts, and needs OSE's consent, needs a
Uruguayan lawyer's written reading before the purchase.

**The law at 15 connections or 25 people.** In the United States, home of the Missouri Ozarks
backup, a system that pipes water to 15 service connections, or
to an average of 25 people for 60 days a year, is a public water system [@ecfr2026pws;
@epa2026publicwater]. A village of 10 stays below both lines; a village of 30 or 100 sharing a well
runs a regulated community water system, and a smaller one does too once its pipes serve 15
connections. In Missouri the state's written authorization, on an engineer's plans, comes before
building a community water system or one serving 15 or more lots [@mocsr2026pwspermit;
@mocsr2026pwsdefs]. The system then answers to a certified chief operator, who may be a contract
operator under a written agreement [@mo2019csr6014]. If the state requires it to disinfect, only
chlorine or chloramines are accepted as the disinfectant entering the pipes, at least 0.5 mg/L of
free chlorine, so UV can back chlorine up but not replace it [@mo2019csr604]. The design changes
with the size: from 15 connections or 25 people, chlorination with UV behind it, a member trained
toward the operator's certificate and sampling to the state's schedule. In the United States the
model prices it from whichever line comes first: a chlorine feed pump [@poolweb2026stenner], a
contract operator at the rate one asked of a small Ozarks system [@mopsc2019carriageoaks], and the
state's testing fees [@mdnr2026pwsfees]. A member certified as operator would save most of the
operator's fee. The engineer's plans for the state's approval are not priced. Uruguay's demands are
set out above, and what else its law may ask waits on the lawyer's reading; in New Zealand the law's
demands on a shared supply are listed as unpriced.

**What fails first.** Power to the pump, the chlorinator and the UV lamp. The common 14 gpm UV units
also need water clearer than 1 NTU [@viqua2026manual], so the sand filter comes first and the hand
pump and household filters are the fallback. In cold water a slow sand bed works more slowly. Pipes
freeze where they are not buried below the frost line. Drilling costs 25 to 65 USD a foot
[@oldani2025driller], and steel casing 33 to 130 [@maday2023bobvila]. Lavalleja's own 2025 tender
for up to 15 rural wells paid 4,400 pesos a metre, plus IVA, to drill in crystalline rock, about 33
USD a foot at the exchange rate the model uses and so inside that range, and 1,980 pesos a metre for
6 inch PVC casing [@idl2025pozosuy; @bcu2026cotizaciones]. In Uruguay the model prices wells at
that tender, with IVA, and adds what each well needs besides its metres: setting up the rig, the
sanitary seal, slab, cap and well house, and registration with the water authority
[@idl2025pozosuy; @impo2024todgi2023uy]. A well's depth belongs to its parcel, but
public records show what is typical, and the model prices that well for the region until the
calculator is given the parcel's own depth; a region without such records leaves it unpriced. In
Lavalleja that is DINAGUA's median of 45 m. No record there gives the length of casing, and wells in
fractured rock "se entuban parcialmente" (are only partly cased) [@mgap2012manualaguauy]. The
construction rule casts a cement seal at least 10 m down to where the casing meets sound rock
[@impo2004dec86pozosuy], so the model prices those 10 m and lists any deeper casing as unpriced
until a driller's log for the parcel gives its length. In the Missouri
Ozarks, a backup, domestic wells drilled since 2010 in Ozark and Douglas counties have a median depth
of 370 ft, half of them between 306 and 440, with about 84 ft of steel casing
[@mdnr2026waterwells]. Water there stands a median 160 ft below the ground, so the hand pump, priced
for a 50 ft water level [@simplepump2026deep], will cost more in that region.

**At 10, 30 and 100.** Storage, filter area, garden water, solar pumps, the water line and the
number of wells grow with the village. The wells are counted from the busiest day: together they
must give its water in the hours a day the plan pumps, set at eight, the median a permitted
Lavalleja well is allowed, at what a working well yields where the region has measured it. In
Lavalleja that is a median 3.5 m3 an hour, and 26 of the 181 permitted wells give under 1
[@dinagua2026pozosgs], so a small village needs one median well and a large one more, each drilled,
cased and priced; the calculator shows the count, and the parcel checklist the yield a pumping test
must show. A parcel whose wells test below the median needs more of them. Where no yield is
measured, as in the Ozarks, one well is counted and any more are listed as unpriced. One UV unit,
one hand pump and one fire reserve serve any size here, and one chlorinator, at any size in Uruguay and from 15 connections or 25 people in the United States, where
one operator comes with it, so their cost per person falls. At 100
people the houses will sit in several clusters, and each cluster will need its own fire reserve; the
local fire authority sets that number [@rcofm2023tp23001].

## Sanitation and waste

**How it is sized.** In Uruguay, the first choice, the village builds and runs its own sewage
system, chosen and costed in [Sanitation and waste](/research/village-sanitation). Each home's
water drains to its own septic tank, at least 2 m3 by Austria's rule for the tank ahead of a
planted filter [@dotro2017wetlands]. A small sewer carries the settled water to one shared planted
sand filter of 2 m2 a person, never loaded with more than 80 L a m2 a day and dosed by a siphon with
no power [@dotro2017wetlands; @hoffmann2011wetlands]. The treated water feeds a plot of trees sized
so they take up the nitrogen left in it [@epa2006landtreatment], which is the route Uruguay's
effluent decree leaves open [@impo2025dec226uy]. Licensed tankers empty the tanks when members find
them 30 percent full [@epa2002owts; @norris2000sludge], a laboratory tests the treated water and
the drinking water at OSE's prices [@ose2026tarifasuy], and a registered professional designs the
system and answers for it. Household waste is counted at Uruguay's national rate, about 45 percent
of it organic and composted [@mambiente2024pngruy]. Elsewhere the model keeps a septic system for
each household at a United States contractor's price [@fixr2025septic].

**What we chose and why.** The decree's limits for effluent let into the ground are beyond a septic
tank, or a tank and filter, so a drain field at each home will not do there; a planted plot held to
its nutrient balance will. The shared filter needs no power or imported parts, its tanks and pipe
are made in Uruguay, and members can run it. Dry toilets are the fallback, not the base. The bed's ground is bought with the land; the plot is
part of the woodlot, and adds land only where it is the larger.

**What fails first.** A filter clogs when solids escape tanks left too long; wet weeks stop the
plot from taking water, so the design needs a store or a reserve plot, which the site's water
balance sizes; tankers can stop coming. The write-up sets out what the village does then.

**At 10, 30 and 100.** Tanks, sewer, filter and plot grow with the people; the professional, the
authorisation and the tests are the village's at any size, so their cost per person falls. From 100
people the filter is split so one part can rest [@dotro2017wetlands].

## Food

**How it is sized.** People here do heavy physical work, so the village's mean need is 2,830 kcal a
day: the FAO/WHO method for heavy work [@fao2004energy] and the Dietary Guidelines [@usda2020dga],
weighted by an age mix with more children than the US today [@census2025agesex]. Land comes from
Peters and colleagues, who modelled the whole US land base: 0.14 ha a person for a vegetarian diet
with dairy and eggs, and 0.93 ha for a healthy omnivore one [@peters2016carrying]. Their diets carry
2,153 kcal, so the model scales them to the village's need. It then adds the planting margin, 40
percent over need, less the average post-harvest loss Peters already counts
[@savary2019burden; @fao2019sofa], and raises the land again where the growing season is short.
The meat diet's extra land is counted as pasture, because in Peters' work most of it is grazing.
Vegetables and potatoes grow in hand-dug beds near the houses at Biointensive yields
[@conner2020vegetables]; that garden is part of the cropland. Eggs come from hens laying about 260 a
year [@psu2023poultry] and milk from dairy goats [@psu2022dairygoat], each counted from the
diet's share of calories. Goats eat 2.27 kg of hay a day [@psu2025flock] through the months too
cold for pasture to grow, those whose mean temperature is below about 5 C, where pasture growth
models and grassland advice put the start of growth [@cullen2008pasture; @teagasc2021grassgrow;
@mdc2026coolseason]. The count stays within the feeding seasons the inputs carry: from a planning
assumption of 60 days for New Zealand's South Island to the 240 of the subarctic
[@lowder2024alaskapastures]. The pantry is the BYU one-year list for an adult [@byu2024storage] at
the Church's sealed-can prices [@church2026hscus], scaled up to the heavy-work need. The root cellar
holds 0.85 m3 a person [@usda2016ah66; @usda1992ah697], and the seed bank keeps 20 kg of seed as a
small genebank would [@fao2014genebank]. The founding flock is bought as day-old female chicks from
a Missouri hatchery [@cackle2026chicks] and the goats at an extension budget's price per doe
[@psu2022dairygoat]. The animals get a reserve like the people's: the pantry's years of winter hay,
bought once at the farm price [@nass2026agpr]. An unheated high tunnel [@ledgewood2026prices] grows
each member about 50 g of salad greens a day through a 20-week winter harvest at the yield measured
in New York [@cornell2009greensbudget], a design ration for vitamins rather than calories, and
starts the garden's transplants in spring; its film is replaced every four years.

**What we chose and why.** The calculator offers two diets. Diet (a) is mostly plants, with eggs and
dairy, after the 2025 EAT-Lancet diet with meat set to zero [@eat2025commission]. Diet (b) is what
people in the candidate countries eat today [@fao2025fbs]. The plant diet needs a fraction of the
land, and that land is the cheapest thing a village can save. Animals still earn their place on
ground that grows grass but not crops, which is most of the meat diet's extra land
[@peters2016carrying]. In a cool climate the plant diet's
oils and nuts mean rapeseed or camelina and a press, hazelnuts, or more grain and potatoes instead.

In Lavalleja, the first choice, the oil can be the hills' own. Four fifths of Uruguay's olive groves
stand in its eastern zone, which takes in Lavalleja, most of them on the light soils of the eastern
hills [@diea2020censoolivosuy]. Olives bear in alternate years: the country pressed 2,047 t of oil in
2023 and 560 t in 2024 [@diea2023censoolivosuy; @diea2026anuariouy], so the pantry carries the oil
through an off year. Pecans grow mainly in neighbouring Maldonado, where at least 50 growers keep
about 4 ha each [@conde2026pecanuy]. Summer drought, not the cold, is what decides a harvest there.
In the 2022 to 2023 drought Uruguay's maize gave 1,415 kg a hectare against 6,758 the year after, and
in 2025 to 2026 first-crop maize gave 5,088 kg a hectare without irrigation and 11,680 with it
[@diea2026anuariouy; @diea2026encuestainviernouy], so the garden and the best field get water.
Watering them from the well is not one of the uses Uruguay's well decree frees from a permit, which
are drinking, hygiene and livestock [@impo2004dec86pozosuy], so the village holds DINAGUA's right of
use for it (see Water). Uruguayans ate 50.2 kg of beef each in 2025 [@inac2026consumouy], yet the
health ministry's own dietary guide asks for "una gran variedad de alimentos naturales de origen
vegetal, junto con algunos alimentos naturales de origen animal" (a wide variety of natural plant
foods, with some natural animal foods) and names beans, lentils and peas among its basic foods
[@msp2021guiaalimentariauy], which is the plant diet. The grass on the hills is mostly summer grass:
on average it grows 168 kg of dry matter a hectare in June and 180 in July, against 657 in January,
and its low phase runs from May to August [@diea2026anuariouy; @ipa2011sierrasesteuy;
@mgap2018comunidad4uy]. No month there averages below 5 C [@nasa2026powerminastemp], so the model
gives the goats its smallest season on hay, 60 days, about June and July, the two months whose grass
grows less than half its monthly mean; a dry autumn or a heavier stocking needs more, which the
year's hay reserve is for. The open grassland on the hills' shallow soils grows only 1,711 kg of grass
a hectare a year and the dense grassland 2,876 [@gallego2017sierrasuy], which is why a meat diet
there would take far more of the parcel. Frost comes from May to October, most of it in July: about
29 grass frosts a year at Treinta y Tres and 33 at Rocha, stations east of the hills
[@inia2011caracagrouy]; the guide to Uruguayan home gardens sows garlic, onions and spinach in
autumn and winter and the frost-tender beans, tomatoes and sweet potatoes from October
[@zoppolo2008huertauy].

In the Missouri Ozarks, a backup, the nuts can be the region's own: the University of Missouri's agroforestry
centre grows and improves chestnuts, black walnuts, pecans and hazelnuts for a regional nut industry
[@mu2025nuts]. The soil survey classes little of the Ozark counties as prime farmland
[@nrcs2026sdafarmland], so the grain and pulses need the parcel's best bottom ground and the pantry
carries more of the grain in a bad year. There the lone star tick can also cause alpha-gal syndrome,
a delayed allergy to mammal meat and, in some people, to dairy [@kcur2025alphagal]: a reason to keep
eggs, pulses and nuts able to stand in for the goats' milk.

In the Ozarks, Springfield's normals put December, January and February below 5 C
[@ncei2026springfieldmonthly]. That is close to a University of Missouri example that feeds hay from
January 1 to April 10, 99 days, after grazing stockpiled fescue through December
[@mu2024winterfeeding; @mu2024stockpile]. A first version of the model counted a month as grazing
only if it never froze, which gave the Ozarks a subarctic feeding season; a frost alone does not
stop animals grazing stockpiled grass.

**What fails first.** A bad year. Cool-climate national yields swing about a tenth from year to year,
and one crop-year in fourteen falls 15 percent below trend [@fao2026qcl]. The planting margin covers
the ordinary swing and the pantry carries the rare deep failure, which is why its grain is packed to
keep for decades [@usu2026wheat]. The garden's hand-scale yields are practitioner claims from
California and unproven in a short season [@ecologyaction2019tenbed]. Organic yields run lower than
the conventional means behind these figures [@ponisio2015diversification]. And below about ten hours
of daylight, a winter tunnel stores food rather than grows it [@cornell2026greens].

**At 10, 30 and 100.** Land, garden, pantry and cellar grow in step with the number of people, so
three times the people need three times the cropland. Ten people keep a small flock and a few goats;
a hundred keep a real dairy and need someone whose work is the animals. The seed bank is the same size
at any scale, and a larger village can keep more varieties apart for clean seed.

## Energy

**How it is sized.** In a cold place electricity is the small energy need and heat the large one.
Electricity is 2.25 kWh a person a day for lights, refrigeration, induction cooking, laundry, pumping,
workshop and computers, built up load by load from US measurements and current efficient appliances
[@eia2024recsce; @energystar2026fridges]. Hot water from a heat pump adds about 0.78 kWh
[@energystar2026waterheaters]. On top come the shared machines the other systems need: the satellite
terminal at 75 to 100 W [@starlink2026specstd], the Wi-Fi points, the always-on server stack
[@synology2026ds925], the local model machine [@framework2026specs], the UV lamp and the Bitcoin node.

The solar array is sized for the darkest month. One kilowatt of panels is credited, each day of that
month, with the month's horizontal irradiance from NASA POWER, less snow [@ryberg2017snow]. A tilted
array catches more low winter sun than a flat surface, as the town yields from PVWatts and PVGIS
show [@nlr2026pvwatts; @jrc2026pvgis], so this errs toward a larger array. The battery carries four
days of load without sun, the storage Sandia's worked example chose for a cold site with a generator
and loads that must not fail [@sandia2007hybrid; @sandia2007worksheets], at 80 percent usable depth
[@eg42025lifepower4] and 85 percent round-trip efficiency [@nlr2024atbbattery]. A bank that empties
overnight in a dark week fails exactly when it is needed. A contractor-built plan prices the bank as
installed, with its cabinets, inverter-chargers, wiring and labor, from the Department of Energy's
2025 benchmarks: about 500 USD per kWh for a 500 kWh commercial system, against about 970 for a 13.5
kWh home battery [@doe2026pvbenchmarks; @nlr2025atbcombattery]. Members who build it themselves pay
the retail price of the modules, since the self-installed array's price already carries the
inverter-chargers. Either way the modules are what wear out, and they are replaced at retail. So the
battery days, the generator and the grid are among the larger choices in the energy budget. A
dual-fuel generator carries longer dark spells, with a week of propane on site as CISA's first level
of EMP preparedness asks [@cisa2019emp]; propane does not go stale [@afdc2026propane] and burns
about 0.92 L a kWh [@briggs2024pp13]. The reserve is bought once at the November 2026 US price
[@eia2026propane], and the generator's yearly fuel is whatever the array and the stream leave. A
diesel prime-power set burns about half the volume [@kubota2026gl11000] but its fuel keeps only
about a year [@nlr2016biodiesel], so its reserve is burned and bought again. Where the parcel has a
stream, micro-hydro gives 9.81 times the flow in litres a second times the head in metres, times the
efficiency [@nrcan2004microhydro], and the array and battery shrink by what it supplies.

Heat is floor area times heating degree days times what the envelope loses per square metre per
degree day: 5.2 Wh for Passive House [@phi2023criteria] and 16 for recent cold-climate houses built
to code [@eia2024recsmicro]. The root cellar and stores stay unheated. A cord of dry softwood holds
about 18 million Btu and hardwood about 23 [@ross2021woodhandbook; @stelzer2017mu], of which a
certified stove delivers about two thirds [@stelzer2017mu]. The woodlot is the firewood divided by
what a woodlot grows sustainably: a design half cord an acre a year [@oswalt2019rpa], or the
region's own measure where one exists. Missouri's forests grew a net 26 ft3 of tree bole an acre a
year in the state's 2013 inventory, about a third of a cord, and the model uses that for the Ozarks
[@usfs2016mofia]; good management, and the tops and limbs the inventory leaves out, can do better.
The fuel there is oak and hickory, a hardwood, which gives more heat per cord; the calculator keeps
softwood as its cautious default and lets a planner choose hardwood. In Lavalleja the woodlot is
planted eucalyptus cut and left to regrow from the stumps, about 2.2 cords an acre a year at the
growth Uruguay's forest researchers use for the southeast [@balmelli2023eucalyptussureste;
@pintos2026globulus]. The native forest grows a small fraction of that [@mvotma2017ingei2014], and
the forest law lets a holding cut it only for its own household use and fences or with the forestry
directorate's permit [@impo1987ley15939uy], so the plan grows its fuel rather than count on it.
Outside Uruguay the model gives every
home and the common house an EPA-certified stove [@usstove2026woodstoves] on an installed chimney
[@fixr2025chimney]; in Uruguay only the common house has one, and the homes' heat pumps heat them
(below). The propane reserve sits in a tank bought by its capacity and filled to 80
percent [@fixr2025propanetank]; a diesel reserve sits in one heating-oil tank [@fixr2026oilboiler;
@fixr2026oilfurnace].

**What we chose and why.** Solar, battery and generator everywhere; micro-hydro where the parcel has
head and flow, because a stream runs all night and all winter. Passive House is the default
envelope: in Vancouver it cost 2 to 7 percent more and saved about three quarters of the heating
energy [@rdh2016passivehouse], and every cord not burned is woodlot not needed and labor not spent.
Wood is the heat because the village can grow it. The calculator lets a planner switch to code-built
houses, wood-fired hot water, hardwood, self-installed solar, a diesel generator, more or fewer
battery days, or a smaller array with the generator carrying more of the dark month.

**Heat in a Passive House.** A Passive House is designed for a peak heat load of about 10 W per
square metre, about 1 kW for a 100 m2 home [@sintef2014stablewood], while the stove the model prices
is rated up to 68,000 BTU an hour, about 20 kW [@usstove2026woodstoves]. Lit in a small Passive
House home it would give many times the heat the rooms can use. That stove suits the common house
and code-built homes; a Passive House home needs a stove made for low loads, down to 2 kW with
sealed combustion air [@sintef2014stablewood], or its heat from elsewhere. The strongest alternative
is a small ductless heat pump in each home, about 4,400 USD installed (2,000 to 8,000)
[@fixr2026ductless]. It also cools and dries the air, which a summer in the Missouri Ozarks, a
backup, asks for: Springfield's
normals give 1,540 cooling degree days (base 65 F) against 4,277 heating
[@ncei2026springfieldnormals], and summer is when a December-sized array has power to spare. In the
darkest, coldest weeks, though, a heat pump would add its load to the month that sizes the whole
power system, and ice storm risk is rated relatively high in Ozark County and relatively moderate in
Douglas County, the two the land search covers [@fema2025nri]. So there the plan pairs the two: a heat pump in every home for cooling and the mild
months, and wood, which needs no electricity, for the dark months and for outages, in the common
house and in a low-output stove wherever members want one. The model prices a heat pump in every
home and adds no panels for it, since it runs on the summer surplus. No opened source prices the
smaller stoves, so outside Uruguay the model still counts a full-size stove in every home.

**Heat in Lavalleja.** Uruguay's first choice turns that balance over. NASA POWER's normals give
Minas 1,247 heating degree days a year, about half the Ozarks' 2,445, a coldest month of 9.1 C in
July and a July minimum of -2.7 C [@nasa2026powerminastemp]. A 100 m2 Passive House home there needs
about 650 kWh of heat a year, too little for any stove, and its heat pump can carry it. So in Uruguay
the homes have no stoves: each home's heat pump heats it in winter and cools it in summer, and wood
from the planted woodlot heats the common house, which is also the warm room in an outage. The model
counts that heat as electricity at the heat pump's seasonal efficiency, spread over the months by
their degree days, and adds the coldest month's share to the load the array and battery carry in the
darkest, a month apart in Minas (June for sun, July for cold) [@nasa2026powerminas], which errs
toward a larger system. The
calculator shows what it costs for each size: a larger array and battery, against the stoves and
chimneys not bought and a smaller woodlot.

**Power to the homes in Lavalleja.** One plant feeds every home through cable in the water line's
trench, and in Uruguay the model designs it to UTE's low-voltage rules. The line is three-phase at
400 V [@ute2026normativauy], in copper in buried PVC conduit, since the regulation lets only
armoured cable lie straight in the ground [@ute2001rbtcap3uy]. Each feeder's section comes from the
regulation's own formula, at the inverter-chargers' full output shared by the homes, with a drop of
at most 3 percent at the far home, the limit for lighting, so each home's wiring keeps room under the
5 percent for other uses [@ute2001rbtcap2anexouy]. The plant stands at the centre of the homes, as
UTE asks of a neighbourhood's meter point, and the line splits into more feeders until none needs
more than 16 mm2, past which UTE counts one shared line as unworkable [@ute2026enlacebtuy]. The
cable is priced at what a departmental council paid in 2026 [@arce2026cerrolargola25uy;
@arce2026cerrolargolp2uy; @arce2026cerrolargola39uy] and the conduit at retail
[@sodimac2026tubo63uy]. The calculator shows the feeders and the copper for each size; the splice
where each home taps its feeder is listed as unpriced.

**The lane and the survey in Lavalleja.** In Uruguay the model prices the lane in at what a public
body there paid for one, not at the US guide. The national land-settlement agency, INC, let a
contract in December 2025 for 2.65 km of lanes inside a farm colony in Colonia, branches to the
homes and dairies included, built for the daily milk truck: a carriageway 5 m wide on a 30 cm
granular base, with the earthworks, ditches, culverts and turning circles, and the granular material
from an outside quarry. Its board's minutes give all three bids with IVA and the social security on
the site labour [@inc2025rosengurttuy]. The model prices a kilometre at the middle bid, UYU 8,164,712
for the whole job, with the winning bid, whose social security INC found far below the others', as
the low and the dearest as the high. A lane on the village's own parcel may cost less where its
ground needs little cutting, and more where it crosses a stream. The survey is a surveyor's mensura
of a rural padrón: ANEP paid UYU 54,900 with IVA in 2019 for a rural school's land in San José,
which its works office found in line with what it usually pays [@anep2019mensurauy]. The model
brings that to November 2026 by the consumer price index [@ine2026ipcuy], and takes a 2025 urban job
that also redrew the lots, UYU 133,700, as the high [@pj2025mensurauy]. The real fee follows the
parcel's size and terrain. Clearing and grading the building footprint stays at the US price an
acre: no Uruguayan price for it was found.

**Grid or no grid.** The strongest alternative to a village wholly off the grid is one connected to
the grid, with the array and battery built to island when it fails. In Lavalleja the grid is UTE's.
For a supply within 500 m of its lines UTE builds the line and charges only the connection fee;
farther out, a holding hires a contractor registered with UTE and UTE gives eight basic materials
[@ute2026accesoruraluy; @ute2022obrasmixtasuy]. Under the 2010 microgeneration decree UTE buys
every kWh a microgenerator feeds in at its own tariff's energy charge, for ten years
[@impo2010dec173art2y4uy]; a 2023 decree's route for self-consumption pays the hourly spot
price instead [@impo2023dec147uy], and which terms a new plant gets is UTE's to say. Either way its
yearly generation may not exceed its yearly use [@ute2026microgeneracionuy], so a connected village
sizes its array to the year, not to June, and lets the grid carry the winter. The grid fails more in
the country: in 2025 UTE's rural customers were without power about 20 hours on average, 10.8 and 9.0
in the two halves of the year, against 6.7 for the whole country, and the regulator's target allows
rural low-voltage customers 36 hours a half year [@ursea2026informecalidaduy], so a connected village
keeps a battery for the loads that must not fail. Every plant up to 150 kW, connected or isolated, is
registered with the energy directorate at no cost [@impo2023dec147uy; @miem2026registrogeneracionuy],
and solar panels are sold free of IVA [@impo2016ley19406uy]. In the Missouri Ozarks, a backup, the
line is the local electric cooperative's. Missouri requires every retail electric supplier, rural cooperatives included, to offer net metering
to systems of up to 100 kW, first come, first served until such systems reach 5 percent of its peak
load [@morev2026netmetering]. A connected village could size its battery for the loads that must not
fail rather than for four days of everything, and its December-sized array,
which idles for much of the year, would earn credit for its surplus; credits lapse after twelve
months, so summer cannot pay for the whole winter [@morev2026netmetering]. The village would give up
independence in ordinary times, not in a grid failure. The cost of bringing the line in and the
cooperative's own terms belong to the parcel, so the model does not size this option; it is a
planner's choice.

**What fails first.** The dark month. Above about 60 degrees north solar cannot carry December, and
the calculator shows it as a very large array: plan hydro or the generator there instead. A lithium
iron phosphate battery will not charge below 0 C [@eg42025lifepower4], so it lives in a heated room.
Sodium-ion, its rival, was on sale for European homes in 2026. Some packs run far below freezing,
but a 48 V pack made for Victron and other common inverters still charges only above 0 C and gave no
price, and the one home unit with a published price cost about 600 USD per kWh, complete
[@pvmag2026accupower; @pvmag2026auroracell; @pvmag2026unigrid]. LFP stays the choice until that
changes. Inverters fail before panels do, and cheap units carry five-year warranties
[@eg42024xp6000], which is why the budget keeps 15 percent of the cost of the array and the battery
modules for spares, the backup generator among them. A compact system with no grid tie faces little
direct risk from geomagnetic storms [@nerc2020tpl007]. In May 2024 the largest geomagnetic storm in
more than two decades, reaching the top G5 level, left North America's grid stable, with transformer
alarms and some equipment tripped off line by its protection [@nerc2026gannon]; a connected village
would simply island. Surge protectors on every line cover most of what a village can do about EMP
[@cisa2019emp].

**At 10, 30 and 100.** The household load, the array, the battery and the woodlot grow with the
village. The shared machines do not, so at 10 people they are a larger share of the load, and at
100 they almost disappear into it. The woodlot follows the floor area, which has fixed minimums for
shared rooms at small sizes.

## Shelter

**How it is sized.** Each person has 35 m2 of private floor, less than the 42 Swedes average
[@scb2025housing] and well under the 80 a new US house gives each occupant
[@census2026socsquarefeet; @census2026hh6]. Shared rooms have a size per person and a minimum: a
common house of 6 m2 a person, as cohousing communities build [@cohen2003commonhouse], but never
less than a kitchen and a table for everyone; a workshop; a clinic with an isolation room; a school
at 5 m2 a pupil, roomier than classroom standards [@tac2021classroom]; and storage with the root
cellar. Building cost starts from the Census contract price for new houses, excluding land: 179
USD/ft2 in the Northeast and 177 in the West, used as 178, and moved to the region's own median
where it differs, 194 in the Midwest, which holds the Missouri Ozarks, and 157 in the South
[@census2026soccontract]. In Lavalleja it moves to the housing ministry's turnkey masonry homes in
Minas, about 183 with their labour's social security and brought to 2026 [@mvot2024minaslp10;
@bps2026aporteconstruccion; @ine2026iccv]. Stores and the root cellar are unheated, so they are priced as post-frame
buildings [@fixr2022polebarn], moved by the same regional factor and never dearer than a home; the
workshop is heated and built like the homes. Every village also has a safe room against storms and
fallout for each roomful of people, in the common house beside the root cellar, priced from FEMA's
estimates and community safe room costs [@fema2026saferoomfaq; @ashenhurst2017saferooms].
Owner-builders save the builder's overhead and part of the labor [@nahb2025costconstructing;
@drace2013ownerbuilder]. Passive House adds its premium [@rdh2016passivehouse] and
ignition-resistant construction about 2 percent [@headwaters2018wildfire]. Each home is insured at
the median premium of the candidate states [@iii2026homeowners], and the shared buildings carry one
commercial property policy at a small business's median premium [@insureon2026property]. Every
building is kept up at 2 percent of what it cost to build each year, the low end of the 2 to 4
percent a National Research Council committee proposed for a stock of buildings, because these are
new [@nrc1990ownership]. Site work is counted with the land, the water line with water, the septic tanks with sanitation.

**What we chose and why.** Modest private homes and generous shared rooms, because a shared kitchen,
workshop and school are where a village lives, and because they cost less per person than every
household having its own. Stick frame is the default because it has a measured price; timber frame,
straw bale, earth-sheltered, cross-laminated timber and rammed earth are in the calculator as
multipliers on it. Every building is ignition-resistant: a Class A roof, fine vent mesh and a
noncombustible base [@ibhs2025wildfireprepared]. Dry stores, fuel and machinery need a roof but no
heat, so they go in post-frame buildings, which cost 20 to 60 USD/ft2 with labor in 2022
[@fixr2022polebarn]. Only the root cellar needs earth around it, and digging it below grade is
listed as unpriced.

**Building in Lavalleja.** Uruguay builds in masonry. In the 2023 census nine in ten households
lived behind walls of heavy materials, brick, block or concrete, and fewer than one in twenty in
light ones [@ine2023censohogaresuy]. Anything else is a non-traditional system, which public housing
money accepts only with the housing ministry's certificate of fitness [@mvot2020datuy;
@gubuy2026tramitedatuy]; "En Uruguay no hay madera certificada para uso estructural" (Uruguay has no
timber certified for structural use), and a timber building can be refused by its local government
for lacking an incombustible structure [@mvot2022hojarutamaderauy]. So in Lavalleja the homes are
masonry, the price the model uses is that of the housing ministry's masonry homes in Minas
[@mvot2024minaslp10], and the members' timber skills go to roofs, stores and furniture. Lavalleja asks
an exterior wall for 20 cm of masonry or a heat loss of at most 1.6 W/m2K, and the same of a roof
[@lavalleja2023requisitostecnicosuy]. The plan's Passive House envelope answers to its own, stricter
limit on heat demand [@phi2023criteria], and no Passive House built in Uruguay was found, so the first
homes are also the village's test of it. The plans need a technician registered with the Intendencia, and no work starts before it
approves them [@gubuy2026permisolavallejauy]. MEVIR, the public body that builds rural homes with
their future owners' labour, is the precedent for members building their own: in
2023 it finished 464 new homes with an average of 2,778 participants working mutual-aid hours each
month [@mevir2023memoriauy; @mevir2026terrenomeviruy], and in Solís de Mataojo, near where the
village would look for land, it built insulated homes with closed double-combustion stoves and solar
water heaters [@miem2020solismataojouy].

**What fails first.** The budget. Buildings are by far the largest capital cost, and floor area per
person is the strongest single lever in the whole plan. Fire comes next, mostly from embers
[@ibhs2025wildfireprepared]. In seismic regions light timber frame does well, while earth walls need
reinforcement [@fema2024sdcmaps; @pics2026rammedearth]. A root cellar or basement designed for it
can serve as a fallout refuge, since packed earth halves the dose every few inches [@kearny1987nwss;
@fema2022planning]. The plan makes the same room a tornado safe room everywhere, built in the common
house, partly below grade beside the cellar, so one reinforced room answers the storm, the fallout
and the cellar at once. In Lavalleja the room is first a fallout refuge: the site model counts
fallout reaching the hills from Montevideo and Buenos Aires, both in its list of targets. Tornadoes there are rare but not absent. INUMET's meteorologists write that "no existe una
climatología" (no climatology exists) of tornadoes in Uruguay; the two strongest were Fray Marcos, in the
neighbouring department of Florida, rated F4 in 1970, and Dolores in 2016, which killed five and may
have been an EF4 [@torena2023doloresuy; @sinae2026doloresuy], and none is listed in Lavalleja
[@inumet2014eventosextremosuy]. Uruguay's wind code designs inland buildings for 135 km/h
[@iica2023entramadouy]. So the room keeps its storm rating and its price, which errs high for a
refuge built for fallout alone. In the Missouri Ozarks, a backup, it is essential: the whole state
lies in the highest wind zone, and its extension service calls a shelter the preferred protection
[@muext2017saferooms]. FEMA's plans meet the ICC 500 standard and cost less built with a new
building than added later [@fema2014p320; @fema2026saferoomfaq]. Rural homes far from a fire station, and owner-built or
unconventional ones, can cost more to insure or be hard to insure at all [@iii2026homeowners].

**At 10, 30 and 100.** At 10 people the shared rooms sit at their minimums, so each person carries
more floor and more cost. By 30 the shared rooms have grown past their minimums and the cost per
person falls; by 100 it settles near the private floor plus the shared allowance.

## Health

**How it is sized.** The village is designed to stay closed for twelve months. Influenza plans expect
a pandemic vaccine within about six [@cdc2007mitigation; @dh2011pandemic], but a new virus can take
longer: the first US COVID-19 vaccine was authorized on 2020-12-11, more than ten months after WHO
declared the emergency [@who2020pheic; @fda2020eua]. Uruguay, the first choice, waited longer: it
confirmed its first four cases on 2020-03-13 and began vaccinating on 2021-03-01, almost a year
later [@impo2020decreto93uy; @msp2021vacunacioncovid19uy]. Twelve months covers that timetable, and it matches the pantry, which already holds a year; the respirator filters and gloves
are stocked for the same twelve months. It keeps a
quarantine cabin for every 30 members, with its own bathroom and exhausted air, at the finished cost
of a small prefab [@jcs2026kit]. Newcomers and returning members stay 14 days, longer than almost
every COVID-19 incubation [@lauer2020incubation]; even a professional national quarantine leaked a
few times in every 100,000 travellers, so the village keeps crossings few [@grout2021quarantine]. Shared rooms get five air changes an
hour of clean air [@cdc2025cleanair] from HEPA purifiers [@housefresh2026mighty2]. Every member has a
fitted elastomeric half mask [@niosh2024selection; @nasem2019ehmr] with P100 filters for the
isolation period [@niosh1997pseries], plus N95s, gowns and gloves, and the clinic keeps powered
respirators for those who nurse the sick. The clinic has an AED [@aedbrands2026], an ultrasound, an oxygen
concentrator, an autoclave and a vitals monitor. Members train: a Wilderness First Responder for
every ten people [@nols2026wfr], an EMT for every thirty, a midwife, and two members with emergency
dentistry [@aad2021appendix], from a course priced in pounds [@wem2026expedition] and converted at
the Federal Reserve's rate [@fed2026h10]. Each member keeps a year of
their regular medicines, as Antarctic expeditioners do [@aad2026handbook], priced at the Lancet
Commission's basket of essential medicines at international generic prices [@wirtz2017medicines]
and bought again each year as it is used. Properly stored, most
lots tested in the US stockpile program stayed usable at least a year past their dates
[@lyon2006slep], which argues for careful storage and rotation, not for keeping expired drugs
[@fda2024expired].

In Uruguay the clinic's dressings are priced too. WHO's emergency health kit gives a basic module
"for 1000 people for three months", meant for health workers with limited training, with gauze
compresses, gauze and elastic bandages, adhesive tape and cotton wool [@who2019iehk2017]. The model
uses that rate for a year and keeps a stock for the months the village can stay closed, at what
Uruguay's public hospitals paid for each item in 2025 and 2026 [@udelar2026gasaclinicasuy;
@arce2023cm5materialblancouy; @asse2026rochainsumosuy; @asse2026cerroinsumosuy;
@asse2026saltovendasuy; @asse2025floresvendasuy; @asse2026bellaunionuy; @asse2025sanjosealgodonuy],
with IVA. The kit is made for the first weeks of an emergency and "not intended as re-supply kits",
so its rate is a floor, not a measure of what a farming village uses. The calculator shows the
cost a year; it is small beside the medicines, so a village that used several times as much would
barely notice it.
Syringes, needles, sutures and the rest of the kit's module for physicians are not priced, and
outside Uruguay no seller's price for dressings was found.

**What we chose and why.** Disease is a large threat against which a small village that can close
its doors has real leverage, so health spends on keeping infection out and clean air in, and on
people with skills rather than on a building full of machines.

**What fails first.** People. One midwife or one EMT is a single point of failure, so training never
stops and skills overlap. Medicines are next: the price basis is generic reference prices that a
village buying through US pharmacies will not get [@wirtz2017medicines], and every stock has to be
rotated before it lapses. Serious trauma, surgery and complicated births still need a hospital, and the
plan keeps one within reach. Within reach is not close: a rural ambulance takes a median 13 minutes
to arrive, and one call in ten waits 26 minutes or more [@mell2017ems], before the drive back. So the
first half hour of any emergency belongs to the village: stopping bleeding, keeping an airway,
treating anaphylaxis, and a practiced handoff to the ambulance or a member's car.

In Lavalleja, the first choice, the hospital is in Minas, the department's capital. ASSE's
departmental hospital "atiende hasta el tercer nivel de atención" (treats up to the third level of
care) [@asse2025olimarsierrasuy]: it had 74 beds, an adult intensive care unit, an emergency
service and a surgical block in 2017 [@asse2017hospitallavallejauy], grew its intensive care in 2021
[@asse2021ctiminasuy], and reopened the surgical block, renovated, in 2024
[@asse2024areaadministrativauy]. The private Sanatorio CAMDEL in Minas has adult and children's
intensive care and CT [@camdel2026coberturauy]. The most complex public cases go to the Hospital de
Clínicas in Montevideo, ASSE's reference centre for the region since 2025 [@asse2025clinicasconveniouy].
Every resident has a right to emergency care at the nearest centre that can give it, from any
provider, with the patient's own provider paying the transfer [@impo2017ley19535uy]. But the national
plan of benefits owes urgent home visits "salvo en zonas rurales" (except in rural areas)
[@msp2026urgenciadomiciliouy], and the health ministry said in August 2026 that Uruguay has no
national register of its ambulances yet [@msp2026registroambulanciasuy]. Uruguay's health system
covers everyone who lives there and registers with a provider, the public ASSE or a mutualista
[@impo2007ley18211uy]; a migrant whose residence is still in process can register with ASSE
[@gubuy2026afiliacionasseuy]. So each member registers with a provider on arrival, and the village's
first half hour matters as much in Lavalleja as in Missouri.

Lavalleja's rural hazards are its own. It is among the seven departments where snakebite, by the
crucera and the yara, is most frequent, most of it from January to April; antivenom is held by ASSE,
in Lavalleja at Minas and José Batlle y Ordóñez, and given to public and mutualista patients alike
[@msp2023araneismoofidismouy; @msp2026sueroantiofidicouy]. The poison centre answers on 1722 at any hour
[@toxicologia2014ciatuy]. Lavalleja had the country's highest rate of hydatid disease in hospital in
2019 to 2024, and its farms the most infected dogs. The health ministry's report blames farm
slaughter, dogs not dewormed and "alimentar a los caninos con vísceras" (feeding dogs offal)
[@msp2025equinococosisuy], so the village deworms its dogs and never feeds them offal. Leptospirosis strikes about 15 people in 100,000 a
year, mostly young men on farms [@schelotto2012leptospirosisuy].

In the Missouri Ozarks, a backup, the nearest hospital is about 40 km away in a straight line, and
the nearest Level I trauma centre about 96 km [@hifld2018hospitals]. Ticks are the Ozarks' everyday
hazard. Missouri reports Rocky Mountain spotted fever,
ehrlichiosis, tularemia and the Heartland and Bourbon viruses, and tick bites can cause alpha-gal
syndrome [@modhss2026ticks], whose reactions come hours after eating mammal meat or, for some, dairy
[@kcur2025alphagal]. Repellent on skin, permethrin on clothing and a daily tick check belong to the
working day [@modhss2026ticks].

**At 10, 30 and 100.** The clinic's equipment, the first quarantine cabin and the midwife's training
cost the same at any size, which makes health one of the steepest fixed costs for a small village.
At 100 there are more cabins, responders and respirators, but each costs the village less per
person.

## Communications

**How it is sized.** Four layers, each cheap enough to duplicate. Inside the village, every person
carries a LoRa mesh text node [@meshtastic2026algo] and a GMRS radio, licensed per household with no
exam [@ecfr2026gmrs1705], and outdoor Wi-Fi covers the buildings [@ui2026u7outdoor]. For the region,
an HF station and a repeater, with a ham licence in each household [@hamstudy2026sessions]. For the
world, a satellite internet terminal [@starlink2026apius], a satellite messenger and an Iridium
phone. A fifth is added for masts, cabling and lightning protection, an assumption until there is a
quote. Service runs about 89 USD a month [@verge2026starlinkprices; @garmin2026plans].

**What we chose and why.** No single provider. Starlink is the fast layer, but it is one company's
service: free pausing ended [@verge2025standby] and a software fault took the network down for two
and a half hours in July 2025 [@verge2025starlinkoutage]. Radio and mesh keep the village talking to
itself and its neighbors whatever happens upstream. Ordinary phones can now text by satellite too:
T-Mobile's service costs 10 USD a month a line and carries text to 911 for any carrier's customers
[@tmobile2026tsatellite]. It runs on the same Starlink satellites [@macrumors2025tsatellite] as the
fast layer, so it adds reach, not independence; the Iridium phone and the messenger stay the
independent fallback.

**What fails first.** The satellite link, then grid-powered repeaters in the region. In Europe the
mesh band allows only a tenth of airtime [@meshtastic2026lora], which limits traffic there.

**At 10, 30 and 100.** The shared core is the same at any size; nodes and radios grow with people
and licences with households, so the cost per person falls steadily.

## Knowledge

**How it is sized.** An offline library of Wikipedia, medical references, repair guides, textbooks,
Project Gutenberg and Khan Academy, about 474 GB [@kiwix2026wikipedia; @kiwix2026gutenberg;
@learningequality2026channels], served from a small computer [@raspberrypi2026pi5brief] with
Internet-in-a-Box [@iiab2026] and kept in three copies [@uscert2012backup] on drives that cost about
47 USD a terabyte [@diskprices2026archive]. A printed shelf of Hesperian's medical guides
[@hesperian2026pdfs] and the Appropriate Technology Library [@villageearth2026atl] sit beside it. The
school plans one teacher for every eight students, well under the US average of 15.4
[@nces2024table20810] and the OECD's 13.7 [@oecd2026eagstr], with an e-reader per child
[@kobo2026clara] and a bought curriculum each year [@time4learning2026; @sonlight2026].

**What we chose and why.** Mixed-age classes, because a village school will have them, and studies
find no consistent harm to achievement [@veenman1995multigrade], though one review argues for a small
one [@mason1996multigrade]. Home education is legal across the US with rules by state
[@hslda2026alaska], needs an exemption in New Zealand [@moe2026nzallowance], and is allowed in Sweden
only for exceptional reasons [@riksdagen2010skollag], so the school's form depends on the country.

**What fails first.** Teachers, who are members with other work. Hard drives fail at about 1.4
percent a year [@backblaze2026drivestats], which three copies make harmless.

**At 10, 30 and 100.** The library costs the same at any size. Children arrive with families: a
small village may have only a few, and a hundred people need a real school with several teachers.

## Compute

**How it is sized.** A small always-on stack for files, messages and services, around a four-bay
network storage enclosure [@bestbuy2026ds925], draws about 50 W [@synology2026ds925]. A local model machine with 128 GB of memory, enough to run open models such as
gpt-oss-120b [@framework2026config; @openai2025gptoss], keeps working when the wider internet does
not. An open-firmware laptop stays offline for key ceremonies [@starlabs2026starbook]. Backups follow
3-2-1 with one copy offline [@cisa2023stopransomware].

**What we chose and why.** Commodity hardware for everyday work and auditable hardware only where
trust matters most. A local model gives the village a capable assistant, a translator and a tutor
that no outside party can switch off.

**What fails first.** Prices and parts. In late 2026 a memory shortage pushed small computers and
graphics cards far above their launch prices [@rpi2026pricerise; @centralcomputers2026rtx5090], so
buy before need and keep spares. The model machine is also a real load in the dark month.

**At 10, 30 and 100.** Fixed: one stack serves any of these sizes, so its cost per person falls
tenfold from 10 to 100.

## Security

**How it is sized.** Security here means fewer losses, not confrontation. Fire comes first: three
rings around every building, the outer one 100 ft of reduced fuel [@calfire2026defensible;
@nfpa2017hiz], thinned at about 840 USD an acre [@chang2022thinning]. The fields sit inside an
electric fence built to the agencies' predator specifications [@usfs2023ncdeorder;
@adfg2026bearfences; @slu2026ras], priced as installed in Montana [@wla2024electricfencing] or as
materials for members who build it [@powerflex2026catalog]. Guardian dogs protect the herd, one for
up to a hundred head [@vanbommel2012lgd]; flocks without them lose far more lambs [@andelt2000lgd].
Pups are priced at US listings, mostly pets rather than proven working lines, which cost more
[@puppyfinder2026lgd]. In southern Missouri the fence's bear specification is not academic: the state
estimated 540 to 840 black bears in 2019, up from 350, and no longer only in the remote Ozarks
[@mdc2019bears].
Each household has a shielded, warm-white motion light [@darksky2026principles; @bulbs2026fixtures].
Members join the local volunteer fire brigade.

**What we chose and why.** Lawful, passive and defensive only. The watch observes and reports and
never confronts [@nnw2026watch]; neighborhood watch goes with modestly less crime [@bennett2008watch].
The strongest protection is social: ties with neighbors predict who survives a disaster and who
recovers [@aldrich2012resilience; @aldrich2015social], so the village joins the brigade, signs mutual
aid agreements and buys locally.

**What fails first.** A wildfire on a dry, windy day, which is why fire-safe ground and buildings come
before anything else. Predators find the one pen left open at dusk. And a village that keeps to
itself loses the neighbors it will one day need.

**At 10, 30 and 100.** The fence's length grows with the square root of the fields, so it costs less
per person as the village grows. Lights grow with households.

## Economy

**How it is sized.** The village holds its treasury in a 3-of-5 multisig whose quorum relaxes, and
then opens to outside recovery keys, only after the coins sit unmoved for months, beside a 4-of-5
reserve and a 2-of-3 operating account, as the
[Bitcoin contracts research](/research/bitcoin-contracts) sets out. Only Ledger, BitBox02 and Jade
sign such timelocked policies in production firmware [@ledger2026btcapp; @bitbox2026firmware;
@blockstream2026jade], so the model buys the signers from those three makers, no maker holding a
quorum, plus a fourth kind of signer to test now [@krux2026releases], at the makers' own prices
[@ledger2026nanosplus; @bitbox2026shop; @blockstream2026jadestore; @hiwonder2026wondermv]. Each key
has a steel backup [@coinkite2026seedtools], and the village runs its own node
[@blockchaincom2026size]. The model adds up
every yearly cost it can price, the cash the village must earn, and divides it among the members who
earn remotely: the plan assumes 30 percent of adults, against 22.1 percent of US workers teleworking
in October 2026 [@bls2026telework] and 37 percent of jobs that could be done at home
[@dingel2020jobs].

**What we chose and why.** Remote salaries carry the build. Farming alone rarely pays: in 2024 the
median US farm household lost money farming [@ers2026householdincome] and most earned their living
off the farm [@ers2026glance]. A producing village can add community-supported agriculture, courses
and farm stays [@petesgreens2026csa; @lostvalley2026pdc]. Once food, heat and power come from the
land, the cash need shrinks to the running costs the plan prices, which include property tax at the
median effective rate of the candidate states [@taxfoundation2026property], or in Uruguay the rural
contribution of 1.25 percent of Catastro's value of the land [@impo1986ley15809uy;
@dgi2026ieplavallejauy], home insurance and the entities' filings. Hydro power the village
cannot use can mine bitcoin [@luxor2026hashrateindex], but only water that would otherwise spill,
never ahead of heat, food or medicine; revenue falls with every halving [@bitcoincore2026consensus]
and with the price, which fell from 77,521 USD on 2026-11-01 to 59,749 USD on 2026-11-30, about
23 percent, after a 27 percent slide from the month's high to its low [@coingecko2026btc30d].

**What fails first.** Remote income, which depends on the internet and on employers. Then the
treasury's price, and then its keys: a lost or stolen key is a governance failure, not a technical
one. Property tax and insurance vary by state and county, and homeowner premiums rose 10.7 percent
in 2023 alone [@iii2026homeowners].

**At 10, 30 and 100.** Custody costs the same at any size. The cash need grows more slowly than the
village, so each earner carries less of it as the village grows.

## Governance

The village is owned and run through three layers: a land trust that holds the land for good, a
cooperative that holds the homes and admits members, and a charter both are bound by. Membership is
a right to live and use, not an investment [@forman1975; @howey1946], and agreements signed with
keys and timestamped on Bitcoin bind through ordinary contract and electronic signature law
[@esign7001]. The design draws on what makes commons last [@cox2010ostrom]. The full structure, its
law and its risks are in [legal structure, governance and charter](/research/legal-governance).
Forming the two entities is costed from US filing fees [@irs2026userfee; @wysos2026fees] and an
attorney's time at a state bar's median rate [@michbar2026eol], over an assumed number of hours, so
that figure is only as good as the assumption. Keeping them in good standing adds registered agents,
tax returns and liability cover each year [@harbor2026agent; @irs2025i990; @insureon2026do;
@insureon2026gl], and the escrow agent holding the founding capital charges a share of it
[@escrowcom2026fees]. The share falls as the sum grows, from 2.6 percent of a few thousand dollars
to 0.7 percent above 10 million, and each tier has a minimum fee; the model reads the whole schedule
and takes the tier for the amount held. Outside the United States, where a country's own fees could
be opened, the co-operative's formation and yearly upkeep are priced from them, as Uruguay's are
from its notaries' and accountants' official fee schedules [@aeu2025arancel; @cceau2026arancel], and
lawyers' fees are listed as unpriced; elsewhere all legal costs are. In Uruguay the agrarian
co-operative that owns the land may form with five members, but the housing co-operative of users
that would later hold the homes needs ten, and a couple who head a household hold one shared title
(Ley 18.407 arts. 8, 119 and 127) [@impo2008ley18407uy]. Whether that title counts once or twice is
open, so the plan counts ten households and shows at each size how many more the village needs
before it can form one; the first ten people do not make ten households, so their homes stay farm
housing under the agrarian co-operative until enough have joined.
