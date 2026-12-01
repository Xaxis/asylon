# Legal structure, governance and charter

Research track: legal. Current as of 2026-11-30. Re-examined on 2026-11-30 for Missouri (Ozark and
Douglas counties), then the first site, against Missouri statutes and cases and the federal changes
of 2025 and 2026 (section 2.15). Since 2026-12-01 the first choice is Uruguay's Lavalleja hills and
the Ozarks a backup ([primary review](sites/primary-review.md)); how a village would be held in
Uruguay and the other backup countries is in [legal backups](legal-backups.md).

This is research, not legal advice. It maps the options, cites the law it relies on, and says plainly
where a lawyer admitted in the chosen state has to confirm or decide. Statutes change; every
statutory fact below is dated by the access date in `research/sources/legal.json`.

## At a glance

**Recommended structure for the Missouri site: a land trust, a cooperative, and a charter.** The
re-examination kept the three layers and named the Missouri form for each.

1. **Asylon Land Trust**, a Missouri nonprofit corporation [@rsmo355066] run on the community land
   trust model, owns the land and leases it to the village on a long ground lease whose renewal is
   written as plainly perpetual, which Missouri courts enforce when the intent is clear
   [@moapp2024west39th]. Its board mixes residents with outside trustees so that no faction,
   creditor or buyer can capture the land. Missouri has no community land trust statute
   [@revisor2026phrases], so the model is built by contract.
2. **Asylon Village Cooperative**, formed under the Missouri Cooperative Associations Act (RSMo
   351.1000 to 351.1228) with patron members only [@rsmo3511000] [@rsmo3511087], holds the ground
   lease, owns the homes and shared systems, and admits members. Missouri has not enacted the
   uniform limited cooperative association act [@revisor2026phrases], but this 2011 Act does the
   same job: any lawful
   purpose, flexible transfer rules, a statutory first right to buy back interests, and electronic
   records and ballots [@rsmo3511006] [@rsmo3511132] [@rsmo3511222]. It fits better than Missouri's
   1939 cooperative chapter, which has a housing cooperative section [@rsmo357015] but brings par
   value stock, capped dividends and a rule that frees an unsold share for sale to anyone after sixty
   days [@rsmo357130]. Each household holds one membership interest that is a right to live and use,
   priced by a published formula, with one vote per member and a formula buyout on exit. This copies
   the facts the Supreme Court held were not a security in *United Housing Foundation v. Forman*
   [@forman1975] [@landreth1985].
3. **The Charter**, a human-readable agreement adopted by reference into the cooperative's bylaws and
   every member's occupancy agreement. Each version is hashed, signed by members' keys and
   timestamped on Bitcoin, so the record is tamper-evident, while the binding force comes from
   ordinary contract law and electronic signature law, Missouri's included [@esign7001]
   [@rsmo432230] [@rsmo3511222].
4. Later, an optional **Asylon Institute**, a 501(c)(3) for open research, education and publishing,
   which can receive tax-deductible gifts, including bitcoin gifts that do not trigger gain for the
   donor [@irsvcfaq]. From 2026 an itemizing donor deducts only what exceeds 0.5 percent of their
   contribution base, and the new deduction for people who do not itemize covers cash, not bitcoin
   [@congress2025obbba] [@usc26s170].

**Order:** form the cooperative at the start of the founding stage, before any founding fund or
pledge is collected, and the land trust before the land is under contract; the trust takes title at
closing and signs the ground lease with the cooperative the same day (section 7.3). Money taken before
the cooperative exists is a subscription to an organization not yet formed, which both the federal and
Missouri definitions name as a security [@forman1975] [@rsmo4091102]; a securities lawyer must approve
the founding fund, the escrowed pledges and any member loans before any is offered (section 3.8).

**Fallback:** a single member-managed Missouri LLC, with the charter as its operating agreement. It
is cheap (USD 50 to file online, and the state lists no annual report fee for LLCs
[@mosos2025fees]), but it is weaker on permanence, securities clarity and exit.

**Why not a DAO LLC or a DUNA as the main vehicle (re-checked for 2026, and the answer stands):** a
Wyoming DAO LLC still dissolves by statute if it approves no proposal for a year and must keep its
smart contracts upgradeable [@wyoleg2026title17]; a DUNA still cannot form with fewer than 100
members, and the two states that passed DUNA acts in 2026 kept that floor [@wyoleg2024duna]
[@alleg2026duna] [@wvleg2026duna]; a bank refused one DUNA an account because it could not verify
its DUNA status [@nouns2025duna]; and Missouri has no DAO statute and no unincorporated nonprofit
association act [@revisor2026blockchain]. The newest court rulings let partnership liability claims
proceed against members of DAOs that formed *no* entity [@casd2023bzx] [@cand2024lido] [@cand2026compound],
which any ordinary entity avoids. Asylon can have every on-chain benefit (multisig treasury,
timelocked escrow, signed and timestamped records) inside conventional entities, by contract.

**Top legal risks:** (1) membership drifting into a security if it is sold as an investment, if
money is taken before the cooperative exists, or if members lend money on notes; a forming cohousing
group was told its memberships were securities [@howey1946] [@reves1990] [@salmon2016quimper]; (2) in Missouri, a purchase option or right
of first refusal that binds successors with no time limit is void under the rule against
perpetuities, so the land trust's resale controls must be drafted around it [@moapp2009hensley];
(3) fair housing exposure in member selection [@usc42s3604] [@rsmo213040]; (4) zoning, density
and drinking water approvals that no entity choice can fix; (5) exit and expulsion disputes, which
courts review for good faith and fair process [@pullman2003]; (6) money transmission if the village
ever holds or moves bitcoin for members rather than for itself [@fincen2019cvc] [@rsmo361906];
(7) insurance availability [@treasury2025fio]; (8) loss or theft of treasury keys, which is a
governance failure with legal consequences for the stewards.

## 1. What the structure has to do

A village of 10 to 100 people asks more of its legal form than a business does. The structure has to:

1. **Hold land for generations** and resist being sold, mortgaged away, partitioned by a departing
   member, or captured by a faction or an outside buyer.
2. **Admit and release members fairly**, with a clear path in, a clear buyout out, and a due process
   for the rare expulsion.
3. **Give residents real control** while protecting the land and the minority from a bare majority.
4. **Stay out of securities law** by making membership a right to live and use, not an investment.
5. **Be tax-sane**: no surprise entity-level tax, workable property tax, simple member filings.
6. **Hold bitcoin** as treasury and reserve, with clean accounting and no money transmission.
7. **Recognize signed electronic and on-chain records** as the village's agreements and minutes.
8. **Be financeable and insurable** by ordinary lenders and insurers.
9. **Cost little** to form and run.
10. **Fit the law of the state** where the land actually is.

No single entity does all ten. The answer is a small stack.

## 2. Entity options

### 2.1 Member-managed LLC

- **Liability:** members are shielded from the company's debts; each remains liable for their own
  torts.
- **Entry and exit:** set by the operating agreement. Wyoming's LLC act, for example, dissociates a
  member who is "expelled as a member pursuant to the operating agreement" [@wyoleg2026title17].
- **Transfer restrictions:** the operating agreement can require consent for any transfer and give
  the company a right of first refusal at a formula price.
- **Governance:** highly flexible. Consent decision making, circles, supermajorities and stage-based
  membership can all be written in.
- **Tax:** a domestic LLC with two or more members is a partnership by default [@cfr7701]: no
  entity-level income tax, a K-1 for every member every year, and contributions of property
  generally tax-free under section 721, with an exception for transfers to a partnership that would
  be an "investment company" if incorporated [@usc26s721].
- **Securities exposure:** low when every member actually takes part in management; higher if some
  members are passive funders, because the *Howey* test looks for profits from the efforts of
  others [@howey1946]. Missouri's act says an interest in a limited liability company may be an
  investment contract [@rsmo4091102].
- **Financing:** commercial or farm credit rather than consumer mortgages (a question for lenders).
- **Bitcoin:** may hold it; fair value accounting under ASU 2023-08 if it prepares GAAP statements
  [@rsm2023asu].
- **On-chain recognition:** any LLC can adopt electronic and blockchain-signed records by agreement
  under E-SIGN and state UETA [@esign7001] [@idaho2850ueta].
- **Cost:** in Missouri $50 to file online ($105 on paper), with no annual report fee listed for
  LLCs (schedule revised 2025-01) [@mosos2025fees]. In Wyoming $100 to file and an annual license
  tax of $60 or $0.0002 per dollar of Wyoming assets, whichever is greater (schedule effective
  2026-07-01) [@wysos2026fees]. In
  Tennessee an LLC also owes franchise tax on net worth (minimum $100) and excise tax on earnings
  [@tndor2026fe]; in Washington most businesses owe a gross receipts tax [@wador2026bo].
- **Verdict:** a workable vehicle for a founding circle, but in Missouri the cooperative itself can
  form first, for USD 100 against the LLC's USD 50 [@rsmo3511015] [@mosos2025fees], which keeps
  founding money inside the body members will join (sections 3.8 and 7.3); too thin and too
  exit-prone to be the village's permanent landholder.

### 2.2 Wyoming DAO LLC (W.S. 17-31)

A Wyoming LLC whose articles say it is a decentralized autonomous organization. The statute
requires a conspicuous notice that members' rights "may differ materially" and that smart contracts
and the agreement "may define, reduce or eliminate fiduciary duties and may restrict transfer of
ownership interests, withdrawal or resignation" [@wyoleg2026title17]. Its articles must include a
public identifier of any smart contract used to manage it; management sits with the members or the
members and smart contracts; and "all smart contracts ... shall be capable of being updated,
modified or otherwise upgraded" [@wyoleg2026title17].

Three features matter for a village:

- **Dissolution after a quiet year.** A DAO LLC is dissolved if it "has failed to approve any
  proposals or take any actions for a period of one (1) year" [@wyoleg2026title17]. A landholding
  entity can easily go a year without a formal vote.
- **Forfeiture on withdrawal by default.** Unless the documents say otherwise, a withdrawn member
  "forfeits all membership interests ... including any governance or economic rights"
  [@wyoleg2026title17]. A village must override this with a buyout.
- **Membership by token by default.** Where the documents are silent, anyone who acquires a
  membership interest conferring a vote becomes a member [@wyoleg2026title17]. A village needs the
  opposite: admission by people, not by purchase.

Land in another state means registering there as a foreign LLC as well. Neither rule changed in
2025 or 2026 [@wyoleg2026title17]. The one land-holding DAO LLC found, CityDAO, bought 40 acres
near Cody, Wyoming in 2021 [@citydao2022testimony]; its members voted to keep the land mainly for
conservation, and its governance had stalled by 2023 [@belfer2023citydao]. Verdict: usable as an
operating company, but it adds risk and buys little that a conventional LLC with a good agreement
cannot do.

### 2.3 Wyoming DUNA (W.S. 17-32, 2024; amended 2026)

The Decentralized Unincorporated Nonprofit Association Act took effect 2024-07-01. A DUNA must have
"at least one hundred (100) members joined by mutual consent" for a common nonprofit purpose; it
may make profits but may not distribute them, except reasonable pay, member benefits in line with
its purpose, and repurchase of membership interests [@wyoleg2024duna]. It is a legal entity separate
from its members for contract and tort, may hold real property in its name, and must record a
statement of authority to transfer real property [@wyoleg2024duna] [@wyoleg2026title17]. Members
may be suspended or expelled under the governing principles [@wyoleg2026title17].

