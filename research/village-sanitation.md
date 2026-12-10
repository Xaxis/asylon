# Sanitation and waste: what the village builds and runs

On 2026-12-02 the owner set the brief for the village's sewage and waste: an off-grid system, built
and managed by the community. This write-up chooses one for the first village, in Uruguay's
Lavalleja hills, says why, and prices it in the model in `model/src/capacity.ts`, whose totals the
calculator on the [Village page](/village) shows for 10 to 100 people. It quotes no totals: they
come from the model. Everything is as of 2026-12-02. It is research for the registered professional
who will design and sign for the system to test, not a design to build from.

## At a glance

| Piece | What the village does |
| --- | --- |
| Toilets and drains | Ordinary flush toilets and drains, all into a septic tank at each home: two buried 1,000 L tanks in series, made in Uruguay |
| Settled water | A small gravity sewer carries the tanks' settled water, with no solids in it, to one place |
| Treatment | One shared planted sand filter (a vertical-flow wetland), dosed by a siphon: no power, no chemicals |
| Where the water goes | A plot of fast-growing trees, watered no faster than the trees take up the nitrogen left in it |
| Sludge | Licensed tankers, when members find a tank 30 percent full |
| If the tankers stop | Dry toilets in every home, and the tanks left to rest |
| Who signs | A professional on the environment ministry's register, retained for as long as the system runs |
| Who runs it | Members trained to check, sample, keep records and cut the reeds |
| Household waste | Every home sorts; kitchen and garden waste is composted; the rest goes back through lawful channels |

## 1. What the law decides

The design follows from one table. Uruguay's effluent decree of 2025 sets two sets of limits for
wastewater put on land [@impo2025dec226uy]. Effluent **let into the ground** (infiltration, where
only the soil acts on it) must carry no more than 10 mg/L of total Kjeldahl nitrogen, 5 mg/L of
ammonia, 20 mg/L of nitrate and nitrite and 5 mg/L of phosphorus. Effluent **applied to ground where
a crop grows**, so that the crop takes most of it up, has its nitrogen set "según balance de
nutrientes", by what the crop can take, and no phosphorus limit. Both are held to the same load of
organic matter, at most 50 kg of BOD5 a hectare a day, and neither sets a limit for bacteria.

Septic tank effluent carries 40 to 100 mg/L of nitrogen, mostly ammonia, and 5 to 15 mg/L of
phosphorus [@epa2002owts]. A planted sand filter turns nearly all the ammonia into nitrate but
removes only about a third of the nitrogen and little phosphorus [@dotro2017wetlands;
@hoffmann2011wetlands]. So a septic tank and drain field, the plan's design until now, cannot meet
the limits for infiltration, and neither can a tank and filter. What the decree allows is the second
route: treated water applied to a planted plot sized by its nutrient balance. That is the design.

The rest of the law sets who signs and what is filed:

- **A discharge authorisation for the group of homes.** Housing complexes not on a public sewer need
  one; the ministry's promised list of which ones, by size and load, has not been published, so no
  small village is exempt [@impo2025dec226uy]. The application carries the wastewater project, the
  plans for operation and upkeep, monitoring and contingencies, and, for disposal on land, the site's
  soils, geology and hydrogeology. Land disposal needs an application plan with its water and
  nutrient balance and soil and water monitoring, and is never on floodable or saturated ground or
  within 50 m of a stream's flood plain. An authorisation lasts at most 3 years. It is filed on the
  ministry's online platform after a registration of the activity [@mambiente2026actividaduy].
- **A registered professional at all times.** The holder must have a competent professional answer
  for the system's design, start-up, upkeep and monitoring, with a degree valid in Uruguay, training
  in effluents and a place on the ministry's register, and treatment plants need trained staff to run
  them under that professional [@impo2025dec226uy]. The register itself costs nothing to join; the
  ministry approves each professional [@mambiente2026profesionalesuy]. The ministry sets how often
  the treated water is tested and reported, and had not published it.
