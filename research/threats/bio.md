# Pandemics and biosecurity

*Research track: pandemics and biosecurity. Evidence as of 2026-11-30. Machine-readable entries are in
`data/threats/bio.json`, the health module's numbers are in `data/inputs/health.json`, and every source is
in `research/sources/threats-bio.json`.*

Of all the threats in the Asylon model, disease is the one where a small, well-run village has the most
real leverage. Viruses travel with people. A community that controls who arrives, and that can feed, heat
and doctor itself for months without anyone needing to leave, can step out of the path of most epidemics.
History has run this experiment many times, on Pacific islands, in a Colorado mountain town and on
Antarctic bases, and the results are clear enough to design around. The same history also shows the
limits: isolation delays exposure rather than abolishing it, it leaks at a measurable rate, and a few
biological threats are beyond anything distance can fix.

This file covers natural pandemics, H5N1, other zoonoses, engineered and lab-origin pandemics, mirror life,
antimicrobial resistance and diseases of crops and livestock. It then turns to practice: how long to be
able to isolate, how to quarantine arrivals, and what to build, buy and learn. The AI track covers how AI
changes the odds that someone builds a dangerous pathogen; this file covers the pandemics themselves.
Everything about engineered threats is kept at the level of risk, policy and defense.

## The short version

| Threat | Likelihood by 2051 | Horizon | Severity (1 to 5) | What a village can do | Does location matter? |
|---|---|---|---|---|---|
| Natural pandemic at COVID-19 scale or worse | 35 to 73% | near | 3 | largely defend | a lot |
| H5N1 becomes a human pandemic | no forecast we could open | near | 3 | largely defend | a lot |
| High-fatality zoonotic outbreaks (Nipah, MERS, Ebola, "pathogen X") | 90 to 100% (recurring) | near | 2 | largely defend | a lot |
| Engineered or lab-origin epidemic, 100,000+ deaths | 5 to 31% | near | 3 | largely defend | a lot |
| Engineered pandemic catastrophe (over 10% of humanity dies) | 0.3 to 1.7% | mid | 4 | soften | a lot |
| Mirror bacteria | no credible forecast | long | 5 | cannot touch | a little |
| Antimicrobial resistance | 95 to 100% (under way) | near | 3 | soften | a little |
| Crop and livestock pandemics | 95 to 100% (recurring) | near | 2 | largely defend | a little |

Three conclusions shape the plan.

1. **The most likely serious biological event is a natural pandemic, and it is the one a village can do
   most about.** The defense is the ability to close early and stay closed for months. That is a matter of
   stores, rules and rehearsal more than of land, though an island state with a capable government helps.
2. **The worst biological threats are human-made, and policy is moving in the right direction.** DNA
   synthesis screening became a federal purchasing requirement in the US in November 2026 and dangerous
   gain-of-function research lost federal funding. A village cannot change these odds. It can shorten its
   exposure and survive the disruption around it.
3. **The quiet threats are certain and are where daily practice counts.** Antimicrobial resistance and
   diseases of food are already here. Clean water, infection prevention, careful antibiotic use, seed and
   breed diversity, and farm biosecurity do most of the work.

### How to read the numbers

Likelihood is the probability that the event happens at least once by 2051. Annual rates are converted
with 1 - (1 - p)^25, and the arithmetic is in each entry's `note` in `data/threats/bio.json`. Severity runs
from 1 (local, brief) to 5 (existential). Defensibility runs from 0 (cannot touch) to 3 (can fully defend)
and measures harm to the village's own members.

## 1. Natural pandemics

**Mechanism.** A virus to which people have no immunity, most often an influenza or a coronavirus, jumps
from animals to people and spreads before it is recognised. It reaches a rural village through visitors,
returning members and deliveries, usually within weeks of international spread, along with full
hospitals, absent workers and shortages.

**The record since 1900.**

| Pandemic | Deaths worldwide | Deaths in the US |
|---|---|---|
| 1918 H1N1 | at least 50 million | about 675,000 |
| 1957 to 1958 H2N2 | 1.1 million | 116,000 |
| 1968 H3N2 | 1 million | about 100,000 |
| 2009 H1N1 (first year) | 151,700 to 575,400 | 12,469 |

Sources: CDC [@cdc2019flu1918; @cdc2019flu1957; @cdc2019flu1968; @cdc2019flu2009].

**Likelihood.** The best statistical estimate is Marani and colleagues' 2021 analysis of epidemics since
1600. An event of COVID-19's intensity has a mean recurrence of 59 years, about 1.7% a year; a 1918-scale
event now recurs about once in 400 years (95% CI 332 to 489), about 0.25% a year, after varying between
0.27% and 1.9% a year since 1600; and rising zoonotic emergence could make extreme epidemics up to three
times more likely each year in the coming decades [@marani2021epidemics]. The university's release rounds
the COVID-scale figure to "about 2%" a year [@duke2021epidemics]. Held constant, 1.7% a year gives 35% by
2051 and 2% gives 40%; tripled from the paper's 1.7%, 73%, an upper bound because the rise comes over
time. The UK National Risk Register 2025 independently rates a
reasonable worst case pandemic (half the population ill, case fatality 2.5%, up to 840,000 UK deaths) at 5 to 25% over five years
[@ukcabinet2025nrr], which is 23 to 76% over 25 years, and the 2026 register keeps that band for a
"disease X" pandemic [@ukcabinet2026nrrguide]. A 1918-scale event alone comes out at about 6% by 2051,
or about 17% if its yearly probability triples.