A DUNA that falls below 100 members converts automatically to an ordinary Wyoming unincorporated
nonprofit association; that rule was already in the 2024 act [@wyoleg2024duna]. The 2026
amendments (Enrolled Act 21, signed 2026-03-03, effective 2026-07-01) let an administrator serve
whether or not a member, tie membership by default to buying or assuming a membership interest,
and send winding up to other state law or federal law; the 100-member minimum is unchanged
[@wyoleg2026digest] [@wyoleg2026duna] [@wyoleg2026title17]. Alabama and West Virginia passed DUNA
acts in 2026 with the same 100-member floor [@alleg2026duna] [@wvleg2026duna].

Uptake is real but not residential. Nouns DAO, an online art and governance community, adopted the
DUNA in early 2024; a bank then denied it an account because it could not verify DUNA status
[@nouns2025duna]. Uniswap's governance adopted one in an on-chain vote executed 2025-09-12, with a
USD 16.5 million budget for legal defense and tax compliance [@uniswap2025duni]. No residential or
land-holding community using a DUNA was found. Missouri has no unincorporated nonprofit association
act [@revisor2026blockchain], so a DUNA that dropped below 100 would become a kind of entity Missouri
law does not name. The 100-member floor rules it out for a village of 10 to 100. Verdict: watch it
as an outer membership layer (supporters worldwide) in a later phase, not as the landholder.

### 2.4 Utah LLD, Tennessee DO, Vermont BBLLC and New Hampshire DAO

- **Utah** created its own entity, the limited liability decentralized autonomous organization (LLD),
  effective 2024-01-01 [@utahcommerce2024lld]. To form one, the organization must be "deployed on a
  permissionless blockchain", publish its code, have it quality-assured, and run a public
  interface; members are liable only for on-chain contributions, except that members who vote
  against complying with a judgment can be liable for it [@utah2023hb357]. Built for protocols, not
  villages.
- **Tennessee** (2022) lets an LLC elect "decentralized organization" status, managed by members or
  by smart contract [@klgates2022tndao]. Same caveats as Wyoming, inside a candidate state.
- **Vermont** (Act 205 of the 2017 adjourned session) allows a blockchain-based LLC (BBLLC) that "may provide for its governance, in
  whole or in part, through blockchain technology"; the operating agreement must describe the
  ledger, voting procedures, breach protocols and how members join [@vt4173]. Of the three, this is
  the gentlest fit: it is an ordinary LLC that documents its on-chain governance.
- **New Hampshire** (RSA 301-B, effective 2025-07-01) makes a DAO a legal entity that is never
  deemed a partnership, but only one deployed on a permissionless blockchain [@nhgc2025dao]. Like
  Utah's, it is built for protocols.

### 2.5 No entity at all

An unincorporated group that buys land or signs contracts without an entity puts every member at
risk. In 2023 a federal court held that the Ooki DAO, an unwrapped on-chain organization, is a
"person" that can be held liable, and the regulator's order made the founders liable as members for
its violations [@cftc2023ooki]. Private suits since then have gone further: courts have let claims
proceed that the token holders or investors of an unregistered DAO are general partners, personally
liable, in bZx (2023), Lido (2024) and Compound (a second ruling, 2026-08-07) [@casd2023bzx]
[@cand2024lido] [@cand2026compound]. The bZx court noted that the members had chosen not to register
the DAO as an LLC or other limited liability entity [@casd2023bzx]. Asylon should form an entity
before it holds money or signs anything that binds the group.

### 2.6 Housing cooperative and limited-equity cooperative

A cooperative corporation owns the land or leasehold and the buildings; each household owns one
membership share and holds an occupancy agreement (a proprietary lease).

- **Liability:** corporate shield.
- **Entry and exit:** the cooperative admits members; on exit it buys the share back at a set or
  formula price. In Co-op City, shares were sold at $25 each, 18 per room, could not be transferred
  to a non-tenant, pledged or bequeathed except to a surviving spouse, carried one vote per
  apartment, and had to be offered back to the cooperative at the original price on leaving
  [@forman1975]. A limited-equity cooperative is this design with a capped resale price.
- **Securities:** the Court held such shares were not securities because buyers were "attracted
  solely by the prospect of acquiring a place to live, and not by financial returns"
  [@forman1975]. Ten years later the Court explained the line: the Co-op City shares bore none of
  stock's usual traits (dividends contingent on profits, negotiability, the ability to be pledged,
  votes in proportion to shares held, and the capacity to appreciate), while an instrument called
  stock that has them is a security [@landreth1985]. A village share must lack all five.
- **Tax:** a cooperative housing corporation with one class of stock that meets one of three tests
  (80 percent of income from tenant-stockholders, 80 percent of floor area residential, or 90
  percent of spending on the property) passes property tax and mortgage interest deductions through
  to members under section 216 [@usc26s216]. Subchapter T reaches "any corporation operating on a
  cooperative basis" with some exclusions [@usc26s1381]; whether a rural housing and farming
  cooperative is better taxed under Subchapter T, as an ordinary corporation, or both, is a question
  for a tax adviser.
- **State law:** Vermont has a dedicated Cooperative Housing Ownership Act (11 V.S.A. §§ 1581 and
  following) beside its general cooperative chapter [@vt11coop]; Oregon has a general cooperative
  chapter [@orsch62]. Missouri's 1939 cooperative chapter, which allows cooperatives for "goods,
  services, or housing" [@rsmo357010], gained a housing cooperative section in 1998: at least five founders, no shareholder above 20 percent of the par value [@rsmo357015], one
  vote per shareholder [@rsmo357100], and articles acknowledged before a notary and recorded with the
  county [@rsmo357020]. The rest of that chapter is written for farm and store cooperatives (section
  2.15). Other candidate states were not reviewed for housing-specific acts.
- **Expulsion:** New York's highest court applied the business judgment rule to a cooperative that
  terminated a shareholder-tenant's lease for objectionable conduct under a two-thirds vote
  provision, deferring "so long as the board acts for the purposes of the cooperative, within the
  scope of its authority and in good faith" [@pullman2003].
- **Financing:** blanket loans to the cooperative and share loans to members are both possible in
  principle; rural availability is a question for lenders.
- **Verdict:** the best fit for the residential community itself.

### 2.7 Limited cooperative association (ULCAA states)

The Uniform Law Commission's limited cooperative association act can be organized "to pursue any
lawful purpose" and allows both patron member interests and investor member interests; Washington
adopted it in 2019 [@wa2019lca]. Wyoming (2001), Minnesota, Tennessee, Iowa and Wisconsin adopted related
"new generation" cooperative statutes [@uwcc2008lca]. Missouri's statutes contain no "limited
cooperative association" [@revisor2026phrases]; instead its 2011 Missouri Cooperative Associations
Act allows patron and nonpatron (investor) members and any lawful purpose [@rsmo3511000]
[@rsmo3511006] [@rsmo3511087], which is the same idea (section 2.15). An LCA is attractive where
available because it combines cooperative governance with LLC-like flexibility. The one rule for
Asylon: **admit no investor members.** Investor members bring capital in hope of return, which is
exactly what *Forman* said was absent from a housing cooperative [@forman1975].

### 2.8 Community land trust with ground leases

A community land trust owns land permanently and leases it on long, renewable ground leases to the
owners of the homes on it, with a resale formula and a preemptive purchase option. The federal
definition, moved in 2026 into 42 U.S.C. 12704, ties the label to "housing that is permanently
affordable to low- and moderate-income persons" through a ground lease or covenant lasting at least
30 years, plus preemptive purchase options [@usc42s12704]. Asylon would use the CLT *model* (land
held forever by a nonprofit, homes on ground leases, a resale formula, outside trustees on the board)
without claiming the federal label unless it also serves low- and moderate-income households. The
Farm in Tennessee, founded in 1971, sits on 1,750 acres "preserved in a trust" [@farm2026].

- **Securities:** none in the trust itself (a nonprofit has no owners).
- **Tax:** the trust can be a 501(c)(3) only if it serves a public rather than a private interest
  [@cfr501c3]. A land trust serving low- and moderate-income households fits the federal model
  [@usc42s12704]; a trust whose main beneficiaries are its own residents may not qualify; it can still be a taxable nonprofit whose
  only income is modest ground rent. This is a central open question for counsel.
- **Financing:** homes on ground leases can be mortgaged when the lender accepts the lease and resale
  terms; confirm with lenders in the chosen state.
- **Verdict:** the best fit for owning the land.

### 2.9 Nonprofit forms: 501(c)(3), 501(c)(2) and 501(d)

- **501(c)(3)** (education, conservation, research). Donors deduct gifts; donating bitcoin held more
  than a year gives a deduction at fair market value with no gain recognized [@irsvcfaq]; gifts
  claimed above $5,000 need a qualified appraisal [@irs2023cca]. The private benefit rule
  [@cfr501c3] means it should run Asylon's public work (research, the website, courses, conservation)
  rather than house members.
- **501(c)(2)** title-holding corporation: holds title and turns income over to an exempt parent
  [@usc26s501]. Useful only if a 501(c)(3) parent should own land.
- **501(d)** religious or apostolic association with a common treasury: exempt at entity level, with
  members reporting their pro rata share of its income whether distributed or not [@usc26s501]. The
  Tax Court held that Twin Oaks, an income-sharing Virginia commune modeled on *Walden Two*,
  had a common treasury without requiring a vow of poverty [@irs1987cpe]. Twin Oaks has run since
  1967 and has about 85 adults and 15 children [@twinoaks2026]. This form fits only a full
  income-sharing community and requires a religious or apostolic character, which Asylon is not
  aiming for.

### 2.10 Tenancy in common, condominium and private land trusts

- **Tenancy in common:** each co-owner holds an undivided share and can typically ask a court to
  partition the property under state law (confirm for the chosen state). It is the most common
  accidental structure and the most fragile. Avoid it for anything but a
  two-household Phase 0.
- **Condominium:** each household owns its unit in fee plus a share of the common elements, under
  the state's condominium or common interest act. Familiar to lenders and insurers, but the village
  loses control over who buys in, which conflicts with membership and biosecurity.
- **Private (nominee) land trusts:** a trustee holds title for beneficiaries, often for privacy. They
  do not by themselves provide governance or permanence and the rules differ sharply by state.

### 2.11 Comparison

Scores are this track's judgments for a 10 to 100 person village; facts are cited in the sections
above and in `data/entities.json`.

