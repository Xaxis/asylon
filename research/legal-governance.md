# Legal structure, governance and charter

Research track: legal. Current as of 2026-11-30.

This is research, not legal advice. It maps the options, cites the law it relies on, and says plainly
where a lawyer admitted in the chosen state has to confirm or decide. Statutes change; every
statutory fact below is dated by the access date in `research/sources/legal.json`.

## At a glance

**Recommended structure for a US site: a land trust, a cooperative, and a charter.**

1. **Asylon Land Trust**, a state nonprofit corporation run on the community land trust model, owns
   the land forever and leases it to the village on a long, renewable ground lease. Its board mixes
   residents with outside trustees so that no faction, creditor or buyer can capture the land.
2. **Asylon Village Cooperative**, a housing cooperative (or a limited cooperative association where
   the state has one), holds the ground lease, owns the homes and shared systems, and admits members.
   Each household buys one membership share that is a right to live and use, priced by a published
   formula, with one vote per member and a formula buyout on exit. This is the structure the Supreme
   Court held was not a security in *United Housing Foundation v. Forman* [@forman1975].
3. **The Charter**, a human-readable agreement adopted by reference into the cooperative's bylaws and
   every member's occupancy agreement. Each version is hashed, signed by members' keys and
   timestamped on Bitcoin, so the record is tamper-evident, while the binding force comes from
   ordinary contract law and state electronic signature law [@esign7001] [@tn4710202] [@vt1913].
4. Later, an optional **Asylon Institute**, a 501(c)(3) for open research, education and publishing,
   which can receive tax-deductible gifts, including bitcoin gifts that do not trigger gain for the
   donor [@irsvcfaq].

**Fallback:** a single member-managed LLC formed in the state where the land lies, with the charter as
its operating agreement. It is cheap and fast and is the right vehicle for a founding circle before
land, but it is weaker on permanence, securities clarity and exit.

**Why not a DAO LLC or a DUNA as the main vehicle:** a Wyoming DAO LLC dissolves by statute if it
approves no proposal for a year and must keep its smart contracts upgradeable [@wyoleg2026title17];
a DUNA needs at least 100 members [@wyoleg2024duna]; and neither form is familiar to county
recorders, title insurers, lenders, insurers or zoning boards. Asylon can have every on-chain
benefit (multisig treasury, timelocked escrow, signed and timestamped records) inside conventional
entities, by contract.

**Top legal risks:** (1) membership drifting into a security if it is sold as an investment or if
members lend money on notes [@howey1946] [@reves1990]; (2) fair housing exposure in member selection
[@usc42s3603] [@usc42s3607]; (3) zoning and density approvals that no entity choice can fix;
(4) exit and expulsion disputes, which courts review for good faith and fair process
[@pullman2003]; (5) money transmission if the village ever holds or moves bitcoin for members rather
than for itself [@fincen2019cvc]; (6) insurance availability, especially wildfire
[@treasury2025fio]; (7) loss or theft of treasury keys, which is a governance failure with legal
consequences for the stewards.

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
  others [@howey1946].
- **Financing:** commercial or farm credit rather than consumer mortgages (a question for lenders).
- **Bitcoin:** may hold it; fair value accounting under ASU 2023-08 if it prepares GAAP statements
  [@rsm2023asu].
- **On-chain recognition:** any LLC can adopt electronic and blockchain-signed records by agreement
  under E-SIGN and state UETA [@esign7001] [@idaho2850ueta].
- **Cost:** in Wyoming $100 to file and an annual license tax of $60 or $0.0002 per dollar of
  Wyoming assets, whichever is greater (schedule effective 2026-07-01) [@wysos2026fees]. In
  Tennessee an LLC also owes franchise tax on net worth (minimum $100) and excise tax on earnings
  [@tndor2026fe]; in Washington most businesses owe a gross receipts tax [@wador2026bo].
- **Verdict:** the right vehicle for a founding circle; too thin and too exit-prone to be the
  village's permanent landholder.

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

Land in another state means registering there as a foreign LLC as well. Verdict: usable as an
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

The 2026 amendments (Enrolled Act 21, effective 2026-07-01 by its text) make a DUNA that falls below
100 members convert automatically to an ordinary Wyoming unincorporated nonprofit association, and
require assets on winding up to be distributed as federal law requires [@wyoleg2026duna]. Nouns DAO,
an online art and governance community, adopted the DUNA in early 2024 by on-chain vote
[@nouns2025duna]. The 100-member floor rules it out for a village of 10 to 100. Verdict: watch it as
an outer membership layer (supporters worldwide) in a later phase, not as the landholder.

