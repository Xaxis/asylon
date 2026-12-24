# Uruguay readiness: the Lavalleja hills as the primary

Since 2026-12-01 the published rule picks Uruguay's Lavalleja hills (`uy-sierras`) as the first
village's region, as the review of the primary region explains. The costed plan followed at once,
but every regional input in it was a United States stand-in, and the parcel checklist named
Missouri's surveys and rules. This write-up records what was found to replace them, what was not,
and the sewage and water rules a cluster of homes meets in Lavalleja. Everything is as of 2026-12-01
unless dated otherwise. It is research for a Uruguayan notary, urbanist and engineer to test, not
legal advice.

## At a glance

| Piece | Result |
| --- | --- |
| Well depth | measured: `well_depth_ft_uy_sierras` 148 ft, about 45 m (102 to 190 ft, 31 to 58 m), from 359 wells in Dinagua's public records |
| Well casing | the rule's least: `well_casing_ft_uy_sierras` 10 m, since the construction rule casts a cement seal at least 10 m deep to where the casing meets sound rock; no record gives casing lengths, so any deeper casing is listed as unpriced |
| Building price | measured: `build_cost_region_factor_uy_sierras` 1.0289, from the housing ministry's turnkey contract for 30 homes in Minas |
| Woodlot growth | measured: `woodlot_cords_per_acre_year_uy_sierras` 2.16 (1.51 to 3.22), planted eucalyptus regrowing after cutting in the southeast |
| Septic site area | no rule found: no Uruguayan or Lavalleja rule sets a least area of ground for an onsite system, so both septic inputs stay absent |
| Parcel checks | all nine have a Uruguayan method in `data/parcel.json` |
| Sewage and water gates | Uruguay has no threshold in homes, connections or people; section 4 gives the rules and suggested gate wording |
| Parcel facts | CONEAT for the two catastral sections under the search places and for the department; the nearest open flow gauges, whose records are not published |
| Sanitation expertise | no sanitation expert among the members at 10 or 30; a registered professional retained for the sewage at all times, trained members for daily running, and a waste skill added; section 5 |

## 1. Regional inputs

### Well depth and casing

Dinagua publishes its well records through a public map service [@dinagua2026pozosgs]. Two layers
cover Lavalleja: the wells registered with a use permit (181 with a depth, permits starting 2015 to
2026) and the works owners have declared to its inventory (186 wells with a depth, 123 of all
declared works for domestic use). Dropping 8 declared wells that repeat a registered one at the same
place and depth leaves 359 wells. Their median depth is 45 m (148 ft), with quartiles of 31 and
58 m (102 and 190 ft); the 61 declared domestic wells have a median of 40 m (131 ft). Most are
drilled in fissured rock. Many serve farms, bottlers and small towns rather than one household, so
a house well may be a little shallower. The registered wells are permitted a median flow of
3.5 m3 an hour (quartiles 1.4 and 5.0), with water standing at a median 6 m and pumped down to
20 m [@dinagua2026pozosgs]. This is `well_depth_ft_uy_sierras`.

Uruguay's construction rule for drilled wells (Decreto 86/004) requires a firm registered with the
water authority, a site log and a completion report with the lithology and pumping tests, a
production test of at least 12 hours (24 for a public supply), chlorine disinfection, and, in a
partly cased well, a cement seal from the surface "hasta el encaje del tubo de revestimiento con la
roca sana, alcanzando como mínimo una longitud de 10 (diez) metros" [@impo2004dec86pozosuy]. That
sets the least casing a rock well can have, not a typical length, and the records hold no casing
lengths. Lavalleja's own 2025 tender for 15 rural wells prices each with one "Sello sanitario (10
metros)" [@idl2025pozosuy]. So `well_casing_ft_uy_sierras` is that least, 10 m, which every well
must have, and the plan lists any casing deeper than that as unpriced.
The national layer of all works, which might carry more detail, failed for Lavalleja with a numeric
error on Dinagua's server.

### Building price