| Option | Holds land | Liability shield | Exit and transfer control | Securities risk | Tax | On-chain fit | Fit as landholder | Fit as member body |
|---|---|---|---|---|---|---|---|---|
| Member-managed LLC | Yes | Yes | Strong by agreement | Low if all manage | Partnership K-1s | By contract | Fair | Good (early) |
| Wyoming DAO LLC | Yes | Yes | Defaults hostile to villages | Low to medium | Partnership K-1s | Native | Poor | Fair |
| Wyoming DUNA | Yes | Yes | Good | Low | Nonprofit, not automatically exempt | Native | Poor (100 members) | Poor now |
| Utah LLD | Yes | Partial | Token-based | Medium | Unclear | Native, public chain required | Poor | Poor |
| Vermont BBLLC | Yes | Yes | Strong by agreement | Low if all manage | Partnership K-1s | Documented | Fair | Good |
| Housing co-op / LEC | Yes or leasehold | Yes | Strong (formula buyback) | Low (*Forman*) | Corporate plus sec. 216 | By contract | Good | Best |
| Limited cooperative association | Yes | Yes | Strong | Low if no investor members | Co-op or partnership | By contract | Good | Best where enacted |
| Missouri cooperative association (RSMo 351.1000) | Yes | Yes | Strong (statutory first right to buy) | Low with patron members only | Partnership by default; may elect corporation | Electronic records and ballots by statute | Good | Best in Missouri |
| Missouri housing cooperative (RSMo 357.015) | Yes | Yes | Weak (unsold shares free after 60 days) | Higher (par value stock) | Corporation | By contract | Fair | Fair |
| Community land trust | Yes, forever | Yes | Ground lease controls | None | Nonprofit; 501(c)(3) uncertain | By contract | Best | Not its job |
| 501(c)(3) | Yes | Yes | Not applicable | None | Exempt, deductible gifts | By contract | Conservation land only | No |
| 501(d) | Yes | Yes | Common treasury | None | Exempt; members taxed pro rata | By contract | Good for communes | Only if income-sharing and religious |
| Tenancy in common | Yes | No | Weak (partition) | Low | Individual | None | Poor | Poor |
| Condominium | Yes | Partial | Weak (open resale) | Low | Individual | None | Fair | Poor |

### 2.12 How the layers fit together

Three workable stacks, in order of preference:

**A. Trust, cooperative, charter (recommended).**

```
Asylon Land Trust (Missouri nonprofit corporation, CLT-style board)
   |  99-year master ground lease, renewal plainly perpetual, use and conservation covenants
   v
Asylon Village Cooperative (Missouri cooperative association, patron members only; one member, one vote)
   |  occupancy agreements, membership shares at formula price
   v
Households (members)          Asylon Institute (501(c)(3), optional, later)
                                 research, school support, conservation easement holder
```

The cooperative owns the homes and systems on leased land, so a member leaving takes their formula
equity, not a piece of the land. If the cooperative ever fails, the land and its covenants survive
in the trust.

**B. Trust plus individually owned homes on ground leases, plus a small cooperative for shared
enterprises.** Closer to a classic CLT and easier to mortgage home by home, but resales become
individual transactions and the village has less say in who comes. In Missouri it also leans hardest
on the land trust's preemptive purchase option, the clause the rule against perpetuities threatens
(section 2.15). Dancing Rabbit in Missouri runs a version of this: members buy a house or lease a
plot from the Dancing Rabbit Land Trust to build on, and a separate nonprofit handles outreach and
gifts [@dancingrabbit2026faq].

**C. One LLC (fallback).** Land, homes and enterprises in one member-managed LLC with the charter as
its operating agreement. Simplest; weakest permanence.

### 2.13 Candidate state differences

Facts only where a source was opened; "not reviewed" marks gaps a lawyer must fill.

| State | Entity law of note | Entity-level taxes noted | Agricultural valuation | Homeschool (HSLDA summary) | Raw milk (FTCLDF, 2026-07) |
|---|---|---|---|---|---|
| Alaska | Not reviewed | Not reviewed | Not reviewed | No notice or assessment except option 4 [@hslda2026alaska] | Retail, on-farm, off-farm and herd shares legal with annual registration [@ftcldf2026rawmilk] |
| Idaho | UETA [@idaho2850ueta] | Not reviewed | Over 5 contiguous acres actively devoted to agriculture [@idaho63604] | No notice; no assessment [@hslda2026idaho] | Retail and on-farm with permit; herd shares registered [@ftcldf2026rawmilk] |
| Washington | LCA act (2019) [@wa2019lca]; UETA [@warcw180ueta] | B&O gross receipts tax [@wador2026bo] | Income tests by parcel size, e.g. $200 per acre for 5 to 20 acres [@rcw8434020] | Notice and assessment [@hslda2026washington] | Retail with license [@ftcldf2026rawmilk] |
| Oregon | General cooperative chapter [@orsch62] | Not reviewed | Exclusive farm use zone land in farm use [@ors308a062] | Notice and assessment [@hslda2026oregon] | On-farm only from very small herds; goat and sheep retail [@ftcldf2026rawmilk] |
| Montana | Not reviewed | Not reviewed | 160+ acres with no residential use, or 20 to 160 acres with $1,500 farm income [@mca157202] | Notice; no assessment [@hslda2026montana] | On-farm and delivery from small dairies [@ftcldf2026rawmilk] |
| Vermont | BBLLC [@vt4173]; blockchain evidence statute [@vt1913]; housing co-op act [@vt11coop] | Not reviewed | Generally 25+ acres, smaller with income [@vt323752] | Notice and assessment [@hslda2026vermont] | On-farm; prepaid delivery [@ftcldf2026rawmilk] |
| Maine | Not reviewed | Not reviewed | 5+ acres and $2,000 farm income, counting home use [@mrs361102] | Notice; assessment under option 1 [@hslda2026maine] | Retail, on-farm, off-farm [@ftcldf2026rawmilk] |
| New Hampshire | Not reviewed | Not reviewed | Current use value for farm and forest land [@nhrsa79a2] | Notice and assessment [@hslda2026newhampshire] | Retail, on-farm, direct delivery [@ftcldf2026rawmilk] |
| Tennessee | DO LLC [@klgates2022tndao]; blockchain signatures and smart contracts [@tn4710202] | Franchise (net worth) and excise tax on LLCs [@tndor2026fe] | Not reviewed | Notice; assessment only in options 1 and 2a [@hslda2026tennessee] | Herd shares only, by statute [@ftcldf2026rawmilk] |
| Missouri | Cooperative Associations Act (2011) [@rsmo3511000]; housing cooperative section [@rsmo357015]; UETA [@rsmo432230]; no DAO or LCA statute [@revisor2026blockchain] [@revisor2026phrases] | Not reviewed at entity level; individuals' capital gains subtracted from 2025 [@rsmo143121] | Agricultural use value, dwellings excluded [@rsmo137017]; assessed at 12 percent of value against 19 percent residential [@rsmo137115] | No notice [@hslda2026missouri] | On-farm and off-farm direct; no grocery retail [@ftcldf2026rawmilk] |

Two points stand out. Tennessee taxes LLCs at the entity level on net worth and earnings, which
favors a nonprofit landholder and a cooperative there [@tndor2026fe]. Montana's large-parcel
agricultural class excludes parcels "devoted to a residential ... use" [@mca157202], so a village
should expect homesites to be carved out and valued as residential everywhere.

### 2.14 New Zealand and Canada

- **New Zealand.** From 2026-04-06 the Incorporated Societies Act 2022 is the only act for
  incorporated societies, after a reregistration window that closed 2026-04-05
  [@nzcompanies2026is]. Overseas persons may need consent to buy sensitive land or a home to live in
  [@linz2026oia], which makes the founders' residency status the first legal question. A NZ stack
  would likely be a land-owning trust or company plus a society or cooperative for members, to be
  confirmed by NZ counsel.
- **Canada.** The federal ban on non-Canadians buying residential property excludes property outside
  census agglomerations and census metropolitan areas, per regulations current to 2026-11-12
  [@canada2023nonres], so most rural land is outside it. Housing cooperatives and land trusts are
  provincial; provincial counsel would pick the forms.

### 2.15 Missouri, the second backup

Missouri was the chosen first site until 2026-12-01, when the review of the choice
([primary review](sites/primary-review.md)) made Uruguay the first choice and kept the Ozarks as a
backup, the place American households can start now. Re-examined on 2026-11-30 from the Revised
Statutes of Missouri and Missouri appellate opinions. A
Missouri lawyer must still confirm each point; the questions are in section 7.6.

**Which form holds the homes.** Missouri has no stand-alone housing cooperative act (only a 1998
section in its 1939 cooperative chapter) and no uniform limited cooperative association act
[@revisor2026phrases]. Four forms could do the job:

| Form | Statute | For | Against |
|---|---|---|---|
| Cooperative association (recommended) | Missouri Cooperative Associations Act, RSMo 351.1000 to 351.1228, 2011 [@rsmo3511000] | Any lawful purpose; patron members only unless the articles or bylaws create investor interests; statutory transfer limits and buyback; electronic records and ballots | New to most lenders; federal tax classification needs a choice |
| Housing cooperative | RSMo 357.015 within the 1939 chapter 357 [@rsmo357015] | Written for housing; a corporation with stock, the shape section 216 expects | Par value stock, capped dividends, profits paid out yearly, unsold shares freed after 60 days [@rsmo357130] |
| Business corporation run as a cooperative | RSMo chapter 351 | Familiar; one class of stock suits section 216 | Shares called stock invite *Landreth* [@landreth1985]; USD 20 online annual report [@mosos2025fees] |
| Mutual benefit nonprofit corporation | RSMo chapter 355 [@rsmo355066] | No stock; familiar | Any payment of income or profit to members is a distribution under the chapter, so a formula buyout needs counsel's design |

The Missouri Cooperative Associations Act fits the plan closely:

- A cooperative forms when its articles are filed with the Secretary of State, for a USD 100 fee set
  in the statute, and lasts perpetually unless the articles say otherwise [@rsmo3511015]. It may
  pursue any lawful purpose for its members' mutual welfare [@rsmo3511006].
- A membership interest is personal property and gives no claim to any specific property of the
  cooperative, so a departing member cannot ask for a piece of land; it issues only once its price
  is paid, which fits a share held in escrow through the provisional year; members are not liable
  for the cooperative's debts merely as members [@rsmo3511087].
- Each patron member has one vote; the board may allow mail and electronic ballots [@rsmo3511117];
  and within the Act an electronic record or signature cannot be refused effect for being electronic
  [@rsmo3511222].
- The articles or bylaws may restrict transfers and give the cooperative the first right to buy any
  interest offered; a member's creditor can only charge the member's financial rights; and the
  cooperative has the first right to buy back a deceased member's interest from the estate
  [@rsmo3511132]. These are the charter's exit and succession rules, already in statute.
- Investor (nonpatron) members exist only if the articles or bylaws create them [@rsmo3511087].
  Asylon's articles should authorize none.
- The board may build reserves; income beyond reserves goes to patron members by patronage, at least
  yearly unless the bylaws say otherwise [@rsmo3511147]. The bylaws should say that surpluses go to
  reserves and lower dues, as the charter does.
- A cooperative with fifty or fewer members may have three directors [@rsmo3511045]. No annual
  registration report appears among the Act's sections [@rsmo3511000].
- **Tax, an open question.** The Act calls a cooperative "chartered", not incorporated. Federal rules
  treat an entity as a corporation outright only when its statute calls it incorporated or a
  corporation [@cfr77012]; otherwise an entity with two or more members is a partnership unless it
  elects otherwise [@cfr7701]. On this reading the cooperative files partnership returns by default
  and can elect to be taxed as a corporation, which opens Subchapter T [@usc26s1381]. Section 216
  [@usc26s216] helps only members who itemize; whether it reaches membership interests in an
  association that elected corporate status is for a tax adviser.