### 2.4 Utah LLD, Tennessee DO and Vermont BBLLC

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

### 2.5 No entity at all

An unincorporated group that buys land or signs contracts without an entity puts every member at
risk. In 2023 a federal court held that the Ooki DAO, an unwrapped on-chain organization, is a
"person" that can be held liable, and the regulator's order made the founders liable as members for
its violations [@cftc2023ooki]. Asylon should form an entity before it holds money or signs anything
that binds the group.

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
  [@forman1975].
- **Tax:** a cooperative housing corporation with one class of stock that meets one of three tests
  (80 percent of income from tenant-stockholders, 80 percent of floor area residential, or 90
  percent of spending on the property) passes property tax and mortgage interest deductions through
  to members under section 216 [@usc26s216]. Subchapter T reaches "any corporation operating on a
  cooperative basis" with some exclusions [@usc26s1381]; whether a rural housing and farming
  cooperative is better taxed under Subchapter T, as an ordinary corporation, or both, is a question
  for a tax adviser.
- **State law:** Vermont has a dedicated Cooperative Housing Ownership Act (11 V.S.A. §§ 1581 and
  following) beside its general cooperative chapter [@vt11coop]; Oregon has a general cooperative
  chapter [@orsch62]. Other candidate states were not reviewed for housing-specific acts.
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
"new generation" cooperative statutes [@uwcc2008lca]. An LCA is attractive where available because
it combines cooperative governance with LLC-like flexibility. The one rule for Asylon: **admit no
investor members.** Investor members bring capital in hope of return, which is exactly what *Forman*
said was absent from a housing cooperative [@forman1975].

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
| Community land trust | Yes, forever | Yes | Ground lease controls | None | Nonprofit; 501(c)(3) uncertain | By contract | Best | Not its job |
| 501(c)(3) | Yes | Yes | Not applicable | None | Exempt, deductible gifts | By contract | Conservation land only | No |
| 501(d) | Yes | Yes | Common treasury | None | Exempt; members taxed pro rata | By contract | Good for communes | Only if income-sharing and religious |
| Tenancy in common | Yes | No | Weak (partition) | Low | Individual | None | Poor | Poor |
| Condominium | Yes | Partial | Weak (open resale) | Low | Individual | None | Fair | Poor |

### 2.12 How the layers fit together

Three workable stacks, in order of preference:

**A. Trust, cooperative, charter (recommended).**

