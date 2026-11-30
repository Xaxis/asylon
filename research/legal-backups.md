# Legal structure for the backup sites: Uruguay and New South Wales

Research track: legal. Current as of 2026-11-30.

This is research, not legal advice. It does for the two backup regions, Uruguay's Lavalleja sierras
(`uy-sierras`: Minas, Solís de Mataojo, Villa Serrana) and the Northern Tablelands of New South Wales
(`au-nsw-new-england`: Walcha, Armidale, Uralla, Glen Innes), what `research/legal-governance.md`
does for a US site: it maps the vehicles that can hold land for 10 to 100 people and govern by
consent, shows how planning law limits what can be built, and says where a local lawyer has to
decide. Laws are as found in 2026-11; every source is dated in `research/sources/legal-backups.json`.
Costs are in `data/inputs/legal-intl.json`, in local currency; the model converts the co-operative's
formation and yearly upkeep to US dollars for each backup region, and lists lawyers' fees as unpriced
until a quote is found.

## At a glance

**Uruguay: an agrarian co-operative that owns and farms the land, with a housing co-operative of
users for the cluster once the land is recategorised.**

1. **A cooperativa agraria** under Ley 18.407 holds the land. Co-operatives may not discriminate by
   nationality, give one vote per member and keep their reserves out of members' hands for good
   [@impo2008ley18407uy]. The law expressly lets an agrarian co-operative buy and lease land for
   common use [@impo2008ley18407uy], it is a permitted owner of rural land under Ley 18.092
   [@impo2007ley18092uy], and it pays no IRAE (corporate income tax) [@impo2008ley18407uy].
2. **Housing in two stages.** On rural land the law allows the producer's house and staff housing,
   and Lavalleja exempts them from authorisation only up to 250 m2 in total
   [@impo2008ley18308uy] [@lavalleja2019directricesdec3571]. A real cluster needs part of the land
   recategorised as suburban through a Programa de Actuación Integrada, with 5 percent of the new
   buildability going to the Intendencia [@impo2008ley18308uy].
3. **A cooperativa de vivienda de usuarios** (at least 10 members) then builds and holds the homes;
   each household gets a notarised right of use with no end date, must live there and cannot rent it
   out [@impo2008ley18407uy]. That is the closest statutory match in either backup country to the
   right to live, not invest, that `legal-governance.md` builds on.

**New South Wales: a non-distributing co-operative that owns one rural lot, in a shire where the
rural land sharing rules still apply.**

1. **A non-distributing co-operative** under the Co-operatives National Law: one member one vote,
   no surplus or capital paid out to members, at least 5 active members, formed for A$139 in
   government fees [@nswft2026coopabout] [@nswft2026coopfees].
2. **The planning route is narrower than the legal one.** Schedule 5 of the Primary Production SEPP
   lets people who collectively own a single lot of at least 10 ha build 3 or more dwellings without
   subdividing, but only inside the LEPs it lists [@nswlegis2025sepppp]. The neighbouring Tenterfield
   and Inverell shires are listed; the four core shires are not, so there a holding gets a dwelling
   house, a dual occupancy and tightly limited rural workers' dwellings
   [@nswlegis2024armidalelep] [@nswlegis2025urallalep].
3. **Foreign members** make the co-operative a foreign person for the NSW surcharges once one holds
   20 percent or several hold 40 percent [@revenuensw2026spdcorp], and FIRB applies a similar
   substantial interest test [@treasury2026firbkeyconcepts]. That is workable for agricultural land
   under A$15 million [@treasury2026firbgn3], but residency is the hard part: the investor visas
   closed in 2024 [@homeaffairs2026biip].

**Biggest open risks.** Uruguay: planning. Rural land is barred from residential subdivision, and
recategorising part of it needs a departmental plan the owner cannot demand [@impo2008ley18308uy].
New South Wales: planning and residency together, and from 8 April 2027 the question of whether the
2-of-3 escrow is a licensed digital asset platform [@cth2026dafaact].

**The Bitcoin designs survive in both countries** as evidence and as custody inside ordinary
entities. Signed agreements are valid electronic signatures between parties who accept them
[@impo2009ley18600uy] [@nswlegis2021eta2000], but land and the founding acts still go through a
notary (Uruguay) or electronic conveyancing by a professional (NSW) [@impo2008ley18407uy]
[@nswlrs2026lodge].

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
  minimum is stated. This is the easiest residency of the backup regions.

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
  tourist-residential subcategories (art. 25) [@lavalleja2019directricesdec3571]. Suburban density
  and lot rules were not read for this review.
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
- **Buying land:** the notarial fee for a purchase deed is 3 percent of the base value
  [@aeu2025arancel] (`uy_land_purchase_notary_pct`).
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

## 3. New South Wales

### 3.1 Non-distributing co-operative (Co-operatives National Law)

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

### 3.2 Other NSW vehicles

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

### 3.3 Household occupancy: subdivision and tenancy law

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

