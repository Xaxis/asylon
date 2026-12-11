# Legal structure in Uruguay and New Zealand

Research track: legal. Current as of 2026-11-30. Written when both were backups; since 2026-12-01
Uruguay's Lavalleja hills are the first choice, New Zealand's West Coast a backup and the Missouri
Ozarks the fallback ([primary review](sites/primary-review.md)). Where the body below says "either
backup country", read Uruguay and New Zealand. Sections 2.12 and 3.11, on how the village may
choose its members in each country, were added on 2026-12-01.

This is research, not legal advice. It does for two regions outside the United States, Uruguay's
Lavalleja sierras (`uy-sierras`: Minas, Solís de Mataojo, Villa Serrana) and New Zealand's West Coast
(`nz-west-coast`: the Grey valley), what `research/legal-governance.md` does for a US site: it maps the vehicles that
can hold land for 10 to 100 people and govern by consent, shows how planning law limits what can be
built, and says where a local lawyer has to decide. Laws are as found in 2026-11; every source is
dated in `research/sources/legal-backups.json`. Costs are in `data/inputs/legal-intl.json`, in local
currency; the model converts the co-operative's formation and yearly upkeep to US dollars for each
backup region, and lists lawyers' fees as unpriced until a quote is found.

The Northern Tablelands of New South Wales (`au-nsw-new-england`) was the second backup until the
re-check of 2026-11-30, when Australia's narrower residence routes put the West Coast ahead under
the site rule. Its section (section 4) is kept, with the corrected reading of the rural land sharing
schedule, as the fallback if New Zealand closes.

## At a glance

**Uruguay: an agrarian co-operative that owns and farms the land, with a housing co-operative of
users for the cluster once the land is recategorised.**

1. **A cooperativa agraria** under Ley 18.407 holds the land. Co-operatives may not discriminate by
   nationality, give one vote per member and keep their reserves out of members' hands for good
   [@impo2008ley18407uy]. The law expressly lets an agrarian co-operative buy and lease land for
   common use [@impo2008ley18407uy], and it pays no IRAE (corporate income tax)
   [@impo2008ley18407uy]. Ley 18.092 names agrarian co-operatives among the permitted owners of
   rural land, but by the decree-law Ley 18.407 repealed, so a notary must confirm that one formed
   under the 2008 law counts [@impo2007ley18092uy] [@impo2008ley18407uy].
2. **Housing in two stages.** On rural land the law allows the producer's house and staff housing,
   and Lavalleja exempts them from authorisation only up to 250 m2 in total
   [@impo2008ley18308uy] [@lavalleja2019directricesdec3571]. A real cluster needs part of the land
   recategorised as suburban through a Programa de Actuación Integrada, with 5 percent of the new
   buildability going to the Intendencia [@impo2008ley18308uy]. Since Ley 20.212, a programme on
   rural land without the attribute of potentially transformable must be declared of departmental
   interest and go through every procedure of the law (art. 21-BIS), and a new urbanisation cedes at
   least 10 percent of the sector, or 8 if the department allows, and builds its own roads and
   urban services or guarantees them (art. 38); whether art. 38 reaches a cluster on one title is
   open [@impo2008ley18308uy].
3. **A cooperativa de vivienda de usuarios** (at least 10 members, and a couple who head a
   household hold one shared title, so if that title counts once, ten households) then builds and
   holds the homes;
   each household gets a notarised right of use with no end date, must live there and cannot rent it
   out [@impo2008ley18407uy]. That is the closest statutory match in either backup country to the
   right to live, not invest, that `legal-governance.md` builds on.

**New Zealand: a co-operative company that owns one rural holding, bought once most members live
there.**

1. **A co-operative company** under the Co-operative Companies Act: an ordinary company whose
   constitution makes supplying its members its principal activity, with at least 60 percent of
   the votes held by members who use it, incorporated for NZ$136.55 [@nzleg1996cca]
   [@nzco2026fees]. One vote per household has to be written into its constitution.
2. **Homes by licence, not title.** A unit plan, a cross lease, a company lease or a lease of part
   of the land for more than 35 years is a subdivision [@nzleg1991rma], so households hold licences
   that depend on their co-operative shares, which also keeps them outside the tenancy Act
   [@nzleg1986rta].
3. **Settle first, then buy.** Non-urban land of 5 ha or more is sensitive land, and a company more
   than 25 percent owned or controlled by overseas persons needs consent to buy it
   [@linz2026sensitivelandnz] [@linz2026whoneedsconsent]. Members who have held residence and lived
   in New Zealand for a year are not overseas persons [@linz2026ordinarilyresident].
4. **Planning allows a household cluster as of right and a village only by consent.** One home per
   4 ha plus up to 3 minor units per 10 ha beside the main house are permitted; more is a
   discretionary consent, and the plan already holds a precinct for the Gloriavale community
   [@ttpp2025ruralzonesdecision].

**New South Wales, the former backup,** would use a non-distributing co-operative on one lot of 10 ha
or more under Schedule 5 of the Primary Production SEPP, which still applies in Tenterfield and
Inverell shires but not in the four core shires [@nswlegis2025sepppp] [@nswlegis2026seppcurrent].

**Biggest open risks.** Uruguay: planning. Rural land is barred from residential subdivision, and
recategorising part of it needs a departmental plan the owner cannot demand [@impo2008ley18308uy].
Behind it, a political risk: the governing party proposed in 2020 to limit rural land to foreigners
with citizenship or long residence [@lamanana2020extranjerizacionuy].
New Zealand: residence, which is open only to households that qualify on their own
[@inz2026skilledmigrant]; then a discretionary consent for more than a household cluster, under a
rural zone still under appeal [@ttpp2025ruralzonesdecision] [@ttpp2026consentorders]; and the
retirement village Act if retired members come to predominate [@nzleg2003rva]. New South Wales, if
it returns: planning and residency together, and from 8 April 2027 the question of whether the
2-of-3 escrow is a licensed digital asset platform [@cth2026dafaact].

**The Bitcoin designs survive in all three countries** as evidence and as custody inside ordinary
entities. Signed agreements are valid electronic signatures between parties who accept them
[@impo2009ley18600uy] [@nzleg2017ccla] [@nswlegis2021eta2000], but land and the founding acts still
go through a notary (Uruguay), the land and company registers (New Zealand) or electronic
conveyancing by a professional (NSW) [@impo2008ley18407uy] [@nswlrs2026lodge].

## 1. What the structure has to do

The same five jobs as the US design in `legal-governance.md`, each tested against local law:

1. Hold rural land for a group that will change over decades, so that no one member, creditor or
   buyer can break it up.
2. Govern by consent: one member one vote, with entry, exit and expulsion rules a court will apply.
3. Give each household a secure right to live in its home without turning membership into an
   investment product.
4. Admit members of mixed nationality, some of them not resident yet.
5. Carry the Bitcoin agreements in `research/bitcoin-contracts.md` (the 2-of-3 escrow with a refund
   path, the 3-of-5 treasury, BIP-322 signed agreements and the OpenTimestamps register) without
   making the village a regulated financial business.

## 2. Uruguay

### 2.1 Cooperativa agraria (Ley 18.407, arts. 108 to 116)

A co-operative whose object is agrarian production, processing and sale, done in common or by its
members individually [@impo2008ley18407uy].

- **Members:** adult natural persons and legal persons may be members in general (art. 18), but in
  an agrarian co-operative each member must carry out the agrarian activity the statutes require
  (art. 110) [@impo2008ley18407uy]. Statutes can define that activity; whether a member's share of
  common farm work satisfies it is a question for the notary. Co-operatives may not discriminate by
  nationality (art. 8) [@impo2008ley18407uy]. To hold rural land without Executive authorisation,
  the members should all be natural persons (section 2.6).
- **Formation:** at least 5 members; a founding assembly; the act and statutes with notarially
  certified signatures, protocolised by a notary; legal personality on registration in the
  Registro Nacional de Cooperativas, which checks legality (arts. 8, 12, 13) [@impo2008ley18407uy].
  The registry has no office outside Montevideo, and agrarian co-operatives pay half the registry
  fees [@inacoop2026pasosformalizar]. The co-operative then registers with the Auditoría Interna de
  la Nación within 60 days, at no cost [@gubuy2025inscripcioncoop].
- **Land:** art. 109 B expressly includes "la adquisición y el arrendamiento de tierras y edificios
  para aprovechamiento en común" [@impo2008ley18407uy].
- **Governance:** one vote per member; admission by the board with appeal to the assembly; exclusion
  under the statutes (arts. 8, 19, 24) [@impo2008ley18407uy].
