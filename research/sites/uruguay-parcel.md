# A target parcel in the Lavalleja hills

The brief asks for "a specific target parcel (acreage, elevation, aspect, water and rights, hydro
head and flow, soil, access, distances)". This note gathers every farm for sale in the primary
region's search areas, measures each one from public data, sets each against the parcel thresholds
the village plan computes, and names one farm to visit first and a runner up. Everything is as of
2026-12-03. Listings change by the week: a farm here may since have sold, changed its price or gone.

**Read the numbers below as a record.** The farms, their listings and the listings' own words are in
`data/parcel-candidates.json`. What was measured of each is in `data/derived/parcel-candidates.json`
(`scripts/geo-parcel-candidates.ts`). How each stands against the plan is in
`data/derived/parcel-checks.json` (`scripts/build-parcel-checks.ts`, through `checkParcel` and
`listedParcelFacts` in `model/src/parcel.ts`), and the parcel page computes the same live at the
village size in force. Every figure below comes from those files or from a cited source. Nobody
has walked any of these farms, and no seller or agent was contacted.

## The answer

No farm for sale on 2026-12-03 can be called good enough from listings and maps alone. None proves
its water, which is the first thing the parcel checklist asks, and none has been walked. Only a farm
whose padrón is known can be measured on its own land, and nine are. Of those, two are the best to
visit first:

- **Visit first: 78 ha at km 43 of Ruta 60, about 20 km from Minas by road, asking USD 663,000**
  [@infocasas2026listing194195672] [@gallito2026listing26076730] [@infocasas2026listing191461480]
  [@infocasas2026listing193350762]. It shows the most signs of water of the nine, lies high on
  gentle ground, is among the nearest to Minas and its hospitals, and holds the full village of 100
  on the plan's central figures. It asks 2.1 times the plan's land price a hectare, and its way in
  is not clear.
- **Runner up: 79.8 ha of hill farm near Minas, asking USD 510,000** [@gallito2026listing25306876]
  [@infocasas2026listing190939574]. A creek with the most fall of the nine crosses it, a paved
  national route runs along it, and it asks less. Half of it faces south, and its padrón is less
  certain.

If the village means to stay near 30 people, the 25.7 ha farm on Camino Paso Espiga near Minas,
whose listing states its padrón, is the cheapest farm whose land is known that could hold 100 on
the plan's central figures, USD 190,000
[@gallito2026listing29640200] [@infocasas2026listing194633685]. It holds 100 people only on the
plan's central figures, and nothing in its listing or the well registers says it has water.

Whichever is visited, the purchase should wait on a pumping test, a stream measured at the end of
the dry season, and the Intendencia's written view on clustering homes there.

## How the farms were found

Every farm and chacra listed for sale in Lavalleja and around Aiguá was read in full on 2026-12-03
on the two listing sites a script can read, Gallito and InfoCasas
[@gallito2026camposlavallejadec] [@gallito2026camposaiguadec] [@infocasas2026chacraslavalleja]
[@infocasas2026chacrasaigua]. MercadoLibre answers a script with a captcha and could not be read.
That is 95 Gallito listings and 224 on InfoCasas, among them every listing the region research cites
[@gallito2026minas61hauy] [@gallito2026solis46hauy] [@gallito2026estsolis53hauy]
[@gallito2026aguasblancas73hauy] [@gallito2026aigua62hauy] [@gallito2026villaserrana39hauy]
[@gallito2026minas10hauy] [@gallito2026aigua39hauy] [@gallito2026cerrominas5hauy]. One of those,
the farm at Ruta 12 km 306, has been removed from Gallito [@gallito2026ruta12km306uy].

A farm is a candidate when it lies in the search areas (Solís de Mataojo and Estación Solís, Minas,
Villa Serrana, Aiguá, Ruta 12 near Minas and the valleys between) and its area lies between the
land the plan needs for the first village of 30 on its central figures and the high end of the land
for 100 people eating more meat: 7.3 to 177 ha (`data/derived/parcel-checks.json`, `needs`). That
leaves 95 distinct farms. 36 more listings are the same farms listed again, sometimes on the other
site and sometimes at another price; each is kept with its farm. The other 188 were set aside: 90 too
small, 38 too large, 14 with no area, 3 with no price, 12 outside the search areas (most in the north
and east of Lavalleja, at Mariscala, Poblado Colón and Pirarajá, or toward Florida at Casupá), 2
removed and 29 copies of listings set aside for another reason.