**Severity 3.** National-scale disruption and large excess deaths everywhere; a 1918-class event reaches
toward level 4.

**Warning signs.** Clusters of severe respiratory illness with person-to-person spread in WHO's Disease
Outbreak News; a WHO emergency declaration, including the new "pandemic emergency" level created by the
amended International Health Regulations that entered into force on 19 September 2025 [@who2025ihr];
exported cases without travel links; infected health workers.

**What a village can do.** It can largely defend its members, but only if it closes before the virus
arrives and stays closed through the worst waves. It can soften, not prevent, the exposure that follows
reopening, illness among members caught outside, and complications that would normally need a hospital. It
cannot touch the pandemic's course, the region's hospitals or the economic shock.

## 2. H5N1 as of November 2026

H5N1 clade 2.3.4.4b is the most closely watched pandemic candidate. The facts as of late November 2026:

- **Cattle.** 1,168 US dairy herds in 20 states were confirmed from March 2024 to 14 July 2026
  [@crs2026avianflu]. Spread resumed in the autumn: Washington's first herds on 8 October carried the
  cattle-adapted B3.13 genotype, consistent with movement of cattle from Idaho [@aphis2026washington], and
  Indiana and Oregon followed in November, which trade press counts as 22 states, with 51 herds confirmed in
  the 30 days to mid-November [@medicaldaily2026oregon]. USDA's dashboard could not be opened, so no
  official November total is given here.
- **Poultry.** Over 208 million US birds in 2,236 flocks have been affected since February 2022, as of
  17 July 2026 [@crs2026avianflu].
- **People in the US.** CDC counts 76 human cases since February 2024 (updated 27 November 2026)
  [@cdc2026h5situation]; ECDC counted 74 cases and 3 deaths as of 5 November [@ecdc2026avianflu]. The
  deaths: Louisiana in January 2025, the first US H5N1 death, after backyard flock exposure
  [@ecdc2025louisiana]; a Washington resident with H5N5 in November 2025, the first human H5N5 case
  reported anywhere [@who2025don590]; and a Yakima County dairy worker on 1 November 2026, the first death
  worldwide after exposure to infected dairy cattle [@who2026don629]. Oregon reported a mild dairy-linked
  case on 19 November [@oha2026h5case].
- **Worldwide.** 1,005 human H5N1 cases and 479 deaths (47.6%) in 25 countries from 2003 to 7 October 2026
  [@wpro2026avianflu]. That ratio counts confirmed cases, which skew toward severe illness, so it is not a
  forecast for a pandemic strain. Mexico recorded its first case, a fatal one in a child, in April 2025
  [@who2025don564].
- **Between people.** "No sustained human-to-human transmission has been identified" (WHO Western Pacific,
  29 October 2026) [@wpro2026avianflu], and none has been identified in the US [@who2026don629]. CDC scored
  two 2024 viruses in the moderate band of its risk tool (emergence 5.59 and 5.21, impact 5.91 and 6.00 out
  of 10) [@cdc2025irat], and wound down its emergency response in July 2025 [@farmpolicy2025cdc].

**Reading.** The virus is entrenched in birds and cattle and occasionally kills, but it has not learned to
spread between people. No probability could be opened: Metaculus refused automated access, and no
register quantifies H5N1 on its own, so the entry's likelihood is left empty and the risk sits inside the
natural pandemic range. For Asylon, H5N1 matters twice: as the pandemic candidate whose signals justify an
early alert, and as a farm disease that can reach the village's own birds now.

## 3. Novel zoonoses: Nipah, MERS, Ebola and "pathogen X"

These viruses kill a large share of those they infect but mostly spread through close contact and care of
the sick, so outbreaks stay regional.

- **Nipah:** case fatality 40 to 75%, incubation usually 3 to 14 days and rarely up to 45 [@who2026nipah].
  Kerala had 4 cases and 2 deaths in 2025; two nurses at one hospital in West Bengal were infected in
  January 2026 (all of more than 190 contacts tested negative); Bangladesh has recorded 348 cases and 250
  deaths since 2001 [@who2025don577; @who2025don582; @who2026don593; @who2026don594; @who2026don609].
- **MERS:** 2,635 cases and 964 deaths (37%) since 2012, 19 of them in 2025 [@who2025don591].
- **Bundibugyo Ebola, 2026:** declared a public health emergency of international concern on 17 May 2026,
  with no approved vaccine or treatment. By 17 November the DRC had 11,613 confirmed cases and 5,678 deaths
  (48.9%), with cases in five countries in all [@who2026ebolapheic; @who2026don630].
- **Other 2026 signals:** an Andes hantavirus cluster with limited person-to-person spread on a cruise ship
  (13 cases, 3 deaths) [@who2026don611], and a fatal pneumonia in a plague research worker in Irkutsk
  where WHO said laboratory exposure "cannot be fully excluded" [@who2026don620].