- **The Intendencia and the national approval.** The planning law sends a new development's sewage
  to a system technically endorsed by the national ministry and approved by the Intendencia for each
  case [@impo2008ley18308uy]. Lavalleja asks each home without a sewer for a suitable system,
  "pozos negros, fosas sépticas o similares", and lets a housing group adopt another solution that,
  in its technical offices' judgement, removes every polluting effect, meets national law and is
  designed by the developer's technician [@jdl2019art65uy]. The shared system is that solution.
- **Licensed tankers.** Tanker trucks hold the Intendencia's licence and unload only at an authorised
  plant or into a sewer, never on land [@impo2025dec226uy]. They are run by authorised private firms
  or by the Intendencia, often scarce, and private prices are not regulated [@mvotma2020saneamientouy].

The design is not new to Uruguay. Its first half, a septic tank at each home and small sewers
carrying only settled water to treatment, is the "sistema de efluentes decantados" MEVIR, the rural
housing agency, uses widely in its housing groups in small towns [@mvotma2020saneamientouy]. Planted
filters are rarer: the one Uruguayan home system found in the literature, at Los Arenales in
Canelones, built its wetland at 10 m2 where its design called for 57 m2, because the larger one was
over budget, on soil that drained far slower than suits infiltration [@lopez2019arenales]. The
lesson is to test the soil and build the filter to its design. No Uruguayan or Lavalleja rule read
accepts dry toilets as a home's system; Lavalleja's list names cesspits and septic tanks
[@jdl2019art65uy].

## 2. The options compared

| | Septic tanks, shared planted filter, tree plot (chosen) | Dry toilets and a greywater system | A packaged treatment plant | A septic tank and drain field at each home |
| --- | --- | --- | --- | --- |
| Power | None: a siphon doses the filter [@dotro2017wetlands] | Some models need it [@epa1999composting] | 2.5 to 10 kWh a day for each small unit [@epa2002owts] | None |
| Parts and stock | Tanks and pipe made in Uruguay, sand, gravel, reeds | Bulking material every other day, the toilets themselves [@epa1999composting] | Blowers and controls; needs "constant electricity" [@tilley2014compendium] | Tanks and pipe |
| Skills | Trained members under the professional | Every household, every day | Trained personnel, not homeowners [@epa2002owts]; the decree's dedicated staff | Members under the professional |
| How it fails | Clogging if solids escape the tanks; a wet season | Odour, wet heaps, cold heaps that never sanitise [@epa1999composting; @who2006excreta] | Power, parts or skill fails and treatment stops | Effluent too rich in nitrogen and phosphorus for the ground |
| The law | Fits surface application under an application plan | No rule read accepts dry toilets; greywater still needs a discharge authorisation | Fits, with trained staff | Cannot meet the infiltration limits |

**Dry toilets** keep nutrients and water out of the ground and need no tanker, which is why they
are the village's fallback. As the base system they ask every household to add cover material and
manage heaps or chambers for years: faeces must compost above 50 C for over a week, or be stored 1.5
to 2 years at the Lavalleja hills' temperatures, before they are safe on crops [@who2006excreta].
EPA priced a household's composting toilet at 1,200 to 6,000 USD in 1999 and lists odour and wet
heaps among its failures [@epa1999composting], and the greywater, about 80 L a person a day
[@who2006excreta], still needs a treated, authorised outlet.

**A packaged plant** takes the least ground, but it stops when its power or its blower fails, and it
needs operators the village would have to keep trained [@epa2002owts; @tilley2014compendium].
European experience is that small planted filters cost about what packaged plants do to build,
mostly because of the labour [@dotro2017wetlands], which here the members give. In France, two-stage
reed beds for 100 people or fewer cost on average 1,600 EUR a person, before studies and engineering
[@arpe2012reedbeds].

**The chosen design** asks the least of each household day to day, needs no power or imported
consumables, and is the one the decree's surface application route fits. Its cost is ground, sand,
tanks and members' work.

## 3. The design