```
Asylon Land Trust (nonprofit, CLT-style board)
   |  99-year renewable master ground lease, use and conservation covenants
   v
Asylon Village Cooperative (housing co-op or LCA; one member, one vote)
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
individual transactions and the village has less say in who comes.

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
| Missouri | Not reviewed | Not reviewed | Agricultural use value, dwellings excluded [@rsmo137017] | No notice [@hslda2026missouri] | On-farm and off-farm direct; no grocery retail [@ftcldf2026rawmilk] |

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

### 3.2 What would turn it into a security

- **Investor members** or passive funders who expect a return (relevant to LCAs and LLCs).
- **Member loans on notes.** A note is "presumed to be a 'security'" under *Reves*, rebuttable only
  if it strongly resembles a recognized non-security category [@reves1990]. Founders who lend the
  village money should take legal advice first.
- **Rental pools** in which absent members earn income from units the village manages.
- **Tokens** that represent economic rights and can be traded.

### 3.3 If an offering is ever needed

- **Rule 506(b):** unlimited amount, no general solicitation, no more than 35 non-accredited
  purchasers in any 90-day period [@cfr230506].
- **Regulation Crowdfunding:** up to $5,000,000 in 12 months through a registered portal, with
  per-investor limits [@cfr227100].
- **Intrastate:** section 3(a)(11) [@usc77c] and Rule 147A, which requires the issuer to be resident
  and doing business in the state and to meet 80 percent revenue, asset or proceeds tests
  [@cfr230147a]. State registration or exemption is still needed.

### 3.4 Federal crypto law, 2025 to 2026

The GENIUS Act, the first federal digital asset statute, was signed 2025-07-18 and regulates payment
stablecoin issuers [@latham2026crypto]. The CLARITY Act, which would split digital asset oversight
between the CFTC and SEC, passed the House 294 to 134 on 2025-07-17 and cleared the Senate Banking
Committee 15 to 9 on 2026-05-14 [@latham2026crypto], but on 2026-09-15 the Senate failed to invoke
cloture on the motion to proceed, which in DLA Piper's reading "nearly" eliminates enactment in 2026
[@dlapiper2026clarity]. None of this changes the analysis above: Asylon's membership is a housing
and community interest, and bitcoin held by the village is a treasury asset, not an offering.

### 3.5 Money transmission

FinCEN's 2019 guidance says a provider of un-hosted multiple-signature wallets that only adds a
second authorization key "is not a money transmitter because it does not accept and transmit
value"; a party that also hosts the wallet, keeps value as entries in its own accounts, or "maintains
total independent control of the value" is one [@fincen2019cvc]. Federal rules also exclude a person
that "accepts and transmits funds only integral to the sale of goods or the provision of services"
[@cfr1010100]. State law runs in parallel: 35 states had adopted the model Money Transmission
Modernization Act in whole or part as of August 2026 [@womble2026mtma].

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

### 3.7 Holding bitcoin on the balance sheet

- **Accounting:** ASU 2023-08 requires in-scope crypto assets at fair value with changes in net
  income, presented separately, for fiscal years beginning after 2024-12-15, for all entities
  [@rsm2023asu].
- **Tax at the entity:** a cooperative or corporation pays tax on realized gains; an LLC passes them
  to members' K-1s; an exempt Institute generally excludes gains on property other than inventory
  from unrelated business income [@usc26s512].
- **Reporting:** domestic entities no longer file beneficial ownership reports under the Corporate
  Transparency Act since FinCEN's 2025-03-21 interim final rule [@fincen2025boi].
- **Policy (design):** keep 12 months of dollar obligations (taxes, insurance, loan payments) in
  dollars; hold long-term reserves in bitcoin under a written treasury policy; spend from the
  multisig only on recorded resolutions.

## 4. Signatures, records and enforceability

### 4.1 E-SIGN and UETA

E-SIGN says a signature, contract or record in interstate commerce may not be denied legal effect
solely because it is electronic [@esign7001]. The states have their own Uniform Electronic
Transactions Acts; Idaho and Washington are examples among the candidates [@idaho2850ueta]
[@warcw180ueta]. A member who signs the charter with a cryptographic key, after agreeing to do
business electronically, has signed it.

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
  [@esign7001]; counties differ on electronic recording, and a hash on Bitcoin is never a substitute
  for the county record.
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
residential, and in Missouri dwellings and related land are expressly excluded [@rsmo137017]. The
land trust should apply for agricultural or forest classification on the farmed and forested
acreage and expect full value on the residential cluster.

### 6.6 Conservation easements

A qualified conservation contribution can protect natural habitat or open space including farmland
and forest land [@usc26s170]. Under section 170(h)(7), partnership contributions exceeding 2.5 times
the partners' relevant basis are disallowed [@usc26s170], which shuts out syndicated deals; that suits Asylon,
which would donate an easement for protection, not for tax arbitrage. An easement over the forest,
watershed and farmland, held by an outside land trust or the Institute, with the residential
cluster carved out, adds a second permanent lock on the land. It also limits future building, so
the carve-out must allow for growth to 100 people.

### 6.7 Fair housing and choosing members

The Fair Housing Act's exemptions for owner sales of single homes and small owner-occupied buildings
are narrow [@usc42s3603]. Religious organizations may prefer co-religionists for non-commercial
housing, and a "private club not in fact open to the public" may limit lodgings to members
[@usc42s3607]. Asylon is neither, so membership criteria must be about the charter (commitment,
skills, conduct, the entry process), never about race, color, religion, sex, familial status,
national origin or disability, and health and quarantine rules must apply to everyone equally. This
is a core review item for counsel.

## 7. Recommendation

### 7.1 Recommended structure for a US site

**Land:** Asylon Land Trust, a nonprofit corporation in the site's state, with a board of residents,
non-resident supporters and independent members in thirds; it owns the land, grants a 99-year
renewable master ground lease, holds use covenants (conservation, no subdivision, no sale without a
supermajority of members and trustees), and may grant a conservation easement over the wild land.

**Community:** Asylon Village Cooperative, a housing cooperative or limited cooperative association
with patron members only, holding the leasehold and the homes and shared systems. Membership shares
follow *Forman*; dues fund operations; a formula buyout governs exit.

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
- **Tax:** a cooperative can pass property tax and interest deductions to members [@usc26s216]; the
  land trust earns only ground rent; gifts go to the Institute.
- **Bitcoin:** every mechanism the portal needs works by contract inside these entities, with E-SIGN
  and state blockchain statutes behind the records [@esign7001] [@tn4710202] [@vt1913].
- **Familiarity:** recorders, title companies, lenders, insurers and zoning boards know nonprofits,
  ground leases and cooperatives.

### 7.3 Phasing

- **Phase 0 (one household):** no entity. The portal records signed, non-binding pledges; no money
  moves.
- **Phase 1 (founding circle):** a member-managed LLC in the target state to hold earnest money, sign
  a purchase agreement and contract for surveys. Commitments are held in member-controlled escrow
  multisig with refund timelocks. Form the land trust before closing.
- **Phase 2 (land and build):** the land trust takes title; the cooperative forms and takes the
  ground lease; the LLC's assets move to the cooperative and the LLC dissolves.
- **Phase 3 (30 then 100):** the Institute forms; the conservation easement is granted; a
  supporters' association (perhaps a DUNA once it has 100 members) can follow.

### 7.4 Fallback

If no lawyer in the chosen state will build the cooperative layer, or the land trust cannot be made
to work under state law: **one member-managed LLC** owning land and homes, with the charter as its
operating agreement, a right of first refusal and formula buyout, a ban on passive members, and a
covenant on the deed that requires a supermajority to sell. Revisit the full stack at 30 members.

### 7.5 Top legal risks

1. Securities characterization of member capital, member loans or any investor class
   [@howey1946] [@reves1990].
2. Fair housing exposure in selecting members [@usc42s3603].
3. Zoning, density and building approval for a clustered village (other tracks).
4. Enforceability of exit and expulsion in the chosen state, including eviction procedure
   [@pullman2003].
5. Money transmitter status for anyone holding a key in escrow [@fincen2019cvc] [@womble2026mtma].
6. Tax: gain on bitcoin contributions [@irsvcfaq]; the investment company trap in section 721(b)
   [@usc26s721]; entity taxes in states such as Tennessee [@tndor2026fe].
7. Insurability, especially wildfire [@treasury2025fio].
8. Loss or compromise of treasury keys; stewards need a written duty of care and a tested recovery
   plan.

### 7.6 Open questions a lawyer must answer

1. In the chosen state, which cooperative statute best fits a rural housing and farming cooperative
   (housing cooperative act, general cooperative act or LCA), and does section 216 apply?
2. Can the land trust qualify under 501(c)(3), or should it be a taxable nonprofit, given the
   private benefit rule [@cfr501c3]?
3. Will the state's courts enforce a limited-equity buyout and resale restriction on a 99-year
   ground lease, and do the rule against perpetuities or restraints on alienation limit it?
4. Is the cooperative's occupancy agreement a residential tenancy, and what eviction process applies
   to an expelled member?
5. Does the escrow agent in a 2-of-3 multisig need a money transmitter license in the state?
6. Are the membership shares exempt from state securities registration as housing interests, and
   does the state follow *Forman*?
7. What is the safest way for founders to advance money before members join: gifts, equity in the
   LLC, or notes under an exemption?
8. Will a county recorder accept electronically notarized deeds and leases, and is remote online
   notarization available?
9. When does a shared village school become a private school under state law?
10. Can the charter's arbitration clause bind children when they reach adulthood, and how should it
    treat claims involving minors?
11. Which insurer will write a master policy for a cooperative village, and on what conditions?
12. Does the planned residential cluster disqualify any part of the land from agricultural
    valuation, and how should the conservation easement carve-out be drawn?

---

Gaps in this review, stated plainly: the web search budget for this session ran out partway through,
so housing cooperative and LCA statutes were not checked for Idaho, Montana, Alaska, Maine, New
Hampshire, Tennessee or Missouri; Tennessee and Alaska agricultural valuation statutes were not
opened; and the Illinois Blockchain Technology Act text could not be retrieved. Each is marked
"not reviewed" above and is on the lawyer's list.