No seller's or agent's name, phone or address is recorded anywhere. Each listing is cited as the
site's, and quotes from it are its own words, checked against its text, with their English.

## How each farm was measured

**Where it is.** No listing's map point can be trusted to mark its land. Gallito marks 74 of its 93
points as approximated. Of the 295 points on both sites, 94 share their spot with another listing,
many on a town's centre; 15 lie on the coast, well south of the hills; 5 lie far outside Lavalleja,
one of them in Brazil; and the two copies of one farm are pinned 15 km apart. So a farm is placed,
in order of preference:

1. by the padrón the listing itself states (two do);
2. by its area, where the listing gives it to the square metre: the one rural padrón in Lavalleja or
   Maldonado whose cadastral area in MGAP's CONEAT service is the same to the square metre
   [@mgap2026coneatservice], accepted only if it lies where the listing says, within the stated
   distance of the place it names plus 5 km. Such a padrón's number is not written down; the script
   finds it again from the area;
3. otherwise, by the place the listing names, geocoded [@osm2026parcelplacesuy], with the radius the
   listing allows: the distance it states, else about 5 km for a named paraje or landmark, 10 to 15
   km for a town's area, and up to 30 km for a route alone.

A farm placed by its padrón is measured inside its outline. A farm placed by a place is measured over
the whole disc, which says what the country around it is like, not what the farm is.

**Ground.** Elevation, slope and the share of ground facing each quarter of the compass: inside a
padrón from Uruguay's national terrain model, a bare-earth grid of 2.5 m [@ideuy2026mdt]
[@ideuy2026licencia]; over a disc from Copernicus GLO-30, a 30 m surface model that includes trees
[@copernicus2026glo30]. North-facing ground is what the panels and gardens want here.

**Water.** On a padrón, the length of the streams the national hydrography maps inside it and the
fall along them, from the terrain model [@ideuy2026hidro]. That fall is the most head a turbine could
use; the flow is not measured anywhere, and the map does not say which streams run all year. Around
every farm, the wells Dinagua has registered within 5 km and their permitted flow
[@dinagua2026pozosgs] [@dinagua2026pozosmaldonado], and the nearest open flow gauge
[@dinagua2026catalogo]. Dinagua publishes no flows, so no gauge gives a number either. The
listing's own claims are quoted.

**Soil.** The padrón's CONEAT index, on which 100 is the national mean productivity for beef, mutton
and wool [@mgap2026coneatuy]; around a place, the mean of the rural padrones within the radius,
weighted by area. Where the listing states an index, it is quoted beside the measured one.

**Access.** For a padrón, the nearest road in MTOP's network and what its imagery shows of it, a
built carriageway, a track or nothing [@mtop2026camineria]; for every farm, the nearest national route
in that network and the nearest road OpenStreetMap tags as paved [@osm2026overpassparcel].

**Distances.** Straight lines from the padrón's centroid, or from the place, to Minas, the nearest
hospital OpenStreetMap marks with an emergency department, the nearest fire station, Montevideo and
Carrasco airport [@osm2026overpassparcel], and to the nearest likely (tier 1 or 2) nuclear target and
the nearest city of any tier in `data/targets.csv`. From a place, each can be off by the radius.

**Price.** The asking price over the listed area, against the plan's land price, the DIEA mean of
60 Lavalleja sales of 10 ha or more in the first half of 2025, USD 4,097 a hectare
[@diea2025compraventas1semuy]. Asking prices are not sale prices.

**Planning.** Lavalleja's departmental guidelines mark some rural land "Rural Productivo
Potencialmente Transformable a Suburbano Turístico Residencial", drawn on its plan no. 23 of road
bands, and list those padrones by number, whole or in part (art. 35); Decreto 3854 of 2023 did not
amend the article [@lavalleja2019dec3571gubuy]. The mark decides the procedure for a cluster of
homes. On marked land a Programa de Actuación Integrada of the abbreviated kind rezones it. On
rural land without the mark the department must declare the change of departmental interest, and
the programme must pass every procedure and public hearing the law sets (Ley 18.308 art. 21-BIS)
[@impo2008ley18308uy]. Each farm whose padrón is known in Lavalleja is checked against the list,
whole, in part or not at all; a farm known only by a place cannot be, and Maldonado's plan was not
read. None of the farms checked is on the list.