- **Framing:** WHO's 2024 framework prepares for an unknown "pathogen X" by studying 28 virus families and
  one core group of bacteria (1,652 pathogens) [@who2024pathogens], with R&D roadmaps published in April
  2026 [@who2026roadmaps]. The WHO Pandemic Agreement was adopted on 20 May 2025, but its
  pathogen-sharing annex is still under negotiation, aimed at May 2027 [@who2025pandemicagreement;
  @who2026pabs].

For a village far from these outbreaks the defenses are travel rules (21-day quarantine after exposure to
an Ebola-like agent, matching its 2 to 21 day incubation [@who2025ebola]), barrier nursing in the
quarantine house, and a weekly look at the outbreak news.

## 4. Engineered and lab-origin pandemics

**Mechanism.** A pathogen is released deliberately or escapes a laboratory. Engineering could combine
traits that rarely occur together in nature, and AI assistance and cheaper DNA synthesis lower some of the
barriers. In our judgment a release is more likely to start where people gather than in a farming valley,
so a rural village's exposure would usually come later, through the same routes as any epidemic.

**What forecasters say.**

| Source | Event | Estimate |
|---|---|---|
| Existential Risk Persuasion Tournament (2022, reported 2023) | engineered pathogen kills over 10% of humanity by 2100 | superforecasters 0.8%, biosecurity experts 3%, general x-risk experts 5% |
| Same | extinction (under 5,000 people) from engineered pathogens by 2100 | 0.01% and 1% |
| Same | natural pathogen kills over 10% by 2100 | 1% and 0.85% |
| Forecasting Research Institute, July 2025 | human-caused epidemic over 100,000 deaths, annual risk in 2028 | 0.3% baseline; 1.5% if AI matches top virologists on a troubleshooting test; 0.4% with AI safeguards plus mandatory synthesis screening |
| Forecasting Research Institute, February 2026 | same, after a randomised trial of AI wet-lab uplift | median fell from 0.3% to 0.2% |
| Toby Ord, *The Precipice* (2020) | existential catastrophe this century | engineered pandemics about 1 in 30; natural pandemics about 1 in 10,000 |
| UK National Risk Register 2025 | larger-scale chemical, biological, radiological or nuclear attack | 1 to 5% over two years, catastrophic impact |

Sources: [@karger2023xpt; @fri2025llmbio; @fri2026uplift; @ord2020precipice; @ukcabinet2025nrr].

At a constant hazard the tournament figures become 0.3 to 1.7% by 2051 for the catastrophe, and the
institute's annual figures become 5 to 31% for a 100,000-death human-caused epidemic. Two details matter.
The 2025 survey found that one AI model already matched top virologists on that benchmark
[@fri2025llmbio], which is the condition under which experts' median rose to 1.5% a year. Then a 2026
randomised trial found no statistically significant wet-lab uplift from AI, and forecasters revised down
[@fri2026uplift].

**Policy as of November 2026.** The direction is toward tighter controls.

- US Executive Order 14292 (5 May 2025) paused federally funded dangerous gain-of-function research and
  ordered the 2024 synthesis screening framework replaced [@whitehouse2025eo14292].
- A July 2026 policy bars federal support for that research; it notes that statutory action is still
  needed to stop privately funded work [@aspr2026dgof].
- The November 2026 national policy (NSTM-6) requires recipients of federal life-science funding to buy
  synthetic DNA and benchtop synthesizers only from certified suppliers, phased in over roughly 250 and 340
  days, for orders of 50 nucleotides or more [@whitehouse2026nstm6].
- The UK's 2024 guidance sets voluntary baseline expectations [@dsit2024screening]; the industry consortium's protocol added
  regular validation and AI-designed constructs in June 2026 [@igsc2026protocol]; two US bills (S. 3741 and
  H.R. 3029, which passed the House in July 2026) are pending [@congress2026s3741; @congress2026hr3029].
- Gaps remain. A 2025 study showed AI-redesigned proteins of concern evading commercial screening until
  patches were deployed [@wittmann2025screening], and a November 2026 survey found 280 benchtop synthesis
  devices from manufacturers in 11 countries, half of the active manufacturers in China
  [@ibbis2026benchtop].

**AI uplift, at the policy level.** A 2024 RAND red-team study found no significant difference in attack
plans made with or without AI [@rand2024biored]. Since then the evidence has shifted: OpenAI's o3 scored
43.8% on a virology troubleshooting test where expert virologists averaged 22.1% in their own specialties
[@gotting2025vct]; Anthropic and OpenAI both deployed 2025 models under heightened biological safeguards
as a precaution [@anthropic2025asl3; @openai2025agentcard]; and the UK AI Security Institute reports models
up to 90% better than human experts at troubleshooting wet-lab work [@aisi2026trends]. The 2026
International AI Safety Report stresses "substantial uncertainty" about real-world risk "given practical
barriers to producing weapons" [@iasr2026summary], and the US National Academies found in 2025 that no AI
tool can yet design a novel virus and that physical production remains a significant barrier
[@nasem2025aibio]. The fair summary: the knowledge barrier is eroding, the physical barriers remain, and the
screening net is tightening but has holes outside federal funding and outside the US.

