# Infrastructure inputs

The capacity calculator and the cost model compute everything from the entries in `data/inputs/`:
`food`, `water`, `energy`, `shelter`, `comms`, `knowledge`, `compute`, `economy` and `security`,
each with its sources, which are listed in `research/sources/infra.json`, and `sanitation`, whose
sources are in `research/sources/sanitation.json`. This document says
where the important ones come from, which climate they fit, how uncertain they are, and what a
planner still has to decide. Prices were read in November 2026 unless an entry says otherwise.

**How to read an entry.** Each has a central `value` and, where sources, sites or products
disagree, a `low` and `high`. The range is the spread we found, not a statistical interval. The
`kind` says what the number is: `measured`, `spec` (a standard or a maker's rating), `price`,
`estimate` (arithmetic from cited inputs, shown in the note), `assumption` or `design` (a choice
the plan makes). A `null` value means nobody we could open published the figure. Currencies stay as
quoted; the `fx_` entries convert them at Federal Reserve rates for 2026-11-20 [@fed2026h10].

**The numbers that move the answer most:**

| Input | Design value | Range | Note |
|---|---|---|---|
| `kcal_per_person_day` | 2,830 | 2,099 to 3,023 | Village mean, heavy physical work |
| `land_per_person_acres_plant_dairy_eggs` | 0.35 acres | 0.32 to 0.52 | At 2,153 kcal; x1.31 for heavy work |
| `land_per_person_acres_more_meat` | 2.30 acres | 2.13 to 2.67 | Same basis |
| `woodlot_cords_per_acre_year` | 0.5 cords/acre/yr | 0.25 to 1.1 | Woodlot regrowth; Lavalleja's planted eucalyptus 2.16, the Ozarks 0.33 |
| `water_domestic_l_per_person_day` | 140 L | 100 to 222 | 75 L basic, 20 L floor |
| `elec_kwh_per_person_day` | 2.25 kWh | 0.9 to 5.5 | Without space or water heat |
| `floor_m2_private_per_person` | 35 m2 | 25 to 50 | Private floor; shared rooms add their own sizes and minimums |
| `build_usd_per_ft2_stick_contracted` | 178 USD/ft2 | 157 to 246 | National base; Lavalleja x1.03, Midwest x1.09; owner-built 116 |
| `store_cost_usd_per_person_year` | 1,228 USD | 923 to 1,387 | One adult year of staples |
| `lfp_usd_per_kwh_retail` | 215 USD/kWh | 156 to 420 | 48 V LiFePO4 modules, owner-built |
| `battery_installed_usd_per_kwh` | 500 USD/kWh | 400 to 970 | Contractor-installed, inverter included |
| `hydro_installed_usd_per_kw` | 5,000 USD/kW | 3,400 to 10,000 | Mostly civil works |

## Food: needs, diets, yields and land

**Energy.** The Dietary Guidelines give calorie needs by age, sex and activity [@usda2020dga]. For heavy work we use the FAO/WHO/UNU method: basal metabolism times a physical activity level (PAL) of 2.0 to 2.4, the most people sustain [@fao2004energy]. Age bands are weighted by Census counts [@census2025agesex] into a design mix (`need_age_share_*`) younger than the US: 7% under five, 12% aged 5 to 13, 6% teens, 65% aged 19 to 64, 10% over 65.

| Case | Adults 19-64 | Village mean (kcal/day) |
|---|---|---|
| Moderately active | 2,264 | 2,099 |
| Heavy work, PAL 2.2 | 3,266 | 2,830 |
| Heavy work in cold, PAL 2.4 | 3,563 | 3,023 |

`kcal_per_person_day` uses the middle row: 0.07x1143 + 0.12x1985 + 0.06x2750 + 0.65x3266 + 0.10x2240 = 2,830. Pregnancy and nursing add 330 to 452 kcal a day. The only cold-climate figure we found is for soldiers in arctic field work, 41 to 57 kcal/kg/day [@iom1996cold]; villagers in warm houses will sit lower. Age-group protein RDAs [@usda2020dga], with 1.0 to 1.2 g/kg past 65 [@bauer2013protage], give 47 g a day (`protein_g_per_person_day`). Both diets below supply about twice that.

**Two diets.** Diet (a), mostly plant with eggs and dairy, is the 2025 EAT-Lancet planetary health diet [@eat2025commission] with meat and fish at zero, converted to calories with USDA FoodData Central [@usda2018srlegacy]. Diet (b), more meat, is what people in the site countries eat now, averaged from FAO food balance sheets for the US, Canada, Norway, Sweden, Finland and New Zealand [@fao2025fbs].

| Share of calories | (a) plant, dairy, eggs | (b) more meat |
|---|---|---|
| Grains | 0.33 | 0.29 |
| Potatoes and roots | 0.02 | 0.03 |
| Legumes | 0.11 | 0.02 |
| Nuts and oilseeds | 0.13 | 0.03 |
| Vegetables and fruit | 0.09 | 0.06 |
| Fats and oils | 0.20 | 0.19 |
| Sugar or honey | 0.05 | 0.13 |
| Dairy and eggs | 0.08 | 0.12 |
| Meat and fish | 0 | 0.13 |

Oil and nuts carry diet (a). In a cool climate that means rapeseed or camelina and a press, hazelnuts, or more potatoes and grain instead. Diet (b) is today's supply, waste and sugar included, not a recommendation. Energy and protein per kg (`nutr_*`) come from FoodData Central: potatoes 770 kcal/kg, cabbage 250, oats 3,890, dry beans 3,330.

**Field yields** are national means for Norway, Sweden and Finland, 2019 to 2024 [@fao2026qcl], and USDA state means for Maine, Alaska, Montana, Idaho and Washington, 2023 to 2025 [@nass2026cropan]. Potatoes give about 33 t/ha (27 in Norway's worst year, 49 irrigated in Idaho); oats and barley about 3.6, barley 2.3 in Alaska; spring wheat about 4; dry peas and fava 2.4; dry beans 2.6 only where the season allows. Grain and pulse yields are dry seed, and oats and barley still carry hulls. Organic yields average 19% less, or 8 to 9% less with rotations (`yield_field_organic_factor`) [@ponisio2015diversification].

**Hand-scale yields** are practitioner claims from Willits, California, a longer season than any candidate site. Jeavons' Biointensive ranges, reprinted by Conner [@conner2020vegetables; @conner2020grains; @conner2020legumes; @conner2025fruit], give potatoes 4.9 to 9.8 kg/m2 against 3.3 in the field, but grain only 0.2 to 0.5 kg/m2, no better than a field [@ecologyaction2006diet]. Close spacing pays for roots and vegetables, not grain.

**Protected growing.** An unheated high tunnel in central New York gave 14 kg/m2 of tomatoes [@cornell2009tomatobudget] and about 1.8 kg/m2 of greens from December to April [@cornell2009greensbudget; @cornell2026greens]. Tunnels add 4 to 6 weeks in spring and 4 to 8 in fall, and double or triple bramble yields [@cornell2026bramble; @cornell2026tomatoes]; in Fairbanks, tunnel fruit trees bloomed about two weeks early [@uaf2009hightunnel]. Below 10 hours of daylight greens barely grow, so near 60 degrees north a winter tunnel mostly stores food in the ground. Kits list at 4.09 to 5.61 USD/ft2 before end walls and labor [@ledgewood2026prices]; NRCS cost-share pays 4.91 to 10.28 [@nrcs2025rcpp2888; @nrcs2026wvama].

**Land per person** (1 ha = 2.4711 acres). Modeling the whole US land base, Peters and colleagues found 0.13 to 0.14 ha per person for vegetarian diets (`land_per_person_acres_plant_dairy_eggs`, 0.14 x 2.4711 = 0.35 acres), 0.93 ha for a healthy omnivore diet (`land_per_person_acres_more_meat`, 2.30 acres) and 1.08 ha for today's diet [@peters2016carrying]. New York State alone gave 0.18 to 0.86 ha [@peters2007testing], and a Nordic organic scenario uses 0.21 ha of arable land [@karlsson2018nordic]. Peters' diets carry 2,153 kcal and include average losses, so multiply by 1.31 for heavy work. Most of the meat diets' extra land is dry western range; humid pasture needs less. Ecology Action claims a complete diet on 4,000 ft2 (0.09 acres) for a beginner [@ecologyaction2019tenbed]; `land_per_person_acres_intensive_min` carries it as a floor no study has confirmed in a cold climate.

## Food: livestock, storage, seed and losses

**Animals.** Yields come from Penn State small-farm budgets [@psu2023poultry; @psu2022dairygoat; @psu2005swine; @psu2005rabbit], a breeder spec for hens [@hyline2026brownalt] and FAOSTAT averages for the site countries [@fao2026qcl]. Food value uses USDA composition [@usda2018srlegacy] and, for carcass meat, the kcal per kg that FAO food balances imply [@fao2026fbs].

| Animal | Output per year | Feed | kcal per year |
|---|---|---|---|
| Laying hen | 260 eggs (220-299) | 43 kg layer feed | 18,600 |
| Meat bird | 2.27 kg carcass at 56 days (84 slow) | 2.55 kg per kg carcass | 3,100 per bird |
| Dairy goat | 731 L (558-1,196) | 386 kg grain, 0.82 t hay | 520,000 |
| Ewe | 17.9 kg carcass per head of flock | about 0.41 t hay | 39,000 |
| Pig | 92 kg carcass at about 180 days | 284 kg feed from 45 lb | 181,000 |
| Pasture cow | 4,546 L (4,338-6,863) | 2.45 t hay or more | 2.86 million |
| Rabbit doe | 35 fryers, 1.97 kg each | 227 kg pellets | 98,000 |

Protein entries sit beside these (`live_hen_protein_g_per_year` and siblings). The cow is New Zealand's grass-fed average. Pigs and poultry eat grain people could eat; ruminants eat grass and hay, so for a cow the land, `live_cow_land_ha_per_head` (1.15 ha, 0.78-1.69), matters more than feed conversion. Pasture carries about 0.74 animal units per acre in Maine and 0.57 in Alaska, Penn State's one per acre scaled by hay yield [@psu2023meatgoat]. Hay yields 1.35 to 1.4 short tons per acre in Alaska, 1.8 in Maine and 2.4 to 3.3 in Washington [@nass2026cropan], and sold for 188 USD a ton in September 2026 [@nass2026agpr]. A cow eats about 30 lb of hay a winter day, a sheep or goat 5 [@psu2025bale; @psu2025flock]. UAF Extension sizes Alaska pastures on a four-month grazing season [@lowder2024alaskapastures], so `live_winter_feeding_days_subarctic` is 240, the upper bound; New Zealand's South Island, 60, is the lower one, and New England's 180 is kept for comparison. Between them the model counts the months whose mean temperature (NASA POWER) is below `pasture_growth_min_mean_c`, 5 C (3.5 to 6): the minimum for photosynthesis in the DairyMod and SGS pasture model for winter-dormant ryegrass, 3.5 for a winter-active cultivar [@cullen2008pasture], with Irish and Missouri guidance putting the start of growth at a soil temperature of 4 to 6 C [@teagasc2021grassgrow; @teagasc2018dairycows; @mdc2026coolseason]. Springfield's normals put December to February below 5 C [@ncei2026springfieldmonthly], close to a University of Missouri example that feeds hay from January 1 to April 10, 99 days, after grazing stockpiled tall fescue from December [@mu2024winterfeeding; @mu2024stockpile].

**Fish.** Trout suit a site only with a cold spring or stream that flows all year. Tanks hold 15 to 25 kg per m3, need 3 to 8 L per minute per m3, and the fish feed poorly above about 18 C [@fao2011trout]. Pellets convert at 0.6 to 1.1 but are fishmeal a cut-off village cannot make; on slaughter waste, trout need 5 to 10 kg of feed per kg of gain. They can turn offal and spare water into food, not a staple.

**A year of stored food.** BYU's 2024 list for one adult [@byu2024storage] weighs 233 kg (`store_kg_per_person_year`) and provides 2,374 kcal and 83 g of protein a day, about 84 percent of a heavy-work need. At the Church's January 2026 prices for sealed cans [@church2026hscus] it costs 1,228 USD (`store_cost_usd_per_person_year`); bulk sacks run 923 USD before packing [@webstaurant2026bulk; @bls2026avgprice] and 1,191 to 1,387 with pails and oxygen absorbers. In low-oxygen packs below 24 C, wheat, rice and sugar keep 30 years, beans 25, oats 20, milk powder 15 and oil only 1, and grain must be below 12 percent moisture [@usu2026wheat]. Canadian sites can buy bulk wheat at CAD 0.75/kg [@church2026hscca].

**Root cellar.** Roots keep 4 to 9 months at 0 to 1 C and 95 to 100 percent humidity; eating potatoes keep best at 7 to 10 C, and onions and squash need a drier room [@usda2016ah66]. At bulk densities of 618 to 772 kg/m3 [@usda1992ah697], a winter's 193 kg per person, tripled in volume for bins and an aisle (our choice), gives `cellar_m3_per_person` = 0.85 m3 (0.28-1.91). Expect 6 to 11 percent weight loss over six months, plus rot.

**Seed.** Self-pollinating crops need 3 m of isolation and 10 to 20 plants; insect-pollinated outcrossers need 488 m and 80 to 200 plants [@osa2010seedsaving]. Most seed keeps 3 to 5 years cool and dry, onion and parsnip 1 to 2. FAO base collections sit at -18 C with 1,500 or 3,000 seeds per accession [@fao2014genebank]. With seed sizes from FAO and NRCS [@fao2010seeds; @nrcs2012pea], 60 varieties plus a duplicate make `seedbank_kg_village` = 20 kg (14-28), about 26 L of freezer. Field seed is extra: potatoes 3.2 t/ha [@umaine2021potatoseed], rye 62 to 67 kg/ha, fava 90 to 134 [@nrcs2012rye; @nrcs2020fava].

**Losses and margin.** Pests take 17 to 22 percent of wheat and potato yield worldwide [@savary2019burden], already inside observed yields. After harvest 13.8 percent of food is lost worldwide, roots worst at about 25 percent; about 5 to 6 percent in Australia and New Zealand and 15.6 in North America and Europe [@fao2019sofa]. Cool-climate national yields swing a median 10 percent a year, and one crop-year in 14 falls 15 percent below trend [@fao2026qcl]. `loss_planting_margin_fraction` is 0.4: plant 40 percent over need, and let stored food carry the rare deep failure.

## Water

Demand hides in four places: people, animals, garden and fire. The model counts each, so a planner can see which one sizes the system.

**People.** WHO's "basic" 20 L per person per day keeps people alive but puts hygiene at risk [@who2020domestic]; `water_domestic_min_l_per_person_day` uses it as the rationing floor, within 15 L (Sphere) to 50 L (WHO "intermediate"). Measured North American homes with efficient fixtures used 139 L per person per day, against a 222 L average in which leaks alone were 30 L [@deoreo2016reu], and WaterSense fixtures make that reachable [@epa2026toilets; @epa2026showerheads; @epa2026faucets]. So `water_domestic_l_per_person_day` is 140 L, and the basic case 75 L with composting toilets and shorter showers. Drinking water is 3.2 L, more in summer field work [@iom2005water].

**Animals.** Ontario's tables give cool-climate figures [@omafa2023livestock]: a milking cow 68 to 155 L a day, a lactating ewe about 10, a feeder pig 9, a laying hen a quarter liter. No dairy-goat table turned up, so its 8 L is an estimate [@nswdoe2026goats; @msd2026goats].

**Garden.** Vegetables want about 25 mm a week, 25 L per square meter [@miles2013wsu], less the rain that falls [@noaa2021normals]. Spokane gets only 67 mm from June to September, so an inland Pacific Northwest garden needs about 365 mm of irrigation; Caribou, Maine, almost none; Southcentral Alaska about 180 mm; Canterbury pasture 200 to 650 [@muller2020landcare; @niwa2026eastsouth]. `water_irrigation_mm_per_season` is 350 mm, the dry-summer case, from a rule of thumb rather than crop-coefficient modeling [@allen1998fao56].

**Storage and fire.** With a well and a hand pump, `water_storage_days_autonomy` is 7 days, beyond Ready.gov's minimum [@readygov2026water]. Rain-only supply needs far more: the Texas manual stores a quarter year [@twdb2005rainwater], the inland Pacific Northwest dry season runs about 120 days, and Fairbanks has six months below freezing. A metal roof sheds 95 percent of its rain [@nmose2009rrl], so the roof a rain-only supply needs grows as the site's rainfall falls; where summers are dry it is large enough that a well matters, and the village page shows it for each region. `water_fire_reserve_l` is a separate 37,854 L (10,000 gal), following California practice under NFPA 1142 [@pfpd2021d003; @rcofm2023tp23001]; the local fire authority sets the real number.

**Tanks and pipe.** Polyethylene costs about 0.29 USD/L [@plasticmart2026water; @tankdepot2026vertical; @atc2026norwesco]; large New Zealand and Australian tanks 0.14 to 0.16 per liter in local currency [@tanksdirectnz2026; @clarktanks2026]; galvanized steel about 0.75 USD/L [@plasticmart2026steel]. Concrete and ferrocement prices are null [@harveytanks2026]. HDPE pipe is 4.43 USD/m at 1.5 in from one retailer [@valleywide2026polypipe], and `pipe_hw_headloss_example_m_per_100m` shows why mains should be generous [@engtoolbox2026hw].

**Treatment.** Slow sand, then UV. `ssf_loading_rate_m_per_h` is 0.15, about 0.28 m2 of bed per m3 per day, built as two beds [@ndwc2000slowsand; @glumrb2022tenstates]; a mature bed removes 2 to 4 log of viruses, less in cold water. UV should be NSF/ANSI 55 Class A, 40 mJ/cm2 with an alarm [@greene2013uv; @uvdynamics2026nsf55]. Popular 14 gpm units cost 725 to 880 USD but are Class B only and need water below 1 NTU [@viqua2026manual; @viqua2026vh410; @qwt2026uv; @affordablewater2026uv; @uswater2026uv; @mdh2024hometreatment]. Biosand, hollow-fiber and ceramic filters are household backups that do not reliably remove viruses [@cawst2026biosand; @sawyer2026gravity; @sawyer2026squeeze; @doulton2026catalog; @doulton2026cs07hm; @doulton2026cu1200; @doulton2026gsshm2]. EPA ordered Berkey filters off sale in 2023 as unregistered pesticides [@epa2023berkeyssuro].

**Public water system.** Water piped to 15 service connections or to an average of 25 people for 60 days a year is a public water system [@ecfr2026pws; @epa2026publicwater], so a village of 30 or more is regulated, and a smaller one once its pipes serve 15 connections. Missouri needs the state's written construction authorization, on plans by an engineer, before a community water system or a water system serving a subdivision, land divided into 15 or more lots or tracts, is built [@mocsr2026pwspermit; @mocsr2026pwsdefs]; the engineering is not priced. In Missouri a certified chief operator, or a contract operator under a written agreement, must have responsible charge of its treatment and pipes [@mo2019csr6014]; where the state requires disinfection, only free chlorine (at least 0.5 mg/L entering the pipes) or chloramines are accepted as the disinfectant entering distribution, and a spring ruled under the direct influence of surface water must meet surface water treatment credits [@mo2019csr604]. UV then backs up chlorine. From `pws_people_threshold` (25 people) or `pws_connections_threshold` (15 connections), whichever is reached first, both from 40 CFR 141.2 [@ecfr2026pws], in United States regions the model adds `chlorinator_usd`, a Stenner peristaltic feed pump with its tank at 780 USD (690 to 975) [@poolweb2026stenner]; `pws_operator_usd_per_year`, 3,300 USD (3,000 to 6,600), from a contract operator's 2019 price for a small Stone County system's water, about 2,490 USD a year for two visits a month and a monthly sample, brought to 2026 with the consumer price index [@mopsc2019carriageoaks; @mdnr2020contractoperator; @bls2026cpiu]; and `pws_sampling_usd_per_year`, Missouri's fees for the state's own testing, 300 USD a year for a small groundwater system plus a primacy fee of 5.28 USD a connection (50 minimum) [@mdnr2026pwsfees; @mdnr2023primacyfee]. Outside the United States the law's demands on a shared supply are listed as unpriced. In Uruguay, which sets no size, the model adds `chlorinator_usd` at every size: its drinking water standard caps free chlorine at 2.5 mg/L but sets no minimum residual [@unit2008aguapotableuy], and the village carries WHO's 0.2 mg/L to every tap through its pipes [@who2022gdwq] (systems-water); no Uruguayan rule certifies an operator, so none is priced.

**Wells.** `well_drill_usd_per_ft` is 25 to 65 [@oldani2025driller; @maday2023bobvila], about 27 percent more in Alaska [@upgradedhome2022well]. Steel casing adds 33 to 130 USD a foot [@maday2023bobvila]. Manual backup pumps cost about 2,000 to 4,000 USD [@simplepump2026deep; @bison2026store; @simplepump2026solar]. In Lavalleja, the first choice, DINAGUA's records of 359 wells give a median depth of 45 m (148 ft, `well_depth_ft_uy_sierras`; quartiles 31 and 58 m), most of them in fissured rock, with water standing a median 6 m down [@dinagua2026pozosgs]. Uruguay's construction rule asks for a registered driller, a geologist's siting and design, and, where a well is cased only part way, a cement seal from the surface to where the casing meets sound rock, at least 10 m [@impo2004dec86pozosuy]. Lavalleja's 2025 tender for up to 15 rural wells paid 4,400 UYU a metre plus IVA to drill in crystalline rock, about 33 USD a foot at `fx_uyu_per_usd`, inside `well_drill_usd_per_ft`'s range, and 1,980 UYU a metre for 6 inch PVC casing [@idl2025pozosuy]. In Uruguay the model prices wells at that tender, `uy_well_drill_uyu_per_m` and `uy_well_casing_pvc_uyu_per_m`, plus `uy_well_per_well_uyu`, UYU 64,680 a well for setting up the rig, the 10 m sanitary seal, slab, cap, well house and registration, all with IVA [@idl2025pozosuy]. Wells in fractured rock are only partly cased [@mgap2012manualaguauy] and no record gives the length, so `well_casing_ft_uy_sierras` is the rule's least, 10 m, and any deeper casing is unpriced [@impo2004dec86pozosuy]. In Ozark and Douglas counties, the Missouri Ozarks search area and a backup, domestic wells drilled since 2010 have a median depth of 370 ft (306 to 440) and about 84 ft of steel casing (84 to 126), with water standing a median 160 ft down [@mdnr2026waterwells]; other regions' depths were not found. A solar well pump kit with its drop pipe, cable and mount costs about 4,680 USD on sale (8,238 at its regular price) and lifts about 6,000 L a day from 300 ft [@rps2026solarpumps].

## Sanitation and waste

The design and its law are in [Sanitation and waste](/research/village-sanitation). Prices are
Uruguayan, read on 2026-12-02 unless an entry says otherwise, and converted at `fx_uyu_per_usd`.

**Tanks.** `septic_l_per_person` is 250 L and `septic_min_l` 2,000 L, Austria's rule for the septic
tank ahead of a vertical-flow filter, with Germany's 300 L and 3,000 L as the high
[@dotro2017wetlands]. `septic_tank_buried_usd_per_l` is a 1,000 L buried polyethylene tank made in
Uruguay, USD 1,115, the only one sold for burying at Sodimac Uruguay; a packaged septic tank with a
filter for 1,500 L a day is USD 1,999 there [@sodimac2026tanqueenterrableuy;
@sodimac2026biodigestoruy]. `septic_sludge_l_per_person_year` is 29 L (22 to 95), from 0.08 L a day
measured in South Africa [@norris2000sludge], and `septic_pump_at_fraction` is EPA's 30 percent
[@epa2002owts].

**The planted filter.** `vf_wetland_m2_per_person` is 2 m2 (1.2 to 4), capped below by
`vf_max_hydraulic_load_l_per_m2_day`, 80 L a m2 (DWA 2017) [@dotro2017wetlands;
@hoffmann2011wetlands]. `vf_sand_depth_m` is 0.5 m (1.0 in Denmark), `vf_gravel_depth_m` 0.3 m and
`vf_freeboard_m` 0.15 m [@hoffmann2011wetlands; @dotro2017wetlands]; `vf_doses_per_day` is 4, at
least 6 hours apart. Sand and gravel are priced by the 25 kg bag, `sand_uyu_per_t` UYU 2,960 and
`gravel_uyu_per_t` UYU 3,320 (2,840 to 5,160) [@sodimac2026arenauy; @sodimac2026pedregullouy], at
dry densities of 1.555 and 1.68 t a m3 [@engtoolbox2026soildensity]; a truckload is likely cheaper,
washed and graded filter sand dearer. `pipe_pvc_110_uyu_per_m` is UYU 366 a metre of 110 mm PVC
made in Uruguay [@sodimac2026tubopvc110uy]. `liner_uyu_per_m2` is UYU 239.90 a m2 (209 to 275.60)
for a 40 kg asphalt membrane roll covering 10 m2 [@sodimac2026membranauy], the liner the state used
for its own reed bed at Melilla [@dinacia2025totorasuy]; no geomembrane price was found.

**The plot.** `ww_n_g_per_person_day` is 11.2 g (6 to 17) [@epa2002owts];
`ww_n_removed_fraction` 0.30 (0.18 to 0.40) [@hoffmann2011wetlands; @epa2002owts;
@dotro2017wetlands]; `plot_n_uptake_kg_ha_year` 157 kg (to 302) for coppiced hybrid poplar and
`plot_n_loss_fraction` 0.20 (0.15 to 0.25) [@epa2006landtreatment]. `plot_storage_days` is EPA's
7 to 14 days for a tree plot's first estimate, shown but not priced.

**Running it.** `tanker_uyu_per_trip` is UYU 1,830 a 10,000 L load (`tanker_m3_per_trip`), from a
2026 contract for a public school in Minas, with Florida's public tariff (1,076) and the 2025 Minas
contract (2,642) as its range; travel to a rural site is not counted
[@anep2026barometricauy; @anep2025barometricauy; @florida2024tarifasuy]. `effluent_sample_ur` is
UR 15.5 at OSE's 2026 tariff, `effluent_samples_per_year` an assumed 4 until the ministry sets the
frequency [@ose2026tarifasuy; @impo2025dec226uy]. Drinking water in Uruguay is tested 12 times a
year for faecal indicators [@who2022gdwq] and an assumed 4 times for its chemistry, at UR 1.5 a
sample (`uy_water_test_ur`) [@ose2026tarifasuy; @lavalleja2026analisisaguauy]. Members' upkeep is
`vf_check_hours_per_month`, 1, and `vf_vegetation_hours_per_m2_year`, 0.119, from an Austrian
farmhouse bed [@dotro2017wetlands].

**The professional.** `sanitation_design_uyu` is UYU 65,800, what a public technical school paid in
2025 for the design of its sewage system and treatment plant [@utu2025proyectosanitariouy]; the
ministry charges no fee, only a UYU 270 professional stamp a filing [@ambiente2026saduy;
@cjppu2026timbresuy]. `sanitation_professional_uyu_per_year` is null: the engineers' fee scale's
hourly unit has no published current value [@aiu2004aranceluy], and the one yearly contract found,
UYU 312,564 with IVA for a firm to run a school's plant at Atlántida under its engineer, also pays
for the checks, tests and pump-outs the plan counts elsewhere [@anep2024atlantidaptaruy].

**Household waste.** `waste_kg_per_person_day` is 1.0 kg, `waste_organic_fraction` 0.45 and
`waste_dry_fraction` 0.38, from Uruguay's national waste plan [@mambiente2024pngruy].

## Energy: demand, heat, firewood and micro-hydro

In a cold-climate village, electricity is the small energy need and heat the large one.

**Electricity.** The average American home used 11.4 kWh per person per day in 2020, heating and cooling included [@eia2024recsce]. We built the village figure load by load from RECS 2020 end uses at 2.53 people per household [@census2026hh6] and ENERGY STAR ratings of current models [@energystar2026fridges; @energystar2026freezers; @energystar2026dryers].

| kWh/person/day | Design | Range |
|---|---|---|
| Lighting, refrigerator, freezer | 1.0 | 0.6 to 2.2 |
| Cooking, induction | 0.45 | 0 to 1.0 |
| Pumping, workshop, comms, computing | 0.5 | 0.25 to 1.3 |
| Laundry and dishes | 0.3 | 0.08 to 0.93 |
| **`elec_kwh_per_person_day`** | **2.25** | **0.9 to 5.5** |

The low case cooks with wood or propane and line-dries. Sharing mainly cuts machines: one refrigerator per five people instead of per 2.5 halves that load. Workshop and comms loads are assumptions, and no measured per-meal figure for induction turned up. Hot water is extra: about 0.8 with a heat pump water heater (`elec_dhw_heat_pump_kwh_per_person_day`).

**Space heat** scales with floor area times heating degree days (HDD, base 18 C). Passive House allows 15 kWh/m2/yr [@phi2023criteria]; over Darmstadt's 2,899 HDD [@noaa2012ghcnd] that is `heat_wh_per_m2_hdd_passive` = 5.2 Wh/m2/HDD. The PHI Low Energy Building gives 10.3, recent cold-climate US houses in the RECS microdata 16.0 (`heat_wh_per_m2_hdd_code`, quartiles 12.8 to 20.5) [@eia2024recsmicro], and older stock about 29. Passive House counts solar and internal gains first, so this scaling flatters it in subarctic winters.

| Town | HDD | Town | HDD |
|---|---|---|---|
| Fairbanks | 7,455 | Ostersund | 5,203 |
| Palmer | 5,637 | Trondheim | 4,279 |
| Caribou | 5,027 | Inland Otago | 3,208 |
| Kalispell | 4,504 | Invercargill | 2,933 |
| Bangor | 4,237 | Christchurch | 2,519 |
| Sandpoint | 3,937 | Hobart | 1,852 |

US figures are 1991 to 2020 normals [@noaa2021normalsannual]; the rest are computed from GHCN-Daily. A 100 m2 code-built house in Fairbanks needs about 11,900 kWh of heat a year, a Passive House about 3,900.

**Hot water.** Monitored US homes drew 73 L of hot water per person per day [@deoreo2016reu]; efficient fixtures and cold-water laundry bring the design to 50 L, which takes 2.73 kWh through a 47 K rise (`dhw_kwh_per_person_day`). Heat pump water heaters have a median UEF of 3.8, but integrated units stop their compressors near 3 C, so they belong indoors [@energystar2026waterheaters].

**Firewood and woodlot.** Heat per cord is 80 ft3 of solid wood times the species' density [@ross2021woodhandbook] times 8,600 Btu/lb for hardwood or 9,050 for softwood [@stelzer2017mu]: a northern hardwood mix gives 23 MBtu per cord (6,740 kWh), western and boreal conifers 18, from white spruce at 14.9 to jarrah at 28.8. Modern stoves deliver 60 to 72 percent of that [@stelzer2017mu]; EPA certification limits smoke, not efficiency [@epa2026burnwise]. Net growth on US timberland is 0.47 to 0.54 cords per acre per year in northern New England, 1.1 in western Oregon and Washington, 0.34 in Idaho, 0.24 in Alaska, and near zero in Montana, where fire and beetles kill as much as grows [@oswalt2019rpa]; Nordic averages are 3.1 to 4.9 m3/ha [@foresteurope2020soef]. The design regrowth is 0.5 cords per acre a year (`woodlot_cords_per_acre_year`, 0.25 to 1.1). The model burns each plan's own heat demand, heated floor times the envelope's heat loss times the site's heating degree days, in a certified stove and divides the cords by that regrowth, so the woodlot follows the building standard, the floor area and the climate; the village page shows it for each region. Missouri grows less than the design value: its forest land added a net 402.5 million ft3 of live tree boles a year on 15.45 million acres in the 2013 inventory, 26.0 ft3 an acre or about 0.33 cords, and its oak-hickory forests about 0.30 [@usfs2016mofia]. The fuel there is hardwood, which gives more heat per cord, so an Ozarks woodlot comes out a fifth to a third larger than the softwood design case, less with management and the tops and limbs a bole inventory leaves out. Woodlot growth is a regional input, so the Ozarks plan uses `woodlot_cords_per_acre_year_us_mo_ozarks`, 0.33 (0.30 to 0.5); firewood type stays a planner's choice, with softwood as the cautious default.

**Stoves in a Passive House.** The certified stove priced in `stove_wood_epa_usd` is rated up to 68,000 BTU/h, about 20 kW. A Passive House is designed for a peak load of 10 W/m2, 1 kW for 100 m2, and SINTEF's handbook calls for stoves down to 2 kW nominal, without an excessive peak, with sealed combustion air in an airtight house [@sintef2014stablewood]. Such stoves were not priced, so outside Uruguay the model still counts a full-size stove in every home. In Lavalleja, the first choice, it counts none: NASA POWER's normals give Minas 1,247 heating degree days a year and a coldest month of 9.1 C [@nasa2026powerminastemp], so a 100 m2 Passive House home there needs about 650 kWh of heat a year (100 x 5.2 Wh/m2/HDD x 1,247), a sixth of the same home's in Fairbanks, and the home's heat pump heats it. That heat is electricity at `minisplit_heating_cop`, 2.34, the HSPF of 8 an ENERGY STAR ductless unit reaches [@fixr2026ductless] divided by 3.412 Btu per Wh, spread over the months by each month's degree days and added in its coldest month to the load the array and battery carry in the darkest; the common house keeps its stove and the woodlot shrinks to feed it. A ductless heat pump costs about 4,400 USD installed (2,000 to 8,000) [@fixr2026ductless], `minisplit_usd_per_home`, one per household with no extra panels since it runs on the summer surplus, and it also cools: Springfield, the nearest first-order station to the Ozarks, has 1,540 cooling degree days a year against 4,277 heating (base 65 F, 1991 to 2020 normals) [@ncei2026springfieldnormals].

**Micro-hydro.** Power in watts is 9.81 x flow (L/s) x net head (m) x efficiency [@nrcan2004microhydro]. Pelton turbines reach 80 to 90 percent, Turgos 80 to 95, crossflows 65 to 85. After generator and controller losses we plan water-to-wire at 0.6 for Pelton and 0.55 for Turgo and crossflow (`hydro_efficiency_*`); a small battery-charging Turgo measured 0.51 [@esd2009semanual]. Crossflows hold efficiency better at part flow [@irena2012hydro]. A PowerSpout unit lists at NZD 3,774 for 1.2 kW [@powerspout2026catalog], about 1,725 USD/kW, 2,267 with its controller (`hydro_equipment_usd_per_kw`) [@fed2026h10]. Installed systems run about 5,000 USD/kW (3,400 to 10,000), mostly civil works [@irena2025costs]. Keep penstock friction to 5 to 10 percent of head and bury the pipe below frost line; Coanda intake screens are sold by quote [@hydroscreen2026micro]. Plan on yearly bearing service, clearing intakes of debris and ice, low flow in late winter inland and late summer on the coast, a licence that can take 1 to 3 years and may leave 10 percent of mean flow in the stream, and a capacity factor of 0.6 (0.3 to 0.95).

## Energy: solar, storage, backup and hardening

**Size for the dark month.** The worst month, not the annual total, sets the battery and the backup. Yields come from NLR PVWatts for North America and New Zealand [@nlr2026pvwatts] and PVGIS-SARAH3 for Scandinavia [@jrc2026pvgis], each a fixed array at optimal tilt with 14 percent system loss. The ERA5 reanalysis reads 6 to 27 percent higher and serves as the high bound; Hobart and Queenstown (starred) are ERA5 values bias-corrected from Christchurch and Invercargill.

| Site | kWh/kWp/year | Worst month, kWh/kWp |
|---|---|---|
| Fairbanks | 955 | 4.7 (Dec) |
| Palmer / Anchorage | 930 / 933 | 9.8 / 10.7 |
| Juneau | 696 | 15.2 |
| Sandpoint | 1,130 | 41 |
| Bangor | 1,284 | 69 |
| Christchurch / Invercargill | 1,241 / 1,049 | 59 / 50 (Jun-Jul) |
| Queenstown* / Hobart* | 1,019 / 1,132 | 31 / 56 |
| Trondheim / Ostersund | 763 / 846 | 2.2 / 3.2 |

Above about 60 degrees north, 1 kWp makes 2 to 11 kWh in all of December. Solar there runs roughly March to October, and winter needs hydro, wood and a generator, or a very large battery. Snow takes a further 14 percent a year at Fairbanks, 12 in northern Maine and 2 to 4 near Spokane [@ryberg2017snow]. The South Island and Tasmania keep 30 to 60 kWh per kWp even in June.

**Cold modules.** At -40 C open-circuit voltage rises 16 to 19 percent [@seraphim2026datasheet; @boviet2022vega], so a 250 V controller takes five N-type modules per string, not six [@victron2026smartsolar]; NEC 690.7, which governs this, sits behind a login and was not opened. Modules lose about 0.5 percent a year (`pv_degradation_fraction_per_year`) [@jordan2013degradation]; TOPCon warranties promise 0.4 [@canadiansolar2025topcon], and the national baseline uses 0.7 [@nlr2024atbpv].

**Cost.** Modules cost 0.29 to 0.69 USD/W [@signaturesolar2026panels; @nazsolar2026panels]. Built from parts, a self-installed array with racking, electronics and wiring comes to about 0.95 USD/W (0.64 to 1.66) before batteries (`pv_installed_usd_per_w_offgrid_diy`). For contractor work the best proxy we could open is the federal benchmark for a grid-tied home, now for 2025Q1 in 2024 dollars: 2.95 USD/W without storage (2.78 at the minimum sustainable price), and 4.59 with a 13.5 kWh battery, against 2.68 and 4.70 two years earlier [@doe2026pvbenchmarks; @ramasamy2023benchmark]. `pv_installed_usd_per_w_offgrid_contracted` is 2.95, and `pv_om_usd_per_kwdc_year` 34 from the same benchmark. LBNL's Tracking the Sun refused automated access.

**Storage.** Retail 48 V LiFePO4 costs about 215 USD/kWh (156 to 420) [@signaturesolar2026batteries; @ruixu2026batteries; @nazsolar2026batteries], while wholesale stationary packs fell to 70 USD/kWh in 2025 [@bnef2025battery]. Cells are rated for 6,000 or more cycles at 80 percent depth but charge only between 0 and 50 C [@eg42025lifepower4]. In an unheated shed in Fairbanks or Jamtland the bank would refuse charge for months: keep it in a heated building or pay 219 to 325 USD/kWh for self-heated units. Round-trip efficiency is about 85 percent [@nlr2024atbbattery]. These are module prices, which an owner-builder pays; the self-installed array's price carries the inverter-chargers. A contractor-built plan pays `battery_installed_usd_per_kwh`, 500 USD/kWh (400 to 970), for cabinets, inverter-chargers, wiring and labor: DOE's 2025Q1 commercial benchmark adds 1.00 USD/Wdc on 250 kWdc for 500 kWh of storage in two cabinets with 62.5 kWac bidirectional inverters, 500 USD/kWh in 2024 dollars; the ATB's 1 MW, 4-hour commercial battery cost 403 USD/kWh in 2023 dollars; and DOE's home benchmark adds 1.64 USD/W for a 13.5 kWh battery with its 5 kW inverter, about 970 [@doe2026pvbenchmarks; @nlr2025atbcombattery]. Either way the modules are replaced at retail over `lfp_calendar_life_years`, and the spares budget applies to the modules, not the installed price. Sodium-ion, the alternative chemistry, reached the European home market in 2026: Accupower's 7.68 kWh unit lists at 3,990 EUR, about 600 USD/kWh complete, and runs from -30 to 50 C [@pvmag2026accupower]; AuroraCell's 48 V pack works with Victron and other hybrid inverters but charges only from 0 to 60 C and has no published price [@pvmag2026auroracell]; Unigrid plans a US launch by the end of 2026 [@pvmag2026unigrid]. LFP stays the design until a sodium-ion pack that charges below freezing sells in the US at a comparable price.

**Electronics.** Inverter-chargers cost 175 to 1,017 USD per kW; the model uses 350, the Victron class (`inverter_usd_per_kw`) [@signaturesolar2026victron; @signaturesolar2026inverters]. Idle draw is 3 to 60 W per unit [@victron2026multiplus], and the cheapest all-in-one units are rated only from 0 to 45 C [@eg42024xp6000]. Expect to replace each inverter about once over the array's life.

**Power to the homes.** One plant feeds every home through cable in the water line's trench. Outside Uruguay the cable is unpriced: no source we could open prices buried feeder cable. In Uruguay the model designs it to UTE's low-voltage rules. The network there runs at 230 and 400 V, which URSEA set in 2004 in place of the 220 and 380 V the regulation still prints [@ute2026normativauy] (`lv_three_phase_v`), so the line is three-phase. Each feeder's copper section comes from the regulation's formula for a three-phase line, S = LW/(KeV), with copper's conductivity K of 56.9 (`rbt_copper_conductivity`) [@ute2001rbtcap2anexouy]. W is the inverter-chargers' full output, 1 kW for each kWp of array as the model sizes them, shared evenly by the homes, and L times W is summed home by home out to a feeder's far end. The drop allowed, e, is 3 percent (`rbt_voltage_drop_lighting_pct`), the regulation's limit from the installation's origin for lighting circuits, which leaves each home's own wiring room under the 5 percent for other uses [@ute2001rbtcap2anexouy]. The plant stands at the centre of the homes, as UTE asks of a private neighbourhood's meter point, with a feeder each way, and the line splits into more feeders until none needs more than 16 mm2 (`ute_shared_line_max_mm2`), the section past which UTE's connection rule counts one shared line to a neighbourhood's homes as unworkable [@ute2026enlacebtuy]. Each feeder is the thinnest four-core XLPE cable of 0.6/1 kV that carries it, among 4 x 6, 4 x 10 and 4 x 16 mm2; 6 is the least the regulation allows a distribution line [@ute2001rbtcap2anexouy]. Their prices are what Cerro Largo's council paid in 2026, before IVA: `uy_cable_cu_4x6_uyu_per_m` UYU 238.04 a metre, `uy_cable_cu_4x10_uyu_per_m` 386.59 (350 to 392.10) and `uy_cable_cu_4x16_uyu_per_m` 580 (580 to 768.60, the high with a fifth conductor for earth) [@arce2026cerrolargola25uy; @arce2026cerrolargolp2uy; @arce2026cerrolargola39uy]. The model adds IVA at `uy_vat_pct`. Those are a public body's orders of 100 to 4,000 m, so a village may pay more. The regulation lets only armoured cable lie straight in the ground and puts anything else in conduit of at least 50 mm bore at 0.50 m down [@ute2001rbtcap3uy], so every metre of cable runs in 63 mm PVC tube with a 3.2 mm wall, `uy_conduit_pvc63_uyu_per_m` UYU 241.67 a metre at retail with IVA [@sodimac2026tubo63uy]; it is sold for drains, and the tube UTE approves may cost more. The splice where each home taps its feeder is unpriced: the resin splices a council bought tap a street lamp's small cable, not a home's branch [@arce2026cerrolargola39uy].

**Backup and fuel.** A 10 kW diesel burns 0.44 L/kWh at three-quarter load and twice that at quarter load [@kubota2026gl11000]; propane takes about 0.9 L/kWh [@briggs2024pp13]. Diesel keeps about a year, longer with antioxidant and testing [@nlr2016biodiesel]; stabilized gasoline 1 to 2 years by the maker's claim [@goldeagle2026stabil]. Propane does not degrade [@afdc2026propane]; the tank's inspection schedule limits it [@cornell49cfr180209]. OSHA sets storage limits [@osha1910106; @osha1910110].

**Hardening.** Geomagnetic storms drive current through long lines and large grounded transformers [@noaa2026gic]. The grid benchmark of 8 to 12 V/km [@nerc2020tpl007] is about 1 V across a 100 m village cable, so a compact system with no grid tie faces little direct risk. The May 2024 storm, the largest in over two decades and G5 at its peak, left the North American bulk power system stable; operators saw transformer alarms, some components tripped off line by their protection, and a few generators taken off line to protect their transformers [@nerc2026gannon]. Nuclear EMP is less certain, but CISA's low-cost tiers cover most of what a village can do [@cisa2019emp]: surge protectors at 92 to 102 USD on every line [@signaturesolar2026mnspd600; @signaturesolar2026surgesearch], fiber for long data runs, and spares stored unplugged in tested Faraday bags. An unsealed metal trash can is an unreliable shield, products sold as EMP protection are unverified, and the public vehicle tests date from 2008 [@empcommission2008infrastructures]. Budget about 15 percent of hardware cost for spares (`spares_fraction_of_system_cost`): an inverter, a charge controller, modules, breakers, surge protectors, connectors, a battery module and a small dual-fuel generator.

## Shelter

Buildings are the largest capital cost and set much of the heating load.

**How much floor.** A new US single-family house had a median 2,142 ft2 in 2025 [@census2026socsquarefeet]; at 2.50 people per household [@census2026hh6] that is about 80 m2 per person. Norwegians average 65.5 m2 [@ssb2025housing] and Swedes 42 [@scb2025housing]. US cohouses averaged 123 m2 per household in the 1990s [@coldham1999cohouses], and a 2003 tally of 56 communities found common houses of 6.2 m2 per resident [@cohen2003commonhouse]. We plan `floor_m2_private_per_person` at 35 m2 (25 to 50) and `floor_m2_common_per_person` at 14 (7 to 24): common house 6, workshop 2, clinic with isolation room 0.8, school 1 (5 m2 per pupil against classroom standards of 2.6 to 3.3 [@tac2021classroom], at 0.2 pupils per person), and storage and root cellar 4. The workshop and storage figures are design choices with no survey behind them; the food stores alone take about 0.9 m2 of the storage per person. The property maintenance code's floor is about 10 m2 per person [@peoria2026ipmc]. A 10-person village still needs a whole kitchen, so fixed minimums (`floor_m2_common_house_min` and siblings) apply at small sizes.

**What it costs.** The anchor is the Census contract price for contractor-built houses in 2025, excluding land: 171.57 USD/ft2 nationally, 179 in the Northeast, 177 in the West [@census2026soccontract]. `build_usd_per_ft2_stick_contracted` is 178 (157 to 246), the national base every method is priced from; `build_cost_region_factor` moves it to each candidate region's own median, 194.09 in the Midwest, which holds the Missouri Ozarks, and 157.30 in the South, while Northeast and West regions keep the base. For Lavalleja the factor is 1.0289 (`build_cost_region_factor_uy_sierras`): the housing ministry's turnkey contract for 30 small homes in Minas, awarded in 2024, with the social security on its labour added and brought to October 2026 by INE's construction cost index, comes to about 183 USD/ft2 [@mvot2024minaslp10; @mvot2022minaspliego; @bps2026aporteconstruccion; @ine2026iccv; @bcu2026cotizaciones]. Those homes are built the way Uruguay builds, in masonry, so in Lavalleja the stick-frame price stands for a masonry home of the same size; the ministry's 20 homes in Florida and its 2026 caps for co-operatives built traditionally give 1.29 and 1.07 [@mvot2026floridalp6; @mvot2026rm54]. Builder overhead and profit take about 21 percent [@nahb2025costconstructing]. Owner-builders save that plus whatever labor they supply: 10 to 15 percent as their own general contractor, up to about half doing everything [@drace2013ownerbuilder]. One documented Wisconsin owner-build came to about 163 USD/ft2 in 2025 dollars [@schwandt2024ownerbuild]. `build_owner_cost_fraction` is an estimate of 0.65 (0.5 to 0.9) and drives every `_owner` figure. Evidence for other methods is thin (builder marketing, single cases, student factsheets), so we treat them as multipliers on stick frame with wide ranges:

| Method | Contracted USD/ft2 | Owner-built | Basis |
|---|---|---|---|
| Stick frame | 178 | 116 | Census survey |
| Timber frame | 230 | 150 | Frame package 60 to 90/ft2 [@hamillcreek2026timberframe] |
| Straw bale | 187 | 112 | About +5% [@morrison2026strawbale; @pics2026strawbale] |
| Earth-sheltered | 205 | 154 | Structure, waterproofing [@chiras2003earthsheltered] |
| Cordwood | null | 100 | One Kentucky house [@accidentalhippies2018cordwood] |
| CLT | 215 | 172 | +21% in one study [@fhb2019clt; @woodworks2025masstimbercost] |
| Rammed earth | 231 | 162 | Alberta CAD 250 to 350 [@pics2026rammedearth] |
| Stone | null | null | No credible figure |

Mass timber in British Columbia is quoted at CAD 400 to 450/ft2 [@pics2026masstimber]. New Zealand homes consented in Q1 2026 averaged NZD 3,229/m2 (`build_nzd_per_m2_contracted`), from 2,815 in Canterbury to 3,875 in Otago [@interest2026nzconsents].

**Insulation.** The 2021 IECC asks for R-60 ceilings and R-20+5 walls in climate zones 6 to 8 [@pnnl2021bascinsulation]; the 2024 edition cut ceilings back to R-49 and tightened air leakage to 2.5 ACH50 [@doe2024ieccdetermination; @doe2021ieccdetermination]. New Zealand's H1/AS1 uses R6.6 roofs but only R1.6 walls, about R-9 in US units [@mbie2025h1as1; @branz2022bulletin672; @branz2022bulletin677], so an Otago village should build well beyond code. In Vancouver, Passive House cost 2 to 7 percent more and saved about 75 percent of heating energy [@rdh2016passivehouse], which makes it a strong default.

**Fire.** Ignition-resistant building costs little when done new: a Montana model house built to the IWUIC cost about the same as a conventional one, mostly because fiber cement replaced cedar siding [@headwaters2018wildfire]. IBHS asks for a Class A roof, 1/8 inch vent mesh and a 6 inch noncombustible wall base [@ibhs2025wildfireprepared]. NFPA 1140 now absorbs NFPA 1144 [@firepoliceems2022nfpa1140].

**Earthquakes.** On the 2024 IRC maps, northern New England is mostly seismic design category B, while the Olympic coast and south-central Alaska reach D2 to E [@fema2024sdcmaps]. Light timber frame handles this well. Rammed earth needs reinforcement [@pics2026rammedearth], and New Zealand's NZS 4299:2024 prescribes reinforced earth walls, mainly for single-storey houses [@mbie2024nzs4299; @standardsnz2025earth].

**Fallout.** Mass shields. Each halving thickness of packed earth (about 3.6 in) or concrete (2.4 in) halves the dose, so PF = 2^(thickness / halving thickness) [@kearny1987nwss; @hps2022halving]; steel and water values are scaled by density [@glasstone1957effects]. A frame house gives PF 2 to 3 above ground and about 10 in its basement [@fema2022planning]; three feet of earth gives about 1,000. A root cellar or common-house basement designed for this is affordable. It protects against fallout, not blast near a target.

**Tornado.** All of Missouri is in Wind Zone IV, where gusts can pass 250 mph, and its extension service calls a shelter the preferred protection [@muext2017saferooms]. FEMA's P-320 designs meet ICC 500; built with a new house, an 8 by 8 ft safe room cost about 8,000 to 9,500 USD and a 14 by 14 ft room 14,000 to 17,000, in 2013 dollars, and retrofits cost more [@fema2014p320]. The 2024 edition at fema.gov refused automated access. A reinforced room in the common house, partly below grade beside the cellar, can serve as safe room, fallout refuge and cellar together. The model sizes one everywhere for each `safe_room_occupants`, 39: a 14 by 14 ft room at the 5 ft2 per standing or seated occupant FEMA gives for community safe rooms [@fema2026saferoomfaq]. `safe_room_usd`, 47,000 USD (29,000 to 75,000), is single-use community safe room construction at 150 to 240 USD/ft2 (2017) [@ashenhurst2017saferooms], with FEMA's 2021 estimate for a 14 by 14 ft room in a new home, 18,900 to 25,500 USD plus a 2,500 to 3,200 USD door, as the low, brought to 2026 with the producer price index for new school building construction [@bls2026ppischool]; the region's build factor moves it. In Lavalleja the same room is priced the same, though it is first a fallout refuge: no tornado climatology exists for Uruguay, and its two strongest tornadoes, F4 at Fray Marcos in 1970 and possibly EF4 at Dolores in 2016, struck outside Lavalleja [@torena2023doloresuy], where none is listed [@inumet2014eventosextremosuy].

**Outbuildings.** Stores, fuel and machinery need a roof but no heat. Post-frame buildings cost 20 to 60 USD/ft2 with labor in Fixr's 2022 guide, 45 on its national average [@fixr2022polebarn]; brought to 2026 with the producer price index for new warehouse building construction [@bls2026ppiwarehouse], `build_usd_per_ft2_outbuilding` is 48 (21 to 64). The model prices `floor_m2_storage_per_person` at that rate times the region's build factor, never above the homes' rate; the workshop stays heated at the homes' rate, and digging the root cellar below grade is listed as unpriced.

**Materials.** A Wood-Mizer LT15 sawmill lists at 11,095 USD [@woodmizer2026sawmills]. An average US house uses about 15,000 board feet of framing [@nahb2026framinglumber], and New Hampshire spruce-fir grows 150 to 250 board feet per acre per year [@unh2026goodforestry], so 100 acres of managed woodlot could frame roughly one house a year before mill losses.

## Communications

A village should be able to talk to itself and to the outside world without depending on one provider. The plan uses four layers, each cheap enough to duplicate.

**Inside the village.** LoRa mesh nodes cost 18 to 109 USD (`mesh_node_usd`, central 39.90 for a sealed Seeed T1000-E) [@seeed2026t1000e; @heltec2026v3; @rak2026meshtastic]. They carry texts of at most 239 bytes per packet [@meshtastic2026algo] at about 1 kbps [@meshtastic2026presets]. The ground record is 331 km between mountain tops [@meshtastic2026range]; in forested valleys plan 1 to 10 km (an estimate), extended by 99 USD solar repeaters on high ground. MeshCore floods only the first message, then routes along the learned path, and only repeaters relay [@meshcore2026faq; @meshcore2026readme]. Europe's 868 MHz band allows a 10% duty cycle; the US and Australia-New Zealand bands 100% [@meshtastic2026lora]. GMRS adds voice: 35 USD covers a household for ten years with no exam [@ecfr2026fee11102; @ecfr2026gmrs1705], and a 50 W repeater costs 1,500 USD [@btech2026gmrs]. New Zealand's UHF CB is free to use [@rsm2026cbgurl]. Wi-Fi costs about 199 USD per outdoor access point drawing up to 19 W, and 130 to 398 USD per point-to-point link [@ui2026u7outdoor; @ui2026u7outdoorspecs; @ui2026nanobeam; @mikrotik2026lhg5ax].

**Region and world.** Amateur radio needs a license: a 35 USD FCC fee plus a session fee of usually 15 USD, and about one session in five is free [@hamstudy2026sessions; @arrl2026examsession]. A 100 W HF station costs 2,121 USD (1,613 to 2,342), and a repeater with duplexer 2,080 [@randl2026dr2x; @gigaparts2026bcd144].

**Satellite.** A Starlink kit is 349 USD and service 55 USD a month [@starlink2026apius; @verge2026starlinkprices]; the Standard dish draws 75 to 100 W, the Mini 25 to 40 [@starlink2026specstd; @starlink2026specmini]. It is one company's service and changes terms on its own: free pausing became 5 and then 10 USD a month [@verge2025standby], and a software fault took the whole network down for 2.5 hours in July 2025 [@verge2025starlinkoutage]. Satellite messengers and Iridium phones are the independent fallback [@garmin2026plans; @northernaxcess2026iridium9555]. Phones can now text by satellite directly: T-Mobile's T-Satellite costs 10 USD a month a line, or comes with some plans, and offers text to 911 to any carrier's customers [@tmobile2026tsatellite]. It rides on Starlink [@macrumors2025tsatellite], so it is not independent of the fast layer.

**Budget.** The stated kit for 30 people costs 18,308 USD, or 610 USD per person (345 to 1,000, `comms_village_capex_usd_per_person`), plus about 20% for masts and cabling (an assumption). Service runs about 89 USD a month.

## Knowledge and schooling

**Offline library.** English Wikipedia in Kiwix form is 127.4 GB with images (dump 2026-08), 52.7 GB without, 14.4 GB as summaries [@kiwix2026wikipedia]. Medical encyclopedias, iFixit, LibreTexts, practical Stack Exchange sites and appropriate-technology wikis make a 185 GB core; with Project Gutenberg (221 GB) and Kolibri's Khan Academy channel (67.8 GB) it reaches 474 GB (`kiwix_library_total_gb`) [@kiwix2026gutenberg; @learningequality2026channels]. Hard drives cost about 47 USD per TB [@diskprices2026archive], so storage is not the constraint. A 110 USD Raspberry Pi 5 can serve it [@raspberrypi2026pi5brief] at about 4 W [@raspberrypi2026power] with Internet-in-a-Box [@iiab2026]. A print medical shelf built on Hesperian's guides (also free as PDFs) costs about 316 USD [@hesperian2026pdfs]; the Appropriate Technology Library is 69 USD [@villageearth2026atl].

**School.** US public schools average 15.4 pupils per teacher, schools under 300 students 12.1 [@nces2024table20810]; the OECD primary average is 13.7, from Norway's 9.8 to New Zealand's 16.3 [@oecd2026eagstr]. Mixed-age classes show no consistent achievement penalty [@veenman1995multigrade], though Mason and Burns argue for a small one [@mason1996multigrade]. The design ratio is 8 students per teacher (6 to 12): one teacher at 30 people. Home education is legal across the US with rules by state [@hslda2026alaska; @hslda2026washington]; New Zealand requires an exemption and pays NZD 398 per half-year [@moe2026nzallowance]; Tasmania requires registration [@tas2016educationact]; Norway and Finland allow it with municipal oversight [@lovdata2023opplaringslova; @finlex1998perusopetuslaki]; Sweden only for exceptional reasons [@riksdagen2010skollag], which binds a Jamtland site. Boxed curricula cost 479 to 1,551 USD per child per year [@time4learning2026; @sonlight2026].

## Compute

The village needs a small always-on server for files, messages and a Bitcoin node; a local model machine that keeps working when the wider internet does not; and backups that survive fire, theft or ransomware. Prices were read during a memory shortage: the Raspberry Pi 5 16 GB rose to 385 USD on 2 November [@rpi2026pricerise], and the RTX 5090 sells near 7,000 USD against a 1,999 launch price [@centralcomputers2026rtx5090; @nvidia2025rtx50].

**Local models.** `llm_box_usd` is a 128 GB unified-memory desktop at 3,449 USD (the Framework Desktop, out of stock when checked) drawing about 150 W [@framework2026config; @framework2026specs]. Memory decides what runs; sizes below are checkpoints or parameters times 4 bits, before context headroom.

| Memory | Example machine | Runs |
|---|---|---|
| 32 GB | RTX 5090 | gpt-oss-20b (13.8 GB), 27B dense at 4-bit |
| 64 GB | Mac mini M5 Pro | Llama 3.3 70B at 4-bit (35 GB) |
| 128 GB | Framework Desktop, DGX Spark | gpt-oss-120b (65.2 GB), Qwen3.5-122B at 4-bit (62.5 GB) |
| 512 GB | Mac Studio M5 Ultra | DeepSeek-V3.1 at 4-bit (342 GB) |

Sources: [@openai2025gptoss; @qwen2026qwen35; @deepseek2025v31; @apple2026studiospecs].

**Auditable machines.** A fully open-firmware Talos II POWER9 system starts near 6,940 USD, special-order only [@raptor2026talos]. Coreboot laptops cost 1,557 to 1,899 USD [@starlabs2026starbook; @system762026laptops], and the Librem 14 adds PureBoot tamper detection [@purism2026librem14]. A sensible split is an offline open-firmware laptop for key ceremonies and commodity hardware for the rest.

**Storage.** Hard drives cost about 40 USD/TB and LTO-9 tape 5.39, but a tape drive costs about 12,600 USD [@diskprices2026; @backupworks2026drives], so tape only wins above about 361 TB. Follow 3-2-1 [@uscert2012backup] with one copy offline [@cisa2023stopransomware], and expect about 1.4% of drives to fail each year [@backblaze2026drivestats]. The always-on stack averages about 50 W, 438 kWh a year (`compute_server_watts`) [@synology2026ds925].

## Economy

**Custody.** The key set is the one the [Bitcoin contracts research](/research/bitcoin-contracts) decides: five council signers for the 3-of-5 treasury, whose decaying-path keys and the 4-of-5 reserve's keys are further accounts on the same devices; three recovery signers; three operators for the 2-of-3 operating account; and a fourth kind of signer bought now to test. Only Ledger, BitBox02 and Jade sign these timelocked policies in production firmware [@ledger2026btcapp; @bitbox2026firmware; @blockstream2026jade], and no maker may hold a quorum, so the council is two Ledger, two BitBox02 and one Jade, and each 2-of-3 one of each. At the makers' prices, a Ledger Nano S Plus at 69 USD (the Bitcoin app also runs on the 99 USD Nano X), a BitBox02 at 166, a Jade Plus at 149 (169 in metal) and Krux on a WonderMV at 45.99, the set costs about 1,433 USD (`signer_multisig_set_usd`) [@ledger2026nanosplus; @ledger2026nanox; @ledger2026btcappdevices; @bitbox2026shop; @blockstream2026jadestore; @blockstream2026storejadeplus; @hiwonder2026wondermv; @krux2026parts], with 660 USD for a steel backup of each of the eleven funded keys (`seed_steel_set_usd`) [@coinkite2026seedtools]. Ledger's and Jade's prices were read on 2026-12-01; BitBox's live shop blocks automated reads, so its price is from the shop as archived on 2026-10-15, and the WonderMV's from 2026-09-30. A Raspberry Pi 5 node with a 2 TB SSD costs about 400 USD (`node_usd`) and draws about 8 W. The chain is 786 GB and grows about 88 GB a year [@blockchaincom2026size].

**Income before and after self-sufficiency.** Early on, remote salaries carry the build. In October 2026, 22.1% of US workers teleworked (`remote_work_share_us`) [@bls2026telework], against 37% of jobs that could be done at home [@dingel2020jobs]; the plan assumes 30% of adults earn remotely. Farming alone rarely pays: in 2024 the median farm household lost 1,830 USD farming [@ers2026householdincome], 86% of family farm households earned most of their income off the farm [@ers2026glance], and 68% of the 116,617 farms selling direct sold under 5,000 USD [@nass2024census]. CSA shares run 27 USD a week in Vermont's Northeast Kingdom and 275 to 625 USD a season in Fairbanks [@petesgreens2026csa; @calypso2026csa]; a permaculture design certificate costs 895 to 1,295 USD, a craft week 950 to 1,350 [@lostvalley2026pdc; @folkschool2026tuition]. CSA, courses and farm stays might gross 29,000 to 275,000 USD a year, central 92,000 (an estimate). Once food, heat and power come from the land, the cash need shrinks to taxes, insurance, parts and medicine.

**Mining surplus hydro.** On 2026-11-30 hashprice was 25.91 USD/PH/day [@luxor2026hashrateindex] and bitcoin 59,749 USD, down about 23% from 77,521 on 2026-11-01 and 27% below the month's high of 80,443 [@coingecko2026btc30d]. The best miners use 8.9 to 9.5 J/TH [@asicminervalue2026sha256]: per kW, 1,000 / 9.5 = 105 TH/s, times 0.02591 USD/TH/day, less a 2% pool fee [@ocean2026fees], is 2.67 USD a day, about 0.11 USD/kWh (`mining_usd_per_kw_day`). Hardware at about 2,478 USD/kW [@asicminervalue2026s23hyd] pays back in 927 days at a frozen hashprice, or about 1,349 days after the halving near April 2028 [@bitcoincore2026consensus], since fees are only 0.8% of revenue [@mempool2026rewards]. Each kW also gives 3,412 BTU/h of heat [@eia2026btu] for a greenhouse or drying loop. Revenue is volatile and falls with difficulty and halvings. Mine only water that would otherwise spill, never ahead of heat, food storage or medical loads.

## Security: lawful, defensive, passive

Security here means fewer losses, not confrontation: fire-safe ground, fences that keep stock in and predators out, warm low light, and neighbors who know us.

**Fire first.** CAL FIRE and NFPA use three rings: ember-resistant to 5 ft, lean and green to 30 ft, reduced fuel to 100 ft, up to 200 on steep ground (`defensible_space_zone*_ft`) [@calfire2026defensible; @nfpa2017hiz; @bennett2020homeignition], with tree crowns 10, 20 and 30 ft apart as slope rises [@calfire2026defensible]. Tasmania writes this into law through AS 3959: new lots at BAL-19 or lower and 10,000 L of reserved firefighting water per building [@tfs2019bal; @tfs2019water]. Mechanical thinning costs about 840 USD an acre at best (`fuel_reduction_usd_per_acre`) [@chang2022thinning]. We could not open New Zealand's fire service guidance.

**Predators.** North America has bears, cougars, wolves and coyotes [@andelt2000lgd; @wdfw2022cougars; @vtfw2026bears; @wla2024electricfencing]; New Zealand stoats and ferrets [@doc2026stoats; @doc2026ferrets]; Tasmania devils and quolls [@nretas2026devilsquolls]; Scandinavia wolf, lynx, wolverine, bear and golden eagle [@rovdata2026]. The answer is the same everywhere: roofed pens locked at dusk, and electric fence built to agency specs, for bears at least 0.7 J, 5,000 V and a top wire near 40 in [@usfs2023ncdeorder; @adfg2026bearfences], and in Sweden 4,500 V and 110 cm [@slu2026ras]. Materials cost about 0.54 USD/ft for five-strand high-tensile, 1.08 for woven wire and 0.84 for netting [@powerflex2026catalog]; installed predator fence in Montana ran 3.41 [@wla2024electricfencing]. Colorado producers without guardian dogs lost 2.1 to 5.9 times greater shares of their lambs [@andelt2000lgd]. Guardian pups listed in the US in late 2026 asked 100 to 1,200 USD, a median of about 525 across sellers; most were pet listings, and pups from proven working parents likely cost more [@puppyfinder2026lgd]; upkeep ran 725 to 1,391 USD a year in 2021 [@aspca2021petcosts].

**Light and watch.** Use fully shielded fixtures at 3000 K or warmer on motion sensors, about 160 USD each [@darksky2026principles; @darksky2025luminaires; @bulbs2026fixtures]. Street lighting cut nighttime outdoor crime by at least 36 percent in New York public housing [@chalfin2022lighting], but every trial we found was urban. Neighborhood watch goes with 16 to 26 percent less crime [@bennett2008watch]; ours observes and reports, and never confronts [@nnw2026watch].

**Neighbors.** Social ties predict who survives a disaster and who recovers [@aldrich2012resilience; @aldrich2015social; @semenza1996heat; @klinenberg2002heatwave]. So we join the volunteer fire brigade, sign mutual aid agreements and buy locally.

## Choices a planner must make

1. **Diet sets the land.** Peters et al.'s land per person is 0.35 acres for plant, dairy and eggs and 2.30 for more meat, at 2,153 kcal a day (`land_per_person_acres_*`); the model scales it to the village's heavy-work need, and the village page gives the acres for each size and diet. Peters already counts average losses, so add only the weather part of `loss_planting_margin_fraction`. Ruminants make sense on humid pasture that cannot grow crops.
2. **Building standard sets the woodlot.** Heat loss is 5.2 Wh per m2 per heating degree day for Passive House and 16.0 for a recent code-built house (`heat_wh_per_m2_hdd_passive`, `heat_wh_per_m2_hdd_code`) [@phi2023criteria; @eia2024recsmicro], so a Passive House burns about a third of the wood, for 2 to 7 percent more building cost (`insul_passivehouse_cost_premium`) [@rdh2016passivehouse]. The woodlot for each envelope and region is on the village page.
3. **Latitude sets the power system.** Above 60 degrees north, solar cannot carry December: plan hydro or wood heat plus a generator, and keep batteries indoors. On the South Island or in Tasmania, solar with a modest battery works all year.
4. **Who builds.** Stick frame costs 178 USD/ft2 contracted at the national base and 116 owner-built (`build_usd_per_ft2_stick_*`), and the Midwest's contract price, which the Missouri Ozarks use, is 1.09 times the base (`build_cost_region_factor_us_mo_ozarks`) [@census2026soccontract; @nahb2025costconstructing]. The cost per person for each builder, method and region is on the village page.
5. **How deep the pantry.** One BYU year list provides 2,374 kcal a day (`store_kcal_per_person_day_provided`) and costs 1,228 USD at sealed-can prices (`store_cost_usd_per_person_year`) [@byu2024storage; @church2026hscus], so a heavy-work year takes more than one list; the pantry each plan stocks is on the village page.
6. **Well or rain.** Where summers are dry, rain-only supply needs a large roof and four months of storage (`water_storage_days_rain_only`); a well with a hand pump cuts storage to a week (`water_storage_days_autonomy`).
7. **Grid or no grid.** Where the parcel can reach a cooperative's line, a grid-connected array that islands in an outage lets the battery shrink to the loads that must not fail. Missouri requires every retail electric supplier, cooperatives included, to offer net metering up to 100 kW, with credits that lapse after 12 months [@morev2026netmetering].
8. **How each home is heated and cooled.** In a Passive House a full-size wood stove overheats the rooms; a small heat pump per home cools in summer and heats in the mild months, while wood carries the dark months and outages from the common house and low-output stoves.

## Biggest uncertainties and gaps

- **Alternative construction costs** rest on builder marketing and single cases; stone and contracted cordwood are null.
- **Hand-scale yields** are California practitioner claims, and the intensive land minimum is unconfirmed in a cold climate.
- **Cold-climate food energy** for people in heated homes has no source; the high case borrows from arctic soldiers.
- **Livestock.** New Zealand's South Island feeding days, the lower bound on the hay season, are an assumption, and unfed northern pond yields are null.
- **Prices not found:** ferrocement and concrete tanks, a small diesel genset, a steel farm gate, the Specter DIY board (out of stock at its maker), title insurance for a rural purchase (and its other closing costs outside Uruguay), buried feeder cable outside Uruguay, a built slow sand filter (in Uruguay OSE buys filter sand of 0.40 to 0.70 mm effective size for its rapid filters, coarser than the 0.15 to 0.35 mm a slow sand bed needs, and no seller of the finer grade was found [@ose2026arenafiltrouy]), and clinic consumables beyond protective gear (in Uruguay, beyond the dressings WHO's emergency kit lists [@who2019iehk2017]).
- **Sized nowhere in the model:** low-output stoves for Passive House homes, which no opened source prices, and a grid-tied system that islands in an outage, which is a planner's choice (above). Outside the United States the rules for a shared drinking water supply, and everywhere the digging of the root cellar, are listed as unpriced.
- **Regional defaults.** Woodlot growth is regional only where a region has its own measure, the Missouri Ozarks so far; elsewhere it is the 0.5 cord design value. Firewood type stays softwood unless a planner chooses hardwood, which errs toward a larger woodlot where hardwood is the local fuel.
- **Dated road price.** Outside Uruguay the gravel road rests on a 2022 guide brought forward by a stone price index, not on a 2026 road quote. In Uruguay it rests on one public body's 2025 award for a farm colony's lanes, and the survey on a 2019 rural award brought forward by the consumer price index; site clearing and grading stay at the US price there.
- **Documents not opened:** LBNL Tracking the Sun, NEC 690.7, NFPA 1140, California Building Code Chapter 7A, IRC Appendix AS and the 2024 edition of FEMA P-320 were paywalled or blocked; the notes say where secondary sources stood in.
- **Loads.** Workshop and comms loads are assumptions, and no measured induction or shared-kitchen cooking figure turned up.
- **2026 price shocks.** A memory shortage has pushed GPU and small-computer prices far above launch, and bitcoin fell about 23 percent over November 2026 (27 percent from the month's high to its low) [@coingecko2026btc30d]. Re-read both before buying.