No Uruguayan agency was found to publish a price per m2 for a new house. The national cadastre
publishes no construction unit values, MEVIR's site did not answer and its archived reports give no
costs, the builders' chamber publishes only cost indices, and the architects' society refused
automated requests. The nearest thing is what the housing ministry (MVOT) pays for turnkey homes, and it paid for some
in Minas, Lavalleja's capital. Its tender for 30 homes there opened offers on 13 October 2022 and was
awarded on 22 November 2024 at UYU 2,876,125.01 a home before tax, UYU 3,508,872.51 with VAT, with
the land as a separate line [@mvot2024minaslp10]. The ministry pays the social security on the
building labour itself, on a taxable wage of UYU 16,714,300 for the 30 homes; the unified
construction rate is 71.8 percent [@bps2026aporteconstruccion], which adds UYU 400,028.91 a home,
so UYU 3,908,901.43 in all. The tender adjusts the price only by INE's construction cost index from
the month before offers opened [@mvot2022minaspliego], so the index for publicly funded housing
(ICCVPu, 100.24 in September 2022 and 119.64 in October 2026 [@ine2026iccv]) brings it to UYU
4,665,414 at October 2026 prices.

The tender sets the homes' mix and size: 10 to 20 percent with one bedroom and 35 to 40 m2, 60 to 70
percent with two and 55 to 60 m2, and 20 to 30 percent with three and 70 to 75 m2, walls counted in
[@mvot2022minaspliego]. The average home is therefore 54.0 to 62.5 m2. At the middle, 58.25 m2, the
price is UYU 80,093 a m2. At `fx_uyu_per_usd` (40.629 [@bcu2026cotizaciones]) that is USD 1,971.32
a m2, or USD 183.14 a ft2, against the plan's base of USD 178 a ft2 for a contractor-built US house
[@census2026soccontract]. So `build_cost_region_factor_uy_sierras` is 183.14 / 178 = 1.0289:
building in Lavalleja costs about what it costs in the US Northeast and West. The ends of the mix
give 0.96 and 1.11.

Two other official figures agree within the base's own range (0.88 to 1.38 of it), so, as for the
other regional factors, the base's range carries the uncertainty and the factor has none.

- The same ministry's 20 homes in Florida, the next department west, priced at October 2024 and
  awarded on 18 November 2026, work out the same way at 1.29 [@mvot2026floridalp6].
- Its 2026 maximum values for cooperative housing built traditionally, 2,345 UR for a two-bedroom
  home of 55 m2 with land and site works, are 1.07 of the base at `uyu_per_ur` 1,948.97
  [@mvot2026rm54].

These are small homes, some joined, built to a state tender, where the US base is privately
contracted single-family houses. The 4 percent levy for the professionals' fund is left out.

### Woodlot growth

Lavalleja's native hill forest grows slowly: Uruguay's greenhouse gas inventory gives secondary
native forest still growing 2 m3 a hectare a year, and mature forest none [@mvotma2017ingei2014].
The forestry law also forbids cutting it except for the farm's own domestic use and fencing, or
with the forestry directorate's permit [@impo1987ley15939uy], and domestic use means heat, cooking
and rustic building on the holding [@impo1988dec452uy]. A village could burn its own native wood,
but not much of it, and could not sell or move it freely.

The firewood woodlot a village would keep cutting is planted eucalyptus. For the southeast
(Canelones, Maldonado, Rocha, Lavalleja and Florida), INIA and university researchers use 12.1 m3 a
hectare a year for *Eucalyptus globulus* regrowing from the stumps after the first harvest, and
assume 30 percent less for the cut after that [@balmelli2023eucalyptussureste]. The national
investment agency maps 12 to 18 for the species on the southeast's forestry soils
[@uruguayxxi2021forestal]. First plantings measured at 7 years in 66 plots in Rocha, Lavalleja and
Florida grew 13.4 [@pintos2026globulus], and the agriculture ministry's costing of a farm shelter
woodlot cut for firewood every 5 years from year 10 uses 15 [@mgap2023ndc2costos].

So `woodlot_cords_per_acre_year_uy_sierras` is 2.16 cords an acre a year (12.1 m3 a hectare), from
1.51 (the third cut) to 3.22 (the top of the mapped range), at 14.29 ft3 an acre per m3 a hectare
and 80 ft3 of solid wood a cord. That is six or seven times Missouri's 0.33. The volumes include
bark, 14 to 19 percent of *E. globulus* volume in an INIA trial [@resquin2012globulus]; on Missouri's
bole basis each figure would be about a sixth lower. Two limits matter more than the number. A
planting gives no firewood for about 10 years, so until then the wood is bought. And the figure is
for a woodlot that is planted, tended and cut, not for whatever trees a parcel happens to hold.

### Septic site area