## The farms whose land is known

Nine farms have a known padrón: two state it, and seven have the one padrón in Lavalleja or
Maldonado with their area to the square metre, where they say they are. One more area match was
refused: the 95.2 ha farm near Pueblo Edén has a padrón of exactly its area, but 17 km from Pueblo
Edén, farther than the listing allows. Measured from public data on 2026-12-03
(`data/derived/parcel-candidates.json`) and set against the plan at 30 and 100 people on the plant
diet (`data/derived/parcel-checks.json`); "room" means the area holds the high end of the land the
plan needs, "central figure only" that it holds the central figure but not the high end, and "too
small" names the thresholds the whole area falls short of. Sorted by asking price a hectare; the
plan's price is USD 4,097. Elevation and slope are from the national 2.5 m terrain model; streams
from the national hydrography, with the fall along them; wells are Dinagua's permitted wells within 5
km and their median permitted flow; access is the nearest road in MTOP's network and the nearest
road OpenStreetMap tags as paved; distances are straight lines to Minas and the nearest hospital
with an emergency department [@ideuy2026mdt] [@ideuy2026hidro] [@dinagua2026pozosgs]
[@dinagua2026pozosmaldonado] [@mgap2026coneatservice] [@mtop2026camineria] [@osm2026overpassparcel].
Each farm cites its listings, every copy of it on either site.

| Farm | Located by | Asking USD | USD a ha (x plan) | Elevation m (median slope) | Faces north | Mapped streams | Wells within 5 km | CONEAT | Access | Minas; hospital km | For 30 | For 100 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 103 ha, Aiguá, Maldonado [@gallito2026listing27522395] | area match, section 9, outline 97.6 ha | 550,000 | 5,341 (1.30x) | 192 to 309 (8.7°) | 31.4% | 4.5 km, 85 m fall; Arroyo De La Coronilla crosses it; Arroyo Del Sauce 4 m off | 0 | 46 | road 870 m off; paved 3.5 km | 45; 40 | room | room |
| 79.8 ha, Near Minas, Lavalleja [@gallito2026listing25306876] [@infocasas2026listing190939574] | area match, section 1, outline 65.4 ha | 510,000 | 6,388 (1.56x) | 153 to 293 (7.8°) | 11.9% | 1 km, 104.6 m fall; Arroyo Talas Grande crosses it | 1 (median 30 m3/h) | 52 | road 43 m off; paved 0 km | 18; 16 | room | room |
| 34 ha, Molles de Aiguá, Lavalleja [@infocasas2026listing194051781] | padrón stated, section 7, outline 45.2 ha | 221,000 | 6,500 (1.59x) | 264 to 338 (9.2°) | 1% | 5.1 km, 63.2 m fall; none named | 0 | 30 (listing: 30) | road reaches it; paved 6 km | 32; 31 | room | central figure only |
| 25.7 ha, Camino Paso Espiga, Minas [@gallito2026listing29640200] [@infocasas2026listing194633685] | padrón stated, section 1, outline 26.3 ha | 190,000 | 7,390 (1.80x) | 158 to 198 (4.1°) | 28.1% | 2.7 km, 15.7 m fall; Arroyo Campanero Grande 234 m off | 0 | 76 | road reaches it; paved 4.7 km | 13; 12 | room | central figure only |
| 60.9 ha, Near Ruta 60 and Ruta 12, Minas, Lavalleja; a duplicate names San Francisco de las Sierras [@gallito2026minas61hauy] [@infocasas2026listing193990757] [@gallito2026listing29718679] [@infocasas2026listing194245599] | area match, section 2, outline 71.4 ha | 480,000 | 7,876 (1.92x) | 227 to 323 (10.5°) | 6% | 5 km, 81.6 m fall; none named | 3 (median 2 m3/h) | 24 (listing: 24) | road 559 m off; paved 2.6 km | 16; 16 | room | room |
| 78 ha, Ruta 60 km 43, Lavalleja, about 20 km from Minas [@infocasas2026listing194195672] [@gallito2026listing26076730] [@infocasas2026listing191461480] [@infocasas2026listing193350762] | area match, section 1, outline 82.9 ha | 663,000 | 8,500 (2.07x) | 306 to 362 (5.5°) | 17.4% | 9.1 km, 44.6 m fall; Arroyo La Plata 496 m off | 2 (median 4.5 m3/h) | 65 (listing: 65) | road 1,372 m off; paved 1.8 km | 12; 12 | room | room |
| 15.7 ha, Lavalleja, about 3 km from Ruta 81 and Montes, 17 km from Solís de Mataojo [@infocasas2026listing193815391] [@infocasas2026listing194629560] | area match, section 2, outline 14.7 ha | 140,000 | 8,912 (2.18x) | 26 to 47 (2.1°) | 2.5% | 1.2 km, 16.4 m fall; Arroyo De Los Chanchos crosses it | 2 (median 2.2 m3/h) | 62 | road 262 m off; paved 4.4 km | 29; 28 | room | too small (cropland, land) |
| 10.7 ha, Lavalleja near the Maldonado border, 6 km off Ruta 8 toward the hills [@gallito2026listing22910004] [@gallito2026listing30179674] [@infocasas2026listing194061800] | area match, section 2, outline 10 ha | 168,000 | 15,730 (3.84x) | 57 to 75 (1.4°) | 0.1% | 0.3 km, 13.1 m fall; Cañada Villalba crosses it | 0 | 100 | road 4 m off; paved 4.8 km | 30; 30 | central figure only | too small (cropland, land) |
| 23.1 ha, Cerro Catedral area, near Aiguá, Maldonado [@gallito2026listing25338110] [@gallito2026listing26950746] | area match, section 9, outline 23 ha | 790,000 | 34,209 (8.35x) | 208 to 283 (8.9°) | 36.1% | 2.7 km, 67.3 m fall; Cañada Rocha crosses it | 0 | 54 | road reaches it; paved 16.9 km | 59; 26 | room | too small (land) |