- **Exit:** a leaving member is repaid their shares at nominal or adjusted value; statutes may cap
  repayments in any year at 5 percent of paid-in capital and suspend them for up to 2 years after
  losses (arts. 72, 73). Reserves and other assets are never shared out, and on liquidation what
  remains goes to INACOOP (arts. 74, 97) [@impo2008ley18407uy]. This is a strong asset lock: the
  land cannot be cashed out by a majority.
- **Tax:** 100 percent exempt from IRAE and 50 percent from most other national taxes, but not IVA,
  health fund or employer pension contributions (art. 114) [@impo2008ley18407uy]. A yearly levy of
  0.15 percent of income goes to INACOOP, waived while income stays at or under 500,000 UI
  (art. 205) [@impo2008ley18407uy].
- **Annual duties:** the AIN reviews the financial statements each year, at no fee
  [@gubuy2025visacioncoop].
- **Verdict:** the best landholder. It is designed for a farm held in common, it is a permitted
  owner of rural land, and it cannot be sold off for private gain.

### 2.2 Cooperativa de vivienda de usuarios (Ley 18.407, arts. 117 to 140)

- **What it gives:** a users' housing co-operative of at least 10 members (art. 127) gives each
  member the use of a home "sin limitación de tiempo" (art. 129), by a documento de uso y goce made
  with notarial certification and lasting as long as both sides keep their obligations (art. 135)
  [@impo2008ley18407uy]. Homes are provided at cost; surpluses are not distributed (art. 119).
- **Who counts:** at least ten members (art. 127), six where an existing home is divided. The two
  partners who head a household and live in its home are both members, but hold "a todos los
  efectos, una titularidad compartida" (for all purposes, one shared title) (art. 119)
  [@impo2008ley18407uy]. Whether that title counts once or twice toward the ten is not settled, so
  the plan counts ten households, which the first ten people do not make: until then their homes
  stay farm housing under the agrarian co-operative.
- **Duties:** the household must live in the home and cannot rent or assign it (art. 136)
  [@impo2008ley18407uy]. A users' co-operative builds its homes; it can buy finished ones only in
  narrow cases (art. 131).
- **Exit:** a member who leaves within 10 years of allocation gets the appraised value of their
  share less 10 percent if the board finds the reason justified, or less 25 percent if not
  (art. 138); a departing member must vacate within 90 days and is repaid in stages (art. 137)
  [@impo2008ley18407uy].
- **Expulsion:** before allocation the board decides with appeals; after allocation it takes a court
  process (art. 140) [@impo2008ley18407uy]. That protects households; it also means the charter's
  conflict process has to work, because removal is slow.
- **Oversight and cost:** registration with the housing ministry (art. 133) and a yearly certificate
  of regularity, free but needing an accountant's compilation report
  [@impo2008ley18407uy] [@gubuy2025certregularidadvivienda]. Registry fees are paid in full
  [@inacoop2026pasosformalizar]. The INACOOP levy is 0.15 percent of 100 UR per member once homes
  are occupied, about UYU 292 per member a year (`uy_housing_coop_levy_uyu_per_member_year`)
  [@impo2008ley18407uy].
- **Verdict:** the right holder for the housing cluster, but only on land where housing is allowed.
  It cannot fix the planning problem in section 2.7.

### 2.3 Sociedad agraria and asociación agraria (Ley 17.777)

- Rural producers may form these with other natural or legal persons, and their object is limited
  to agrarian activity, which includes conservation, landscape, recreation and rural tourism; no
  other object may be added (art. 1) [@impo2004ley17777uy]. Housing a village is not an agrarian
  object.
- An **asociación agraria** has variable capital; a member may leave within 30 days after the annual
  accounts and is repaid by the balance sheet, subject to debts and liquidity; statutes may require a
  minimum stay (art. 7); dissenters from a statute change may withdraw (art. 8)
  [@impo2004ley17777uy]. A **sociedad agraria** votes in proportion to contributions unless agreed
  otherwise (art. 9). Liability is limited (art. 15); on liquidation rural land can be partitioned
  (art. 19) [@impo2004ley17777uy].
- **Verdict:** usable for a small farming partnership, weaker than a co-operative on equality (capital
  can buy votes in a sociedad) and on permanence (land can be partitioned).

### 2.4 Asociación civil

Not reviewed in depth. It is not among the permitted rural landholders in Ley 18.092
[@impo2007ley18092uy], so it would need Executive authorisation to own farmland. It could serve as
a non-profit research and education arm, like the optional institute in the US design.

### 2.5 Fideicomiso (Ley 17.703)

- A trust with a separate patrimony, registered with the DGR (art. 6); the trustee cannot be a
  beneficiary (art. 9) [@impo2003ley17703uy].
- **Term:** with no term set, the legal maximum is 30 years (art. 33) [@impo2003ley17703uy]. That is
  too short for a village meant to last generations.
- **Tax:** taxed like a personal company (art. 36) [@impo2003ley17703uy]; constituting one costs a
  notarial 3 percent of the base value, like a sale [@aeu2025arancel].
- **Land:** a fideicomiso needs Executive authorisation, property by property, to own rural land
  [@impo2007ley18092uy].
- **Verdict:** avoid as the landholder; possibly useful for a fixed-term purpose such as holding
  pooled funds during a land purchase.

### 2.6 Who may own rural land, and foreign members

- Ley 18.092 declares that rural land should be held by natural persons, personal companies,
  agrarian societies and associations, agrarian co-operatives, rural development societies and some
  public bodies, or by companies whose whole capital is in nominative shares held by natural
  persons; others need Executive authorisation for named properties, renewed when the holding grows
  [@impo2007ley18092uy]. Two cautions for the notary: the law refers to agrarian co-operatives under
  Decreto-Ley 15.645, which Ley 18.407 repealed [@impo2007ley18092uy] [@impo2008ley18407uy], and
  it requires the capital of these entities to be held "íntegramente a personas físicas", which
  argues for natural-person members only.
- Land devoted to activities other than agrarian ones is excepted from Ley 18.092
  [@impo2007ley18092uy]; a recategorised housing cluster may fall outside it.
- Nothing in these laws restricts foreign individuals; Ley 19.283 bars only companies controlled by
  foreign states or sovereign funds [@impo2014ley19283uy]. A mixed group can own through a
  co-operative that may not discriminate by nationality [@impo2008ley18407uy].
- **Residency:** permanent legal residence is granted on proof of income sufficient for support,
  including pensions and rents from abroad by notarial certificate, with criminal records for the
  last five years and a fee of 557.30 UI (about USD 92) [@gubuy2026residenciapermanenteuy]. No fixed
  minimum is stated; the page, last updated 2026-02-19, still said so on 2026-11-30. This is the
  easiest residency of the backup regions, and Americans use it: in 2025, 398 US citizens began an
  application on this route and 205 were granted permanent residence, 48 of them over 65
  [@dnm2026residenciasiniciadas2025uy] [@dnm2026residenciasconcedidas2025uy].
- **Political risk to land access.** In 2020 nine of the thirteen Frente Amplio senators tabled a
  bill under which a foreign individual could buy rural land only with legal citizenship, 10 years
  of residence, or family ties plus 5 years of residence, and companies mostly owned by foreigners
  could not buy it at all [@lamanana2020extranjerizacionuy]. The Frente Amplio has governed since
  2025-03-01 [@wikipedia2026orsipresidencyuy]; no such bill was found in the current legislature.
  If one passed, a co-operative of mostly new arrivals could not buy. Buying early, through a
  co-operative whose members are natural persons who live there, is the defence.

### 2.7 Planning: how many homes on one holding

- **National law.** Rural land is excluded from urbanisation and residential subdivision (Ley 18.308
  art. 31). The producer's house, staff housing and farm buildings need no authorisation unless a
  plan requires it, but buildings that need urban infrastructure are barred (art. 39)
  [@impo2008ley18308uy].
- **Lavalleja.** Rural land is excluded from urbanisation "excepto para la formación de Centros
  Poblados" (Decreto 3571 art. 20). Producer and staff housing is exempt from authorisation only up
  to 250 m2 in total (art. 22); larger farm housing needs a permit. Collective activities such as
  country clubs, lodging and campsites need authorisation with an impact report and the land stays
  rural (art. 23) [@lavalleja2019directricesdec3571]. Building permits cost a share of a UR per m2 by
  building type (Decreto 3854 art. 4) [@lavalleja2023dec3854].