**At each home.** Flush toilets, showers and sinks all drain to the home's septic tank. The tank
ahead of a planted filter is sized at 0.25 m3 a person and never under 2 m3 in Austria's standard,
0.3 m3 and 3 m3 in Germany's [@dotro2017wetlands]; the model uses Austria's, which for the plan's
homes is two 1,000 L buried polyethylene tanks in series, the two chambers a septic tank should have
[@tilley2014compendium]. Those tanks are made in Uruguay [@sodimac2026tanqueenterrableuy].

**The sewer.** The settled water carries no solids, so it runs in a smaller, shallower sewer than a
town's [@mvotma2020saneamientouy; @tilley2014compendium], here 110 mm PVC made in Uruguay
[@sodimac2026tubopvc110uy], along the same route as the water line, in its own trench, to the
lowest suitable ground.

**The planted filter.** A lined bed of washed sand at least 50 cm deep over 30 cm of gravel with
drains, 15 cm of freeboard above it, planted with reeds [@hoffmann2011wetlands; @dotro2017wetlands].
It is 2 m2 a person, the area at which Austrian beds treat as well as the cold-climate standard while
the water stays at 10 C or warmer, and never smaller than the day's water at 80 L a m2
[@dotro2017wetlands]; warm-climate experience runs from 1.2 to 2 m2 [@hoffmann2011wetlands]. A
siphon in a small chamber doses it four times a day, at least 6 hours apart, with no power, where the
ground falls enough [@dotro2017wetlands]. Such a bed removes over 90 percent of organic matter,
solids and ammonia and 2 to 4 log of coliform bacteria [@dotro2017wetlands]. An 8-person farmhouse
bed in Austria, dosed by siphon since 1998, took BOD5 from 171 to 5 mg/L and ammonia from 63 to 6.4
mg/L [@dotro2017wetlands]. From 100 people the bed is split into several, so one can rest
[@dotro2017wetlands].

**The plot.** The treated water waters a plot of fast-growing trees, not food. Its area is the
nitrogen left after the tank and the filter, a person's 11.2 g a day less the share they remove
[@epa2002owts; @hoffmann2011wetlands], over what the trees take up: 157 kg a hectare a year for
coppiced hybrid poplar, the lower of EPA's two figures, because harvesting only the stems removes
less than a third of what the trees hold; some nitrogen is lost to the air, so the plot may take
uptake / (1 - f), with f 0.15 to 0.25 for treated effluent [@epa2006landtreatment]. No open study of
eucalyptus, the Lavalleja woodlot's tree, was found. At that size the plot's load of organic matter
is far under the decree's 50 kg a hectare a day. The plot can be part of the woodlot, on ground the
decree allows: not floodable or saturated, and at least 50 m from a stream's flood plain
[@impo2025dec226uy], and at least 15 m from any drinking water source [@who2018sanitation]. The
model buys the bed's ground with the land, and the plot's only where it is larger than the
woodlot.

**Wet weeks.** The decree bars applying water to saturated soil. EPA's first estimate for a tree
plot is 7 to 14 days of storage, and it adds that a reserve plot can stand in for storage
[@epa2006landtreatment]. Which one the village needs, and how big, comes from the site's water
balance in the application plan, so the model shows the store at EPA's estimate and leaves it
unpriced.

**Sludge.** Members check each tank's sludge depth every year; a tank is pumped when sludge and scum
pass 30 percent of it [@epa2002owts]. Septic tanks gather about 0.08 L of sludge a person a day, 0.06
to 0.26 in published rates [@norris2000sludge], so the plan's tanks go years between emptyings. The
filter's own surface layer is cleared about once a decade [@dotro2017wetlands].

## 4. What it costs

The model prices each line from Uruguayan sources, in pesos converted at the central bank's rate,
and lists what it cannot price. The totals and their ranges are on the [Village page](/village).