The other 86 farms name only a place. The page lists all of them with the country around that
place. Four ask about the plan's price a hectare or less, and are worth asking their sellers for
the padrón:

| Farm | Where | Asking USD | USD a ha (x plan) | Water the listing claims | For 30 | For 100 |
| --- | --- | --- | --- | --- | --- | --- |
| 153 ha, Villa Serrana area, Lavalleja [@infocasas2026listing193853980] | within 10 km of Villa Serrana | 535,500 | 3,500 (0.85x) | A farm pond and a small stream, which ensure good water availability | room | room |
| 96 ha, La Coronilla, off Ruta 39, Maldonado [@infocasas2026listing190938698] | within 5 km of La Coronilla | 336,000 | 3,500 (0.85x) | none stated | room | room |
| 60 ha, Paraje Alférez, Maldonado, 30 km from Aiguá by Ruta 109 [@infocasas2026listing193367083] | within 5 km of Paraje Alférez | 228,000 | 3,800 (0.93x) | It has a stream with permanent water; natural springs | room | room |
| 103 ha, Near Aiguá, Maldonado, off Ruta 109 [@infocasas2026listing193522222] [@gallito2026listing26046659] | within 15 km of Aiguá | 432,600 | 4,200 (1.03x) | Almost 800 m of frontage on the Sauce stream | room | room |

One more place-only listing may be a located farm at another price. "102 Has en las sierras" (102
ha in the hills) near Aiguá, on the "Arroyo del Sauce", with "Acceso bueno hasta el ultimo km por
paso de servidumbre" (good access up to the last kilometre, over a right of way), asks USD 499,800
[@gallito2026listing26177633]. The located 103 ha farm near Aiguá has the Arroyo del Sauce 4 m from
it and no public road within 870 m, and asks USD 550,000 [@gallito2026listing27522395]
[@ideuy2026hidro] [@mtop2026camineria]. Only the padrón would tell.

The cheapest lies near Villa Serrana, where the Intendencia calls the aquifer's productivity
extremely low [@idl2020villaserranauy] [@infocasas2026listing193853980].