- **Recategorisation.** Land can move to the suburban category through a Programa de Actuación
  Integrada (arts. 21, 34), and the Intendencia takes 5 percent of the buildability of transformed
  land (art. 46) [@impo2008ley18308uy]. Lavalleja's suburban category has residential, mixed and
  tourist-residential subcategories (art. 25) [@lavalleja2019directricesdec3571]. The 2023 amendment
  to the directives sets the density on suburban land: a lot of 2,000 to 10,000 m2 may carry at
  most 2 dwelling units up to 5,000 m2 and 4 up to 10,000 m2, with at least 2,000 m2 for each unit,
  on the parameters of the Suburbano III subcategory (Decreto 3854, art. 22, amending art. 79 f)
  [@lavalleja2023dec3854]. The Suburbano III parameters themselves were not read. The same decree opens an
  exception route for new building that exceeds the building rules where the departure improves
  the urban setting or the habitability and safety of the buildings: the Intendente must back it and
  the Junta Departamental approve it by three-fifths, it may not contravene the guiding principles of
  Ley 18.308, and it is granted as precarious and revocable, never as a right (arts. 36 to 38)
  [@lavalleja2023dec3854]. It bends building rules, not land categories, so it is no substitute for
  recategorisation.
- **Derecho de superficie.** A registered, temporary right to build on another's land exists
  (art. 36), and the minimum lot rules apply to it (art. 36-BIS) [@impo2008ley18308uy]. It could let
  the agrarian co-operative keep the land while the housing co-operative owns the buildings, once
  housing is permitted; it does not create a right to build.

**Most plausible lawful path to 10 to 30 people on one holding** (my reading, for a Uruguayan
urbanist and lawyer to test): buy a farm next to or near an existing centre (Minas, Solís de
Mataojo or Villa Serrana), so that a suburban extension is a reasonable ask. Live and farm first
under the producer and staff housing rules, with permits above 250 m2. In parallel, propose a
Programa de Actuación Integrada for a small suburban cluster on part of the land, held by a users'
housing co-operative, with the rest of the farm kept rural by the agrarian co-operative. Do not
present permanent homes as tourism accommodation: art. 23 keeps such land rural and puts it under
its own authorisation.

### 2.8 Comparison

| Vehicle | Holds rural land | Equality | Permanence | Housing rights | Tax |
|---|---|---|---|---|---|
| Cooperativa agraria | Yes, as listed owner | One member one vote | Assets locked, residue to INACOOP | None by itself | IRAE exempt |
| Coop. de vivienda de usuarios | Only where housing is allowed | One member one vote; two-thirds to amend | Indefinite use, court for removal | Strong, statutory | Not reviewed |
| Asociación or sociedad agraria | Yes | By capital unless agreed | Land can be partitioned | None | Not reviewed |
| Asociación civil | Only with authorisation | By statute | Non-profit | None | Not reviewed |
| Fideicomiso | Only with authorisation | Trustee decides | 30-year cap | By contract | Like a personal company |

Sources for the table: [@impo2008ley18407uy] [@impo2004ley17777uy] [@impo2007ley18092uy]
[@impo2003ley17703uy].

### 2.9 Bitcoin agreements under Uruguayan law

- **Electronic signatures.** Electronic documents satisfy a writing requirement (Ley 18.600 art. 4).
  An electronic signature is effective when the parties have agreed to accept it, but if it is
  disowned the party relying on it must prove it valid (art. 5). Only an advanced signature backed
  by an accredited certificate equals a handwritten one, and an electronic document has no certain
  date unless stamped by an accredited provider (art. 6) [@impo2009ley18600uy]. So: a BIP-322
  signature on the charter or a vote binds members who agreed in a signed founding document to use
  them; the OpenTimestamps proof is good evidence, not a legal date. The founding act needs
  notarially certified signatures and each documento de uso y goce needs notarial certification
  [@impo2008ley18407uy].
- **Holding bitcoin.** Ley 20.345 (2024) brought virtual asset service providers that the Central
  Bank defines as financial under its supervision [@impo2024ley20345uy]. A co-operative holding its
  own treasury in a 3-of-5 multisig provides no service to others, which reads as outside that
  (my reading). The Central Bank's own definitions were not opened, so whether an escrow agent holding
  one key of a member's 2-of-3 escrow is a provider is open.
- **Raising money.** As worded since 2025, the Central Bank's charter also reaches anyone making
  financial operations that call for investment from the public or from specific groups, where the
  return comes from others' efforts [@impo2025ley16696art37uy]. Membership must be offered as a
  home at cost, as the housing law already requires [@impo2008ley18407uy], never as a return.
- **Tax on bitcoin.** Not reviewed for co-operatives. The agrarian co-operative's full IRAE exemption
  [@impo2008ley18407uy] suggests gains on its treasury would be untaxed, but that is a question for
  an accountant.

### 2.10 Costs

All in `data/inputs/legal-intl.json`, at UYU 40.629 per USD (`fx_uyu_per_usd`, Central Bank, week
of 2026-11-16) [@bcu2026cotizaciones].

- **Forming the agrarian co-operative:** about UYU 136,000 (80,000 to 193,000), or USD 3,360, at the
  official notarial tariff: statutes UR 20 to 50, approval UR 12 to 40, protocolisation UR 6
  [@aeu2025arancel]; a signature certificate UYU 3,843 plus UYU 730 [@aeu2026honorarios2s]; and half
  the UYU 2,530 registry fee [@dgr2026portal] [@inacoop2026pasosformalizar]
  (`uy_coop_formation_uyu`).
- **Buying land:** the notarial fee for a purchase deed is 3 percent of the base value, which is the
  greater of the price and Catastro's cadastral value (valor real) [@aeu2025arancel]
  (`uy_land_purchase_notary_pct`); for farmland bought at a market price that is the price. The
  tariff does not say whether buyer or seller bears it, so the plan counts all of it on the village.
  IVA at 22 percent goes on top: the VAT title taxes services given in Uruguay by professionals paid
  outside employment and exempts no notary's fee [@impo2024todgi2023uy] (`uy_vat_pct`). The buyer
  also pays the transfer tax (ITP), 2 percent of the cadastral value updated by consumer prices, or
  of the price where that is lower [@impo2024todgi2023uy]; an agrarian co-operative is exempt from
  half of every national tax but IVA and IMESI [@impo2008ley18407uy], so the plan counts 1 percent,
  2 at the high end, since no source opened applies that article to the ITP by name
  (`uy_itp_buyer_pct`). And the registry's fee for the deed [@dgr2026portal]. The study of the
  title, the check a buyer relies on, costs nothing more when the notary who studies it also
  authorizes the deed: the tariff charges UR 8 up to 1 percent of the base value for it alone, but
  not "cuando el mismo escribano autorice el acto o contrato que las motivó" [@aeu2025arancel]. So
  the plan has one notary do both. Title insurance is not priced: no insurer's rate for Uruguayan
  land was found.
- **Holding land:** the rural contribution (Contribución Inmobiliaria Rural), 1.25 percent a year of
  the cadastral value [@impo1986ley15809uy] (`uy_rural_contribution_pct`). Outside Montevideo a rural
  property's cadastral value is its land plus a fixed 20 percent for improvements, so the homes do
  not raise it [@impo2024todgi2023uy]. In Lavalleja the 11,442 rural padrones of 7.3 to 177 ha, the
  range the parcel search reads, carry UYU 24,513 a hectare (12,350 to 41,173 between the 10th and
  90th percentiles) in the DGI's 2026 list [@dgi2026ieplavallejauy] [@impo2025dec334uy]
  (`uy_rural_valor_real_uyu_per_ha`). The exemption on the first 50 ha is for registered family
  producers [@impo2001ley17296uy], which a co-operative is not taken to be. A holding under 300 ha at
  CONEAT 100 owes no primary-school tax [@impo2025decreto140uy], and farmland worth under UI 12
  million owes no wealth tax [@impo2024todgi2023uy], so neither is counted.
- **Each year:** accountants charge at least UYU 5,382 an hour plus tax [@cceau2026arancel]; at an
  assumed 8 to 40 hours that is UYU 43,000 to 215,000 (`uy_coop_annual_uyu`). The AIN and MVOT
  filings are free [@gubuy2025visacioncoop] [@gubuy2025certregularidadvivienda].
- **Lawyers:** not priced. The bar's fee schedule is behind a member login and no survey was found.

### 2.11 Recommendation for Uruguay

**Structure:** a cooperativa agraria of natural persons owns the whole holding and runs the farm;
the first households live in permitted producer and staff housing; a cooperativa de vivienda de
usuarios holds the cluster once part of the land is suburban; the charter is adopted into both
statutes and every documento de uso y goce.

**First three steps:**

1. Ask the Intendencia de Lavalleja, with a local urbanist, for a pre-application reading of two or
   three candidate farms near Minas, Solís de Mataojo or Villa Serrana: their category, the chance of
   a Programa de Actuación Integrada, and what arts. 22 and 23 allow meanwhile
   [@lavalleja2019directricesdec3571] [@impo2008ley18308uy].