**What a village can do.** For a mass-casualty epidemic, largely defend, with the natural pandemic
defenses triggered earlier and a longer quarantine until the agent is understood. For a catastrophe that
kills over a tenth of humanity, only soften: the village can keep its members uninfected while it stays
closed, but it cannot touch the collapse of hospitals, supply and government around it, and an agent with
a long silent period could arrive before anyone knows it exists.

## 5. Mirror life

In December 2024, 38 scientists warned in *Science* that bacteria built from mirror-image molecules could
evade immune defenses and predators and "should not be created" unless compelling evidence shows they would
not pose extraordinary dangers [@adamala2024mirror]. Their 299-page technical report explains why. Immune
recognition and predation depend on molecular handedness; it is "plausible, even likely" that robust mirror
bacteria could spread through the environment unchecked; most antibiotics would fail; and if one were
released "there does not appear to be any realistic prospect" of averting irreversible, widespread harm. It
judged mirror bacteria might be possible in 15 to 30 years, sooner with a concerted effort
[@adamala2024mirrorreport].

This is the clearest case of a threat no village can touch, and also one of the most hopeful stories in
biosecurity: scientists stopping before the thing exists. Since the warning, a Paris conference drew 335
participants from 31 countries in June 2025 [@mbdf2025paris]; meetings followed in Manchester and at the US
National Academies in September 2025 and in Singapore in September 2026 [@mbdf2026events]; the UK
Government Office for Science described mirror organisms as at least decades away [@goscience2025mirror];
funders such as Renaissance Philanthropy have said they will not fund work toward creating mirror
organisms [@renaissance2025mirror]; and WHO published questions and answers on mirror life in September
2026 [@who2026mirror]. No probability exists. The village's only contribution is to add its voice to a binding prohibition.

## 6. Antimicrobial resistance

The most rigorous estimate is the GRAM study in *The Lancet* (2024): 1.14 million deaths attributable to
bacterial resistance and 4.71 million associated with it in 2021, rising to 1.91 million and 8.22 million in
2050, with 39.1 million attributable deaths cumulatively from 2025 to 2050 [@naghavi2024gram]. Deaths in
children under five more than halved from 1990 to 2021 while deaths in people over 70 rose by more than 80%
[@wellcome2024gram]. The often-quoted 10 million deaths a year by 2050 came from a 2014 scenario that
assumed very high resistance [@oneill2016amr] and has been criticised as "of questionable utility"
[@dekraker2016amr]. The UN's 2024 political declaration targets a 10% cut by 2030 in deaths associated with
resistance, from the 2019 estimate of 4.95 million [@who2024unga; @murray2022amr].

WHO's 2025 surveillance report found one in six laboratory-confirmed bacterial infections resistant in
2023, one in three in South-East Asia and the Eastern Mediterranean, with resistance rising in over 40% of
monitored drug and bug combinations from 2018 to 2023 [@who2025glass]. The antibacterial pipeline shrank
from 97 agents in 2023 to 90 in 2025, only 15 of them innovative [@who2025pipeline]. In the US, CDC now
estimates 9.7 million resistant infections and 50,800 deaths a year [@cdc2026arthreats].

For a remote village the risk is personal: an infected wound, a kidney infection, pneumonia or infection
after childbirth that the clinic's antibiotics cannot clear. In the US, nearly half of infections after
surgery were already resistant to the standard preventive antibiotics in a 2015 analysis
[@pj2015teillant]. The most hopeful number in the GRAM study is also the most useful: better care of
infections could avert 92.0 million deaths from all causes from 2025 to 2050, while a pipeline of new drugs
against Gram-negative bacteria could avert 11.1 million resistance deaths [@naghavi2024gram]. Prevention and good basic care beat waiting for new antibiotics. The village defends
with clean water, sanitation, hand hygiene, vaccination, good wound care and a trained midwife; it holds a
small stock of WHO "Access" antibiotics used only on a prescriber's guidance [@who2025eml]; and it keeps a
link to a regional hospital laboratory for cultures. It cannot touch global trends.

## 7. Crop and livestock pandemics

Diseases of crops and animals are certain to keep striking somewhere, and uniformity is what makes them
dangerous.

- **Wheat.** In 2009 an estimated 90% of the world's wheat varieties lacked resistance to the Ug99 stem
  rust [@bgri2009ug99], which reached Nepal in 2024 [@cgiar2024ug99]. A yellow rust strain that defeats the
  Yr15 resistance gene had spread to 13 European countries by July 2026 [@grrc2026yr15]. Wheat blast jumped
  continents to Bangladesh in 2016 and Zambia in 2018 [@eppo2020wheatblast].
- **Pigs.** African swine fever cut China's pig herd by 27.5% year on year by the end of 2019 in official
  statistics, and by more than 40% in October 2019 in USDA's reading [@pigsite2020china; @usdaers2020asf].
  Since 2022 it has been reported in 76 countries [@woah2026asf]. In Europe in 2025, 91% of Romania's
  domestic outbreaks were on holdings of fewer than 100 pigs [@defra2026asf]: small farms are not safe
  farms.
- **Poultry.** Avian influenza drove US retail eggs to a peak of $6.23 a dozen in March 2025; they were
  $2.32 in October 2026 [@bls2026eggs].