## Water and the right to use it

Water decides more than anything measured here, and no listing settles it.

- **Wells are small and uncertain.** The national hydrogeological map finds aquifers "prácticamente
  ausentes" (practically absent) in the granite and the sierra units these hills are made of, and
  wells there rarely pass 50 m [@dinamige1986cartahidrouy]. Around Villa Serrana the Intendencia
  calls the aquifer's productivity "extremadamente baja" (extremely low) [@idl2020villaserranauy].
  The wells that worked are registered: Lavalleja's permitted flows have a median of 3.5 m3/h and a
  lower quartile of 1.35 [@dinagua2026pozosgs], Maldonado's a median of 3.0 and a lower quartile of
  1.5 [@dinagua2026pozosmaldonado]. No register counts the dry holes. The red team's reading stands:
  at 30 people a well of about 1 m3/h serves, and at 100 two or three wells, or a dam for the garden,
  are likelier (`research/site-redteam.md`).
- **A well for the household is free; one for the village is permitted.** A well only for drinking,
  washing and livestock needs no authorisation, but every other private use of water needs Dinagua's
  approval of the works and a right of use, and every well is drilled by a registered firm
  [@impo2004dec86pozosuy] [@dinagua2025instructivo]. A village well that waters gardens needs the
  permit.
- **A stream is public water.** Surface water is the state's (`research/sites/uruguay-readiness.md`)
  [@impo1967constitucionuy]. A farm's frontage on a creek gives it no right to take or dam the creek:
  that needs Dinagua's permit or concession, and since 2018 a permit is granted only where the take
  leaves the stream its environmental flow [@impo2018dec368uy]. A micro-hydro turbine on a stream is
  such a use. Rain that falls on the farm is the owner's while it runs over it
  [@impo1978codigoaguasart19uy].

## The two to visit

### Visit first: 78 ha at Ruta 60 km 43

Four listings on the two sites offer the same farm: three at USD 663,000 and one at 650,000
[@infocasas2026listing194195672] [@gallito2026listing26076730] [@infocasas2026listing191461480]
[@infocasas2026listing193350762]. One gives the price as "USD 8.500 POR HECTAREA" (USD 8,500 a
hectare) over "SUPERFICIE: 78 HAS." (area: 78 ha) [@infocasas2026listing194195672].

- **Where it is.** One copy states the area as "78 hectáreas. 5517m" (78 hectares and 5,517 m2)
  [@gallito2026listing26076730]. One rural padrón in Lavalleja has exactly that area, in
  cadastral section 1, about 12 km south of Minas in a straight line and under 2 km from Ruta 60,
  and its CONEAT index is 65 [@mgap2026coneatservice], the "INDICE CONEAT PROMEDIO: 65" (average
  CONEAT index: 65) another copy states [@infocasas2026listing194195672]. Its mapped outline is 82.9
  ha against the 78.6 the cadastre records, within what CONEAT's old cartography allows. So the
  match is very likely the farm, though only the seller's padrón number and survey plan settle it.
- **Ground.** 306 to 362 m, the highest of the nine, with a median slope of 5.5 degrees; 17 percent
  faces north and 5 percent is flat, 45 percent faces east and 25 percent west [@ideuy2026mdt].
- **Water.** The listings claim "manantiales y cañada" (springs and a creek)
  [@gallito2026listing26076730], "vertiente permanente" (a permanent spring) and "bañado" (a wetland)
  [@infocasas2026listing193350762]. The national hydrography maps 9.1 km of stream lines inside the
  padrón, more than in any other of the nine, with 44.6 m of fall along them, and the Arroyo La Plata
  runs 496 m away [@ideuy2026hidro]. Two permitted wells lie within 5 km, at 1 and 8 m3 an hour
  [@dinagua2026pozosgs]. The nearest flow gauge, Paso Roldán on the Santa Lucía, is 31 km away and
  publishes no flows [@dinagua2026catalogo].
- **Hydro.** The fall is spread over many headwater lines, and no flow is known [@ideuy2026hidro].
- **Soil.** CONEAT 65, below the national mean of 100 for grazing [@mgap2026coneatuy]. The listing
  calls it "APTOS PARA GANADERIA EXTENSIVA O CRIA" (fit for extensive grazing or breeding)
  [@infocasas2026listing194195672].