2. Have a notary draft agrarian co-operative statutes (one vote each, the agrarian activity members
   must do, entry, exit and expulsion, the charter and electronic signatures accepted by reference)
   and register them in Montevideo, then with the AIN within 60 days [@impo2008ley18407uy]
   [@gubuy2025inscripcioncoop].
3. Buy the land in the co-operative's name, apply for permits for the producer and staff housing,
   and start residence applications for members who will live there
   [@gubuy2026residenciapermanenteuy].

### 2.12 Choosing members

Read on 2026-12-01 for the application process, in which anyone can sign up and members are
approved on written criteria. In Uruguay the rules are in the co-operatives law itself; the US
answer is in `legal-governance.md`, section 6.7.

- **Entry is free, on conditions that follow from the purpose.** The statutes must set the
  conditions of entry (art. 15), and "el ingreso es libre pero podrá ser supeditado a las
  condiciones derivadas del objeto social" (art. 18) [@impo2008ley18407uy]. The principles, open
  membership among them, carry the meaning universal co-operativism gives them (art. 7)
  [@impo2008ley18407uy]. The International Cooperative Alliance states that meaning as open "to all
  persons able to use their services and willing to accept the responsibilities of membership,
  without gender, social, racial, political or religious discrimination" [@ica1995identity].
- **What may not count.** Co-operatives must be neutral in political, religious and philosophical
  matters and may not discriminate by nationality, social class, race or gender (art. 8), and every
  member takes part in all activities without discrimination (art. 22) [@impo2008ley18407uy].
  Ley 17.817 defines discrimination as any distinction, exclusion or preference based on race, skin
  colour, religion, national or ethnic origin, disability, appearance, gender, or sexual orientation
  and identity (art. 2). It sets up a national commission that takes complaints and can go to court,
  but gives no civil remedy of its own [@impo2004ley17817uy].
- **Who decides.** Founders become members by signing the founding act; later members by decision
  of the board (Consejo Directivo), appealable to the general assembly (art. 19) or, where the
  statutes create one, to an appeals committee elected by secret ballot, whose members step aside
  when related to the applicant (art. 42). The board is elected from the members (art. 36)
  [@impo2008ley18407uy]. The founder and stewards can take in applications, check them and
  recommend; the decision is the elected board's, with the members as the appeal.
- **Conditions the law supplies.** An agrarian member must do the agrarian work the statutes
  require (art. 110). A housing member must live in the home with their family and may not rent it
  out (art. 136). Self-build and mutual aid work is valued into the member's share (art. 124), so a
  household can pay part of its way in work. A couple, married or in a concubinary union "con
  independencia de su género y estado civil", holds one membership jointly (art. 119), and housing
  statutes must state how homes are allocated (art. 120) [@impo2008ley18407uy].
- **The provisional year.** Before a home is allocated, the board may exclude a member after hearing
  them, subject to appeal and to confirmation by two thirds of the assembly; after allocation,
  exclusion takes a court (art. 140) [@impo2008ley18407uy]. A trial year therefore has to end before
  a household's home is allocated. The law names no provisional class of member; whether statutes
  can create one is for the notary.

**What this means for the application process in Uruguay:**

1. **Lawful** as conditions of entry written into the statutes: accepting the statutes and the
   charter's rules of conduct; the farm work the agrarian statutes require; living in the home;
   paying the share at cost, or doing the mutual aid work that is valued into it; and taking part in
   the co-operative's activities, which the law already makes a duty (art. 21)
   [@impo2008ley18407uy]. Members who are adult natural persons also suit the land law (section 2.6).
2. **Not lawful:** any preference or refusal by nationality, social class, race, gender, sexual
   orientation or identity, religion, national or ethnic origin, disability or appearance; any test
   of political, religious or philosophical belief, which includes agreeing with the village's view
   of AI or of Bitcoin; and asking for wealth beyond what the share at cost needs
   [@impo2008ley18407uy] [@impo2004ley17817uy]. The charter can bind members to rules of conduct; it
   cannot screen their opinions.
3. **Unsettled, for the lawyer:** whether skills the village needs may rank applicants when there
   are more of them than homes; whether the statutes can create a provisional class of member; and
   whether requiring members to accept the charter's stated values strays into philosophy.
4. **The board decides,** with appeal to the members. The charter's membership circle can prepare
   the decision, and every refusal names the condition it rests on and why, as in the US design.
5. **Review:** a Uruguayan lawyer and the notary who drafts the statutes, before the first
   admission. The national registry then checks the statutes' legality when it registers the
   co-operative (art. 13) [@impo2008ley18407uy].

## 3. New Zealand (the West Coast)

The second backup since the re-check of 2026-11-30 is New Zealand's West Coast (`nz-west-coast`: the
Grey valley terraces, the Inangahua valley and Reefton, the Arnold valley and Lake Brunner). Three
New Zealand laws shape everything below: who counts as an overseas buyer of rural land, what the
planning law treats as a subdivision, and which occupancy rights fall under the tenancy and
retirement village Acts.

### 3.1 Co-operative company (Co-operative Companies Act 1996)

- **What it is.** An ordinary company under the Companies Act 1993, registered as a co-operative
  company because its principal activity, stated in its constitution, is a co-operative activity
  and its transacting shareholders hold at least 60 percent of the voting rights (s 2(1))
  [@nzleg1996cca]. Supplying the shareholders with goods or services is a co-operative activity
  (s 3(1)(a)), and a shareholder who acquires goods or services from the company is a transacting
  shareholder (s 4) [@nzleg1996cca]. Providing members with house sites, shared land and village
  services fits those words on their face; a lawyer should confirm it.
- **Formation.** Each director makes a statutory declaration that the company is a co-operative
  company, and the application can go in with the company's incorporation (ss 6, 7). Every year the
  board must resolve, with reasons, whether it has remained one, and attach that to the annual
  return (s 10) [@nzleg1996cca]. At least one director must live in New Zealand, or live in
  Australia and direct an Australian company [@nzco2026directors].
- **Votes.** Only transacting shareholders vote unless the constitution says otherwise (s 33)
  [@nzleg1996cca]. The Act does not impose one member one vote: the constitution has to, for
  example by giving each member household one voting share.
- **Exit.** A member who stops transacting may surrender their shares, and the board may require it
  after 12 months (ss 20, 21). The company pays no more than the shares' nominal value or the amount
  paid up, and the debt is unsecured (s 22) [@nzleg1996cca]. That keeps membership from becoming an
  investment, which suits the charter, but it means a household's money in its house cannot come
  back through the shares. It has to come back under a separate contract, such as a buyback
  formula in the occupancy agreement.

### 3.2 Incorporated society (Incorporated Societies Act 2022)

- **What it is.** Any 10 or more people may incorporate a society for a lawful purpose other than
  their own financial gain, and it must keep at least 10 members (ss 8, 74) [@nzleg2022isa].
- **The limit that matters.** A society is treated as run for its members' gain if it may
  distribute surplus to them, has share capital held by them, or holds property in which they have
  a disposable interest (s 23). It may still trade, provide benefits to members, and transact with
  a member on arm's-length terms (s 24) [@nzleg2022isa].
- **Fit.** That makes a society a good permanent steward of the land, close to the land trust in
  `legal-governance.md`: it can own the holding for good while no member owns a share of it. It
  cannot give households a saleable stake in their homes, and whether a buyback on exit counts as an
  arm's-length transaction is for a lawyer.

### 3.3 Trusts and charitable trust boards

- **Ordinary trusts end.** A trust lasts at most 125 years; only a charitable trust (and a few
  others) may continue indefinitely (s 16) [@nzleg2019trusts].
- **Charitable status is unlikely.** A charitable purpose relates to the relief of poverty, the
  advancement of education or religion, or another matter beneficial to the community (s 9)
  [@nzleg2019trusts]. Housing a chosen group of members is not obviously one of those. If the
  village did run a genuinely charitable activity, its trustees could incorporate as a board under
  the Charitable Trusts Act (s 7) [@nzleg1957cta].
- **Overseas trustees.** A trust is an overseas person if more than 25 percent of its governing
  body, of the beneficial interest in its property, or of those who control its deed or its board
  are overseas persons [@linz2026ownershipcontrol]. A trust is no easier than a company for a group
  of new arrivals.

### 3.4 How households hold their homes

- **What counts as a subdivision.** The planning law treats as a subdivision of an allotment a lease
  of part of it that, with renewals, is or could be for more than 35 years; a company lease or cross
  lease of part of it; and a unit plan (Resource Management Act s 218(1)) [@nzleg1991rma]. Each needs
  subdivision consent, which the rural density rules in section 3.6 govern. Unit titles, cross
  leases, company leases and long leases of house sites are therefore not available on one rural
  title without a consent the plan is unlikely to give.