Missouri sets a least lot for a home with its own septic system once a development reaches seven
home sites, and the plan counts that ground as `septic_site_acres_min` from
`septic_site_rule_min_sites`. No such rule was found for Uruguay or Lavalleja, so both inputs stay
absent and the plan lists the septic ground as unpriced. What the rules do say:

- Lavalleja's departmental guidelines (Decreto 3571, article 65) require each home without a sewer
  to have a suitable system, its own being a cesspit, septic tank or similar, placed if possible in
  the front setback and at least 2 m from the boundary, and let a housing group adopt another
  solution the Intendencia's technical offices accept [@lavalleja2019directricesdec3571;
  @jdl2019art65uy]. Since 2023 the
  sanitary drawings must show the pit's or tank's capacity and its distance to the boundaries and to
  watercourses, with no distance set [@lavalleja2023dec3854].
- Effluent let into the ground must meet national limits under a plan for the land it goes on, and
  may not go on floodable or saturated ground or within 50 m of a watercourse's flood plain
  (Decreto 226/025, article 49) [@impo2025dec226uy].
- In suburban zones Lavalleja allows at most 2 homes on a lot up to 5,000 m2 and 4 on one up to
  10,000 m2, with at least 2,000 m2 for each home [@lavalleja2023dec3854], and its suburban lot
  table lists drinking water and sanitation by "technically viable solutions"
  [@lavalleja2019directricesdec3571]. That is a density rule for all homes in those zones, not a
  septic rule, so it is not entered as one. If the homes are built on suburban land, 13 homes need at
  least 2.6 hectares (6.4 acres) under it, far more than the plan sets aside for buildings and home
  sites at that size ([Village](/village)).

## 2. Parcel checks for Uruguay

`data/parcel.json` now carries a `by_country.UY` method for every check, and the checklist shows it
whenever the chosen region is in Uruguay. None of the nine now borrows Missouri's method.

- **Cropland and pasture.** Look the padrón up in the ministry's CONEAT service by department and
  number [@mgap2026consultaconeat]. The index rates grazing for beef, mutton and wool against a
  national mean of 100 [@mgap2026coneatuy], so for fields and gardens read the soil groups on the
  ministry's map [@mgap2026suelosconeat] and dig test holes.
- **Woodlot.** Native forest may be cut only for the farm's own use or with a permit
  [@impo1987ley15939uy] [@impo1988dec452uy]; plan on planted eucalyptus, which gives no wood for
  about 10 years [@mgap2023ndc2costos].
- **Land.** National law keeps rural land out of any subdivision for homes [@impo2008ley18308uy] and,
  with few exceptions, forbids rural lots under 5 hectares [@impo1946ley10723uy]. Lavalleja asks at
  least 10 hectares on natural land in its protection zones [@lavalleja2023dec3854]. The homes
  therefore need part of the land recategorised as suburban, which is the "housing co-operative for
  the homes, once part of the land is rezoned" the plan already lists as unpriced. A development of
  more than 10 hectares, or within 2 km of a town's suburban edge, needs prior environmental
  authorisation [@impo2005dec349uy].
- **Well.** Only a firm registered with DINAGUA may drill, with a pumping test of at least 12 hours
  (24 for a public supply), a cement seal at least 10 m long and disinfection
  [@impo2004dec86pozosuy]. The method quotes the depth and permitted flow of Lavalleja's wells
  [@dinagua2026pozosgs].
- **Stream and hydro.** Measure the dry-season flow as before [@nrcan2004microhydro]. Surface water
  is public [@impo1967constitucionuy]; taking it by pump or diversion needs DINAGUA's approval of the
  works and a right of use [@dinagua2025instructivo], granted only if the stream keeps its
  environmental flow [@impo2018dec368uy]. A small turbine can sell its surplus to UTE as a
  microgenerator [@impo2010dec173microgeneracionuy] [@ute2026microgeneracionuy].
- **Solar.** Panels face north. Near Minas the darkest month is June, with about a third of
  December's sunlight [@nasa2026powerminas].
- **Septic.** As in section 1, with the discharge authorisation a group of homes needs (section 4).

## 3. Parcel facts

`scripts/geo-parcel.ts` now reads two Uruguayan sources for the Lavalleja hills.