- **Cattle.** New World screwworm was confirmed in Texas on 3 June 2026 and has since been found on 113
  premises in 30 Texas counties [@tahc2026nws] and in Arizona [@aphis2026nwsaz]. Foot-and-mouth disease
  struck Germany, Hungary and Slovakia in 2025 and Cyprus and Greece in 2026 [@ec2025fmd].
- **History.** The Irish famine (1845 to 1852) killed 775,000 to 1.5 million people [@wikipedia2026famine];
  in 1970 a leaf blight destroyed about 15% of the Corn Belt's crop because about 90% of US maize shared one
  susceptible trait [@wikipedia2026sclb].

The village defends through diversity (several crops, varieties and species), saved seed held in two
places, a year of stored staples, and farm biosecurity: at least 30 days of quarantine for new or returning
birds and pigs [@umn2025poultry; @umn2018swine], and keeping poultry from wild birds and untreated surface
water [@aphis2015wildbird].

## 8. Where location matters

| Site criterion | Why it matters for biological threats |
|---|---|
| `island`, `isolation` | The clearest historical protection. Island jurisdictions with strict, early border control kept out both the 1918 influenza and COVID-19 for months or years. |
| `political_stability`, `rule_of_law` | A national government that can close a border early and run quarantine well was worth more than distance (American Samoa 1918, New Zealand 2020). |
| `city_distance`, `corridor_distance` | Fewer contacts, travellers and delivery routes; more warning time; further from where a deliberate release would likely start. |
| `growing`, `water` | Land and water that can feed the village make a long closure possible, and buffer food price shocks. |
| `resupply` | A trade-off: the village needs a town for supplies in normal times, but every trip is a crossing during a pandemic. |
| `healthcare` | A hospital with surgery, an obstetric unit and a microbiology laboratory within reach matters for the cases that do get through, and for resistant infections. |

One gap in the schema: distance from intensive poultry, pig and dairy operations and from wetlands used by
migrating waterfowl affects the farm's disease risk, and no criterion measures it yet.

## 9. Lessons from places that stayed infection-free

**1918.** American Samoa imposed a strict maritime quarantine from 23 November 1918 and recorded no
influenza deaths; neighbouring Western Samoa lost 19 to 22% of its population after an infected ship was
allowed to land [@mcleod2008samoa], about 8,500 people within two months [@rnz2018samoa]. Tasmania's
quarantine kept the virus out until August 1919, and its death rate of 0.81 per 1,000 was among the lowest
recorded anywhere. Partial quarantine, which released passengers without symptoms, failed in Fiji and
Tahiti [@mcleod2008samoa]. In the US, Gunnison, Colorado (sequestered from 31 October 1918 to 20 January
1919) and Yerba Buena Island escaped for 4 and 2 months, but the authors call such communities "the
exception rather than the rule" [@markel2006sequestration]. In Alaska, lifting quarantine early brought
deaths to Cape Nome [@khakurel2025alaska]; at Brevig Mission, 72 of 80 residents died in November 1918
[@nlm2026brevig]. Influenza did reach American Samoa later: McLeod and colleagues date its arrival to 1920 with
no recorded deaths [@mcleod2008samoa], while Shanks and Brundage describe a 1926 epidemic that killed
about 1 in 1,000, and some very isolated islands suffered deadly epidemics decades on [@shanks2013pacific].

**COVID-19.** Several Pacific nations stayed free of community transmission for two years or more: Kiribati
until January 2022 [@rnz2022kiribati], Tonga until February 2022, when two wharf workers tested positive
during the deliveries of aid after the volcanic eruption [@rnz2022tonga], the Cook Islands until a
traveller who had tested negative before boarding arrived in February 2022 [@rnz2022cook], Samoa until
March 2022 [@rnz2022samoa], Nauru until June 2022 [@rnz2022nauru], and Tokelau, the last, until May 2023
[@rnz2023tokelau]. Tristan da Cunha stopped cruise passengers landing on 9 March 2020 and reported no case
on the island through March 2023 [@tristan2023covid]; Pitcairn had no hospitalisation or death
[@griffiths2024pitcairn]. Antarctica's first outbreak came in December 2020, when at least 36 people at Chile's
O'Higgins base were infected [@aljazeera2020antarctica]. A year later, at Belgium's Princess Elisabeth station, a case
appeared in someone who had arrived seven days earlier, and two-thirds of the 25 people present were
infected even though all had two vaccine doses [@rtbf2021princess]. New Zealand closed its border on 19
March 2020 [@nzherald2020border] and required 14 days of managed isolation from 9 April [@rnz2020miq].
Australian and New Zealand quarantine leaked about 5 times per 100,000 travellers, or 6.1 times per 1,000
infected travellers [@grout2021quarantine]. New Zealand still ended 2022 with one of the lowest cumulative
excess mortality rates of any country [@nzrc2024covid].

**Seven lessons.**

1. **Early, strict and complete beats late and partial.** Every success closed before the virus arrived.
2. **Every crossing is a risk.** Even professional quarantine leaked at a measurable rate per traveller.
   Fewer crossings is the first defense; screening is the second.
3. **Tests miss infections at the margin.** The Cook Islands case tested negative before boarding; the
   Belgian case surfaced a week after arrival.
4. **Deliveries are a door.** Tonga's first community cases were port workers, found during the aid
   deliveries, although donors followed strict protocols and the route is unproven. Resupply must be
   contactless.