### 3.4 Planning: Schedule 5 and the four core shires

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
  afterwards [@nswlegis2025sepppp]. By that formula a 30 ha lot allows 9 dwellings and a 50 ha lot
  14, enough for 10 to 30 people. The Schedule "has effect despite any other provision" of the
  listed plans [@nswlegis2025sepppp], which on its face lets a lot smaller than the 100 or 200 ha
  minimum in Tenterfield or Inverell [@nswplanning2026lotsize] qualify; the council should confirm
  that reading.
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

### 3.5 Foreign members

- **Who is foreign.** An individual not ordinarily resident in Australia (200 days in the last 12
  months, with no limit on their stay) is a foreign person, and so is a corporation in which such
  people hold a substantial interest or an aggregate substantial interest [@treasury2026firbkeyconcepts].
  Revenue NSW applies 20 percent for one foreign person and 40 percent in aggregate, counting voting
  power [@revenuensw2026spdcorp]. In a co-operative of 20 equal members, that is 8 foreign members.
  How FIRB measures interests in a co-operative is for a lawyer.
- **If the co-operative is foreign.** Agricultural land needs approval only above A$15 million
  cumulative for most private investors, but it must be registered on the Register of Foreign
  Ownership [@treasury2026firbgn3]. Foreign persons pay 9 percent surcharge duty and 5 percent a year
  surcharge land tax on residential land, but land used for primary production is not residential
  land for these surcharges [@revenuensw2026spdwhat] [@revenuensw2026sltwhat]. A village whose land
  is mostly housing could lose that shelter. Foreign persons are generally barred from buying
  established dwellings from 1 April 2025 to 30 June 2029 [@treasury2026firbresidential].
- **Residency is the real limit.** The Business Innovation and Investment Program closed on 31 July
  2024 [@homeaffairs2026biip]; the skilled independent visa needs applicants under 45 with at least
  65 points [@homeaffairs2026v189]. No investor or retiree path was found among the pages read.
  Members without a visa could belong to the co-operative but could not settle in the village.

### 3.6 Bitcoin agreements under NSW and Commonwealth law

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

### 3.7 Costs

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

### 3.8 Recommendation for New South Wales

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

## 4. Honest limits

What a lawyer must answer, and what could stop the plan.

**Could stop the plan:**

1. **Uruguay planning.** Without a recategorisation, the village is limited to farm housing on rural
   land [@impo2008ley18308uy] [@lavalleja2019directricesdec3571]. A Programa de Actuación Integrada is
   discretionary; no Lavalleja precedent for a rural cluster was found.
2. **NSW residency.** With the investor visas closed [@homeaffairs2026biip], members over 45
   without an employer or family route may never be able to live there.
3. **NSW planning in the core shires.** Outside Schedule 5 the ceiling is a few homes per entitled
   lot [@nswlegis2024armidalelep] [@nswlegis2025urallalep].

**Unclear, for a lawyer:**

1. Does Ley 18.092's reference to agrarian co-operatives under the repealed Decreto-Ley 15.645
   cover one formed under Ley 18.407, and must every member be a natural person
   [@impo2007ley18092uy]?
2. How can agrarian co-operative statutes define the farm work each member must do (art. 110)
   [@impo2008ley18407uy]?
3. Could an agrarian co-operative run housing as a section (art. 91), or must it be a separate
   housing co-operative [@impo2008ley18407uy]?
4. What density and lot rules apply in Lavalleja's suburban subcategories, and has any Programa de
   Actuación Integrada been approved there for a rural cluster?
5. Is an escrow agent under a 2-of-3 multisig a virtual asset service provider under the Central
   Bank's rules [@impo2024ley20345uy]?
6. In NSW, is a member's occupancy agreement a residential tenancy, or can a 99-year term or the
   company title exclusion take it outside that Act, and what process removes an expelled member
   [@nswlegis2025rta2010]?
7. Is an occupancy right over a home on a Schedule 5 lot, with shared land around it, clear of the
   planning Act's definition of subdivision [@nswlegis2026epa1979]?
8. How does FIRB count interests in a one-member-one-vote co-operative, and would a village of homes
   still be "used for primary production" for the NSW surcharges [@revenuensw2026spdwhat]?
9. Would the 2-of-3 escrow be a digital asset platform from 8 April 2027, and would a licensed
   custodian as agent solve it [@cth2026dafaact]?
10. How should a member's equity in a home they paid for be returned on exit, given the National
    Law's limits on distributions [@nswft2026coopabout]?

---

Gaps in this review, stated plainly: NSW legislation, AUSTRAC, ATO and Parliament pages refused
automated requests, so they were read through Internet Archive captures, each named in the
bibliography. Not opened: the Uruguayan Central Bank's virtual asset rules, Lavalleja's suburban
density rules, Ley 13.728 on housing, the AML/CTF Rules, ASIC guidance on digital asset platforms,
ITAA 1997 Division 50, the regulations under the NSW Residential Tenancies Act, and any lawyers'
fee schedule in either country. Housing co-operative tax in Uruguay and the NSW land tax exemption for primary production
were not reviewed.