The chapter 357 housing cooperative is the fallback for counsel who prefer a plain corporation with
stock. Its 1939 rules need work: at least 10 percent of net profits go to a reserve until it reaches
half the paid-up capital, dividends on capital are capped at 10 percent, the rest is paid out to
patrons at least once a year, and a bylaw that routes a departing member's shares through the board
cannot buy below book value without the holder's consent and lapses after sixty days, after which the
owner may sell to anyone [@rsmo357130]. Its articles must be acknowledged before a notary and
recorded with the county recorder [@rsmo357020], at USD 50 for the first USD 50,000 of capital stock
[@rsmo357060].

**The land trust.** A Missouri nonprofit corporation is either a public benefit or a mutual benefit
corporation [@rsmo355066]: public benefit if it will seek 501(c)(3) status, mutual benefit if it
stays a taxable nonprofit. Articles cost USD 25 and the annual registration report USD 10 online
(schedule revised 2025-01) [@mosos2025fees]. No Missouri statute mentions community land trusts
[@revisor2026phrases], so the CLT model rides on the articles, the bylaws and the lease.

**The ground lease and the rule against perpetuities.** Missouri still applies the common law rule to
preemptive rights such as rights of first refusal. A statute lets a court keep the valid parts of an instrument or reform
the offending clause [@rsmo442555], and another lifts the rule only for trusts whose trustee can sell
[@rsmo456025]. Two appellate opinions set the frame:

- *Hensley-O'Neal v. Metropolitan National Bank* (Southern District, 2009, a Taney County case):
  "A contract granting a preemptive right is subject to the rule against perpetuities." A right of
  first refusal that bound heirs and assigns with no time limit was void, the reformation statute did
  not save it, and the court noted that a preemption personal to the parties would have been valid
  [@moapp2009hensley].
- *West 39th Street v. Lina* (Western District, 2024): covenants for perpetual renewal of a lease
  "are valid when clearly expressed", and "perpetual leases are an exception to both the rule against
  perpetuities and the rule against restraint on alienation"; but Missouri courts lean against
  perpetual rights unless the intent is unmistakable [@moapp2024west39th].

Drafting rules that follow, for a Missouri lawyer to confirm:

1. Write the master lease's term and its renewal in unmistakable words: a 99-year term, renewable at
   the cooperative's option, perpetually.
2. Put resale and use control inside the lease (no assignment or sublease without the land trust's
   consent; occupancy by cooperative members only), not in a free-standing option. *West 39th Street*
   concerned a renewal option, so counsel must confirm that consent and use terms in a lease get the
   same protection.
3. Any purchase option or right of first refusal the land trust keeps over the buildings must vest,
   if ever, within a perpetuities period: for example, expiring 21 years after the death of the last
   survivor of named people living when the lease is signed [@moapp2009hensley].
4. Inside the cooperative, rely on the statutory first right to buy back interests [@rsmo3511132]
   rather than a common law option.

This is a second reason to prefer stack A (one master lease to the cooperative) over stack B (a
ground lease and purchase option for every house) in Missouri.

**Recording and notarization.** Deeds and leases still need acknowledgment for recording. Missouri
allows acknowledgments by remote online notarization [@rsmo4861140], and electronic records satisfy
recording requirements for documents recorded under chapters 442 and 443 [@rsmo59568], but each
county recorder decides whether to accept electronic recording at all [@rsmo59563]. Ask the Ozark and
Douglas county recorders before planning a remote closing.

**Property tax.** Missouri exempts property used exclusively for purposes purely charitable and not
held for profit, but not property held as an investment [@rsmo137100]. The revisor's annotation to
that section records a 1969 Missouri Supreme Court decision that a self-supporting nonprofit housing
project for low-income elderly people was not exempt [@rsmo137100]. A land trust that leases land to
its own residents at cost should expect to be taxed. Missouri assesses residential real property at
19 percent of true value, agricultural at 12 percent and other property at 32 percent
[@rsmo137115]; homes are residential [@rsmo137016], and farmland is valued for its farm use with
dwellings and their land excluded [@rsmo137017]. The same exemption section exempts solar energy
systems not held for resale [@rsmo137100].

**Securities.** Missouri's act counts as an investment contract an investment in a common enterprise
with profits expected "primarily" from others' efforts [@rsmo4091102], a wider phrase than *Howey*'s
"solely" [@howey1946]. It exempts a member's interest in a cooperative "organized and operated as a
nonprofit membership cooperative under the cooperative laws of a state", except interests sold to
people who are not bona fide members [@rsmo4092201]. A cooperative that runs at cost, pays no
dividends on capital and sells interests only to admitted members has an argument for that
exemption; counsel should confirm it. The exemption needs a cooperative that already exists, and it
governs only buyers in Missouri: households from other states bring their own states' law
[@rsmo4092202]. For founders' loans, Missouri exempts a single issue sold to no more than 25 Missouri
purchasers in 12 months without general solicitation [@rsmo4092202], beside the federal routes in
section 3.3. Section 3.8 applies all of this to the founding fund and the escrowed pledges.

**Money transmission.** Missouri adopted the Money Transmission Modernization Act in 2024
[@rsmo361900]. It defines monetary value as any medium of exchange, whether or not redeemable in
money, and money transmission as including receiving money or monetary value for transmission;
neither its definitions nor its exemptions name virtual currency [@rsmo361906]. An escrow agent who
holds one key of a 2-of-3 multisig and cannot move coins alone has an argument that it receives
nothing, as FinCEN reasons federally [@fincen2019cvc], but no Missouri ruling says so. The agent
should have a Missouri opinion before it signs.

**State tax on bitcoin.** For tax years from 2025, Missouri subtracts all of an individual's federal
capital gains from Missouri adjusted gross income [@rsmo143121]. A Missouri member who contributes
appreciated bitcoin to the cooperative still recognizes federal gain (section 3.6) but owes no Missouri
income tax on it.

**Fair housing.** Missouri's act adds ancestry to the federal protected classes and requires
accessible design in covered multifamily buildings (section 6.7) [@rsmo213040].

**Precedent.** Dancing Rabbit has run in Missouri since 1997 on this pattern: members buy a house or
lease a plot from the Dancing Rabbit Land Trust, and a separate nonprofit receives gifts for
education and research [@dancingrabbit2026] [@dancingrabbit2026faq].

**What the Missouri stack costs to form and keep.** State fees are small: USD 25 for the land trust's
articles and USD 100 for the cooperative's [@mosos2025fees] [@rsmo3511015], and USD 10 a year for the
land trust's online report, with none listed for the cooperative [@mosos2025fees] [@rsmo3511000]. The
cost model reads these from `data/inputs/legal.json`; attorney time, tax returns and insurance
dominate the totals.

## 3. Securities, money transmission and tax

### 3.1 Membership as a right to live, not an investment

*Howey* defines an investment contract as an investment of money in a common enterprise "with
profits to come solely from the efforts of others" [@howey1946]. *Forman* applied it to cooperative
housing: "when a purchaser is motivated by a desire to use or consume the item purchased ... the
securities laws do not apply" [@forman1975]. Asylon's membership should copy the facts that won
*Forman*:

1. One membership share per household, priced by a published formula, never by bidding.
2. The share is tied to residence: it cannot be sold to a non-member, pledged, or bequeathed except
   under the charter's succession rules.
3. One member, one vote, regardless of capital put in.
4. On exit the cooperative buys the share back at the formula price; there is no secondary market.
5. No dividends on capital. Surpluses go to reserves, lower dues, or patronage refunds in proportion
   to use or work.
6. All recruiting material says what Asylon is: a place to live and a community to belong to. It
   never promises appreciation, yield or bitcoin upside.

Together these strip the share of the five traits of stock the Court listed in *Landreth*: no
dividends on capital, no negotiability, no pledging, one vote however much was paid, and no
appreciation beyond the formula [@landreth1985]. Missouri's own act is stricter on its face,
counting profits expected "primarily" (not "solely") from others' efforts, and it has an exemption
for interests in member cooperatives sold only to members (section 2.15) [@rsmo4091102]
[@rsmo4092201].

### 3.2 What would turn it into a security

- **Investor members** or passive funders who expect a return (relevant to LCAs and LLCs).
- **Member loans on notes.** A note is "presumed to be a 'security'" under *Reves*, rebuttable only
  if it strongly resembles a recognized non-security category [@reves1990]. Founders who lend the
  village money should take legal advice first.
- **Money taken before the cooperative exists.** A subscription to an organization not yet formed is
  named as a security in both the federal and Missouri definitions [@forman1975] [@rsmo4091102];
  section 3.8 covers the founding fund and escrowed pledges.
- **Rental pools** in which absent members earn income from units the village manages.
- **Tokens** that represent economic rights and can be traded.

### 3.3 If an offering is ever needed

- **Rule 506(b):** unlimited amount, no general solicitation, no more than 35 purchasers who are not
  accredited investors in any 90-day period [@cfr230506] [@cfr230501]. It is the one route here that
  works for buyers in several states at once (section 3.8).
- **Regulation Crowdfunding:** up to $5,000,000 in 12 months through a registered portal, with
  per-investor limits [@cfr227100].
- **Intrastate:** section 3(a)(11) [@usc77c] and Rule 147A, which requires the issuer to be resident
  and doing business in the state and to meet 80 percent revenue, asset or proceeds tests
  [@cfr230147a]. State registration or exemption is still needed; Missouri exempts a single issue
  sold to no more than 25 Missouri purchasers in 12 months without general solicitation
  [@rsmo4092202].

### 3.4 Federal crypto law, 2025 to 2026

The GENIUS Act (Public Law 119-27, signed 2025-07-18), the first federal digital asset statute,
regulates payment stablecoins, which it defines by an issuer's duty to redeem them for a fixed
amount, and it exempts transactions through a wallet that facilitates a person's own custody
[@congress2025genius] [@latham2026crypto]. Bitcoin has no issuer, so the act does not touch a
village that holds it. The CLARITY Act (H.R. 3633), which would split digital asset oversight
between the CFTC and SEC, passed the House 294 to 134 on 2025-07-17 [@house2025roll199] and cleared
the Senate Banking Committee 15 to 9 on 2026-05-14 [@senatebanking2026clarity]. On 2026-09-15 the
Senate rejected cloture on the motion to proceed, 49 to 50 [@senate2026vote234]; a motion to
reconsider was entered the same day, so the vote can return, but no later action was recorded as of
2026-11-30 [@congress2026hr3633]. In DLA Piper's reading enactment in 2026 is "nearly" eliminated
[@dlapiper2026clarity]. None of this changes the analysis above: Asylon's membership is a housing and
community interest, and bitcoin held by the village is a treasury asset, not an offering.

### 3.5 Money transmission