5. **Relaxing early kills.** Cape Nome in 1918; CDC found that stopping measures while the virus still
   circulated was followed by renewed deaths [@cdc2007mitigation].
6. **Small and close is not safe once infection is inside.** Brevig Mission and the Belgian station show
   how fast a virus moves through a small community, which is why the quarantine house and clean indoor
   air matter.
7. **Isolation buys time, not immunity.** The goal is to reach a vaccine, better treatment or a passing
   wave, and then reopen on purpose.

## 10. Village biosecurity in practice

### 10.1 How long to be able to isolate

Official household guidance is short: 72 hours in Finland [@spek2026], about a week in Switzerland
[@bwl2026notvorrat], and "several days or weeks" in the US [@readygov2026pandemic]. Pandemic planning is
longer: a wave lasts about 6 to 8 weeks in a given community and measures should be planned for 12
[@cdc2007mitigation]; UK planning assumed 15-week waves and 3 to 5 months of initial activity
[@dh2011pandemic]; and a vaccine may take up to 6 months [@qualls2017mitigation]. The COVID-19 emergency
lasted from 30 January 2020 to 5 May 2023 [@who2020pheic; @who2023pheic]. Antarctic crews show what is
possible: the South Pole station is resupplied only from November to mid-February, with up to 42 people in
winter [@nsf2026southpole].

Asylon's design target (`isolation_capability_months` in `data/inputs/health.json`) is 12 months: one
wave, then the time to a vaccine, then a margin for a vaccine that comes later, as COVID-19's first US
authorization came more than ten months after the emergency was declared [@fda2020eua], or for an
engineered or prolonged event. Every plan is stocked for it from the first residents. "Isolated" means no unquarantined in-person contact. The village still talks to the world
and still receives contactless deliveries.

### 10.2 Entry quarantine protocol

**Evidence.** COVID-19's original strains had a median incubation of 5.1 days, with 97.5% of symptomatic
cases appearing within 11.5 days and about 1% after 14 [@lauer2020incubation]; Omicron's was 3.4 days
[@wu2022incubation]. Influenza takes 1 to 4 days [@cdc2024flu]; measles 7 to 21 days to rash
[@cdc2024measles]; Ebola 2 to 21 days [@who2025ebola]; Nipah usually 3 to 14 days and rarely up to 45
[@who2026nipah]. A test on exit can halve a 14-day quarantine, while a test on entry shortens it by at most
a day [@wells2021quarantine], and a shorter quarantine ending in a test performs almost as well as 10 days
[@ashcroft2021quarantine]. Quarantine began in Dubrovnik in 1377, Venice later held suspect ships for 40
days, and nobody knows why 40 was chosen [@tognotti2013quarantine].

**Protocol.**

| Level | Trigger | What changes |
|---|---|---|
| 0, open | Normal times | Visitors welcome; anyone sick postpones. |
| 1, watch | A new pathogen with person-to-person spread anywhere | Check stores and fit-tests; stop travel to affected regions; read outbreak news daily. |
| 2, guarded | A WHO emergency or pandemic emergency for a respiratory or unknown pathogen, or cases in the country | All arrivals quarantine in the quarantine house; respirators on any trip out; daily symptom log. |
| 3, closed | Spread in the region, or signs of an engineered agent | No arrivals except through quarantine; contactless resupply; trips out for emergencies only, with quarantine on return. |

Duration: 14 days for a respiratory virus with COVID-19 or influenza-like incubation, with a test on day 1
and a test before release; 7 days is acceptable only with a negative test at exit when the agent and tests
are well understood; 21 days for Ebola-like, measles-like or unknown agents until the incubation period is
known. Arrivals quarantine as a cohort, and a case in the cohort restarts everyone's clock. Members decide
the levels in advance, in writing, so that closing early is a rule rather than an argument.

### 10.3 Respiratory protection

| Respirator | OSHA assigned protection factor | Price (November 2026) |
|---|---|---|
| N95 filtering facepiece | 10 | $1.40 each (3M 8210, carton of 20) [@uline2026n95] |
| Elastomeric half mask with P100 filters | 10 | $43 (3M 6503QL) [@uline2026ehmr]; $36.36 for a GVS Elipse P100 [@safetycompany2026gvs]; filters $15 a pair [@uline2026p100] |
| Full facepiece elastomeric | 50 | $285 (3M 6800) [@uline2026fullface] |
| Loose-fitting PAPR (hood) | 25 | $2,315 kit (3M Versaflo TR-300N+); battery $575; filter $80 [@uline2026papr] |

Protection factors are from OSHA's respiratory protection standard [@osha1910134]. The National Academies
found reusable elastomeric respirators viable for routine and surge use and cheaper to stockpile
[@nasem2019ehmr]; NIOSH and CDC describe them as a good alternative when N95s are short
[@niosh2024selection; @cdc2026ehmr]; they can be disinfected by wiping [@casanova2024ehmr]; and their P100
filters can be reused until they are damaged, soiled or harder to breathe through [@niosh1997pseries].