- **CONEAT.** The ministry's map service rates every rural padrón with the CONEAT index, the
  area-weighted mean of its soil groups' capacity for beef, mutton and wool, 100 being the national
  mean [@mgap2026coneatuy] [@mgap2026coneatservice]. The two places the site choice names to search around, Solís de
  Mataojo and Estación Solís (located by OpenStreetMap [@osm2026solisnominatim]), lie in Lavalleja's
  catastral sections 2 and 13. The script weights each padrón by its cadastral area and writes, for
  each section and the whole department, the mean index and the share of land rated 100 or more and
  under 50. The checklist sets those shares against the cropland the plan needs. The index marks
  good ground; it does not prove cropland.
- **Flow gauges.** Dinagua's public station catalogue lists each gauge's river, drainage area and
  first year [@dinagua2026catalogo]. The nearest open flow gauge to Estación Solís is Paso Roldán on
  the Río Santa Lucía, 11 km away, draining 1,078 km2 since 1969; to Solís de Mataojo, the Pan de
  Azúcar gauge on Ruta 9, 29 km away, draining 318 km2 since 1956. The open data catalogue holds only
  Dinagua's water levels for 2017 to 2019, not flows [@dinagua2022nivel2019], and the hydrological
  observatory refused automated requests [@ma2026herramientashidricas]. So the checklist names the
  gauges for a buyer to ask Dinagua about and shows no flows. A parcel's own stream still has to be
  measured at its lowest.

## 4. Sewage and drinking water for a group of homes

The roadmap has two gates written from Missouri and US law: Phase 1's fourth (the state approves
how the village's sewage will be treated before any home site is leased or built on, required in
Missouri from seven home sites) and Phase 2's third (a permitted public water system before the
water serves 15 connections or 25 people). Uruguay has no rule of either shape. Nothing found
counts homes, connections or people. Its controls attach instead to the kind of land, the kind of
discharge, and whether drinking water reaches others through pipes.

### Who approves the sewage of a group of homes

- **The environment ministry, for the discharge.** Decreto 226/025, in force since 13 November 2025,
  replaced the 1979 effluent rule (Decreto 253/979). It requires a discharge authorisation for
  "complejos de viviendas o complejos turísticos, cuando no se encuentren conectados a red pública de
  saneamiento", granted for at most 3 years at a time [@impo2025dec226uy]. The ministry was to list
  within four months which activities need one, by size and load; that list was not found, so how
  many homes make a "complex" is not settled.
- **National technical approval and the Intendencia, for the system.** For any new subdivision or
  urbanisation, sewage must go to the existing network or to "un sistema técnicamente avalado por el
  Ministerio de Vivienda, Ordenamiento Territorial y Medio Ambiente (MVOTMA) y aprobado por la
  Intendencia Municipal para cada caso" (Ley 18.308, article 38) [@impo2008ley18308uy]. That
  ministry's environmental powers have since passed to the Ministry of Environment; which ministry
  now gives this technical approval was not confirmed. Lavalleja repeats the rule, lets housing
  groups use other solutions judged by its technical offices, requires them to meet the national
  rules and the ministry's conditions for housing groups, and allows treatment ponds on rural land
  only for a whole town [@lavalleja2019directricesdec3571].
- **Prior environmental authorisation, for a large or near-town development.** A development of
  more than 10 hectares, or within 2 km of a town's suburban edge, needs it first (Decreto 349/005,
  article 2, item 24) [@impo2005dec349uy].
- **The Intendencia, for each home's system.** The sanitary drawings of the building permit show
  the pit's or tank's capacity and distances [@lavalleja2023dec3854].

So in Lavalleja the village's sewage needs approval from its first group of homes, not from a
seventh home site, and from three hands: the environment ministry's discharge authorisation, the
national technical approval with the Intendencia's, and, near a town or over 10 hectares, prior
environmental authorisation.

### When a shared water supply is regulated

- **The public service is the state's.** Since the 2004 reform, "El servicio público de saneamiento
  y el servicio público de abastecimiento de agua para el consumo humano serán prestados exclusiva y
  directamente por personas jurídicas estatales", and surface and ground water are public property
  (Constitución, article 47) [@impo1967constitucionuy]. OSE provides drinking water throughout the
  country [@impo1952ley11907uy].
- **Piped supply to others is regulated.** The regulator URSEA's remit covers drinking water carried
  "a través de redes, en forma regular o permanente, en cuanto se destine total o parcialmente a
  terceros", with no size threshold [@impo2002ley17598uy]. The national drinking water standard
  (UNIT 833 through Decreto 375/011) applies to such water and forbids supplying any water not fit to
  drink; only the Ministry of Public Health grants temporary exceptions [@impo2011dec375uy].