- **What is left.** A licence to occupy, or a lease of no more than 35 years including renewals. On
  the words of s 218, a lease of the whole holding (for example from a steward society to the
  co-operative) is not a lease of part [@nzleg1991rma].
- **Tenancy law.** The Residential Tenancies Act does not apply where a tenancy "arises wholly from
  or depends wholly upon" the tenant's ownership of shares in a company that owns the premises
  (s 5(1)(r)), nor to bare land on which the occupant places a mobile home, caravan or other shelter
  (s 5(1)(t)) [@nzleg1986rta]. A member's right to occupy that depends wholly on their co-operative
  shares therefore falls outside that Act on its face, and the co-operative's own rules then govern
  entry and exit.
- **Retirement village law.** Premises with 2 or more homes that provide accommodation with services
  or facilities predominantly for people in their retirement are a retirement village, whatever the
  form of the right to occupy, licences included, judged by substance rather than labels (s 6)
  [@nzleg2003rva]. A village of mostly retired members could fall under that Act and its
  registration regime. Keeping the village mixed in age avoids it; a lawyer should check the final
  membership.

### 3.5 Who may own the rural land, and foreign members

- **Overseas persons.** An individual who is neither a New Zealand citizen nor ordinarily resident
  in New Zealand is an overseas person, and so is an entity more than 25 percent owned or controlled
  by overseas persons, counting unrelated ones together [@linz2026whoneedsconsent]
  [@linz2026ownershipcontrol].
- **Sensitive land.** Non-urban land of 5 ha or more is sensitive land, and an overseas person needs
  consent to acquire an interest in it [@linz2026sensitivelandnz] [@linz2026whoneedsconsent].
  Consent is also needed when an entity that holds sensitive land becomes an overseas person
  [@linz2026whoneedsconsent], so a co-operative that owns the farm must stay under the 25 percent
  line as members join.
- **Ordinarily resident.** A holder of a residence class visa who has lived in New Zealand for the
  12 months before the purchase and been present for more than 183 days of them is ordinarily
  resident, and so not an overseas person [@linz2026ordinarilyresident].
- **If consent is needed.** From 2026-03-16 the fees are NZ$47,300 for sensitive land bought with an
  intention to reside and NZ$74,000 for the standard farm land benefit test [@linz2026oiofees]. The
  amendment in force from 2026-03-06 kept these consent pathways [@linz2026oiareform].
- **The order this forces.** The reverse of Uruguay's: members win residence and live in New Zealand
  for a year first, then the co-operative buys, once at least three quarters of its ownership and
  control sit with citizens and ordinarily resident members.
- **Residence itself** is for chosen households, not the whole group: the Skilled Migrant Category
  runs to age 55 with an accredited employer's offer [@inz2026skilledmigrant], and Active Investor
  Plus drew 293 United States applications of 904 from April 2025 to 2026-09-02
  [@inz2026aipstats].

### 3.6 Planning: the Te Tai o Poutini Plan