- **Access.** The listing says "EXCELENTE ACCESO AL CAMPO" (excellent access to the farm), but the
  nearest road in MTOP's network is 1.4 km from the padrón, and Ruta 60, paved, 1.8 km
  [@infocasas2026listing194195672] [@mtop2026camineria] [@osm2026overpassparcel]. The way in may
  cross a neighbour's land.
- **Buildings.** "TAPERA ANTIGUA" (an old ruined farmhouse) and "ALAMBRADOS EN BUENO ESTADO" (fences
  in good order); no listing mentions power [@infocasas2026listing194195672].
- **Distances.** Minas 12 km and Sanatorio CAMDEL 12 km, Montevideo 99 km and Carrasco airport 81 km,
  in straight lines [@osm2026overpassparcel]; the listing gives 20 km to Minas and 132 km to
  Montevideo by road [@infocasas2026listing194195672]. The nearest likely nuclear target in
  `data/targets.csv` is Miami, 7,202 km away; the nearest city of any tier is Montevideo.
- **Against the plan.** Room for 30 and for 100 on the plant diet; at USD 8,500 a hectare it asks
  2.1 times the plan's land price. Its whole price is about 22 times what the plan pays for the 7.3
  ha the first village needs at that price (about USD 30,000), and about 7 times the plan's 24.2 ha
  for 100 (about USD 99,000) [@diea2025compraventas1semuy].

### Runner up: 79.8 ha near Minas

Listed at USD 510,000 on Gallito and on InfoCasas, where it has been since 2024
[@gallito2026listing25306876] [@infocasas2026listing190939574]. The listing calls it "Muy lindo campo de sierra con vertiente" (a very pretty hill farm with a spring), says
"hoy el campo se trabaja con 60 y 70 cabezas de re cria" (today it runs 60 to 70 head of young
cattle), "cuenta con refugio" (it has a shelter) and is "exonerado de contribución por monte
natural" (exempt from property tax for its native forest) [@gallito2026listing25306876].

- **Where it is.** The listing gives the area as "79 has con 8432 m2" (79 ha with 8,432 m2) and names
  only the department; Minas is the site's place field [@gallito2026listing25306876]. One rural
  padrón in Lavalleja has exactly that area, in section 1, 18 km east of Minas by Ruta 8
  [@mgap2026coneatservice]. Its mapped outline is 65.4 ha, nearly a fifth less than the cadastral
  area, and no stated index confirms it, so the match is less sure than the target's.
- **Ground.** 153 to 293 m, median slope 7.8 degrees; 51 percent faces south and 12 percent north
  [@ideuy2026mdt].
- **Water and hydro.** The Arroyo Talas Grande crosses it, with 104.6 m of fall along the 1 km of
  mapped stream inside it, the most of the nine [@ideuy2026hidro]: the best prospect for a turbine
  if the creek runs in the dry season, which no source says. The one permitted well within 5 km may
  pump 30 m3 an hour, about nine times Lavalleja's median [@dinagua2026pozosgs]. Native forest may
  be cut only for the farm's own use or with the forestry directorate's authorisation
  [@impo1987ley15939uy].
- **Soil.** CONEAT 52 [@mgap2026coneatservice] [@mgap2026coneatuy].
- **Access.** Ruta 8, the paved national route, runs along it [@mtop2026camineria]
  [@osm2026overpassparcel]: easy to reach, and easy to see.
- **Distances.** Minas 18 km, Hospital Vidal y Fuentes 16 km, Montevideo 122 km, Carrasco airport
  105 km [@osm2026overpassparcel].
- **Against the plan.** Room for 30 and for 100 on the plant diet; USD 6,388 a hectare, 1.6 times the
  plan's land price.

### Why not the others

- **103 ha near Aiguá** [@gallito2026listing27522395] asks the least a hectare of the nine, USD
  5,341, and two named creeks touch it, but it is 45 km from Minas and 40 km from the nearest hospital with
  an emergency department, no road in MTOP's network reaches it, and no permitted well lies within 5
  km. Maldonado's register holds a single well within 15 km of Aiguá [@dinagua2026pozosmaldonado].
  It is the third to visit.