- **DINAGUA, for taking the water.** A well only for drinking, washing and livestock needs no
  authorisation (Código de Aguas, article 49; Decreto 86/004, article 1) [@impo1978codigoaguasuy]
  [@impo2004dec86pozosuy]. Every other private use of public water, whatever the use, needs DINAGUA's
  approval of the works and a right of use [@dinagua2025instructivo], and every well must be drilled
  by a registered firm [@impo2004dec86pozosuy]. A village well that also waters gardens needs it.

### What the state did with private systems after the reform

Read on 2026-12-10, the record of 2003 to 2009 shows how the state has treated systems like the
village's, though none of it settles a new one.

- **Supplying others is a public service.** In 2003 the regulator held that supplying drinking
  water "a terceros en forma regular y permanente" is a public service which "sólo pueden cumplirse
  por el Estado o en régimen de concesión", and gave every provider other than OSE and concession
  holders ninety days to file with it, counting the homes each served [@ursea2003res9uy].
- **Neighbours' associations and gated neighbourhoods were counted as supplying others.** It then
  listed among those providers a neighbours' civil association on the Canelones coast
  [@ursea2005res54uy] and a company supplying a gated neighbourhood, "barrio privado", saying the
  list only records facts and gives no right [@ursea2006res14uy].
- **The state took over the for-profit ones.** In 2005 the government told the environment
  ministry, OSE and the regulator to take over "en forma directa y exclusiva" every non-state
  provider without a contract or with only precarious standing [@impo2005dec157uy]. OSE's survey
  found three kinds: non-profit neighbours' associations and co-operatives, commercial companies,
  and gated neighbourhoods with their own systems. Its legal report, which its board approved, held
  that the commercial companies, "independientemente del número de conexiones", clearly breach the
  Constitution, but that "no resulta en absoluto claro" the non-profit associations do; taking those
  over was left to a "segundo orden de prelación", after study [@ose2006rd591uy]. The ministry
  ordered only six commercial companies taken over [@ursea2023tcn6uy], and OSE bought the largest,
  about 5,800 users at El Pinar, for its investments not yet written off [@ose2006rd1462uy].
- **New systems pass to OSE.** Water systems built at rural schools, even those reaching nearby
  homes, become "un nuevo servicio a operar y mantener" by OSE [@ose2014rd1419uy], and the rural
  housing agency MEVIR's systems that OSE does not yet run were to pass to it by 18 October 2026
  [@ose2025rd1407uy].
- **No size and no health ministry step.** No rule found sets a number of homes or people below
  which a system is not regulated: the regulator's water safety plan rule reaches every provider of
  piped drinking water and only lightens the plan under 2,000 people [@ursea2022textoordenado]. No
  approval or registration by the Ministry of Public Health was found; it sets the quality standard
  [@impo2011dec375uy].
- **A route through OSE.** OSE's founding law lets it make agreements "con los Gobiernos
  Departamentales y/o comisiones vecinales" for local water works, both sides contributing
  [@impo1952ley11907uy].

**What it means for the village.** The tolerance of 2006 covered non-profit systems that already
existed, and OSE's own report reads the Constitution's "serán" as setting how the service is given
from then on [@ose2006rd591uy]. A members' co-operative that starts piping its well water to its
homes now is close to the associations the state let be, but nothing protects a new one. The plan
should assume one of three outcomes and budget for the hardest: the village builds the system and
runs it as a tolerated non-profit; it builds it under an agreement with OSE; or it builds it and OSE
receives and runs it, as with rural schools and MEVIR. The well, the tanks, the filters and the
chlorinator stay on the land in every case, so the water the village drinks does not change. What
changes is who holds the system and answers for it. A dry tap in a crisis would then be OSE's to
answer for, which the village should plan around, keeping its hand pump and household filters.

What still needs a Uruguayan lawyer's written reading before the purchase: whether a co-operative
piping water from its own well to its members' homes is supplying "terceros"; whether, as a new
system, it is a public service only the state may give, so that OSE must run it or agree; whether
the regulator would register it and ask for a safety plan; and whether OSE would tolerate, take
over or refuse it. No source opened answers these.

### Suggested gate wording

These keep the roadmap's two gates and give their Uruguayan reading. They are suggestions for the
roadmap's owner; the roadmap itself is unchanged.