| Line | How the model prices it | Source |
| --- | --- | --- |
| Septic tanks | Each home's tank volume at a 1,000 L buried tank's price, USD 1,115 | [@sodimac2026tanqueenterrableuy] |
| Siphon chamber | One dose, at the same price a litre | [@sodimac2026tanqueenterrableuy] |
| Sewer | The water line's length of 110 mm PVC, UYU 1,099 for 3 m | [@sodimac2026tubopvc110uy] |
| Sand and gravel | The bed's volumes at their dry densities, at UYU 74 and 83 a 25 kg bag | [@sodimac2026arenauy; @sodimac2026pedregullouy; @engtoolbox2026soildensity] |
| Liner | The bed's floor and walls in asphalt membrane, as the state lined its own reed bed at Melilla in 2025, at UYU 2,399 a 10 m2 roll (2,090 to 2,756) | [@sodimac2026membranauy; @dinacia2025totorasuy] |
| Design and approvals | Once: what a public technical school paid in 2025 for the design of its sewage system and treatment plant, UYU 65,800 | [@utu2025proyectosanitariouy] |
| Tankers | Each year: the septage over a 10,000 L load, at UYU 1,830 a load from a 2026 contract for a school in Minas (1,076 to 2,642) | [@anep2026barometricauy; @anep2025barometricauy; @florida2024tarifasuy] |
| Effluent tests | Each year: four samples, at OSE's UR 15.5 for its residual analysis, nitrogen and fats | [@ose2026tarifasuy] |
| Drinking water tests | Each year, under water: 12 faecal indicator samples, as WHO advises for a small piped supply, and 4 of its chemistry, at UR 1.5 each | [@who2022gdwq; @ose2026tarifasuy; @lavalleja2026analisisaguauy] |

Shop prices were seen on 2026-12-02. Sand and gravel by the bag are likely dearer than by the
truckload, but filter sand must be washed and graded, which no price found includes. The tanker
price is for a town; a rural site adds the trip, which Florida's Intendencia charges at UYU 77 a km
[@florida2024tarifasuy]. The ministry charges nothing for the authorisation beyond the professional's
stamp, UYU 270 a filing in 2026 [@ambiente2026saduy; @cjppu2026timbresuy]. Four samples a year is
an assumption until the ministry sets the frequency.

The liner is an asphalt membrane, not a geomembrane, because the civil aviation agency specified one
for the floor and banks of its own 160 m2 reed bed, "para evitar la posibilidad de infiltración de
agua hacia el terreno" [@dinacia2025totorasuy], and no geomembrane was found for sale in Uruguay
with a price. The rolls, seen on 2026-12-10, are priced for their area alone: the laps where they overlap, and the torch
that seals them, are not counted [@sodimac2026membranauy]. The professional may choose a
geomembrane instead.

**Not priced.** The professional's yearly responsibility: the engineers' fee scale counts in an
hourly unit last published for 2004 and indexed since [@aiu2004aranceluy], and no quote was found.
The one yearly price found is a whole operation contract: a public school's plant at Atlántida, run
under a hydraulic engineer with monthly checks, quarterly tests and two pump-outs a year, for
UYU 312,564 with IVA in 2025 [@anep2024atlantidaptaruy]. It does not separate the engineer's part,
and the plan has members do the checks and prices the tests and tankers on their own, so it is the
most it would cost to hand the whole job to a firm, not the professional's fee. The pipes and fittings inside the filter and
across the plot, and the siphon, follow a layout only the design sets. The store for wet weeks waits
on the water balance. Hiring a digger, delivery and members' labour are not counted.

**Against the old figure.** The plan used to price a septic tank and drain field for each home at a
United States contractor's price [@fixr2025septic], under land, with nothing to run it. That system
cannot meet Uruguay's limits, so in Uruguay it is replaced by this design, which the members build;
elsewhere it stands.

## 5. Who does the work

**The professional** designs the system, files the authorisation and the Intendencia's approval,
and answers for it each year, as the law requires (section 1). A member can hold the role only with a
degree valid in Uruguay and a place on the register.