- **25.7 ha on Camino Paso Espiga** [@gallito2026listing29640200] states its padrón, has the best
  soil of the nine but one (CONEAT 76), gentle ground of which 28 percent faces north, a public road
  to it and the lowest price of the nine that could hold 100 on the central figures: the choice for
  a village that stays near 30. It claims no water, no permitted well lies within 5 km, and the nearest named creek runs 234 m outside it.
- **60.9 ha with a waterfall near Ruta 60** [@gallito2026minas61hauy] has a 42 m well, but CONEAT
  24, steep ground (median 10.5 degrees) and 6 percent facing north.
- **34 ha of padrón 5734 at Molles de Aiguá** [@infocasas2026listing194051781] faces west and south,
  with 1 percent facing north, and has CONEAT 30.
- **The three small farms** (15.7 ha near Montes, 10.7 ha near Solís de Mataojo and 23.1 ha at Cerro
  Catedral) are too small for 100, and lie low on flat ground or ask 3.8 to 8.3 times the plan's
  price a hectare [@infocasas2026listing193815391] [@gallito2026listing22910004]
  [@gallito2026listing25338110].

## What a visit must check

The parcel checklist (`/location/parcel`, `data/parcel.json`) says how to measure each threshold in
Uruguay. On these farms, in order:

1. **Water from the ground.** Ask for the Dinagua record and the driller's report of any well, and
   make a pumping test of at least 12 hours, by a firm registered with Dinagua and late in a dry
   summer as the red team asks (`research/site-redteam.md`), a condition of the offer
   [@impo2004dec86pozosuy]. A well that waters gardens needs Dinagua's right of use
   [@dinagua2025instructivo].
2. **Water from the creeks.** Measure each spring and creek at the lowest water of the year, several
   times over more than a week [@nrcan2004microhydro]. Taking it needs a permit that leaves the
   stream its environmental flow [@impo2018dec368uy].
3. **Fall and flow for a turbine**, on the runner up's Arroyo Talas Grande above all, with a pressure
   gauge on a water-filled hose [@nrcan2004microhydro].
4. **The land and the law.** The padrón's survey plan from the seller, and from the Intendencia, in
   writing, the land's category and whether part of it could become suburban for a cluster of homes
   [@lavalleja2019directricesdec3571] [@impo2008ley18308uy]. Neither farm is on the land the
   guidelines mark potentially transformable (below), so the change would take the law's full
   procedure.
5. **Septic ground.** A sanitary engineer's test of the soil, slope and wet-season water table where a
   shared filter would go, away from floodable ground and 50 m from a stream's flood plain
   [@impo2025dec226uy] [@jdl2019art65uy].
6. **Soil for gardens.** Test holes where the gardens would go; the sierra soils are shallow
   [@mgap2026coneatuy].
7. **Sun.** Open ground facing north, unshaded in June [@nasa2026powerminas].
8. **Firewood.** Planted eucalyptus to plan on, since native forest is for the farm's own use
   [@impo1987ley15939uy] [@balmelli2023eucalyptussureste].
9. **The way in.** For the target above all: whether the road to the padrón is public or a right of
   way over a neighbour, driven after rain, and the title searched by a notary
   [@mtop2026camineria].

## What could not be verified

- **Where the place-only farms are.** For 93 of the 95 farms no listing gives a padrón, and the area
  match placed 7 of those. Their ground, soil and distances describe the country within a
  radius, not the farm.
- **Any stream's flow, or whether it runs in a dry summer.** No source gives it, and Dinagua's gauges
  publish none.
- **Any farm's well.** No register lists a dry hole, and no listing gives a pumping test.
- **Planning.** Whether Lavalleja or Maldonado would let a co-operative cluster its homes on any of
  these farms is the Intendencia's to say, in writing, before an offer. What the decree settles is
  only which procedure applies. Maldonado's plan was not read.
- **The listings themselves.** Areas, prices and claims are the sellers'. A title search and a survey
  are a notary's and a surveyor's work.
- **Mapped roads.** A road whose surface OpenStreetMap does not record is not counted as paved, so a
  paved road may be nearer than the one found. Whether a farm's own road is public, and passable after
  rain, is for the visit and the title.