- **The rule.** In the General Rural Zone, residential units are permitted at one per 4 ha of net
  site area (one per 10 ha in the Highly Productive Land overlay), but a site that already existed
  and met the old Grey, Buller or Westland density rules is held to one unit per site
  (`research/sites/south.md` discusses how the council may read this). Up to 3 minor
  residential units per 10 ha are also permitted if they sit within 20 m of, and share the driveway
  with, the principal dwelling, or are worker accommodation for farm buildings. Firefighting water
  must be provided. Anything beyond that is discretionary, not non-complying or prohibited (rule
  GRUZ-R3, hearing panel's recommended text) [@ttpp2025ruralzonesdecision].
- **A precedent for a whole community.** The plan's Community Living Precinct covers both Gloriavale
  sites, the developed one home to some 600 people. The panel called a zone or precinct accepted
  practice at plan review for sites of significant scale first established by resource consent
  [@ttpp2025ruralzonesdecision]. The path for a village is the same: a discretionary consent first,
  and a precinct, if ever, later.
- **Still under appeal.** The Rural Zones topic has no consent order as of 2026-11-30, so the old
  district plan rules must be considered alongside the new ones, and the district councils remain
  the consent authorities [@ttpp2026consentorders] [@ttpp2026plan].

### 3.7 Comparison

| Vehicle | Holds rural land | Equality | Permanence | Housing rights | Money back on exit |
|---|---|---|---|---|---|
| Co-operative company | Yes; an overseas person if more than 25 percent is overseas owned or controlled | One vote per household only if the constitution says so | No fixed term | Licences tied to shares, outside the tenancy Act | Shares at no more than nominal value; the house by separate contract |
| Incorporated society | Yes; the same 25 percent test | Set by its constitution | No fixed term; no member owns a share | Licence, or lease of up to 35 years | None as capital; arm's-length dealings only |
| Trust | Yes; overseas if more than 25 percent of its board, property interest or control is overseas | Trustees decide | At most 125 years | By contract | By the deed |
| Charitable trust board | Yes | Board decides | Indefinite | Only for a charitable purpose | None |

Sources for the table: [@nzleg1996cca] [@nzleg2022isa] [@nzleg2019trusts] [@nzleg1957cta]
[@nzleg1986rta] [@linz2026whoneedsconsent] [@linz2026ownershipcontrol].

### 3.8 Bitcoin agreements under New Zealand law

- **Signed agreements.** Information is not denied legal effect solely because it is electronic
  (s 211). An electronic signature meets a legal requirement for a signature if it identifies the
  signer and their approval and is as reliable as the purpose needs (s 226), and it is presumed
  reliable if the means of signing is linked to and controlled by the signer alone and any later
  change is detectable (s 228) [@nzleg2017ccla]. A BIP-322 signature from a member's own key fits
  that description closely.
- **Where it stops.** That part of the Act does not apply where another law requires a particular
  technology, or to the laws listed in its Schedule 5 (s 218(2)) [@nzleg2017ccla], so land transfers
  and company filings follow their own registers.
- **Custody.** The Department of Internal Affairs treats virtual asset service providers, including
  wallet providers that store virtual assets for others, as financial institutions under the
  AML/CFT Act 2009, with duties to verify customers, report suspicious activity and assess risk
  [@dia2026vasp]. A co-operative signing for its own treasury is not obviously providing that
  service to others; an outside escrow agent holding a key for members may be. That is a question
  for a lawyer before the escrow starts.

### 3.9 Costs

| Item | Cost | Source |
|---|---|---|
| Incorporate the company | NZ$136.55 including GST | [@nzco2026fees] |
| Register it as a co-operative company | no fee listed | [@nzco2026fees] |
| Company annual return, each year | NZ$57.20 including GST | [@nzco2026fees] |
| Incorporate a steward society (optional) | NZ$102.22 including GST; no annual return fee listed | [@nzco2026isfees] |
| Overseas Investment Office consent, only if members buy before they are resident | NZ$47,300 (intention to reside) or NZ$74,000 (farm land benefit test) | [@linz2026oiofees] |
| Lawyers | no published schedule or survey found | |

The inputs are in `data/inputs/legal-intl.json` under ids beginning `nz_`.

### 3.10 Recommendation for New Zealand

**Structure:** a co-operative company owns the holding. Its constitution states the co-operative
activity (house sites, shared land and village services for members), gives each member household
one voting share, and adopts the charter. Households hold licences to occupy that depend wholly on
their shares, with a buyback formula for the house in the licence, not in the shares. No unit
titles, cross leases, company leases or leases of house sites beyond 35 years. If the group wants a
permanent steward like the US land trust, an incorporated society can own the land and lease the
whole holding to the co-operative for 35 years or less, at the cost of a second body to run.

**First three steps:**

1. Settle members first: residence, then a year living in New Zealand, so the co-operative is not an
   overseas person when it buys [@linz2026ordinarilyresident] [@linz2026whoneedsconsent].
2. Meet the Grey District Council on rule GRUZ-R3 and a discretionary consent for the cluster, with
   the Gloriavale precinct as the plan's own precedent [@ttpp2025ruralzonesdecision].
3. Have a New Zealand lawyer draft the constitution, the licence and its buyback formula, and check
   the tenancy and retirement village exclusions, then incorporate and register the co-operative
   company [@nzleg1996cca] [@nzleg1986rta] [@nzleg2003rva] [@nzco2026fees].

### 3.11 Choosing members

Read on 2026-12-01, from the Human Rights Act 1993 as consolidated to 2024-07-01.

- **The Act reaches the co-operative's homes.** It is unlawful to refuse or fail to dispose of an
  interest in land or residential accommodation, to offer it on less favourable terms, to deny
  anyone the right to occupy it, or to end that right, by reason of a prohibited ground (s 53)
  [@nzleg1993hra]. A licence to occupy tied to a member's shares (section 3.4) is a right to occupy
  residential accommodation, so this rule governs admissions even though the tenancy Act does not
  apply. The rule on goods and services leaves out access to club membership (s 44(4)); the rule on
  land and housing has no such exception [@nzleg1993hra].
- **The prohibited grounds are wider than in the United States:** sex, marital status, religious
  belief, ethical belief (the lack of a religious belief), colour, race, ethnic or national origins
  including nationality or citizenship, disability, age from 16, political opinion including the
  lack of one, employment status (being unemployed or on a benefit or ACC), family status (caring
  for children or dependants or not, or being married to or related to a particular person), and
  sexual orientation (s 21) [@nzleg1993hra].
- **Indirect effects and advertising.** A neutral condition that treats people differently on a
  prohibited ground in effect is unlawful unless good reason is shown (s 65); a notice that could
  reasonably be read as intending to discriminate is itself unlawful (s 67); and what a steward does
  for the co-operative counts as the co-operative's act (s 68) [@nzleg1993hra].
- **The exceptions are narrow.** Accommodation shared with the person disposing of it (s 54), which
  covers a household taking a lodger into its own home but not the co-operative admitting a
  household; hostels and establishments, such as a club, religious institution or retirement
  village, that house only people of one sex, marital status, religious or ethical belief,
  disability or age group (s 55), which a secular village of all ages is not; and a disability, an
  infection included, whose risk of harm it is not reasonable to take and that reasonable measures
  cannot bring to a normal level (s 56) [@nzleg1993hra]. That last exception is the footing for the
  village's quarantine rules, applied case by case. An act authorised or required by an enactment
  or otherwise by law is not unlawful under the Act (s 21B) [@nzleg1993hra].

**What this means for the application process in New Zealand:**

1. **Lawful in principle:** accepting the constitution and the charter's rules of conduct;
   participation and work hours; paying the share and dues; and conduct that bears on others'
   safety, judged case by case. A work or skills criterion that falls harder on older or disabled
   applicants needs good reason (s 65), and duties must adjust for a disability where that is
   reasonable [@nzleg1993hra].
2. **Not lawful:** choosing or refusing by age, marital or family status (whether a household has
   children included), political opinion, religious or ethical belief, employment status,
   nationality or citizenship, or any other ground in s 21. Ability to pay is judged from the money
   a household has, never from whether its members are in work or on a benefit [@nzleg1993hra].
3. **Unsettled, for a New Zealand lawyer:** whether requiring members to accept the charter's stated
   values tests their political opinion; and whether the co-operative may refuse people who are
   neither citizens nor ordinarily resident in order to stay under the 25 percent overseas line
   (section 3.5), since the Act counts citizenship as a ground and the overseas investment rules
   require consent, not refusal [@nzleg1993hra] [@linz2026whoneedsconsent].
4. **Review:** a New Zealand lawyer reviews the constitution, the application process and the
   public sign-up page before the first admission.

## 4. New South Wales (the former backup)

The Northern Tablelands were the second backup until 2026-11-30. This section stays as the fallback
if New Zealand's routes close, with the rural land sharing schedule read as it stood in 2026.

### 4.1 Non-distributing co-operative (Co-operatives National Law)

- **Law:** the Co-operatives National Law has applied in NSW since 3 March 2014
  [@nswft2026coopcnl].
- **Members and votes:** one member one vote; at least 5 active members; a non-distributing
  co-operative has no share capital to pay out and may not distribute surplus, and on winding up
  members get back only nominal value [@nswft2026coopabout]. Corporations and minors can be members
  [@nswft2026coopmember]. In a non-distributing co-operative a regular subscription can meet the
  active membership test, and members inactive for 3 years can be cancelled
  [@nswft2026coopactive]. The pages read set no nationality test.
- **Formation:** at least 5 people at a formation meeting adopt the rules by two thirds after the
  Registrar approves them (Form C1), and the co-operative registers within 2 months (Form C4); a
  non-distributing co-operative needs no disclosure statement unless directed
  [@nswft2026coopstarting]. Fees: A$96 for the rules and A$43 to register [@nswft2026coopfees].
- **Exit:** shares are repaid within a year, deferrable up to 10 years [@nswft2026coopmember].
  Members' investment in their homes therefore needs a contractual buyout outside the share, as in
  the US design; how that sits with the National Law's limits is a question for a NSW lawyer.
- **Annual duties:** a small co-operative (two of: revenue under A$8 million, assets under
  A$4 million, fewer than 30 employees) reports to members within 5 months and lodges an annual
  return [@nswft2026coopfinrep], for A$95 [@nswft2026coopfees].
- **Tax:** the Income Tax Assessment Act 1936 treats a co-operative company that does 90 percent of
  its business with members as a co-operative, with deductions for rebates to members
  (ss. 117 to 120) [@cth2026itaa1936]. Under mutuality, members' contributions to a common fund for
  a common purpose are not income, but a member paying for a right over a shared asset not open to
  all members, such as rent, is outside it [@ato2018mutuality]. Charities are exempt only once
  registered with the ACNC and endorsed [@ato2024nfpexempt], and member-benefit not-for-profits are
  generally not income tax exempt [@ato2025nfptaxable]. Which applies to a village co-operative that
  farms and charges occupancy fees is for a tax adviser.
- **Verdict:** the best NSW landholder: cheap, equal, asset-locked, and familiar to councils and
  banks.

### 4.2 Other NSW vehicles

- **Co-operative housing societies** are not what the name suggests: they are lending societies, and
  none can be registered since 1 July 2019 [@nswft2026coophousing].
- **Company limited by guarantee:** a public company without share capital, registered for A$524
  with an annual review fee of A$1,591, or A$65 if it qualifies as a special purpose company
  [@asic2026feesdata]. Governance is set by its constitution, so one member one vote is a drafting
  choice, not the law's default. A good vehicle for a community land trust arm or a charity.
- **Community land trust:** NSW has no dedicated statute among those read; a trust of this kind would
  be a company limited by guarantee or a co-operative with land-holding rules.
- **Unit trust:** not reviewed. Units are transferable claims on value, so a lawyer should check
  whether they would be a financial product before considering one.
- **Community title and strata:** a community scheme is created by registering a subdivision plan
  (Community Land Development Act s. 8) [@nswlegis2023cldact], and in RU1 the minimum lot size still
  limits the lots [@nswlegis2024armidalelep]. They do not create small house lots on farmland.

### 4.3 Household occupancy: subdivision and tenancy law

- **Do not grant plots of land.** Under the planning Act, subdivision includes any agreement that
  makes different parts of land available for separate occupation, but not a lease of any duration
  of a building or part of a building (s. 6.2) [@nswlegis2026epa1979]. A lease of part of a lot is
  outside the current-plan rule only for 5 years or less including options (Conveyancing Act
  s. 23G) [@nswlegis2025conveyancing1919], and Schedule 5 prohibits subdivision outright
  [@nswlegis2025sepppp]. So a household's agreement should be for its home, the building, with the
  surrounding land shared, not for a house site.
- **Tenancy law will usually apply.** The Residential Tenancies Act applies to rented premises
  anywhere; any agreement granting a right to occupy a home for value can be a tenancy even without
  exclusive occupation, so a licence is no escape; and housing given as part of employment is taken
  to be a residential tenancy, which catches rural workers' dwellings (ss. 8A, 9, 13). The Act does
  not mention co-operatives. It does not apply to company title schemes or to
  agreements whose term with options is 99 years or more (s. 8) [@nswlegis2025rta2010]. Whether a
  co-operative's shares can fit the company title exclusion, or whether a 99-year occupancy
  agreement is the cleaner route, is for a NSW lawyer. Either way, removing an expelled member is a
  legal process, as in Uruguay.

### 4.4 Planning: Schedule 5 and the four core shires

- **History.** SEPP No 15, Rural Landsharing Communities, once covered Armidale, Dumaresq, Glen
  Innes, Guyra, Inverell, Severn, Tenterfield, Uralla, Walcha and dozens of other areas
  [@nswlegis2011sepp15]. It is repealed; its rules were carried into Schedule 5 of the Primary
  Production and Rural Development SEPP, in force from 28 February 2019 [@nswlegis2019sepppprd],
  and from 2021 the Primary Production SEPP [@nswlegis2025sepppp].
- **Schedule 5 today** applies as part of a closed list of LEPs, including Guyra 2012, Inverell 2012
  and Tenterfield 2013. Consent may be granted for 3 or more dwellings on a single lot of at least
  10 ha, buildings at most 8 m high, no more than 25 percent prime crop and pasture land and no
  dwelling on it, no building on slopes over 18 degrees, no wildlife refuge or corridor affected, and
  council must weigh management, water, fire and roads. Density is 4 dwellings plus 1 for every 4 ha
  above 10 ha, up to 210 ha; then 54 plus 1 for every 6 ha, at most 80. Subdivision is prohibited
  afterwards [@nswlegis2025sepppp]. Two further rules matter for planning the village: the people
  reasonably housed may not exceed 4 times the permitted dwellings, and council may count several
  dwellings that share a kitchen or other facilities as one household (cls. 7(2) and 9); the
  Schedule does not reach environmentally sensitive areas, wilderness or forestry land (cl. 3)
  [@nswlegis2025sepppp]. The Schedule "has effect despite any other provision" of the
  listed plans [@nswlegis2025sepppp], which on its face lets a lot smaller than the 100 or 200 ha
  minimum in Tenterfield or Inverell [@nswplanning2026lotsize] qualify; the council should confirm
  that reading.
- **Is it still there?** The 2025-04-04 text was the version in force on 2026-02-03, the latest
  capture that could be read; the live legislation site refused automated requests on 2026-11-30
  [@nswlegis2026seppcurrent]. The Schedule has been amended only twice, both times to remove a
  council's area at its request: Tweed in 2022 and Bellingen in 2023 [@nswlegis2025sepplh]
  [@planningportal2022tweedrlsc]. So Tenterfield or Inverell could leave the same way; a purchase
  should wait for a consent, not rely on the list.
- **Local precedent.** In 2013 Tenterfield's council weighed a 21-home co-operative village on
  328 ha at Koreelah, in which each household would buy a share, agree to the constitution and build
  its own house. It drew 12 objections over traffic, waste, fire and amenity; the council's planner
  recommended a deferred consent, and councillors chose to inspect the site first
  [@tenterfieldstar2013koreelah]. The outcome was not found. It is the closest match to this plan in
  either backup country, and it shows the objections to answer.
- **The core shires are outside it.** Guyra's land now sits under the Armidale Regional LEP
  [@nswlegis2024armidalelep], and Armidale, Walcha, Uralla and Glen Innes Severn are not on the
  list [@nswlegis2025sepppp]. Whether the stale Guyra reference still reaches any land is a question
  for the council; this review assumes not.
- **What the core shires allow on one RU1 holding.** Dwelling houses, dual occupancies (two
  detached dwellings on one lot) and rural workers' dwellings with consent in Armidale, Walcha,
  Uralla and Glen Innes Severn [@nswlegis2024armidalelep] [@nswlegis2023walchalep]
  [@nswlegis2025urallalep] [@nswlegis2025gislep] [@nswlegis2025stdinstrument]. Multi dwelling
  housing (3 or more dwellings on one lot) is not among the uses permitted in Armidale, Walcha or
  Uralla, and Glen Innes Severn prohibits residential accommodation beyond the kinds it lists;
  secondary dwellings under the Housing SEPP apply only in residential zones
  [@nswlegis2025housingsepp]; and a rural worker's dwelling must be for people employed in
  agriculture on that land [@nswlegis2025stdinstrument]. Uralla allows one
  per holding, only with shown economic capacity and necessity [@nswlegis2025urallalep]; Armidale
  sets similar tests [@nswlegis2024armidalelep]. A first dwelling house or dual occupancy needs a lot
  of at least the minimum lot size, a lot that already had a dwelling entitlement when the plan began,
  or an existing holding (Armidale cl. 4.2A) [@nswlegis2024armidalelep]. At rural points sampled on the state's lot size map,
  that is 100 ha in Walcha and Tenterfield, 200 ha in Armidale and Inverell, 200 or 400 ha in
  Uralla and 300 ha in Glen Innes Severn [@nswplanning2026lotsize].
- **Tourist and visitor accommodation, eco-tourist facilities and camping grounds** are permitted
  with consent in several of these zones [@nswlegis2024armidalelep] [@nswlegis2023walchalep], but
  they are for visitors, and Schedule 5 itself excludes them unless otherwise permissible
  [@nswlegis2025sepppp]. They are not a lawful way to house members.

**Most plausible lawful path to 10 to 30 people on one holding:** a single lot of roughly 20 to 60 ha
in Tenterfield or Inverell shire, owned by the co-operative, with a Schedule 5 development consent.
Inside the four core shires, the honest ceiling is a few households per entitled lot (a dual
occupancy plus a genuine farm worker's dwelling), so a village there means buying several adjoining
lots that each carry a dwelling entitlement.

### 4.5 Foreign members

- **Who is foreign.** An individual not ordinarily resident in Australia (200 days in the last 12
  months, with no limit on their stay) is a foreign person, and so is a corporation in which such
  people hold a substantial interest or an aggregate substantial interest [@treasury2026firbkeyconcepts].
  Revenue NSW applies 20 percent for one foreign person and 40 percent in aggregate, counting voting
  power [@revenuensw2026spdcorp]. In a co-operative of 20 equal members, that is 8 foreign members.
  How FIRB measures interests in a co-operative is for a lawyer.
- **If the co-operative is foreign.** Agricultural land needs approval only above A$15 million
  cumulative for most private investors, but it must be registered on the Register of Foreign
  Ownership [@treasury2026firbgn3]. The far higher threshold for United States private investors
  (A$1,498 million from 2026-01-01) applies only where the immediate acquirer is an enterprise of
  the treaty country [@treasury2026firbgn3] [@treasury2026firbthresholds]; an NSW co-operative is
  not one, so A$15 million is the threshold to plan on. Foreign persons pay 9 percent surcharge duty and 5 percent a year
  surcharge land tax on residential land, but land used for primary production is not residential
  land for these surcharges [@revenuensw2026spdwhat] [@revenuensw2026sltwhat]. A village whose land
  is mostly housing could lose that shelter. Foreign persons are generally barred from buying
  established dwellings from 1 April 2025 to 30 June 2029 [@treasury2026firbresidential].
- **Residency is the real limit.** The Business Innovation and Investment Program closed on 31 July
  2024 [@homeaffairs2026biip] and the 405 and 410 retirement visas take no new applicants
  [@homeaffairs2026v405] [@homeaffairs2026v410]; the skilled independent visa needs applicants under
  45 with at least 65 points [@homeaffairs2026v189]. What remains as of 2026-11 is state nomination
  (190, 491), employer sponsorship on the Skills in Demand visa, the National Innovation visa for an
  internationally recognised record of exceptional achievement, and the capped, queued Contributory
  Parent visa for parents of settled children [@homeaffairs2026v190] [@homeaffairs2026v491]
  [@homeaffairs2026v482] [@homeaffairs2026v858] [@homeaffairs2026v143]. No investor, business or
  retiree path exists. New Zealand, by contrast, keeps skilled routes to age 55 and investor and
  business visas [@inz2026skilledmigrant] [@inz2026aipvisa] [@inz2026businessinvestor] (section 3.5).
  Members without a visa could belong to the co-operative but could not settle in the village.

### 4.6 Bitcoin agreements under NSW and Commonwealth law

- **Electronic signatures.** An electronic signature meets a legal requirement if the method
  identifies the person and their intention, is reliable or proven, and the recipient consents
  (NSW s. 9; Commonwealth s. 10) [@nswlegis2021eta2000] [@cth2025eta1999]. Requirements for a third
  person to witness or attest a document are excluded from that general rule
  [@nswlegis2023etreg2017], though signatures can be witnessed by audio visual link
  [@nswlegis2021eta2000]. Interests in land and land contracts need signed writing,
  which may be electronic (Conveyancing Act ss. 23C and 54A) [@nswlegis2025conveyancing1919].
- **Title.** Every land dealing has been lodged electronically since 11 October 2021, by a
  professional registered with an electronic lodgment network [@nswrg2026econveyancing]
  [@nswlrs2026lodge]. The Bitcoin register records the village's agreements; title stays with the
  land registry.
- **AML/CTF.** Since 31 March 2026 [@cth2024amlctfamend], safekeeping and exchange of virtual assets
  are designated services when provided in the course of a virtual asset business, and a provider
  must register (s. 76A) [@cth2026amlctfact]. AUSTRAC says this covers multi-signature
  arrangements, that free services count when they further a business, and that a lawyer who keeps a
  client's cold wallet in a safe is not caught [@austrac2026vadesignated]. A co-operative's own 3-of-5
  treasury serves no customer and reads as outside (my reading). An escrow agent holding keys for
  members as a business may need registration.
- **Digital asset platforms.** From 8 April 2027, a person who possesses digital tokens for another,
  alone or jointly, operates a digital asset platform; the small platform exemption stops at
  A$10 million a year and A$5,000 per client [@cth2026dafaact] [@aph2026dafabill]. In the 2-of-3
  escrow the co-operative and the agent together could control a member's bitcoin for that member,
  which may bring it in, and a home buy-in is far above A$5,000. Before that date, the escrow should
  either use a licensed custodian as agent or be redesigned so the co-operative holds no key over
  members' coins. ASIC guidance on the new law was not opened.
- **Tax.** Crypto held as an investment is a CGT asset, and paying for goods or services with it is a
  CGT event [@ato2026cryptocgt] [@ato2026cryptopersonaluse]. A member paying a buy-in in bitcoin
  realises a gain or loss.

### 4.7 Costs

All in `data/inputs/legal-intl.json`, in AUD (convert with `fx_aud_per_usd`).

- **Forming the co-operative:** A$139 in fees (rules A$96, registration A$43) [@nswft2026coopfees]
  (`nsw_coop_formation_filing_aud`).
- **Each year:** A$95 for a small co-operative's return, A$348 for a large one's reports
  [@nswft2026coopfees] (`nsw_coop_annual_return_aud`).
- **Company limited by guarantee instead:** A$524 to register and A$1,591 a year (A$65 if special
  purpose) [@asic2026feesdata].
- **If a FIRB application were ever needed** for agricultural land, the fee is A$15,600 for land up
  to A$2 million [@treasury2026firbfees].
- **Lawyers:** not priced; no published schedule or survey was found.

### 4.8 Recommendation for New South Wales

**Structure:** a non-distributing co-operative owns one lot of at least 10 ha under a Schedule 5
consent in Tenterfield or Inverell shire; households hold occupancy agreements for their homes, not
house sites, with a buyout formula; the charter is adopted into the rules and every agreement. If
the group must be in the four core shires, the same co-operative holds several entitled lots
instead.

**First three steps:**

1. Meet Tenterfield and Inverell councils before any purchase to confirm Schedule 5 applies to
   candidate lots and what bushfire, water and road studies a consent needs
   [@nswlegis2025sepppp].
2. Have a NSW lawyer draft the co-operative's rules, the occupancy agreement and a cap on foreign
   voting power, then lodge the rules (A$96) and register (A$43) [@nswft2026coopstarting]
   [@nswft2026coopfees].
3. Contract for the land on condition of development consent, and if the co-operative is a foreign
   person, register it on the Register of Foreign Ownership [@treasury2026firbgn3].

## 5. Honest limits

What a lawyer must answer, and what could stop the plan.

**Could stop the plan:**

1. **Uruguay planning.** Without a recategorisation, the village is limited to farm housing on rural
   land [@impo2008ley18308uy] [@lavalleja2019directricesdec3571]. A Programa de Actuación Integrada is
   discretionary; no Lavalleja precedent for a rural cluster was found.
2. **Uruguay land politics.** A law limiting rural land to citizens and long-term residents, as
   proposed in 2020 [@lamanana2020extranjerizacionuy], would stop a co-operative of new arrivals
   from buying.
3. **New Zealand residence.** Only households that qualify on their own can settle
   [@inz2026skilledmigrant], and until at least three quarters of the co-operative is held by
   citizens or ordinarily resident members it cannot buy rural land without consent
   [@linz2026whoneedsconsent] [@linz2026ordinarilyresident].
4. **New Zealand planning.** Past a household cluster, the village needs a discretionary consent,
   and the rural zone rules were still under appeal as of 2026-11-30 [@ttpp2025ruralzonesdecision]
   [@ttpp2026consentorders].
5. **NSW, if it returns.** With the investor visas closed [@homeaffairs2026biip] and the skilled
   visas closed at 45 [@homeaffairs2026v189], members over 45 without an employer or family route
   may never be able to live there. Outside Schedule 5 the ceiling is a few homes per entitled lot
   [@nswlegis2024armidalelep] [@nswlegis2025urallalep]; inside it, consent is discretionary,
   neighbours object [@tenterfieldstar2013koreelah], and a council can leave the Schedule as Tweed
   and Bellingen did [@nswlegis2025sepplh].

**Unclear, for a lawyer:**

1. Does Ley 18.092's reference to agrarian co-operatives under the repealed Decreto-Ley 15.645
   cover one formed under Ley 18.407, and must every member be a natural person
   [@impo2007ley18092uy]?
2. How can agrarian co-operative statutes define the farm work each member must do (art. 110)
   [@impo2008ley18407uy]?
3. Could an agrarian co-operative run housing as a section (art. 91), or must it be a separate
   housing co-operative [@impo2008ley18407uy]?
4. How does the suburban rule (at most 4 homes on a lot of up to 10,000 m2, at least 2,000 m2 each)
   apply to a larger recategorised lot held in common, and has any Programa de Actuación Integrada been approved
   in Lavalleja for a rural cluster [@lavalleja2023dec3854]?
5. Is an escrow agent under a 2-of-3 multisig a virtual asset service provider under the Central
   Bank's rules [@impo2024ley20345uy]?
   Two more for Uruguay: does a couple's shared title (art. 119) count once or twice toward a
   housing co-operative's ten members (art. 127) [@impo2008ley18407uy]; and does art. 38 of Ley
   18.308, with its cession and urban services, reach a co-operative's cluster of homes on one title
   [@impo2008ley18308uy]?
6. In New Zealand, does supplying members with house sites, shared land and village services count
   as a co-operative activity, and does a licence that depends on co-operative shares stay outside
   the tenancy Act when the member has also paid for the house [@nzleg1996cca] [@nzleg1986rta]?
7. With share surrenders capped at nominal value, what contract best returns a household's money in
   its house on exit, and would the village become a retirement village if retired members came to
   predominate [@nzleg1996cca] [@nzleg2003rva]?
8. Would an outside escrow agent holding one key of the 2-of-3 be a virtual asset service provider
   with AML/CFT duties in New Zealand [@dia2026vasp]?
9. In NSW, is a member's occupancy agreement a residential tenancy, or can a 99-year term or the
   company title exclusion take it outside that Act, and what process removes an expelled member
   [@nswlegis2025rta2010]?
10. Is an occupancy right over a home on a Schedule 5 lot, with shared land around it, clear of the
    planning Act's definition of subdivision [@nswlegis2026epa1979]?
11. How does FIRB count interests in a one-member-one-vote co-operative, and would a village of homes
    still be "used for primary production" for the NSW surcharges [@revenuensw2026spdwhat]?
12. Would the 2-of-3 escrow be a digital asset platform from 8 April 2027, and would a licensed
    custodian as agent solve it [@cth2026dafaact]?
13. How should a member's equity in a home they paid for be returned on exit, given the National
    Law's limits on distributions [@nswft2026coopabout]?
14. In Uruguay, may the statutes rank applicants by skills the village needs, create a provisional
    class of member, and require acceptance of the charter's values, given the duty of political,
    religious and philosophical neutrality (section 2.12) [@impo2008ley18407uy]?
15. In New Zealand, does requiring acceptance of the charter test political opinion, and may the
    co-operative refuse applicants who are neither citizens nor ordinarily resident to stay under
    the overseas investment line (section 3.11) [@nzleg1993hra] [@linz2026whoneedsconsent]?

---

Gaps in this review, stated plainly: NSW legislation, AUSTRAC, ATO and Parliament pages refused
automated requests, so they were read through Internet Archive captures, each named in the
bibliography. Not opened: the Uruguayan Central Bank's virtual asset rules, Lavalleja's Suburbano III
parameters, Ley 13.728 on housing, the AML/CTF Rules, ASIC guidance on digital asset platforms,
ITAA 1997 Division 50, the regulations under the NSW Residential Tenancies Act, and any lawyers'
fee schedule in either country. Housing co-operative tax in Uruguay and the NSW land tax exemption for primary production
were not reviewed. New Zealand's legislation site returned empty responses to automated requests,
so its Acts were read through Internet Archive captures of their consolidated versions, each dated
in the bibliography. Not opened for New Zealand: the Companies Act 1993 itself, the Unit Titles,
Land Transfer and Income Tax Acts, the AML/CFT Act's own text, financial service provider
registration, the planning legislation that replaces the Resource Management Act, and any lawyers'
fee schedule. For choosing members (sections 2.12 and 3.11, 2026-12-01), not opened: Decreto
152/006, which regulates Ley 17.817; Uruguay's disability law; any Uruguayan court decision on
co-operative admissions; the Human Rights Commission's guidance; and any amendment to the Human
Rights Act after the capture of 2025-11-21.