FinCEN's 2019 guidance says a provider of un-hosted multiple-signature wallets that only adds a
second authorization key "is not a money transmitter because it does not accept and transmit
value"; a party that also hosts the wallet, keeps value as entries in its own accounts, or "maintains
total independent control of the value" is one [@fincen2019cvc]. Federal rules also exclude a person
that "accepts and transmits funds only integral to the sale of goods or the provision of services"
[@cfr1010100]. That guidance was still current at 2026-11-30, and in October 2026 FinCEN withdrew its
2020 proposal to require reporting and identity checks on transactions with unhosted wallets
[@fincen2026unhosted]. State law runs in parallel: 35 states had adopted the model Money
Transmission Modernization Act in whole or part as of August 2026 [@womble2026mtma], Missouri among
them in 2024, with a definition of monetary value broad enough to reach bitcoin (section 2.15)
[@rsmo361900] [@rsmo361906].

Design rules that follow:

- The village holds **its own** funds only. It never holds members' bitcoin, never runs an internal
  balance redeemable for bitcoin, and never pays third parties on members' behalf from pooled member
  funds.
- **Escrow for member commitments** is a 2-of-3 multisig where the member holds one key, the
  cooperative one, and an independent escrow agent one, with a timelocked path that returns the
  coins to the member after a set date if the conditions are not met. No single party, including
  the village, has total independent control.
- **Dues and buy-ins** paid in bitcoin are payments for the village's own services and membership,
  not transmission.
- Counsel should still confirm the escrow agent's status under the chosen state's money transmitter
  law.

### 3.6 Tax on contributing appreciated bitcoin

Bitcoin is property for federal tax [@irs2014n21]. What happens on contribution depends on where it
goes:

| Bitcoin goes to | Member's tax result | Source |
|---|---|---|
| Cooperative, for a membership share or to pay dues | Exchange of property: member recognizes gain or loss equal to value received minus basis | [@irsvcfaq] |
| LLC taxed as a partnership, for an interest | Generally no gain (section 721), unless the partnership would be an investment company if incorporated, a real risk when contributions are mostly marketable assets such as bitcoin | [@usc26s721] |
| 501(c)(3) Institute, as a gift | No gain; deduction at fair market value if held more than one year; qualified appraisal above $5,000 | [@irsvcfaq] [@irs2023cca] |
| Escrow multisig with a member key | Usually no disposition while the member keeps beneficial ownership and a refund path (counsel to confirm) | Judgment |

How to account for it in practice: the portal records the date, amount, the member's own statement
of basis, and the dollar value at receipt from a named price source; the cooperative books the
receipt at fair value. A member contributing low-basis bitcoin should consider giving it to the
Institute (no gain) or selling it and contributing dollars, after their own tax advice.

What changed in 2025 and 2026:

- **Missouri.** For tax years from 2025 an individual's federal capital gains are subtracted in full
  from Missouri income [@rsmo143121], so for a Missouri resident the gain on a contribution is
  federal only.
- **Broker reporting.** Brokers report gross proceeds on Form 1099-DA for sales from 2025-01-01 and
  basis for certain sales from 2026-01-01 [@irs2026digital]; the separate rule that would have made
  decentralized finance front ends brokers was voided by Congress in April 2025
  [@congress2025cra]. A member who sells through an exchange to fund a share will get a 1099-DA; a
  direct transfer of bitcoin to the cooperative does not create one, but the member must still
  report the gain.
- **Cash reporting.** Businesses need not count digital assets toward the USD 10,000 Form 8300
  threshold until regulations say so [@irs2024a244]; none had been issued by 2026-11-30.
- **Gifts to the Institute.** From tax years after 2025, an itemizing donor deducts only the part of
  their gifts above 0.5 percent of their contribution base, the value of itemized deductions is
  trimmed for the top bracket, and the new deduction for people who do not itemize covers cash only
  [@congress2025obbba] [@usc26s170]. A gift of long-held bitcoin still avoids the gain
  [@irsvcfaq], and a claim above USD 5,000 still needs a qualified appraisal [@irs2023cca].
- **Itemizing at all.** The cap on deducting state and local taxes rose to USD 40,000 for 2025 and
  USD 40,400 for 2026, phasing down at high incomes and returning to USD 10,000 from 2030
  [@congress2025obbba]. That bears on whether a member's section 216 share of the cooperative's
  property tax is worth anything to them; most members who take the standard deduction gain nothing
  from section 216.

### 3.7 Holding bitcoin on the balance sheet

- **Accounting:** ASU 2023-08 requires in-scope crypto assets at fair value with changes in net
  income, presented separately, for fiscal years beginning after 2024-12-15, for all entities
  [@rsm2023asu].
- **Tax at the entity:** a cooperative or corporation pays tax on realized gains; an LLC passes them
  to members' K-1s; an exempt Institute generally excludes gains on property other than inventory
  from unrelated business income [@usc26s512].
- **Reporting:** domestic entities no longer file beneficial ownership reports under the Corporate
  Transparency Act since FinCEN's 2025-03-21 interim final rule [@fincen2025boi], made final on
  2026-08-14 [@fincen2026boi]. A Missouri land trust, cooperative or LLC files nothing.
- **Policy (design):** keep 12 months of dollar obligations (taxes, insurance, loan payments) in
  dollars; hold long-term reserves in bitcoin under a written treasury policy; spend from the
  multisig only on recorded resolutions.

### 3.8 Money in the founding stage

Re-examined on 2026-11-30 for the roadmap's founding stage. The roadmap asks each founding household
for two kinds of money before there is a home to live in: a modest founding fund that pays for the
checks on land and may be lost, and larger capital pledged into a per-member escrow that is released
to buy land only when every check passes. A self-developing cohousing group in Port Townsend,
Washington, learned what that can mean. Its lawyers told it "we're not selling houses, because they
haven't been built yet. We are selling memberships or an interest in an organization that plans to
build houses ... In the financial world, this is called selling a security." The route it used let it
sell only to people whose primary residence was in Washington, with an up-to-date offering
memorandum, and six months spent "thinking we were selling houses" "cost lots of time and dollars to
straighten out the mess". The group had formed a cooperative association, so the form alone did not
settle the question there [@salmon2016quimper]. That is one group's account of advice under another
state's law, not a ruling, but the facts are close to Asylon's.

**How the tests apply.**

- **Federal law.** When a buyer is "motivated by a desire to use or consume the item purchased ... the
  securities laws do not apply". *Forman* itself concerned cooperative shares sold while the
  apartments were still being planned, and held them not securities because the buyers wanted a
  place to live. But the Court also stressed that the purchase was "in effect ... a recoverable
  deposit" and that buyers took "no risk in any significant sense" [@forman1975]. Asylon's founding
  fund is at risk by design, and capital released from escrow is spent on land and then on building.
- **The words of the statutes.** The federal definition and Missouri's both name a "preorganization
  certificate or subscription" as a security [@forman1975] [@rsmo4091102]. A pledge to a cooperative
  that does not yet exist is exactly that, whatever it is called.
- **Missouri.** An investment contract is counted when profits are expected "primarily", not solely,
  from others' efforts, and an interest in a limited liability company may be one [@rsmo4091102].
  The exemption for member interests needs a cooperative "organized and operated as a nonprofit
  membership cooperative" and covers sales only to its bona fide members [@rsmo4092201]. An offer is
  regulated as well as a sale: an "offer to sell" includes any solicitation of an offer to buy
  [@rsmo4091102].
- **Other states.** Missouri's act reaches buyers in Missouri; a sale to someone neither resident nor
  present in Missouri is exempt there only if it is lawful where that buyer is [@rsmo4092202]. Each
  household brings its own state's securities law with it. *Forman* noted, and did not adopt, a wider
  "risk capital" test used by the California Supreme Court [@forman1975]; in a state that applies
  such a test, money put at risk to start a venture can be a security even with no hope of profit.
- **Loans.** Member loans are no safer than equity. In *Reves* the demand notes that a farmers'
  cooperative sold to its own members, and to others, to fund its business were securities; a note
  is presumed to be one unless it strongly resembles a listed exception such as consumer financing or
  a home mortgage [@reves1990].

**What each piece of money is, on this reading.**

1. **The founding fund** is least likely to be a security when it is a shared expense, not an
   investment: equal contributions by members of a cooperative that already exists, spent only on
   named checks (title, water, soil, survey and the lawyers) by decision of everyone who paid, with no
   share, no interest and no credit toward a later buy-in, and any unspent balance returned in
   proportion. No one expects a profit, and the payers manage it themselves. It is still money at
   risk, which is why the state each household lives in matters.
2. **Escrowed capital** is the price of a membership in the cooperative, paid in advance. If the
   cooperative already exists, the charter is adopted, and the membership has the traits in section
   3.1, a Missouri member has both the *Forman* argument and the Missouri cooperative exemption.
   Escrow protects the money; it does not change what is being bought.
3. **Member loans** to buy land or build should be treated as securities and need an exemption in
   every lender's state.

**Structures that let households from several states join.**

- **Form the cooperative first,** before any offer of membership capital and before the founding fund
  is collected (section 7.3). That removes the "preorganization" problem, makes every payer a bona
  fide member, and puts the issuer, the escrow's second key holder and the future leaseholder in
  place from the start.
- **A written opinion** from a securities lawyer that the founding fund and the memberships are not
  securities in each paying household's state, where counsel can give one.
- **Rule 506(b) where counsel cannot.** Sales under it are treated as not involving a public offering.
  It allows no more than 35 purchasers in any 90 days, not counting accredited investors or a spouse
  or relative who shares the purchaser's home; each purchaser who is not accredited must, alone or
  with a purchaser representative, be able to judge the merits and risks, and must receive the
  specified disclosure a reasonable time before the sale. There may be no general solicitation or
  general advertising, and Form D is due within 15 days of the first sale [@cfr230506] [@cfr230501]
  [@cfr230502] [@cfr230503]. A security sold this way is a federal covered security: states may
  require only notice filings and fees, and keep their power to act against fraud [@usc77r].
  Missouri's notice filing section lets a rule require a copy of Form D, a consent to service and a
  USD 100 fee within fifteen days of the first Missouri sale [@rsmo4093302]. Of the routes reviewed,
  this is the one that works in every state at once.
- **Not the routes that stop at a border.** Missouri's 25-purchaser exemption counts only Missouri
  purchasers [@rsmo4092202], and the federal intrastate exemptions limit buyers to one state
  [@usc77c] [@cfr230147a]. Either repeats the Port Townsend group's limit. Regulation
  Crowdfunding permits public offers through a registered portal, with filings and disclosure out of
  scale for a dozen households [@cfr227100].
- **Gifts** carry no securities risk but give the giver no claim at all, so they cannot fund members'
  homes.

**The public site.** Rule 506(b) and Missouri's limited offering exemption both forbid general
solicitation [@cfr230502] [@rsmo4092202], and asylon.space and its portal are public. Nothing on
them should offer memberships or the founding fund, or describe either as an investment. Counsel
should decide whether the portal's non-binding pledges of capital, recorded by anyone who signs in,
must be withdrawn or reworded before a private offering begins. Exempt or not, every offer is subject
to the fraud rules, so each statement about cost, risk and timing must be accurate and complete
[@rsmo4095501] [@usc77r].

**What a securities lawyer must approve before any money is taken, or any offer of it is made:**

1. A written view on whether the founding fund, the membership, the escrowed subscription and any
   member loan are securities, under federal law and in the state of every household asked to pay.