The plan: one fit-tested elastomeric half mask per member with spare filters, a supply of N95s for visitors
and errands, a full facepiece for each trained responder, and at least two powered respirators for the
clinician and the quarantine carer (hoods need no fit test and work with beards). Gloves, face shields,
gowns and taped-seam coveralls round out the stock [@uline2026gloves; @uline2026faceshield;
@uline2026gown; @uline2026tyvek800]. Quantities and prices are in `data/inputs/health.json`; the model
computes the per-member cost.

### 10.4 Ventilation and HEPA filtration

CDC's goal is 5 or more air changes per hour of clean air in occupied rooms [@cdc2025cleanair;
@niosh2026aim5]. A Coway Airmega Mighty2 (about 260 cfm) covers about 390 sq ft at 5 air changes for
$269.99 plus a $69.99 filter each year [@housefresh2026mighty2]; a Levoit Core 300 covers 219 sq ft for
$99.99 [@housefresh2026core300]. EPA measured a box fan with four MERV 13 filters (a Corsi-Rosenthal box) at
a clean air delivery rate of 401, nearly four times a single filter on a fan, but found such cleaners almost
useless once the filters are dirty [@epa2026diy]. The quarantine house's sick room and the clinic's
isolation room follow CDC's isolation room specification: at least 12 air changes per hour, air flowing
inward and exhausted outdoors [@cdc2024aiir]. Australia's Antarctic program adopted a portable
negative-pressure chamber for the same reason [@aad2020chamber]. Shared buildings should be designed with
mechanical ventilation from the start.

### 10.5 Far-UVC (222 nm)

**Evidence.** Light at 222 nm inactivated 99.9% of two airborne human coronaviruses at very low doses in
the laboratory [@buonanno2020faruvc]. In a room-sized chamber it cut the steady-state pathogen load by 98.4%,
equivalent to 184 extra air changes per hour [@eadie2022faruvc]. Whether it reduces illness in people is
not yet shown: a cluster-randomised trial in long-term care homes enrolled 550 and was listed as completed
in May 2025, with no results posted when we checked [@nix2024privii].

**Safety.** The 2022 ACGIH exposure limits at 222 nm are about 161 mJ/cm² for the eye and 479 for the
skin per 8 hours; the ICNIRP limit is still 23 [@welch2022faruvc; @aerolamp2026science]. Volunteers showed no
skin redness at the doses tested [@fukui2020faruvc; @eadie2021faruvc], mice exposed for 66 weeks showed no
increase in skin cancer [@welch2022faruvc], and doctors working under 222 nm lamps showed no eye harm over
36 months, though at doses below the older, lower limit [@sugihara2023eye; @sugihara2024eye]. A 2023
review supports use within existing guidelines [@gorlitz2023faruvc]. The lamps make ozone: one study
measured about 6.5 ppb added in an office and recommends lower intensity and good ventilation
[@peng2023ozone].

**Products.** Aerolamp costs $500 and covers about 250 sq ft, with a life of at least 10,000 hours; it is
not yet UL certified [@aerolamp2026faq]. Far UV Technologies' Krypton MVP costs $599 [@faruv2026store].
Ushio's Care222 modules are rated 10,000 hours to 70% output [@ushio2026care222].

**Status.** Promising and physically proven against airborne microbes, safe within current limits on the
evidence so far, not yet proven to prevent illness. Asylon uses it as a layer in the common hall, clinic and
quarantine house, never instead of ventilation.

### 10.6 Surveillance

At village scale, symptoms and tests beat wastewater. Building-level wastewater sampling works (a
University of Arizona dormitory of 311 residents found three infected students, two without symptoms
[@betancourt2021dorm]), but small flows put concentrations near the detection limit [@ahmed2020aircraft],
upstream sampling is more variable and costly [@cdc2024nwss], and commercial wastewater panels are priced
by quote [@gtmolecular2026]. Asylon's surveillance is therefore: a daily symptom and temperature log at
Level 2 and above; a pulse oximeter in every household; combined COVID-19 and influenza home tests (FDA
lists eight authorized, two of them molecular [@fda2026hometests]); and a weekly reading of WHO Disease
Outbreak News, CDC's H5 wastewater table [@cdc2026h5wastewater] and ProMED [@promed2026].

### 10.7 The quarantine house

A separate small building, downwind of the village, with its own bathroom, an exhaust fan that keeps air
flowing inward, HEPA filtration and a far-UVC fixture, a porch for contactless deliveries and a window for
conversation. A four-season 12 by 20 ft kit costs $24,742 before foundation, plumbing and wiring
[@jcs2026kit]; finished, we estimate $35,000 to $75,000 from 2022 and 2023 cost guides
[@bobvila2023cabin; @fixr2022cabin]. One unit per 30 members. In normal times it is the guest cabin, which
keeps it maintained.

### 10.8 Clinic scope

Australia's Antarctic stations are the model: a doctor supported by expeditioners trained as lay surgical
assistants, a small operating theatre, dental facility, pharmacy and laboratory, and a 24-hour telemedicine
link [@aad2026handbook]. Station doctors take 8 days of emergency dentistry training [@aad2021appendix].