- **Phase 1, gate 1** could name the written reading it needs in Lavalleja: "Before any member's
  escrowed capital is released to buy: clean title, water proven by test, the rules for the planned
  homes confirmed in writing (in Lavalleja, the Intendencia's written reading of the land's category
  and of recategorising the home sites as suburban, and a lawyer's written reading of how the
  village may supply its own drinking water), and a priced build budget."
- **Phase 1, gate 4**, in Uruguay: "Before any home site is leased or built on, the village's sewage
  has the approvals Uruguay requires of a group of homes without a public sewer: the environment
  ministry's discharge authorisation, the national technical approval and the Intendencia's
  approval of the system, and prior environmental authorisation if the land is over 10 hectares or
  within 2 km of a town's suburban edge. Uruguay sets no number of homes below which this does not
  apply."
- **Phase 2, gate 3**, in Uruguay, and better moved to Phase 1, since nothing waits for a size:
  "Before the village pipes drinking water to its homes, it holds DINAGUA's right of use for the
  source, its water meets the national drinking water standard, and it has the written legal
  reading on whether its supply is regulated or must come through OSE, and, if it must, OSE's written
  agreement."

## 5. Who keeps the water, sewage and waste safe

On 2026-12-01 the owner asked whether the village needs a sanitation expert among its members, or
what the right skills are. The rules in section 4 decide much of the answer, because they say who
must sign, who must answer for a system and who must test it. Everything here is as of 2026-12-01.

### What Uruguay's law asks of people

- **A registered professional for the sewage, at all times.** Every activity that needs a discharge
  authorisation, which a group of homes without a public sewer does, "deberán contar -en todo
  momento- con un profesional competente como responsable técnico" of its wastewater. That person
  answers for the system's design, start-up and upkeep and for following its effect on the
  environment, holds a degree that qualifies them, has specific training in liquid effluents, and
  is on the environment ministry's register. The village names the professional and reports a
  change within a month, keeps records, files operation reports the professional endorses, and
  reports incidents at once. The application itself carries the operating, monitoring and
  contingency plans, and for effluent let into the ground the site's soils, geology and
  hydrogeology. A treatment plant must also have staff dedicated to running it, trained, and
  instructed or supervised by the professional [@impo2025dec226uy].
- **A degree valid in Uruguay.** Foreign professional degrees count on conditions the University of
  the Republic sets, subject to treaties, and its rector countersigns those revalidated
  [@impo1958ley12549uy]. A member with a foreign engineering degree cannot sign for the sewage until
  that is done; which treaties help which countries' degrees was not read.
- **University professionals for the other approvals.** An environmental impact study and its
  summary carry the signature of a university professional whose field fits the project
  [@impo2005dec349uy]. A well is sited and designed by a professional geologist qualified through
  the University, and drilled by a registered firm whose own competent technician answers to the
  owner and the state [@impo2004dec86pozosuy].
- **Licensed tankers.** Septic tankers hold the Intendencia's licence and may unload only at an
  authorised plant or into a sewer, never on land [@impo2025dec226uy].
- **No certified operator for the water.** No Uruguayan rule found certifies the person who runs a
  water supply. If the village's piped water is a regulated service to others, the question section
  4 leaves open, the regulator's rule asks for a water safety plan for the system, with variants for
  systems under 2,000 people, written by a team with the technical experience it needs under a named
  leader, with training programmes, a sanitary inspection and a simplified internal audit each year,
  records kept ten years, and word to the regulator and the Ministry of Public Health within four
  hours of a failure that could soon put health at risk [@ursea2022textoordenado]. The water must
  meet the national standard either way [@impo2011dec375uy]. The effluent decree also lists the
  treatment of drinking water for a population among the activities that need a discharge
  authorisation [@impo2025dec226uy]; whether a village's own filter falls under it was not settled.
- **Reporting illness.** Doctors and health institutions notify the listed diseases, and whoever is
  responsible for a community must notify any unusual event or possible risk to health
  [@impo2012dec41uy].

### What public health guidance asks