2. The exemption relied on for each, and how its conditions will be met: purchaser counts,
   sophistication or a purchaser representative, no general solicitation, Form D, and each state's
   notice filing and fee.
3. The disclosure each household receives before paying: the charter, the buyout formula, the use of
   funds, the escrow terms and the risks, saying plainly that the founding fund can be lost and that
   released capital is at risk until the village is built.
4. The subscription agreement and the escrow agreement, including the release conditions and what
   happens to each pledge if the round fails.
5. The wording of the public site and the portal, and a rule that no one is paid for bringing in
   members (Missouri's exemption bars commissions to anyone unregistered) [@rsmo4092202].
6. Whether the cooperative qualifies for Missouri's nonprofit membership cooperative exemption
   [@rsmo4092201].

## 4. Signatures, records and enforceability

### 4.1 E-SIGN and UETA

E-SIGN says a signature, contract or record in interstate commerce may not be denied legal effect
solely because it is electronic [@esign7001]. The states have their own Uniform Electronic
Transactions Acts; Missouri's says a record, signature or contract may not be denied legal effect
solely because it is electronic [@rsmo432230], and Idaho and Washington are other examples
[@idaho2850ueta] [@warcw180ueta]. The Missouri Cooperative Associations Act repeats the rule for the
cooperative's own records and allows electronic ballots [@rsmo3511222] [@rsmo3511117]. A member who
signs the charter with a cryptographic key, after agreeing to do business electronically, has signed
it.

### 4.2 State laws on blockchain records and smart contracts

| State | Statute | What it does |
|---|---|---|
| Arizona | A.R.S. 44-7061 | Blockchain-secured signatures and records are electronic signatures and records; "Smart contracts may exist in commerce" [@azleg447061] |
| Tennessee | T.C.A. 47-10-201, 202 | Same, for distributed ledger technology; no denial of effect solely because a smart contract executed the contract [@tn4710202] |
| Vermont | 12 V.S.A. 1913 | Blockchain records self-authenticating with a declaration; presumed authentic, dated and attributed, but the presumption "does not extend to the truthfulness, validity, or legal status of the contents" [@vt1913] |
| Wyoming | W.S. 17-16-625; 17-31 | Corporate shares as "certificate tokens" on a blockchain; DAO operating agreements may be smart contracts [@wyoleg2026title17] |
| Illinois | Blockchain Technology Act | Exists, but the official text could not be retrieved for this review; not relied on |

The Vermont limit is the right mental model everywhere: a chain can prove that a document existed,
who signed it and when; it cannot prove the document is fair, lawful or what the parties meant.

### 4.3 What still needs paper, a notary or the recorder

- **Wills, codicils and testamentary trusts; adoption, divorce and family law; most of the UCC;
  court papers; notices of utility cutoff, foreclosure or eviction on a primary residence;
  insurance cancellations** are outside E-SIGN [@esign7003]. Members' wills and guardianship
  nominations stay conventional.
- **Deeds and ground leases** must be acknowledged before they can be recorded; Idaho's rule is
  typical [@idaho55805]. E-SIGN allows an electronic notarization where state law provides for it
  [@esign7001]; Missouri allows acknowledgments by remote online notarization [@rsmo4861140] but
  leaves electronic recording to each county recorder [@rsmo59563], and a hash on Bitcoin is never a
  substitute for the county record.
- **Corporate records** the statute requires (articles, bylaws, minutes, member register) are kept
  conventionally, with the on-chain hash as a tamper-evident index of them.

### 4.4 Ricardian agreements, binding by reference

A Ricardian contract, in Ian Grigg's definition, is "a single document" that is readable by people
and by programs, digitally signed, and tied to a unique secure identifier, its hash
[@grigg_ricardian]. Asylon's pattern:

1. Every agreement (charter, occupancy agreement, escrow terms, treasury resolution) is a plain-text
   document with a version number.
2. Its SHA-256 hash is computed; members sign the hash with their keys; the hash is committed to the
   Bitcoin blockchain with an open timestamping standard [@opentimestamps].
3. The cooperative's bylaws and each occupancy agreement contain a clause such as: *"The Charter,
   identified by its version number and SHA-256 hash recorded in the Register, is incorporated in
   this agreement by reference. If the text of the Charter and any code, transaction or automated
   process differ, the text controls. A record signed with a member's registered key, or through the
   member's verified email sign-in, is that member's signature for all purposes permitted by law."*
4. Escrow and treasury scripts implement the text: multisig thresholds, and timelocks using the
   deployed CHECKLOCKTIMEVERIFY and CHECKSEQUENCEVERIFY opcodes for absolute and relative locks
   [@bip65] [@bip112]. The script is evidence of what was agreed, never the agreement itself.
5. The Register keeps the plain text, the hash, the signatures, the timestamp proof and the
   superseded versions, so any member or court can verify the chain of amendments.

### 4.5 Mapping the Bitcoin mechanisms to legal documents

| Mechanism | What it does | Legal document that governs it |
|---|---|---|
| Signed pledge | Records a member's intention, no funds move | Pledge terms: non-binding until a membership agreement is signed |
| Escrow multisig (2-of-3, refund timelock) | Holds a member's commitment until a condition (for example, land closing) | Escrow agreement (Ricardian) naming the agent, conditions, refund date |
| Treasury multisig (for example 3-of-5 stewards, timelocked recovery keys) | Holds the cooperative's reserve | Treasury policy and board resolutions; stewards' duties in the bylaws |
| Timestamped Register | Proves versions of the charter, votes and minutes | Bylaws clause adopting the Register as the official record index |
| Formula buyout | Pays a leaving member | Occupancy agreement and charter buyout schedule |

### 4.6 Arbitration

A written arbitration clause in a contract involving commerce is "valid, irrevocable, and
enforceable, save upon such grounds as exist at law or in equity for the revocation of any contract"
[@usc9s2], and the Supreme Court has held that the FAA preempted a California rule treating
class-arbitration waivers as unconscionable [@concepcion2011]. Limits Asylon must build in:

- At the claimant's election, a predispute arbitration clause cannot be enforced for sexual assault
  or sexual harassment disputes [@usc9s402]. The charter should say so plainly.
- Crimes go to the police and child protection concerns go to the state; in Idaho, for example, the
  duty to report suspected child abuse extends to any "other person having reason to believe"
  [@idaho161605]. No internal process may delay or replace a report.
- Arbitration should be the last rung of the ladder (section 5.4), with a named neutral body,
  costs shared or borne by the cooperative, and a seat in the village's state.

### 4.7 Exit, buyout and expulsion clauses

Courts enforce these when they are written down in advance, applied in good faith, follow the
documented process and pay a fair price. *Pullman* upheld a cooperative's expulsion under a
two-thirds vote provision; the court acknowledged that board powers "could lead to abuse through
arbitrary or malicious decisionmaking, unlawful discrimination or the like" and deferred only after
finding no sign of "bad faith, arbitrariness, favoritism, discrimination or malice" [@pullman2003]. Statutes back the approach: Wyoming dissociates an LLC member expelled
under the operating agreement [@wyoleg2026title17], and a DUNA may suspend or expel under its
governing principles [@wyoleg2026title17]. Removing a resident from a dwelling will still usually
require the state's eviction or ejectment process; self-help removal is not available.

## 5. Governance

### 5.1 Ostrom's design principles

Elinor Ostrom proposed in 1990 that durable commons share eight design principles. A review of 91
studies and 77 cases found average support of 3.73 on a 1 to 5 scale, and each principle was
significantly associated with success at the 5 percent level except the eighth, at 10 percent
[@cox2010ostrom]. For Asylon:

| Principle | Asylon translation |
|---|---|
| 1. Clear boundaries (who is a member; what the commons is) | Membership stages and a land and assets register |
| 2. Rules fit local conditions; costs match benefits | Work and dues proportionate to use; reviewed yearly |
| 3. Those affected help make the rules | Every member in a circle with consent over its domain |
| 4. Monitoring by members or accountable monitors | Rotating stewards publish accounts and audits to the Register |
| 5. Graduated sanctions | Conversation, then formal request, then restorative circle, then suspension of a role, then expulsion |
| 6. Cheap, fast conflict resolution | The conflict ladder (5.4) with trained mediators inside the village |
| 7. Outside authorities recognize the right to organize | Proper entities, recorded leases, compliance with state law |
| 8. Nested enterprises | Household, circle, village, land trust, Institute |

### 5.2 Consent, consensus and how decision making fails

Full consensus gives every member a veto. Consent decision making changes the question from "do you
agree?" to "is there a reason this is unsafe?" In Sociocracy 3.0's words, proposals are adopted when
"good enough for now and safe enough to try"; objections stop a proposal, concerns do not
[@s3consent]. An objection is an argument that reveals consequences or risks worth avoiding, or a
worthwhile improvement [@s3objection].

Failure modes the charter guards against:

- **The permanent block:** one person stalls a decision indefinitely. Guard: an objection must state
  a reason tied to the village's purpose; if a circle cannot integrate it within two meetings, the
  decision moves up to the general circle, which decides by 75 percent supermajority after hearing
  the objector.
- **Structurelessness:** Jo Freeman's point that "there is no such thing as a structureless group";
  informal hierarchies form anyway and are less accountable [@freeman1972]. Guard: named roles,
  terms, published decisions.
- **Founder's syndrome:** founders' informal authority outlives their mandate. Guard: founders hold
  no reserved powers after Phase 2; their roles are elected like any other.
- **Fatigue:** too many meetings. Guard: delegate domains to circles; the general circle meets
  monthly.
- **Conflict avoidance:** problems are not named until they explode. Guard: the ladder starts with a
  normal, expected conversation.

### 5.3 What makes communities last

- Nineteenth-century religious communes were "more likely than secular communes to survive at every
  stage of their life course" [@sosis2000]. A follow-up on 83 communes tested whether costlier
  requirements lengthened survival and found support for aspects of that idea [@sosis2003]. The
  practical reading for a secular village: shared purpose and real commitments (work, time, a
  meaningful entry process) do work; they have to be chosen, not imposed.
- Rosabeth Moss Kanter's *Commitment and Community* studied why some communes and utopias worked
  and others failed [@kanter1972]. (Only the publisher's description was reviewed for this file.)
- Economic design matters. The Farm in Tennessee changed in 1983 from a full collective to a
  cooperative with land held in common and monthly dues, and its population fell sharply
  [@farmhistory2026]; it survives today [@farm2026]. Twin Oaks has sustained full income-sharing since 1967
  [@twinoaks2026]. Dancing Rabbit in Missouri, "living lightly together since 1997",
  organizes daily life around published ecological covenants [@dancingrabbit2026]. Both lessons point the same way: be explicit and realistic about money from the
  start.
- Asylon's synthesis: a clear purpose, a slow and real entry process, commons rules in the Ostrom
  pattern, decisions by consent with a backstop, honest economics with fair exit, and attention to
  children, joy and meaning.

### 5.4 Charter outline

1. **Purpose and values.** Sanctuary: a lawful, humane, self-reliant village that keeps people safe
   and keeps them human. Nonviolence, honesty, stewardship of land, care for the vulnerable,
   openness of knowledge.
2. **Membership stages.** Visitor (stay up to two weeks); guest (one to three months, by invitation);
   provisional member (12 months, full participation, no vote on membership or the charter, share
   paid into escrow); full member (consent of the membership circle plus no sustained objection at
   the general circle). Children are members of their household, with a voice in matters that touch
   them.
3. **Decisions.** Consent within circles; general circle for cross-circle matters; supermajority
   backstops; a published log of decisions on the Register.
4. **Roles and terms.** Stewards elected by consent for two-year terms, renewable once before a
   break. Separate roles for treasury, land, health and biosecurity, education, conflict and
   membership. Treasury keys held by stewards in office only.
5. **Economy.** Membership share, monthly dues, work commitment, what is shared and what is private;
   patronage refunds; no dividends on capital.
6. **Conflict resolution ladder.** (a) Direct conversation; (b) a facilitated conversation with a
   trusted member; (c) mediation by a trained internal or outside mediator; (d) a restorative circle
   with an agreement; (e) binding arbitration under the FAA, with the carve-outs in 4.6.
7. **Exit rights.** Any member may leave at any time with 90 days' notice; the buyout is paid on the
   schedule in 5.5.
8. **Expulsion with due process.** Grounds limited to serious or repeated breach of the charter or
   danger to others; written notice of the specific grounds; the right to respond in person and
   with a supporter; decision by a 75 percent vote of full members excluding the parties; a
   written decision; one appeal to arbitration; fair buyout regardless.
9. **Children and education.** Children's welfare comes before any village interest. A village
   learning program within state homeschool or private school law (section 6.1); mandatory
   reporting honored; two-adult rule for supervised activities.
10. **Care for elders, the sick and the disabled.** A care circle, a written care plan for each
    person who wants one, and the right to outside medical care at any time.
11. **Inheritance and succession.** Membership shares are not inherited as property; a member's
    household may continue in residence under the charter, and the estate receives the buyout. Each
    adult member keeps a conventional will and names guardians for children.
12. **Health and biosecurity.** Quarantine and entry protocols adopted by consent, time-limited,
    evidence-based and applied equally; they never override a person's access to outside medical
    care.
13. **Records and keys.** The Register, the Ricardian procedure, the treasury policy and the key
    recovery plan.
14. **Amendments.** Proposed in writing, open for 30 days, adopted by consent of the general circle
    plus 75 percent of full members; the purpose clause and the exit and due process rights need
    90 percent and the land trust's consent.

### 5.5 Buyout formula

A design proposal for counsel and members to test, not a sourced fact:

```
Payout = C x min(index growth, cap) + improvements x (1 - depreciation) - amounts owed
  C                = membership share paid in (dollars at the date paid)
  index growth     = CPI change since payment
  cap              = 3 percent a year, compounding
  improvements     = member-funded, approved improvements at cost
  depreciation     = straight line over 30 years
Paid: 25 percent within 90 days, the balance in equal quarterly payments over 3 years,
      faster if a new member's share comes in first.
```

Illustration with assumed numbers: a household paid a $60,000 share eight years ago and $10,000 of
approved improvements; CPI rose 25 percent; the 3 percent cap allows 26.7 percent. Payout is $60,000
x 1.25 + $10,000 x (1 - 8/30) = $75,000 + $7,333 = $82,333, less anything owed. Bitcoin paid in is
valued in dollars on the day it was received, so the village does not carry members' price risk.

### 5.6 Keeping it humane

- **Children** are people, not members' property and not village assets. They get a say in what
  touches them, a right to outside schooling, and adults outside their family they can talk to.
- **Art and meaning:** a share of work time is set aside for art, music, craft, ritual and festival;
  the charter treats them as infrastructure.
- **Mental health:** a standing care circle, confidential peer support, and an unconditional right to
  outside therapy; no "the village knows best" over a person's own care.
- **Leaving well:** exit is a right, paid fairly and celebrated, never treated as betrayal.
  Communities that make leaving hard make staying a cage.
- **Power:** rotation, term limits, published accounts and outside trustees on the land trust are
  the charter's answer to the cult failure mode.

## 6. Practical regulations

### 6.1 Homeschool and microschool

HSLDA's state summaries, current at access: Idaho and Missouri require no notice; Alaska requires
none except under one option; Montana requires notice but no assessment; Tennessee requires notice
with assessment only under some options; Washington, Oregon, Vermont and New Hampshire require
notice and assessment; Maine requires notice and assessment under one option [@hslda2026idaho]
[@hslda2026missouri] [@hslda2026alaska] [@hslda2026montana] [@hslda2026tennessee]
[@hslda2026washington] [@hslda2026oregon] [@hslda2026vermont] [@hslda2026newhampshire]
[@hslda2026maine]. A shared village school that teaches several families' children may cross from
homeschooling into private school law; where that line sits is a state question for counsel.

### 6.2 Care, scope of practice and Good Samaritan law

- **Unlicensed care.** Nurse practice acts can leave room for family-style care. Washington's,
  for example, does not prohibit "the domestic administration of family remedies or the furnishing
  of nursing assistance in case of emergency" [@rcw1879240]. Diagnosis, prescribing and ongoing
  nursing for pay remain licensed work; a village clinic needs licensed staff or telemedicine.
- **Good Samaritan.** Idaho, Montana and Washington protect good faith emergency care given without
  compensation, except gross negligence [@idaho5330] [@mca271714] [@rcw424300]. Washington excludes
  people rendering care in the course of paid work [@rcw424300]. A village medic who is paid for
  the role may lose this shield; the charter should keep emergency response voluntary and carry
  liability insurance for any paid role.
- **Reporting duties** apply inside the village exactly as outside [@idaho161605].

### 6.3 Food: cottage food and raw milk

- **Cottage food.** Every state allows some home food sales; Forrager rates the laws, for example
  Idaho 84, Tennessee 80, Alaska 77 and Montana 76 out of 100, with Washington capping sales at
  $35,000 a year and Oregon's main law at $50,000 [@forrager2026]. Meals shared among members are a
  household matter; selling to the public needs the state's permit.
- **Raw milk.** Interstate sale for human consumption is barred federally [@cfr21s124061]. Within
  states the rules range from retail sale with a license (Washington, Idaho with a permit, Maine)
  to herd shares only (Tennessee) [@ftcldf2026rawmilk]. A village dairy should run as a registered
  herd share or licensed producer, with testing, whatever the state allows.

### 6.4 Insurance

Treasury's Federal Insurance Office found that from 2018 to 2022 homeowners premiums rose 8.7 percent
faster than inflation, and that households in the riskiest fifth of ZIP codes paid 82 percent more and
faced nonrenewal rates about 80 percent higher than the safest fifth [@treasury2025fio]. Oregon's
2025 SB 83 voided the state's wildfire hazard zone assignments and dropped related building code
and mapping requirements [@orsb83_2025], a sign of how contested wildfire risk rating has become.
For Asylon: get insurance quotes before buying land; the cooperative carries a master property
policy, general liability, directors and officers cover for stewards and land trustees, and
separate cover for the school, farm sales and any paid care; and siting and defensible space are
part of the insurance plan.

### 6.5 Agricultural valuation

All candidate states value working farm land below market (section 2.13), with thresholds such as
Idaho's 5 acres [@idaho63604], Maine's 5 acres and $2,000 of farm income [@mrs361102], Vermont's
generally 25 acres [@vt323752] and Montana's 20 or 160 acres [@mca157202]. Homesites are valued as
residential, and in Missouri dwellings and related land are expressly excluded [@rsmo137017]. In
Missouri the difference is in the assessment rate as well as the value: 12 percent of true value for
agricultural land against 19 percent for residential [@rsmo137115]. The land trust should apply for
agricultural or forest classification on the farmed and forested acreage and expect full value on
the residential cluster.

### 6.6 Conservation easements

A qualified conservation contribution can protect natural habitat or open space including farmland
and forest land [@usc26s170]. Under section 170(h)(7), partnership contributions exceeding 2.5 times
the partners' relevant basis are disallowed [@usc26s170], which shuts out syndicated deals; that suits Asylon,
which would donate an easement for protection, not for tax arbitrage. An easement over the forest,
watershed and farmland, held by an outside land trust or the Institute, with the residential
cluster carved out, adds a second permanent lock on the land. It also limits future building, so
the carve-out must allow for growth to 100 people.

### 6.7 Fair housing and choosing members

Re-examined on 2026-11-30 for Missouri. The answer did not change, but it is now concrete.

**The law covers the village's admissions.** The Fair Housing Act's definition of a dwelling "clearly
applies to cooperative apartment buildings", and where a cooperative's shareholders voted on an
applicant, the court held that "if any one of the four stockholders voted against Robinson because of
his race, he was denied housing because of his race" [@robinson1979coop]. A consent process in which
one objection can block an applicant carries exactly that exposure. The Act forbids refusing or
otherwise making a dwelling unavailable, unequal terms, and any notice, statement or advertisement
showing a preference, because of race, color, religion, sex, familial status or national origin, and
it adds disability with a duty of reasonable accommodation [@usc42s3604]. HUD's rule applies the
advertising ban to applications, flyers and brochures and to choosing media or places to advertise
so that some groups never hear of openings [@ecfr2026ads]. Missouri's act covers the same ground and
adds **ancestry** [@rsmo213040]; under it, "because of" means the protected trait was the
motivating factor [@rsmo213010].

**No exemption fits a secular village that recruits in public.** The owner exemptions cover a single
house sold by its owner or a small building the owner lives in [@usc42s3603]. Religious organizations
may prefer co-religionists in non-commercial housing, and a "private club not in fact open to the
public" may limit lodgings to members [@usc42s3607]; courts read these narrowly, and a club of summer
homes could not use the club exemption [@columbus1990club]. Missouri repeats the same exemptions
[@rsmo213040]. One federal appeals court held that the Act does not reach people choosing roommates
to share a single living unit [@roommate2012dwelling], which might cover housemates inside one house
but not the cooperative's decision to admit a household to the village, and Missouri courts have not
adopted it.

**Disparate impact still matters.** The Supreme Court held that disparate impact claims are cognizable
under the Act, limited by a robust causality requirement [@scotus2015inclusive]. HUD's 2023 rule is
still codified [@ecfr2023effects], but an April 2025 executive order told agencies to deprioritize
disparate impact enforcement [@eop2025meritocracy], HUD proposed in January 2026 to remove the rule
and leave the question to the courts [@hud2026disparate], reopened comments to 2026-10-09
[@hud2026titlevi], and withdrew its 2016 guidance on criminal records [@hud2026ogcwithdraw]. No final
repeal had been published by 2026-11-30. Federal enforcement is less likely; private suits remain. A
cooperative rule requiring references from existing shareholders survived summary judgment on both
intent and impact claims, because subjective criteria can be evidence of discrimination
[@fhjc2012edgewater].

**Families and occupancy.** A mixed-age village cannot exclude or cap children: the only familial
status exemption is housing for older persons [@usc42s3607], and Missouri's 55-and-over route adds
a requirement for facilities and services designed for older people [@rsmo213040]. Reasonable
occupancy limits are allowed; HUD treats two people per bedroom as generally reasonable, weighed
with bedroom size and other circumstances [@hud1998occupancy].

**Disability.** Work and participation duties are lawful, but the village must adjust them for a
member whose disability rules out the standard task, short of undue hardship or a fundamental change
[@usc42s3604] [@giebeler2003accommodation]. Buildings of four or more dwelling units must meet
accessible design rules (every unit where there is an elevator, the ground floor units otherwise)
[@rsmo213040] [@usc42s3604]; the building plan should check this before any multi-unit house is
drawn.

**What this means for the entry process:**

1. Write the criteria down and apply them the same way to everyone: acceptance of the charter, the
   provisional year, set participation hours, skills the village needs, and the ability to pay the
   share and dues (or an agreed work-in-lieu path).
2. Never use "fit" or compatibility as a reason. Courts have rejected it [@robinson1979coop].
3. Require every objection that blocks an applicant to name the charter criterion it rests on, and
   record the reason for every admission decision.
4. Do not require sponsors or references from existing members [@fhjc2012edgewater].
5. Set the share and dues from actual costs, so that money requirements are clearly necessary.
6. Screen criminal history case by case for conduct relevant to safety, not by blanket bans. Missouri
   and federal law allow excluding people convicted of manufacturing or distributing controlled
   substances [@rsmo213040] [@usc42s3607].
7. Keep recruiting material about the plan and the charter, with no words about who the members are
   or should be, and advertise in ordinary public places.
8. Health and quarantine rules apply to everyone equally and are never a proxy for disability.

This remains a core review item for counsel, and the entry process should be reviewed by a fair
housing lawyer before the first admission.

## 7. Recommendation

### 7.1 Recommended structure for the Missouri site

**Land:** Asylon Land Trust, a Missouri nonprofit corporation (public benefit if it will seek
501(c)(3) status) [@rsmo355066], with a board of residents, non-resident supporters and independent
members in thirds; it owns the land, grants a 99-year master ground lease whose renewal is written as
plainly perpetual [@moapp2024west39th], holds use covenants (conservation, no subdivision, no sale
without a supermajority of members and trustees), keeps any purchase option within a perpetuities
period [@moapp2009hensley], and may grant a conservation easement over the wild land.

**Community:** Asylon Village Cooperative, a cooperative under the Missouri Cooperative Associations
Act with patron members only and no investor members [@rsmo3511000] [@rsmo3511087], holding the
leasehold and the homes and shared systems. Membership interests follow *Forman* and lack every trait
of stock *Landreth* lists [@forman1975] [@landreth1985]; dues fund operations; a formula buyout,
backed by the statutory first right to buy back interests [@rsmo3511132], governs exit. For a site in
another state the same roles go to that state's nonprofit corporation and its housing cooperative or
limited cooperative association statute.

**Public work:** Asylon Institute, a 501(c)(3), when there is enough public work and giving to
justify it.

**Agreements:** the Charter and every member agreement as Ricardian documents, signed and
timestamped; treasury and escrow as multisig with timelocks; conventional deeds, leases and wills
where the law requires them.

### 7.2 Why

- **Permanence:** the land sits in a nonprofit with outside trustees, separate from members'
  equity, which is the closest US law comes to "inviolable".
- **Securities clarity:** the cooperative copies the facts the Supreme Court approved [@forman1975].
- **Fair exit:** members own formula equity in the cooperative, not an undivided share of land that
  could be partitioned.
- **Tax:** the land trust earns only ground rent; gifts go to the Institute; a cooperative taxed as
  a corporation may pass property tax and interest deductions to members who itemize
  [@usc26s216]; Missouri does not tax members' capital gains [@rsmo143121].
- **Bitcoin:** every mechanism the portal needs works by contract inside these entities, with E-SIGN,
  Missouri's electronic transactions act and the cooperative act's own electronic records rule
  behind the records [@esign7001] [@rsmo432230] [@rsmo3511222]. Missouri has no blockchain records
  statute like Tennessee's or Vermont's [@revisor2026blockchain], and none is needed.
- **Familiarity:** recorders, title companies, lenders, insurers and zoning boards know nonprofits,
  ground leases and cooperatives.

### 7.3 Phasing

Re-examined on 2026-11-30 against the roadmap. An earlier draft had a founding LLC hold the deposit,
with the land trust taking title and the cooperative forming only once building began. On the legal
merits both should exist before money moves, and title should pass once, straight to the land trust.

- **Phase 0 (one household):** no entity. The portal records signed, non-binding pledges; no money
  moves, and nothing on the site offers a membership or asks for money. Counsel reviews the pledge
  wording before Phase 1 (section 3.8).
- **Phase 1 (founding circle), in this order:**
  1. Form the cooperative, with the founding households as its first patron members, for the
     statutory USD 100 filing fee [@rsmo3511015]. It takes the place of a founding LLC, and its
     bylaws carry the membership terms in section 3.1.
  2. A securities lawyer approves in writing the founding fund, the membership, the escrowed
     subscriptions and any member loans, for every paying household's state, before any is offered
     (section 3.8).
  3. Members pay the founding fund into the cooperative as a shared expense for the checks on land.
  4. Form the land trust before a purchase contract is signed, so that it can be the buyer (or take
     an assignment of the contract before closing, if counsel prefers).
  5. Adopt the charter, with the buy-in, trial period and buyout formula, before anyone pledges
     capital: a household must know what its money buys.
  6. Members pledge capital into per-member escrow under subscription agreements with the
     cooperative; the escrow agent gets a Missouri money transmission opinion first.
  7. At closing, once every check has passed, the land trust takes title directly from the seller,
     and the trust and the cooperative sign the master ground lease and record it, or a memorandum
     of it, the same day. Ask the Ozark or Douglas county recorder whether it accepts electronic
     recording [@rsmo59563].
- **Phase 2 (build):** no new entity; the cooperative builds on its leasehold.
- **Phase 3 (30 then 100):** the Institute forms; the conservation easement is granted; a
  supporters' association (perhaps a DUNA once it has 100 members) can follow.

Why this order. The cooperative is what members buy into and it holds the second key in each founding
escrow, so it must exist before money is pledged: Missouri's cooperative exemption covers only bona
fide members of a cooperative that is organized and operating, and money taken for one not yet formed
is a "preorganization certificate or subscription" [@rsmo4092201] [@rsmo4091102]. One conveyance,
straight to the permanent owner, means one deed and one recording, and no interval in which members'
money owns land through an LLC whose interests Missouri says may be investment contracts
[@rsmo4091102]. A ground lease signed at closing means the cooperative's leasehold, and with it the
members' equity, exists from the day their money is spent. How that money reaches the land trust (a
prepaid premium for the lease, a loan or a gift) decides what the members' equity holds, and is a
question for counsel and a tax adviser (section 7.6).

### 7.4 Fallback

If no Missouri lawyer will build the cooperative layer, or the land trust cannot be made to work under
Missouri law: **one member-managed Missouri LLC** owning land and homes, with the charter as its
operating agreement, a right of first refusal and formula buyout, a ban on passive members, and a
covenant on the deed that requires a supermajority to sell. Revisit the full stack at 30 members.

### 7.5 Top legal risks

1. Securities characterization of the founding fund, escrowed pledges, member capital, member loans
   or any investor class, under the law of every paying household's state, and general solicitation
   through the public site (section 3.8) [@howey1946] [@reves1990] [@rsmo4091102]
   [@salmon2016quimper].
2. The rule against perpetuities voiding a land trust purchase option or right of first refusal
   that binds successors without a time limit [@moapp2009hensley].
3. Fair housing exposure in selecting members, above all a single objection that cannot be tied to a
   written criterion [@robinson1979coop] [@rsmo213040].
4. Zoning, density, building and drinking water approval for a clustered village (other tracks).
5. Enforceability of exit and expulsion in Missouri, including eviction procedure [@pullman2003].
6. Money transmitter status for anyone holding a key in escrow [@fincen2019cvc] [@rsmo361906].
7. Tax: federal gain on bitcoin contributions [@irsvcfaq]; the investment company trap in section
   721(b) [@usc26s721]; the cooperative's federal classification [@cfr77012].
8. Insurability [@treasury2025fio].
9. Loss or compromise of treasury keys; stewards need a written duty of care and a tested recovery
   plan.

### 7.6 Open questions a lawyer must answer

1. Do you agree that a cooperative under the Missouri Cooperative Associations Act, with patron
   members only, fits better than a chapter 357 housing cooperative [@rsmo3511000] [@rsmo357130]?
   Should it be taxed as a partnership or elect corporate status and Subchapter T, and can section
   216 apply to its members [@cfr77012] [@usc26s216]?
2. Can the land trust qualify under 501(c)(3), or should it be a taxable mutual benefit nonprofit,
   given the private benefit rule [@cfr501c3]? Either way, Missouri will likely tax its land
   [@rsmo137100].
3. Do the lease's consent, use and resale terms fall within the perpetual lease exception of *West
   39th Street*, and what perpetuities period should any land trust purchase option use
   [@moapp2024west39th] [@moapp2009hensley]?
4. Is the cooperative's occupancy agreement a residential tenancy, and what eviction process applies
   to an expelled member?
5. Does the escrow agent in a 2-of-3 multisig need a Missouri money transmission license
   [@rsmo361906]?
6. Does the cooperative qualify for Missouri's exemption for interests in a nonprofit membership
   cooperative [@rsmo4092201]? For households in other states, is a written opinion that the
   memberships are not securities enough, or should the founding round use Rule 506(b) with each
   state's notice filing [@cfr230506] [@usc77r]?
7. Is a founding fund shaped as a shared expense of an existing cooperative (section 3.8) outside the
   definition of a security in each member's state? Do the portal's public, non-binding pledges count
   as general solicitation [@cfr230502] [@rsmo4092202]? Should any founder's loan be avoided, or
   made under an exemption [@reves1990]?
8. Will the Ozark and Douglas county recorders accept electronic recording, and will the title
   insurer accept a remotely notarized lease [@rsmo59563] [@rsmo4861140]?
9. When does a shared village school become a private school under state law?
10. Can the charter's arbitration clause bind children when they reach adulthood, and how should it
    treat claims involving minors?
11. Which insurer will write a master policy for a cooperative village, and on what conditions?
12. Does the planned residential cluster disqualify any part of the land from agricultural
    valuation, and how should the conservation easement carve-out be drawn?
13. At closing, should members' escrowed capital reach the land trust as a prepaid premium for the
    ground lease, a loan or a gift, and what does each mean for members' equity, their buyout and
    the trust's tax status?

---

Gaps in this review, stated plainly: housing cooperative and LCA statutes were not checked for Idaho,
Montana, Alaska, Maine, New Hampshire or Tennessee; Tennessee and Alaska agricultural valuation
statutes were not opened; and the Illinois Blockchain Technology Act text could not be retrieved.
Each is marked "not reviewed" above and is on the lawyer's list. Missouri was reviewed on 2026-11-30
(section 2.15), with these limits: the official PDF of *West 39th Street* would not load and a
published copy of the opinion text was read instead; whether Missouri courts treat lease consent and
resale terms like the perpetual renewal option in that case is untested; the Missouri Bar's own
survey of attorney rates could not be opened, so the cost model still uses Michigan's; Missouri's
corporate income tax and franchise rules were not reviewed; and several federal and fair housing
sources were opened by research agents for this review, as their bibliography notes say.