Asylon's clinic handles first response and trauma stabilisation, infections, oxygen therapy, normal births
with a trained midwife, minor procedures (suturing, abscess drainage), dental extractions, chronic disease
follow-up by telemedicine, and care of the isolated sick. It does not do general anaesthesia, intensive care
or imaging beyond ultrasound; those mean transfer. Equipment at November 2026 prices: an AED from $1,589
[@aedbrands2026], a Butterfly iQ3 handheld ultrasound at $3,999 [@butterfly2026], a 5 L/min oxygen
concentrator at $999 (prescription required) [@ocs2026concentrator], a 16-litre autoclave at $3,788
[@mdd2026autoclave], and a vital-signs monitor at $999 to $3,999 [@mdd2026vitals].

Medicines follow the WHO Model List of Essential Medicines 2025 and its Access, Watch and Reserve grouping
of antibiotics [@who2025eml], scaled using the quantities in WHO's emergency health kit, whose basic module
serves about 1,000 people for 3 months [@who2017iehk], and CDC's expedition kit categories
[@cdc2025yellowbook]. Each member holds 12 months of regular medicines, as Antarctic expeditioners do
[@aad2026handbook], obtained through their own prescribers. Storage matters: properly stored, 88% of
the stockpile lots tested in the US Shelf Life Extension Program remained usable at least a year past
expiry [@lyon2006slep], but that program covers federal stockpiles only, and FDA advises against using
expired medicines [@fda2026slep; @fda2024expired]. Oseltamivir is on WHO's complementary list only, for
critically ill hospitalised patients [@who2025eml], so it is not a household stockpile item.

### 10.9 Training

| Course | Length | Cost (November 2026) | Renewal |
|---|---|---|---|
| Stop the Bleed | up to 90 minutes | typically free [@acs2026stopthebleed] | |
| CPR / Basic Life Support | online part plus hands-on session | $38 online part [@aha2026bls] | 2 years |
| Wilderness First Aid | 16 hours | $260 to $420 [@nols2026wfa] | 2 years |
| Wilderness First Responder | 72 to 80 hours | $745 to $1,350 [@nols2026wfr; @solo2026wfr; @cornell2026wfr] | 2 to 3 years [@cotr2026wfr] |
| EMT | 150 to 180 hours | $2,595 to $9,454 [@deltech2026emt; @lcc2026emt; @oha2026emt; @wdh2026emt] | 2 years, 40 credits [@nremt2026recert] |
| Wilderness EMT | 200 hours | $4,995 to $5,200 [@nols2026wemt] | |
| Advanced Wilderness Life Support (clinicians) | 4 days | $1,500 to $1,899 [@emedevents2026awls] | |
| Birth doula | 16 to 24 hour workshop plus 3 births | $1,000 to $1,300 [@dona2026doula] | 3 years |
| Newborn resuscitation (Helping Babies Breathe) | 1 day | materials free [@aap2026hbb; @inmed2026enc] | |
| Certified Professional Midwife | about 4 years | $32,640 tuition plus $1,365 exam [@mcu2026tuition; @narm2026cpm] | 3 years |
| Expedition medicine including dentistry | 4 days | GBP 1,049 [@wem2026expedition] | |
| *Where There Is No Dentist* | self-study | free online [@hesperian2026dentist] | |

Staffing targets: every adult holds Stop the Bleed and CPR; one Wilderness First Responder per 10 members,
so one is always at home; one EMT or Wilderness EMT per 30; two members with emergency dentistry training;
at Phase 3 a trained midwife backed by two doula and newborn-resuscitation trained assistants; and a
standing telemedicine arrangement with a licensed physician for prescriptions and advice.

## 11. What this means for the plan

- **Phase 0 (one household, this month):** an elastomeric respirator and spare filters for each adult, a box
  of N95s, a HEPA purifier or a box-fan filter, food and regular medicines for two weeks to start and three
  months as the goal, Stop the Bleed and CPR, and a written rule for when the household closes its door.
- **Phase 1 (founding circle):** two or more Wilderness First Responders, a shared outbreak watch list,
  the alert levels agreed in writing, and a rehearsal of entry quarantine.
- **Phase 2 (build):** the quarantine house first, then the clinic room; ventilation designed into shared
  buildings; far-UVC in the common hall; twelve months of stores, the isolation target (section 10.1);
  an EMT; farm biosecurity from day one.
- **Phase 3 (village of 30 to 100):** twelve months of stores for every member, a midwife, dental
  training, powered respirators, and a telemedicine agreement.

## Gaps we could not close

- **Metaculus forecasts** for pandemics, H5N1 and engineered events could not be opened (automated access
  refused on 2026-11-30), so no community forecast is cited.
- **Official November 2026 USDA totals** for infected herds and flocks could not be opened; figures here are
  from the Congressional Research Service (July 2026) and trade press.
- **ASHRAE Standard 241** per-person clean airflow tables could not be opened; the CDC 5 air changes goal is
  used instead.
- **Prices not found:** combined COVID-19 and influenza home tests, consumer pulse oximeters, a complete
  dental extraction kit, the WHO emergency health kit, and any priced basket of stockpile medicines. These
  are null or labelled estimates in `data/inputs/health.json`.
- **Far-UVC outcome trial:** no results posted for the long-term care trial.
- **Mirror life and H5N1** have no probability anyone has published that we could open.
- **Iceland's 1918 northern blockade**, often cited as a success, could not be verified from a source we
  opened, so it is not used.