**The members** build it: digging, setting tanks, laying the sewer, building and planting the bed.
No source found times that work, so the plan does not count it. Running it, an Austrian farmhouse
bed took one hour a month of checks and sampling and five hours a year cutting the reeds in autumn
and clearing them in spring [@dotro2017wetlands]; the model scales the cutting to the bed's area.
Members also check each tank's sludge once a year, take the laboratory's samples, keep the records
the authorisation asks for, book the tankers, and keep the dry toilets ready. The decree asks a
treatment plant for trained staff dedicated to running it under the professional
[@impo2025dec226uy]; if the ministry counts the shared filter as one, those staff are these
members. Anyone who handles sludge needs training, protective gear and vaccination
[@who2018sanitation]. This is the wastewater skill on the [skills list](/roadmap/skills), trained
across at least two members.

## 6. When things go wrong

- **Drought.** Flush toilets use the well's water. If the well runs short, homes switch to dry
  toilets, with cover material and storage for 1.5 to 2 years before use [@who2006excreta], and
  the filter rests on what little water still reaches it.
- **A failed or flooded tank.** Tanks, filter and plot are kept off floodable and saturated ground,
  as the decree requires [@impo2025dec226uy]. If a tank breaks, that home uses a dry toilet until it
  is replaced; the village keeps a spare tank.
- **The tankers stop.** The tanks hold years of sludge before they need pumping. If tankers stop
  for longer, the village moves to dry toilets so the tanks stop filling, and keeps the sludge in
  them until they return. Septage never goes on the land: the decree forbids it.
- **The filter clogs.** Usually from solids escaping tanks left too long, or from too much water.
  Members rest it, pump the tanks, and clear the surface layer.
- **Power.** None is needed, so a grid failure or a dead battery bank does not stop the sewage.
- **An outbreak.** The tanks hold their contents; members who handle sludge wear their protective
  gear; the filter removes most bacteria and viruses but not all, so no one drinks from or bathes in
  the plot's water and no food grows there [@hoffmann2011wetlands].
- **What the village cannot touch.** What neighbours upstream put in the water, and how often the
  ministry asks for tests. If the professional leaves, the system keeps working, but the law asks for
  one at all times and for the change to be reported within a month [@impo2025dec226uy].

## 7. Household waste and compost

Uruguay's waste plan has no national measurement and adopts 1.0 kg a person a day, counting the
cleaning of public spaces; about 45 percent of what reaches disposal sites is organic and 38 percent
dry recyclables [@mambiente2024pngruy]. The calculator shows what that means for the village each
year. Kitchen and garden waste is composted on site; dry waste is sorted, as the law asks of every
household, and returned through lawful channels; burning waste is forbidden
[@impo2019ley19829uy; @mambiente2024pngruy]. Batteries, electronics, farm chemical containers and
the health post's waste each have their own rules, set out in [the Uruguay readiness
review](/research/sites/uruguay-readiness#solid-waste). Collection seldom reaches rural land, so the
trips to collectors are the village's and are not priced.

## 8. At 10, 30 and 100

The same design serves every size. Tanks, sewer, bed and plot grow with the people; the
professional, the authorisation and much of the testing are the village's whatever its size, so
their cost per person falls. At 10 people the shared bed is small, and the decree asks the same
paperwork of it as of a larger one. At 100 the bed is split so one part can rest, and the village
may be several clusters, each with its own sewer to one or more beds.

## 9. In the backups

The model keeps a septic system for each home, at the United States price, in New Zealand and
Missouri, where the rules read allow one for each household; their tankers, tests and professionals
are listed as unpriced there.

## 10. What is still open

- Whether the ministry treats watering a tree plot as the decree's surface application. It is the
  professional's case to make in the application plan.
- The ministry's sampling frequency, its list of which housing groups need an authorisation, and its
  criteria for MEVIR's rural groups, none published.
- Prices for the professional's yearly fee, a digger, and a tanker's trip out to a rural site.
- Eucalyptus's uptake, and the site's soils, slopes and water balance, which set the plot and the
  store.
- Members' hours to build it.