WHO's guidance for small community supplies puts the routine checks (chlorine residual, pH and
turbidity) in the hands of whoever runs the supply, and the compliance tests in the hands of
"someone not involved in the day-to-day operation of the water supply, such as a designated and
appropriately trained community member or a public health officer/inspector". Written procedures are there so
that "operators and backup support know what to do and when", operators should be trained to
minimum competency standards, and training should allow the "timely replacement of staff"
[@who2012smallwsp]. For a piped supply serving fewer than 5,000 people the Guidelines recommend at
least 12 samples a year for faecal indicators, with chlorine, turbidity and pH tested more often and
on site; at least 0.2 mg/l of free chlorine should reach the tap, and E. coli calls for immediate
investigation [@who2022gdwq]. For sanitation, a septic tank gives only primary treatment, leach
fields belong at least 15 m from any drinking water source, containment is emptied before it can
overflow, and anyone who handles sludge needs training, protective gear and vaccination, with
training renewed as people come and go [@who2018sanitation]. None of these documents says how many
people to train. They describe two roles, the person who runs the system and the person who checks
it, and a backup for the first.

### Solid waste

Every generator answers for its waste at every stage, residents must sort household waste and set it
out, and final disposal is lawful only in an authorised landfill [@impo2019ley19829uy]. Burning waste
is forbidden: the article sits in the law's landfill chapter, and the national waste plan reads it
as a general ban [@impo2019ley19829uy] [@mambiente2024pngruy]. Departmental collection reaches rural
areas only in some cases, and for Lavalleja the plan lists only digester bales and gardens in Solís
de Mataojo for organic waste [@mambiente2024pngruy]. No text read requires a permit to compost one's
own organic waste, or says it needs none.

Four of the village's streams have their own rules:

- **Batteries.** Stationary storage over 2 kWh, which the village's battery bank is, and the
  batteries of vehicles and farm machinery go back only through authorised channels, never into
  household waste, buried or burned; the 2025 decree replaced the lead-acid rule of 2003
  [@impo2025dec227uy].
- **Electrical and electronic equipment**, including what generates current, is kept apart from
  other waste and handed in through approved plans [@impo2024dec292uy]. Whether solar panels count
  as general or specialised equipment was not settled.
- **Crop chemical and veterinary containers** are triple rinsed, punctured and delivered to a
  reception centre in an approved plan, and never reused for food or water [@impo2013dec152uy].
- **The health post's waste** needs a plan the Ministry of Public Health approves, with sharps in
  rigid containers and contaminated waste stored no more than 48 hours unless refrigerated; no
  exemption for a small post was found [@impo2009dec586uy].

None of this needs an expert. It needs every household to sort, and one or two members who know the
rules, keep the records and arrange the returns.

### In the backups

**New Zealand.** A village of 10 people sharing a bore among its homes is a shared domestic
supplier, outside the duties of a drinking water supplier, so long as it serves no more than 25
people living in homes [@nzleg2021watersvcs]. At 30 and at 100 it is a small networked supply of 26
to 100 people: registered with the regulator, with the owner and operator named, a safety plan or the
regulator's acceptable solution, and samples analysed by an accredited laboratory
[@nzleg2021watersvcs] [@nzta2024dwqar]. The rules ask only that work on a supply be done by
"suitably trained or experienced personnel", with E. coli, coliforms and turbidity checked at least
every 3 months, and the regulator says no specific qualification applies to the operator
[@nzta2024dwqar] [@nzta2026smallnet]. Each home's septic system needs a building consent
[@nzleg2004building] [@nzleg1992buildingcode], and the regional plan permits a discharge of about 10
people's effluent at least 50 m from a drinking water bore, so a system for each household fits,
while one shared system would need a resource consent [@wcrc2014landwater]. Drainlaying and sanitary
plumbing are for licensed tradespeople, or others under their supervision [@nzleg2006pgda], so the
village hires them to build and repair the drains, and members run and check the systems.

**Missouri.** A community water system, from 15 connections or 25 residents, is in the charge of a
certified chief operator, who may be a contract operator under a written agreement
[@mocsr2026pwsdefs] [@mo2019csr6014]. Each home's septic system is installed by an installer
registered with the state's health department, apart from a homeowner installing their own under
state law, and soil evaluators and percolation testers come from the state's lists
[@mocsr2020onsite]. Certified wastewater operators are required only of treatment systems serving a
population equivalent over 200 that a town, district, county, regulated sewer company or government
runs, unless the state decides a system needs one [@mocsr2021wwoperators], so homes on their own
septic systems need none. The state approves the sewage method once there are seven home sites
[@mocsr2026housingdev].

In every country the same shape holds: outside professionals design, approve, build and test, and
the members run and check the systems day to day.

### The judgment

Each part of the work, and who should do it:

| Part | Who | How it changes from 10 to 100 |
| --- | --- | --- |
| Design and approvals | An outside professional. In Uruguay, a professional on the environment ministry's register with a degree valid there designs the sewage, seeks its approvals and stays technically responsible; a professional geologist sites the well; a university professional signs any impact study | The same at every size. A member could take the sewage role only with a degree valid in Uruguay and a place on the register, which becomes worth seeking at 100, not before |
| Daily running and testing | A skill trained across several members: at least two, so the one who runs the water is not the one who checks it, and either can stand in. They test chlorine and turbidity, sample for the laboratory, inspect the tanks, book the tankers and keep the records the authorisation asks for | Two at 10. More hands as the systems grow, and if the village builds a shared treatment plant, as the plan now does ([the sanitation design](/research/village-sanitation)), the decree's dedicated, trained operating staff make running it a part-time member role, under the professional |
| Solid waste | Every household sorts; one or two members keep the returns and the records | The same, with more volume |
| Hygiene and outbreak response | The public health skill, trained across members beside the health post, who also report unusual illness | Grows with the health post; at 100 a member with nursing or public health training leads it |

So the village does not need a sanitation expert among its members at 10 or 30 people, and the law
would not let a member trained by the village sign for its sewage anyway. What it needs is a
retained professional, members trained to run and check the systems, and the waste habits of every
household. The catalog gains a solid waste skill, counts the registered professional in Uruguay as a
law-based need, and moves wastewater to Phase 1, when the approvals are sought.

### Does a septic system for each home still fit?

In part. Lavalleja asks each home without a sewer for a suitable system, its own being a cesspit or
a septic tank [@lavalleja2019directricesdec3571; @jdl2019art65uy], so a tank for each home is the
local form. But the homes
together are a group of homes without a public sewer, and that changes four things:

- **One authorisation for the group.** Whoever holds the group of homes seeks the discharge
  authorisation, with the wastewater project for all of them, a named professional, operating and
  monitoring plans, reports as often as the ministry sets, and renewal at least every 3 years
  [@impo2025dec226uy]. The planning law asks for
  the system's national technical approval and the Intendencia's for each case [@impo2008ley18308uy].
- **What reaches the ground must meet a limit.** Effluent let into the ground must meet the decree's
  Table 6 under a land application plan with monitoring, away from flood plains and saturated soil
  [@impo2025dec226uy]. A septic tank alone gives only primary treatment [@who2018sanitation]. Table 6,
  read on 2026-12-02, holds effluent let into the ground to 10 mg/L of Kjeldahl nitrogen, 20 of
  nitrate and 5 of phosphorus, which a tank and drain field cannot meet, and effluent applied to a
  planted plot to the plot's nutrient balance [@impo2025dec226uy; @epa2002owts].
- **Sludge goes by licensed tanker** to an authorised plant [@impo2025dec226uy].
- **The professional is a running cost**, for as long as the systems run, not a fee paid once.

On 2026-12-02 the plan answered this with its own design, in [Sanitation and
waste](/research/village-sanitation): a tank at each home, a small sewer, one shared planted filter
and a plot of trees held to its nutrient balance, priced in the model's sanitation system with the
tankers, the laboratory and the professional's design. `septic_site_acres_min` stays absent for
Uruguay.

## What is still a stand-in

- **The well's casing.** The rule sets a least seal, not a length, and the records hold no casing
  lengths; the plan prices the least, 10 m, and lists any deeper casing as unpriced.
- **Septic ground.** No least area for an onsite system, so the plan leaves it unpriced; suburban
  land's 2,000 m2 a home would be a larger need if the homes are built there.
- **Every other price.** The plan is still priced in United States dollars at United States prices
  for everything except the building factor and, since 2026-12-02, the sewage and the water tests;
  only the regional inputs above are Lavalleja's.
- **Stream flows.** The nearest gauges are named, but their flow records are not open.
- **The building factor's homes.** The Minas contract is for small homes, some joined, built to a
  state tender; a co-operative's homes may cost more or less for each m2.
- **The open legal questions** in section 4, and the ministry's list of which housing groups need a
  discharge authorisation.
- **Sanitation's open points** in section 5 and in [Sanitation and
  waste](/research/village-sanitation): which foreign degrees treaties admit, whether solar panels
  are general or specialised electronic equipment, and whether the battery and electronics
  collection networks reach rural Lavalleja yet.
