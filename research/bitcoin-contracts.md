# Bitcoin custody, contracts and records

Research track: bitcoin. Current as of 2026-11-30, and re-examined that day against the strongest
alternatives and this year's incidents, each checked against the vendor's or operator's own account.

This track designs every financial arrangement and agreement the village needs, with Bitcoin at the
center, and draws an honest line between what Bitcoin script enforces and what only a court can.
It is research, not legal or financial advice. The legal structure it assumes (a land trust that
holds title, a housing cooperative formed at the start of Phase 1 before any money moves, and a
charter adopted by reference) comes from the legal track in `research/legal-governance.md`; where
the two meet, this file follows that one.

## At a glance

**The boundary.** Bitcoin enforces *who can move which coins, and when*. It enforces nothing else.
It cannot make a member pay dues, make the cooperative honor a buyout formula, decide whether a
land deal closed, or tell a court what a document meant. Courts enforce promises; Bitcoin enforces
custody and timing, and with OpenTimestamps it proves that a record existed at a time and has not
changed since. Every design below pairs a script (the part nobody can override) with a plain-text
Ricardian agreement (the part a court can read), and says which side carries each obligation.

| Bitcoin enforces | Only the legal document enforces |
|---|---|
| Which keys, in what combination, can spend an output | Who is entitled to the money and why |
| That an output cannot move before a date or an age (timelocks) | That a payment is due, and the remedy if it is not made |
| That a pledge is all-or-nothing at the moment of closing | Whether the conditions of a deal were met |
| That a signature was made by a registered key | That the key holder meant to agree, and was not coerced |
| That a document's hash existed by a given block | That the document is fair, lawful and what the parties meant |

**Recommended designs and their maturity (2026-11):**

- **Production-ready today:** the 2-of-3 escrow with a timelocked refund to the member; the treasury
  as a 3-of-5 multisig with a decaying path and a recovery path; a 4-of-5 long-term reserve with
  longer delays; a 2-of-3 operating account; timelocked exit tranches; dues by unique on-chain
  address first, Lightning only where the village runs its own node; signatures on the charter,
  agreements and votes from a single-key P2WPKH identity address (BIP-322); an append-only Merkle
  register anchored with OpenTimestamps; personal inheritance wallets with timelocked heirs. All of
  these use only consensus rules active since 2015 to 2021. The wallet designs among them compile
  with two independent Miniscript implementations, and every one of their spending paths has been
  spent on a private Bitcoin Core 32.1 test node, each timelock refused until it opened (section 3;
  short test locks, software keys). Two conditions come with the timelocked designs, and the 2026
  re-examination made both plainer: only three hardware vendors sign these policies in production
  firmware (Ledger, BitBox02 and Jade, section 1.2), so the loss of one breaks the vendor rule until
  a fourth (Specter DIY, section 5.2) is tested; and every coin must be moved on schedule, which
  section 5.2 now ties to a quarterly signing (refresh) that doubles as the key-health check.
- **Usable with care:** the escrowed assurance contract (it relies on `SIGHASH_ALL|ANYONECANPAY`,
  which not every signer supports, and Ledger now asks for a setting first); Taproot versions of the
  policies (Jade cannot sign them, and Taproot outputs are exposed to a future quantum attacker;
  Liana 16.0 now defaults to Taproot, so P2WSH must be chosen on purpose); MuSig2 key paths.
- **Experimental, not for village money yet:** Fedimint or Cashu as an internal currency (custody of
  members' bitcoin raises money transmission questions, and Fedimint has one dominant codebase);
  Ark; Discreet Log Contracts; FROST; anything that needs a covenant soft fork, none of which is
  active.

**Biggest risks**, in order: a shared software or hardware fault reaching a signing quorum; physical
coercion of known key holders; holding bitcoin against dollar obligations that fall due within a few
years; losing the wallet descriptor, which makes a timelocked wallet unrecoverable even with every
seed; and a missed timelock refresh that silently opens a recovery path. Three 2026 events, each
confirmed from the vendor's or operator's own account, show the first risk from three sides (section
1.15): a Coldcard firmware error that weakened the seeds its devices generated from March 2021 to
July 2026 [@coinkite2026entropy] [@coinkite2026postmortem]; genuine Ledger devices fitted with
hidden recovery-phrase capture and resold through resellers in Southeast Asia [@ledger2026implant];
and a Liquid peg-out of about 4,000 BTC that an 11-of-15 federation released because its shared
software accepted coins created from nothing, passed on in minutes by a member's automated service
with no human check [@blockstream2026liquid]. Both incident reports also discuss AI-assisted code
review, Coinkite as a possible way its bug was found and Blockstream as part of its own review, and
Bitcoin projects report an unusual volume of vulnerability reports this year [@cln2026releases]. The
defenses are the ones this file already relies on, now with evidence: no vendor or codebase controls
a quorum, nothing large moves fast, and a person looks at every large spend.

**What the members portal should build first** (section 6): key registration with BIP-322 proof of
control, the agreement register (canonical text, SHA-256, signatures, a Merkle log with daily
OpenTimestamps anchoring and a public root), non-binding signed pledges, and a signet contract lab.
It never holds a private key. It should check spends rather than coordinate them: a browser-side
PSBT checker that compares a treasury spend with its resolution is a third, independent
implementation for the signing ceremony, while relaying PSBTs would make the portal a target for
little gain (section 6.4).

## 1. The state of the art, as of 2026-11

### 1.1 Taproot and Schnorr

BIP-340 (Schnorr signatures), BIP-341 (Taproot spending rules) and BIP-342 (Tapscript validation)
are all Deployed [@bip340] [@bip341] [@bip342]; Taproot activated at block 709,632 [@bip341].
Taproot lets a policy hide unused spending paths in a Merkle tree, so a treasury that normally
spends with its primary quorum never reveals its recovery paths, and Tapscript's `multi_a` replaces
the 20-key `CHECKMULTISIG`. Two cautions shape the designs below. Signer support for Taproot
Miniscript is narrower than for P2WSH (section 1.2). And a Taproot output commits to a public key on
chain, so it is exposed to a long-range quantum attack, while a P2WSH output reveals nothing until
it is spent (section 1.14).

### 1.2 Miniscript, descriptors and wallet policies

Miniscript (BIP-379, Deployed) is a structured subset of Bitcoin Script that can be analyzed for
correctness, malleability and cost, and composed from a high-level policy [@bip379]
[@sipa2026miniscript]. Output descriptors name the script and keys; BIP-388 wallet policies (status
Complete) are how hardware signers register a descriptor so they can verify change and display
addresses [@bip388]; BIP-389 multipath descriptors (now Deployed) put receive and change in one
string [@bip389]. Bitcoin Core added watch-only P2WSH Miniscript in 24.0.1, signing in 25.0 and
Miniscript inside Taproot leaves in 26.0 [@core25notes] [@core26notes] [@corebipsdoc]. The latest
release is 32.1 (2026-10-27); 32.0 was tagged but never released [@core321notes] [@corelifecycle].
A November 2026 advisory (a peer could stall a node's block processing) is fixed in 32.1, 31.3 and
30.5, and the 29.x series is out of support, so a village coordinator runs one of those
[@optech2026nov27].

Support for policies with timelocked recovery paths, as of 2026-11:

| Wallet or signer (version, date) | Miniscript in P2WSH | Miniscript in Taproot | Notes |
|---|---|---|---|
| Liana 16.0 (2026-11-03) | Yes ("Segwit" in the installer) | Yes, now the installer's default | Purpose-built for recovery paths; open source (BSD-3-Clause); writes encrypted descriptor backups in the BIP-138 format; Liana Business 2.0 stable the same day, with optional professional keys behind long timelocks [@wizardsardine2026liana16] [@wizardsardine2026repo] [@wizardsardine2026web] [@optech2026nov20] |
| Bitcoin Core 32.1 (2026-10-27) | Yes | Yes | Descriptor wallets; the reference recovery tool [@core321notes] |
| Nunchuk Desktop 2.9.6 (2026-11-26) | Yes, since 1.9.49 (2025-08-27) | Yes, with Coldcard, Ledger and Specter DIY | Decaying, Expanding and Flexible multisig templates; imports Liana descriptors; encrypted Group Wallets; timelocked inheritance plans [@nunchuk2026desktop] [@nunchuk2025miniscript] |
| Bitcoin Keeper 2.6.6 (2026-11-30) | Yes (Enhanced Vaults) | Unconfirmed | Inheritance and emergency keys under timelocks [@bithyve2026keeper] |
| Sparrow 2.5.7 (2026-11-25) | No | No | Single-sig and multisig only; since 2.5.5 it refuses Taproot descriptors with a script tree [@sparrow2026releases] [@sparrow2026policy] |
| Ledger Bitcoin app 2.6.0 (2026-11-12) | Yes, since 2.1.0 | Yes, since 2.2.0 | Wallet policies; MuSig2 since 2.4.0; BIP-322 in 2.6.0 [@ledger2026btcapp] |
| BitBox02 9.29.0 (2026-11-19) | Yes, since 9.15.0 | Yes, since 9.21.0 | Anti-klepto signing [@bitbox2026firmware] [@wizardsardine2026signers] |
| Jade and Jade Plus 1.0.42 (2026-11-25) | Yes | No | Anti-exfil signing; 1.0.42 is a security release [@blockstream2026jade] [@wizardsardine2026signers] |
| Coldcard Mk4, Mk5, Q standard firmware | No | No | Miniscript only in Edge firmware; seeds made before the July 2026 fix must be replaced (section 1.15) [@coinkite2026changelog] [@coinkite2026status] |
| Coldcard Edge 6.6.2X (2026-11-17) | Yes | Yes | The vendor calls Edge "recommended only for developers and early adopters for experimental use"; the independent review of the 2026 fix did not cover Edge [@coinkite2026edge] [@coinkite2026status] |
| Specter DIY 1.10.5 (2026-09-06) | Yes | Yes | Built from an off-the-shelf development board; its keeper installs the secure bootloader, not a factory [@specter2026releases] [@specter2026readme] |
| Krux 26.11.0 (2026-12-02) | Yes | Yes | A hardening release; its K210 hardware is discontinued [@krux2026v2611] [@krux2026releases] |
| Passport Core 2.4.0 (2026-12-01) | Yes | Not in this release | Stable; Native SegWit policies, Liana's inheritance wallets among them. Not sold for more than a year, by its maker's account [@foundation2026core240] [@foundation2026coreblog] |
| Trezor, SeedSigner, Passport Prime | No | No | Multisig only [@trezor2026changelog] [@seedsigner2026releases] [@foundation2026keyos] |
| Keystone 3 | Unconfirmed | Unconfirmed | Not found in release notes [@keystone2026releases] |

The practical consequence: a timelocked treasury that wants three or more hardware vendors in
production firmware has Ledger, BitBox02 and Jade in P2WSH, and loses Jade in Taproot. That is the
main reason the designs below default to P2WSH, and it means Liana 16.0 users must now pick
"Segwit" on purpose, since the installer recommends Taproot [@wizardsardine2026liana16].

**Is Liana the best route to a decaying multisig?** The alternatives are Nunchuk, which ships a
Decaying multisig template and an end-to-end encrypted group coordinator [@nunchuk2025miniscript]
[@nunchuk2025group]; Bitcoin Keeper's Enhanced Vaults [@bithyve2026keeper]; Bitcoin Core alone; and
a plain 3-of-5 multisig with no timelocked paths. The plain multisig is the best-supported route by
far (Trezor, SeedSigner and Passport Prime sign it, and Sparrow coordinates it, none of which handle
the timelocked policies) [@trezor2026changelog] [@seedsigner2026releases] [@foundation2026keyos]
[@sparrow2026policy], has no refresh burden and smaller inputs [@honzik2025timelock], and would flip
this recommendation if the village decides it never wants the outside recovery path. It does not: a
village fund must survive the loss of its council, which only a timelocked path provides without
handing outsiders a live key. Between the Miniscript coordinators, Liana stays the primary because
it is open source, built for exactly this policy shape and keeps working without the vendor.
Nunchuk, a different codebase that imports the same descriptor and drives hardware signers, or
Bitcoin Core, the reference implementation, serves as the independent second coordinator.

**What breaks if one vendor disappears.**

- *Liana (the coordinator).* The coins do not depend on it. The descriptor is standard Miniscript,
  Bitcoin Core can watch it and build and sign PSBTs, and Nunchuk and Keeper import it
  [@nunchuk2026desktop]. The gap is hardware signing from Bitcoin Core: HWI's support for BIP-388
  wallet policies was merged in August 2026 but is not in a release (3.2.0, 2026-02-10, is the
  latest) [@hwi2026releases]. Air-gapped signers that read PSBTs by file or QR sign for any
  coordinator once the policy is registered.
- *A hardware vendor.* Devices keep signing offline, and each seed restores into another vendor's
  device that supports the same policy. But with only three production vendors, losing one leaves
  two, and a 3-of-5 cannot then keep "at most two keys per vendor". The remedy is to test a fourth
  signer now, not after: Specter DIY, chosen on 2026-12-05 for the reasons in section 5.2.
- *Bitcoin Core.* Liana, Nunchuk and Keeper are independent implementations; the descriptor and
  seeds are enough for any of them.

### 1.3 Timelocks

Absolute timelocks (`OP_CHECKLOCKTIMEVERIFY`, BIP-65) make an output unspendable before a height or
a time; relative timelocks (BIP-68 sequence locks enforced by `OP_CHECKSEQUENCEVERIFY`, BIP-112)
count from when the output confirmed [@bip65] [@bip68] [@bip112]. Time-based locks are measured
against the median time of the past eleven blocks rather than the latest block's timestamp, so they
unlock somewhat after the wall-clock date [@bip113]. BIP-68 has only 16 bits: the longest relative
lock is 65,535 blocks (about 455 days at ten-minute blocks) or 65,535 units of 512 seconds (about
388 days) [@bip68].

Two consequences matter more than any opcode. First, a relative timelock only measures how long a
coin has sat still. Every coin under a "recovery after one year" policy must be moved (refreshed)
before the year runs out, or the recovery path opens. Unchained's 2025 analysis stresses this
refresh burden and measured inputs 13% to 38% larger than plain 2-of-3 multisig
[@honzik2025timelock]. Second, without covenants, Bitcoin cannot enforce "a delay after someone
starts a withdrawal". It can only enforce "this coin is old enough". Everything that looks like a
vault in this file is built from that weaker primitive plus people.

### 1.4 PSBT

PSBT (BIP-174, Deployed) is the format every multisig ceremony uses to pass a transaction between
coordinator and signers; PSBT version 2 (BIP-370, Deployed) lets inputs and outputs be added after
creation [@bip174] [@bip370]. Bitcoin Core made version 2 the default in 32.1, then a November 2026
change restored version 0 for GUI exports because some signers could not read version 2
[@optech2026psbt] [@optech2026nov]. The village's ceremonies should test every signer with the
exact PSBT version the coordinator emits.

### 1.5 MuSig2 and FROST

MuSig2 (BIP-327) is Deployed; its PSBT fields (BIP-373) are Complete and the `musig()` descriptor
(BIP-390) is Draft [@bip327] [@bip373] [@bip390]. Bitcoin Core parses `musig()` since 30.0 and signs
since 31.0 (2026-04-19) [@corebipsdoc] [@core31notes] [@optech2026musig]. Ledger supports MuSig2 in
wallet policies since app 2.4.0 (2025-03) and Coldcard Edge has MuSig2 signing [@ledger2026btcapp]
[@coinkite2026edgehistory]. MuSig2 is n-of-n: a 5-of-5 aggregate key could serve as a cheap,
private Taproot key path for the rare case where all five treasury signers are present, but every
signer must hold nonce state between rounds, which is new operational surface for a small team.

FROST (threshold Schnorr, t-of-n behind one key) is not standardized: the signing BIP is an open
pull request labeled 445 and ChillDKG (key generation) is an open, unnumbered pull request
[@siv2r2026frost] [@blockstream2026chilldkg]. Frostsnap ships FROST hardware, at software release
0.4.1 on 2026-10-29 [@frostsnap2026releases] [@frostsnap2026site]. It is one vendor with no standard
yet, so it does not meet the vendor-diversity rule in section 5.

### 1.6 BIP-322 generic message signing

BIP-322 defines one way to sign a message with any address type, including multisig and Taproot. It
reached status Complete on 2026-04-15 with breaking changes: every signature now starts with a
variant prefix (`smp` for simple, `ful` for full, `pof` for proof of funds), and proof of funds is a
finalized PSBT. Version 2.0.0 (2026-06-04) clarified proof of funds and 2.1.0 (2026-10-23) changed
how Taproot upgrade features verify. The older "legacy" signature format may still be used, but
only for P2PKH addresses, and a verifier may treat a signature with no prefix as simple
[@bip322] [@optech2026bip322]. Bitcoin Core never merged it (the pull request was closed in 2023)
[@coreprs24058] [@corebipsdoc]; Bitcoin Knots added it in 28.1 (2025), before the breaking change
[@optech2026signmessage].

Signers with BIP-322 support, as of 2026-12-05: Sparrow (the Complete version since 2.5.1,
2026-05-22; 2.5.7 fixed a Taproot verification case on 2026-11-25), the Ledger Bitcoin app 2.6.0
(2026-11-12, which implements BIP version 2.0.0), Coldcard's Edge firmware (proof of reserves since
6.5.0X, 2026-03-24, before the BIP was finalized) and Passport Core 2.4.0 (Taproot addresses, stable
on 2026-12-01, though the device is no longer sold) [@sparrow2026releases] [@ledger2026btcapp]
[@optech2026coldcard] [@coinkite2026edgehistory] [@foundation2026core240] [@foundation2026coreblog].
Trezor, BitBox02 and Jade offer only the older message signing, which a lenient verifier accepts for
single-key addresses [@trezor2026changelog] [@bitbox2026firmware] [@blockstream2026jade]
[@orangecheck2026bip322].

Verifiers diverged this year, which changes the earlier advice to pin bip322-js. The published
bip322-js 4.0.1 has no handling of the `smp` prefix, so it cannot read a signature from a signer
that follows the Complete BIP, and a stricter bitcoinjs-lib release on 2026-10-13 made it reject
every signature until 4.0.1 restored it [@acken2026bip322js] [@orangecheck2026bip322]. The
rust-bitcoin `bip322` crate 0.0.12 reads and strips the prefixes [@rustbitcoin2026bip322], and the
portal's verifier, `@orangecheck/bip322` 1.3.0, accepts simple signatures with or without the prefix
and legacy signatures for single-key addresses [@orangecheck2026bip322]. Both are young (pre-1.0,
and first published 2026-10-17, respectively). So: identity keys use P2WPKH addresses, the type the
widest set of signers can sign for, in one format or the other; the portal accepts a prefixed or
unprefixed simple signature, and a legacy signature only for such a single-key address, recording
which format it was and which verifier version checked it; and the BIP's published test vectors run
against the pinned verifier before every upgrade.

### 1.7 OpenTimestamps

OpenTimestamps proves that a hash existed by a given Bitcoin block. A client submits a digest to
public aggregators and calendars; each calendar folds many digests into a Merkle tree and commits
its root in a Bitcoin transaction; the `.ots` proof file is the path of hash operations from the
document to that transaction. A fresh proof is "pending" until the calendar's transaction confirms,
and `ots upgrade` then fetches the full path so the proof no longer depends on the calendar.
Creating a proof needs no node; verifying it independently needs a Bitcoin Core node (pruned is
fine) [@ots2026client]. The default calendars are run by three independent operators
(Peter Todd's `*.calendar.opentimestamps.org`, Riccardo Casatta's `*.calendar.eternitywall.com` and
Bull Bitcoin's `*.calendar.catallaxy.com`), and the client submits to several at once
[@ots2026calendars] [@ots2026client]. Client 0.8.0 (2026-10-27) fixed calendar-redirect, whitelist
and malformed-proof issues and a Git GnuPG flaw that could pass unstamped data to `gpg`
[@ots2026client]; the Python library it builds on released 0.5.0 the same day, its first release
since 2022 [@ots2026python]. The JavaScript library has not been published since 0.4.9 in January
2021 [@otsjs2021npm], so a web portal is better off speaking the simple calendar protocol directly
and leaving upgrades and verification to the maintained Python client. Redundancy comes from
stamping with several calendars and keeping upgraded proofs, which are then independent of every
calendar.

**Signed stamps.** A timestamp shows that a hash existed by a block, not who published it. OC Stamp,
a protocol from the orangecheck project (v1.2, dated 2026-12-02), puts a document's SHA-256 hash,
length and type, a signer's Bitcoin address and a signing time into an envelope whose id is the hash
of those fields; the address signs the id with BIP-322, and the id goes to OpenTimestamps calendars
[@ocstamp2026spec]. A stamp that verifies proves that the holder of the address approved exactly
those bytes and that the envelope existed by the anchoring block. It does not prove when the key
signed (the signing time is the signer's own word), that the content was stamped only once, or who
the address belongs to, and checking one needs only the envelope, the content and block headers, no
orangecheck server [@ocstamp2026spec]. Since 2026-12-04 the members portal's ledger signs each daily
batch this way with a key that signs nothing else, and the ledger page names that key's address,
which is the only thing that ties it to Asylon.

**Calendar health, read on 2026-11-30.** All four public calendars answered at block 978,248. Over
the previous week Peter Todd's two calendars committed a transaction every 1.34 and 1.71 hours on
average, Eternity Wall's every 6.22 hours and Bull Bitcoin's every 8.0 hours [@ots2026alice]
[@ots2026bob] [@ots2026finney] [@ots2026catallaxy]. Their fee wallets are small and rely on
donations: alice held 32,084 sats against 12,129 sats spent in that week, about two and a half weeks
of fees at the week's rate, and bob held 86,830 sats against 6,878 [@ots2026alice] [@ots2026bob].
Fees were 1 to 3 sat/vB that day [@mempool2026api]; in a fee spike the calendars would commit less
often, and a stamp would take longer to confirm. That does not make a proof wrong, only late, but it
is a reason for the register to keep its own fallback (section 2.10).

### 1.8 Discreet Log Contracts

DLCs settle a contract between two parties according to an oracle's signed attestation, without the
oracle seeing the contract. The specification repository has not changed since 2023-06; the 10101
trading product's repository is archived (last updated 2025-04); the rust-dlc library was still
updated in 2026-03 [@dlcspecs2023repo] [@get101012025archive] [@p2pderivatives2026rustdlc]. This
pass could not confirm a public oracle in regular operation. Nothing in the village needs a price or
event oracle, and a single oracle would be a new trusted party, so DLCs are not used.

### 1.9 Lightning

On 2026-11-03 the public Lightning network had 15,904 nodes, 28,940 channels and 3,194.7 BTC of
capacity [@mempool2026lnstats], down from 42,125 channels and about 5,665 BTC on 2025-12-23
[@mempool2026lnseries] (public channels only; private channels are not counted). LND released 0.21.8
on 2026-11-11 [@lnd2026releases]. Core Lightning skipped its September release because "an unusually
high number of vulnerability reports came in this year", shipping the fixes as point releases
instead [@cln2026releases]. Lightning works well for small, frequent payments, but running a node is
a standing security job, and it is fragile in an outage: a channel's `to_self_delay` is the window
in which a node must see and punish an old state broadcast by its peer [@bolt2peer], so a node cut
off for longer than that window can lose funds unless a connected watchtower acts for it. Monthly
dues are neither small nor frequent enough to need it (section 2.7).

### 1.10 Fedimint

Fedimint is federated Chaumian e-cash: guardians hold deposits in a threshold multisig and issue
blind-signed notes; guardians reach consensus with AlephBFT, which keeps working with a minority of
guardians offline or malicious and halts until enough return if a majority disconnects; the signing
threshold is a majority such as 3-of-4 or 5-of-7; a Lightning gateway connects the federation to
Lightning and its contracts are designed so the gateway cannot steal [@fedimint2026federations].
Guardians are chosen at founding, with four as the recommended minimum [@fedimint2026setup].
Deposits go to the federation multisig, tweaked per deposit [@fedimint2026wallet]. The latest
release is 0.13.1 (2026-11-26); 0.13.0 (2026-10-30) fixed P2P stalls and deadlocks, "some seen on
mainnet", that left a guardian connected but no longer contributing to consensus
[@fedimint2026releases]. Until September 2026 every federation ran the same codebase; on 2026-09-30
developers ran one federation on three independent implementations at a Berlin hackday, which a
co-founder of Fedi and Fedimint framed as a fix for software monoculture [@tftc2026fedimint].

That monoculture risk is not hypothetical. Blockstream's own assessment of the Liquid incident
[@blockstream2026liquid] sets out the sequence. A 2018 bug in how Elements cached range-proof
results was reported on 2026-08-02 and patched within days; the patch joined its fields without
length prefixes, a second bug that the reporter, Blockstream's reviewers and an AI-assisted scan all
missed, and the code became public on 2026-09-01. On 2026-09-06 a transaction exploiting it created
about 4,000 LBTC with nothing behind it. Functionaries whose cache held a matching entry accepted
it, while those with a cold cache rejected it, so this was not simply every signer running one bad
check. A federation member, SideSwap, then processed a peg-out of the new coins through its
automated service, and 36 minutes after the mint the 11-of-15 federation released 3,996.02 BTC.
SideSwap had kept its peg-out key online although the Federation Charter required it offline,
forwarded the bitcoin onward in the same block, and applied no size limit or human review. The
reserve fell from about 4,205 to 197 BTC; 3,400 BTC came back the next day and about 602 BTC remain
outstanding; no signing key was compromised [@blockstream2026liquid] [@trm2026liquid]. The fix
shipped in Elements 23.3.4 on 2026-09-09 [@elements2026release]. Three lessons carry over to the
village: a threshold of independent people does not protect against one bug that all of them run; a
fast fix to one bug can create another; and an automated release with no size limit turned a
software fault into a loss in minutes, where an offline key and a person reviewing large payouts
would have bought time.

### 1.11 Cashu

Cashu is single-mint Chaumian e-cash, specified as numbered NUTs. Pay-to-pubkey locking (NUT-11) and
DLEQ proofs (NUT-12) let a receiver check offline that a note is locked to their key and was signed
by the mint [@cashu2026nuts]. The Rust dev kit CDK is at 0.18.3 (2026-10-29) and the Python mint
Nutshell at 0.22.1 (2026-11-03); Nutshell 0.22.0 shipped "fixes and hardening across mint
accounting, authentication, seed handling, logging, and request validation" [@cashu2026cdk]
[@cashu2026nutshell]. A mint is a single custodian. A 4-of-5 "Federated Cashu" design using blind
BLS signatures was presented on 2026-10-01 and is not in production [@tftc2026fedimint].

### 1.12 Ark

Ark lets an operator batch many users' off-chain outputs (VTXOs) into shared on-chain transactions
without covenants, with a unilateral exit path. Arkade's server `arkd` reached 0.9.27 on 2026-11-30
and runs covenantless; its defaults include a VTXO tree expiry of 604,672 seconds (about a week) and
a 24-hour unilateral exit delay, so users must come online to refresh before expiry
[@arkade2026arkd]. Second says its Bark implementation is live on mainnet [@second2026site], and
Lightning Labs put its Ark-like Wavelength on mainnet in November 2026 as an alpha limited to
300,000 sats per account [@optech2026nov20]. All are young; none is a place for village reserves.

### 1.13 Covenants and vaults

No covenant opcode is active on mainnet as of 2026-11 [@bipsreadme].

| Proposal | BIP status (2026-11) | Activation activity |
|---|---|---|
| OP_CHECKTEMPLATEVERIFY | BIP-119, Draft [@bip119] | A June 2025 letter with 66 signatories asked for review of CTV and CSFS within six months [@obeirne2025letter] [@optech2025jul]; a CTV-only activation client signals on version bit 5 from 2026-03-30 to 2027-03-30 at a 90% threshold [@ctvactivation2026]; none of the 210 blocks from height 978,039 to 978,248 (to 2026-11-30) set that bit [@mempool2026api] |
| OP_CAT (Tapscript) | BIP-347, Complete [@bip347] | Active only on signet via Bitcoin Inquisition [@inquisition2026releases] |
| OP_CHECKSIGFROMSTACK, OP_INTERNALKEY | BIP-348, BIP-349, Draft [@bip348] [@bip349] | None on mainnet |
| OP_TEMPLATEHASH and its bundle | BIP-446 and BIP-448, Draft (2026) [@bip446] [@bip448] | Signet only |
| OP_CHECKCONTRACTVERIFY | BIP-443, Draft [@bip443] | None |
| OP_VAULT | BIP-345, Closed, replaced by BIP-443 [@bip345] | None |

Two activation efforts ran in 2026. The CTV client's signaling window is open until 2027-03-30
(table above), but with no block in a recent sample signaling, a 90% lock-in before then would need
nearly all hash rate to change course. An October 2026 comparison of covenant designs for vaults
found CTV suited to simple vaults with fixed outputs and OP_CHECKCONTRACTVERIFY better for partial
withdrawals [@optech2026oct02]. BIP-110, a temporary data-limiting fork, reached its mandatory phase
and failed: only 51 of 2,016 blocks signaled before that phase; when enforcing nodes split off at
block 961,632 on 2026-08-08, one pool mined two blocks on that chain and it stalled; the BIP was
marked Closed the next day [@bip110] [@bitcoinmagazine2026bip110] [@optech2026aug]. The consensus
cleanup (BIP-54) is Complete with no activation parameters [@bip54] [@riard2026bip54].

The village's designs therefore assume no new consensus rules. If a covenant does activate, the
first thing worth adopting is a real vault (an enforced withdrawal delay with a clawback key) for
the long-term reserve.

### 1.14 Quantum risk

A March 2026 Google Quantum AI paper estimates that Shor's algorithm for 256-bit elliptic curve
discrete logarithms needs fewer than 1,200 logical qubits (or 1,450 with fewer gates) and could run
in minutes on fewer than half a million physical qubits at a 0.1% error rate [@babbush2026ecdlp];
Gidney's 2025 estimate for RSA-2048 is under a million noisy qubits in under a week
[@gidney2025rsa]. Chaincode Labs estimated in May 2025 that about 6.26 million BTC sat in outputs
whose public keys were already exposed [@chaincode2025quantum]. On the Bitcoin side, BIP-360
(renamed Pay-to-Merkle-Root, Draft) is an output type with Taproot's script tree and no key path,
resistant only to long-exposure attacks; BIP-361 (Draft) proposes phasing out legacy signatures;
hash-based signature drafts exist but nothing is scheduled [@bip360] [@bip361]
[@optech2026quantum] [@optech2026shrincs]. The autumn's discussion did not converge: developers
still debate whether a new output type should be P2MR or a Taproot variant whose
quantum-vulnerable paths can be switched off later [@optech2026oct02], and QSAVE, five draft BIPs
for treating unmigrated coins without burning them, appeared in November [@optech2026nov]. As of
2026-11-30 BIP-360 and BIP-361 are still Draft and no post-quantum output type has activation
parameters [@bipsreadme].

BIP-360's own table lists P2TR as vulnerable to long-exposure attacks and P2WSH as safe until
spent [@bip360]. A Taproot output's key is on chain from the moment it is funded, even with an
unspendable internal key, because a quantum attacker could compute the private key of the tweaked
output key directly. So the long-term reserve stays in P2WSH, its extended public keys are treated
as secrets (an xpub reveals every public key it derives), and the village moves to a
post-quantum output type when one activates.

### 1.15 Signing devices and vendor diversity

Four events define the threat picture for signers. Each 2026 item below was checked against the
vendor's or operator's own account, not only press reports.

- **Coldcard's seed-entropy bug** (advisory 2026-07-30, postmortem 2026-11-23). From March 2021 a
  firmware configuration and linkage error made seed generation use MicroPython's software
  pseudo-random generator instead of the device's hardware RNG. Coinkite estimates the affected
  seeds at about 40 bits of effective entropy (Mk2, Mk3) or 72 bits (Mk4, Mk5, Q) against a 128-bit
  target, internal estimates it says are not independently established. Attackers regenerated keys
  offline from 2026-07-29 without touching any device; fixed firmware came on 2026-07-31; by
  2026-11-18 Coinkite had about 300 loss-related support tickets from 242 accounts, and it cites a
  Galaxy Research estimate of 1,778.84 BTC stolen from more than 8,600 addresses. Seeds mixed with
  at least 50 private dice rolls, or behind a strong, unique BIP-39 passphrase, were not considered
  at risk; new firmware does not repair an old seed [@coinkite2026entropy] [@coinkite2026postmortem]
  [@coinkite2026status]. In a multisig with at most two keys from that vendor, the bug alone could
  not have reached a quorum.
- **Ledger devices tampered in distribution** (Ledger's statement, 2026-10-15). A criminal group
  bought genuine devices, fitted hidden components that captured the recovery phrase during setup,
  and returned them to sale through resellers in Southeast Asia. Ledger reports no flaw in its chip,
  operating system or servers, asked resellers there and in Hong Kong to suspend sales, and now
  keeps stock off shelves [@ledger2026implant]. Dice would not have helped here, since the phrase
  was read as the device showed it; buying from the maker and multisig would have.
- **The Liquid drain** (section 1.10, Blockstream's assessment of 2026-09-23): a federation
  released about 4,000 BTC because its shared validation code accepted unbacked coins, and a
  member's automated peg-out service passed them on with no limit or review
  [@blockstream2026liquid].
- **Dark Skippy** (disclosed 2024). Malicious signer firmware can leak a seed through signature
  nonces in as few as two signatures; anti-exfil signing protocols defeat it
  [@fournier2024darkskippy]. Jade and BitBox02 implement anti-exfil (anti-klepto)
  [@blockstream2026jade] [@bitbox2026firmware], and draft BIPs to standardize it across devices were
  posted in November 2026 [@optech2026nov13].

A pattern runs under the 2026 events. Coinkite calls AI-assisted discovery a plausible but
unresolved explanation for how a five-year-old bug came to be exploited two days after a capable
open-weight model's weights were released, and Blockstream's report describes AI-assisted scans both
in confirming the first Liquid bug and among the reviews that missed the second
[@coinkite2026postmortem] [@blockstream2026liquid]. Core Lightning and BTCPay Server both shipped
unusually large batches of security fixes in the autumn [@cln2026releases] [@btcpay2026releases].
Old, stable code is being re-read faster than before, so latent bugs will keep surfacing. The
village cannot prevent that; it can make sure no single bug reaches a quorum, apply security
releases promptly, and keep enough delay in every large spend for a person to notice.

The rules that follow: no single vendor, firmware or wallet codebase may control a signing quorum;
signing devices are bought directly from the maker, and a device that arrives already set up, or
with a recovery phrase in the box, is never used; seeds are generated with user entropy (dice)
wherever the device accepts it; and no payment above the operating account's cap is released by
software alone.

### 1.16 Seed backup

Jameson Lopp's stress tests of 75 metal backup devices (heat, corrosion, crushing) favor simple
punched-dot grid plates [@lopp2025metal]. SLIP-39 (Final) splits a seed into Shamir shares and is
supported by Trezor and Keystone [@satoshilabs2017slip39] [@trezor2026changelog]
[@keystone2026releases]. Codex32 (BIP-93, Draft) is Shamir sharing that can be computed and checked
by hand with paper tools; Coldcard generates and imports it [@bip93] [@coinkite2026changelog].
Lopp's case against Shamir for organizations still holds: shares must be recombined on one device to
sign, cannot be revoked, and have a history of flawed implementations, so "most threat models that
could be defended using SSS are much better defended by multisig" [@lopp2019shamir]. The village
uses multisig for every shared fund and keeps Shamir (SLIP-39 or codex32) as an option only for an
individual's own seed backup.

One backup rule is specific to timelocked wallets: **the descriptor is as important as the seeds.**
Without the exact descriptor (keys, derivation paths and timelocks) the seeds cannot find or spend
the coins. Nunchuk documents recovering a Miniscript wallet in Bitcoin Core from the descriptor
[@nunchuk2025recovery]. Every seed backup is stored with a copy of its wallet's descriptor. BIP-138
(Draft, 2026) now gives a standard way to encrypt a descriptor so it can sit on untrusted media, and
Liana 16.0 writes its descriptor backups in that format [@bip138] [@optech2026nov20]. Its key
derives from the descriptor's public keys, so anyone holding one of the wallet's xpubs can decrypt
it: an encrypted copy is safe on a member's cloud drive, but not on a public page.

## 2. The village's arrangements and their designs

### 2.0 How to read the designs

Policies are in the concrete policy language that rust-miniscript compiles, with `@` weights giving
the expected likelihood of each branch. Every key name is a placeholder for an extended public key;
a person who appears in two branches holds two different keys (for example `member` and
`member_r`, separate accounts on the same device), because Miniscript's safety rules forbid a
repeated key. Block counts assume 144 blocks a day: 4,320 is about 30 days, 25,920 about 180 days,
52,560 about a year and 65,535 the maximum, about 455 days. Absolute dates are Unix times compared
against median time past. Each block shows the compiled P2WSH Miniscript, the Taproot alternative
(with `NUMS` standing for a provably unspendable internal key) and the spending paths found by the
satisfier. Section 3 has the method.

| # | Arrangement | Mechanism | Maturity | Needed from |
|---|---|---|---|---|
| 2.1 | Membership, key registration and charter | Signature from a P2WPKH identity address (BIP-322) on the charter hash, register, OpenTimestamps | Production | Phase 0 |
| 2.2 | Founding capital | 2-of-3 escrow with refund timelock; escrowed assurance contract at closing | Production (escrow); experimental (assurance signing) | Phase 1 |
| 2.3 | Village treasury | 3-of-5, decaying to 2-of-5 after 180 days, recovery 2-of-3 after a year | Production | Phase 1 |
| 2.4 | Long-term reserve | 4-of-5, decaying to 3-of-5 after a year, recovery after 455 days | Production | Phase 2 |
| 2.5 | Operating account | 2-of-3, council recovery after 30 days | Production | Phase 1 |
| 2.6 | Exit buyback | Timelocked tranche outputs | Production | Phase 2 |
| 2.7 | Dues | Unique on-chain addresses to the operating account; Lightning only with the village's own node | Production | Phase 1 |
| 2.8 | Internal exchange | Mutual credit ledger now; Fedimint pilot only after legal review | Production (ledger); experimental (e-cash) | Phase 2 to 3 |
| 2.9 | Votes and decisions | BIP-322 signed ballots in the register | Production | Phase 1 |
| 2.10 | Agreement register | Ricardian text, signatures, Merkle log, OpenTimestamps | Production | Phase 0 |
| 2.11 | Inheritance and succession | Timelocked heirs for personal wallets; key rotation for village signers | Production | Phase 0 |
| 2.12 | Mutual aid pool | 3-of-5 stewards, council recovery after a year | Production | Phase 3 |
| 2.13 | Internal loans | Written note; 2-of-3 collateral escrow with refund timelock | Production (escrow); avoid member-to-village notes | Phase 3 |

### 2.1 Membership, key registration and charter acceptance

**Purpose.** Admit a member, bind them to the charter, and give them a registered key for every
later signature. **Parties:** the member and the cooperative. Before the cooperative is formed at
the start of Phase 1, there is no one to contract with: the portal registers keys and records
signed, non-binding pledges only (legal track, section 7.3).

**Mechanism.** The portal writes the challenge as an OC Attest attestation: the protocol's seven
fixed lines with the address, a random nonce and the time, plus two signed extensions, the site's
origin (`aud`) and a random reference for this one proof (`scope`); its id is the SHA-256 of the
text, and anyone can check the signature offline [@ocattest2026spec]. It names no member ID,
because the member keeps the attestation and may show it anywhere: the portal's own record ties the
reference to the member, and that record's salted fingerprint is sealed into the register and
timestamped (2.10). The portal keeps the text for an hour and accepts it once, checking the
signature over its own stored copy, so a revoked key cannot come back with an old signature. The
member signs it from a dedicated identity address (P2WPKH, single key, never used for funds) and
the portal records the address. P2WPKH rather than Taproot because every common signer can sign for it, in the
Complete BIP-322 format or the older one (section 1.6). The member then signs a statement that
names the charter's version and SHA-256 hash. Members without a hardware signer may sign through
their verified email sign-in, which the legal track treats as a signature where the law allows;
every key holder (council, steward, escrow party) must use a registered key. There is no spending
policy.

**Bitcoin enforces:** nothing about membership. The signature proves that the holder of the
registered key signed that exact text; the OpenTimestamps proof shows it existed by a block.
**The legal document enforces:** membership itself, through the occupancy agreement and bylaws
that incorporate the charter by its version and hash, with the text controlling over any code; and
the rule that a signature with a registered key or verified email sign-in is the member's signature
[@esign7001] [@grigg_ricardian].

**Records:** the register (2.10). **Failure modes:** a lost identity key (re-register through the
email sign-in plus an in-person or video check, and revoke the old key in the register); a stolen
key (revocation entry; a signature after revocation is void by the charter); a library mismatch
between BIP-322 versions (pin a verifier that reads the Complete format, and record the format and
verifier version with each signature). **Tools:** Sparrow 2.5.1 or later, the Ledger app 2.6.0 or
later, Coldcard Edge, or any signer's older message signing for the P2WPKH identity address; on the
server, a verifier that accepts the `smp` prefix (the portal uses `@orangecheck/bip322`; the
rust-bitcoin `bip322` crate also reads it; bip322-js 4.0.1 does not) [@orangecheck2026bip322]
[@rustbitcoin2026bip322] [@acken2026bip322js]. **Phase 0.**

### 2.2 Founding capital: escrow with a refund path, closed as an assurance contract

**Purpose.** Raise the money to buy land without anyone handing it over before the deal is real.
**Parties:** each member, the cooperative (formed before any money moves, legal track section 7.3),
and an independent escrow agent (for example a law firm or a title company willing to hold a key
under a written escrow agreement).

The design has two layers.

**Layer 1: each member's escrow output.** Each member funds their own output. Any two of member,
cooperative and agent can release it; after the refund date the member alone can take it back. This
is the legal track's design: no party, including the village, has independent control, which is
the line FinCEN's guidance draws for multisig providers (see `research/legal-governance.md`,
section 3.5).

```
# Policy
or(95@thresh(2,pk(member),pk(coop),pk(agent)),5@and(pk(member_r),after(1822348800)))

# P2WSH miniscript (compiled)
or_d(multi(2,member,coop,agent),and_v(v:pkh(member_r),after(1822348800)))

# Taproot alternative (compiled)
tr(NUMS,{and_v(v:pk(member_r),after(1822348800)),multi_a(2,member,coop,agent)})

# Spending paths (4, non-malleable)
member + coop                  no timelock   (normal release at closing)
member + agent                 no timelock   (agent refunds early if conditions fail)
coop + agent                   no timelock   (member unreachable; agent applies the escrow terms)
member_r alone                 nLockTime >= 1822348800 (2027-10-01 00:00 UTC, median time past)
```

**Layer 2: closing as an assurance contract.** When the target is reached, the coordinator builds
one closing transaction whose only output pays the agreed amount to the seller's escrow, or to
the cooperative's purchase account for conversion to dollars. Two ways to make it all-or-nothing:

- *Known circle:* every member and the cooperative sign the full transaction with the default
  `SIGHASH_ALL`. A signature commits to every input, so the transaction is valid only with every
  member's escrow in it; if one member withdraws, the others' signatures are void and nothing moves.
- *Open pledging:* each escrow input is signed by member and cooperative with
  `SIGHASH_ALL|SIGHASH_ANYONECANPAY`, which commits to the outputs and to that one input only, so
  anyone can add inputs and the transaction becomes valid only when inputs cover the output. This is
  Mike Hearn's Lighthouse pattern [@bitcoinwiki2026contract] applied to escrowed coins: unlike
  Lighthouse, where pledges stayed in the pledger's wallet and could be revoked at any time, here a
  pledge cannot be pulled back by the member alone before the refund date.

For pledges that should stay fully revocable until the goal is met (pledges from members of the
cooperative only, on terms a securities lawyer has approved), the plain Lighthouse
version is a member's ordinary output `pk(member)` signed `ALL|ANYONECANPAY` against the target
output, with no change output; the pledger first creates an output of exactly the pledge amount
[@bitcoinwiki2026contract]. Lighthouse's repository is archived and was last updated in 2016
[@hearn2016lighthouse].

**Bitcoin enforces:** that nobody (the village included) can spend a member's pledge alone before
the refund date; that the member gets it back alone after; that the closing is all-or-nothing.
**The legal document enforces:** the escrow agreement (Ricardian): the conditions for release (a
signed purchase contract, title report, inspection), the agent's duties and fee, the dollar target,
what happens to price moves, and the rule that any excess over the target stays in escrow rather
than becoming miners' fee. Bitcoin cannot know whether the land deal is good; the agent and the
contract do.

**Records:** escrow agreement hash and each member's signed acceptance in the register; descriptors
held by member, cooperative and agent; the closing PSBT and its txid. **Failure modes and
mitigations:** member key loss (the cooperative and agent can still release or refund by agreement;
after the date the member needs `member_r`, which is why the refund key is a separate backup);
agent disappears (member plus cooperative still work); fee spike at closing (sign with a fee
margin; use a CPFP-able output); the price of bitcoin falls before closing (section 4: convert the
purchase amount to dollars when a purchase contract is signed; members top up or the round fails);
non-default sighash support (Bitcoin Core's `walletprocesspsbt` accepts `ALL|ANYONECANPAY`
[@core31rpcwpp]; Ledger requires enabling a setting for non-default sighash and Coldcard blocks the
`SINGLE` modes by default [@ledger2026btcapp] [@coinkite2026historyq]; test every signer on
signet first); coercion of a member (a coerced member alone cannot release before the date).
**Maturity:** the escrow is production-ready; open `ANYONECANPAY` pledging is usable but
experimental in practice. **Tools:** Liana or Bitcoin Core for the escrow wallet; Bitcoin Core for
building the closing PSBT. **Phase 1.**

### 2.3 Village treasury: decaying multisig with a recovery path

**Purpose.** Hold the cooperative's working funds so that no person, no vendor and no single
disaster can lose or steal them. **Parties:** five council signers elected under the bylaws; three
recovery key holders outside the village (for example a trustee, the cooperative's counsel and a
professional key service), in different regions.

```
# Policy
or(90@thresh(3,pk(C1),pk(C2),pk(C3),pk(C4),pk(C5)),
   10@or(7@and(thresh(2,pk(C1d),pk(C2d),pk(C3d),pk(C4d),pk(C5d)),older(25920)),
         3@and(thresh(2,pk(R1),pk(R2),pk(R3)),older(52560))))

# P2WSH miniscript (compiled)
or_d(multi(3,C1,C2,C3,C4,C5),or_i(and_v(v:thresh(2,pkh(R1),a:pkh(R2),a:pkh(R3)),older(52560)),
  and_v(v:thresh(2,pkh(C1d),a:pkh(C2d),a:pkh(C3d),a:pkh(C4d),a:pkh(C5d)),older(25920))))

# Taproot alternative (compiled)
tr(NUMS,{{and_v(v:multi_a(2,R1,R2,R3),older(52560)),
          and_v(v:multi_a(2,C1d,C2d,C3d,C4d,C5d),older(25920))},multi_a(3,C1,C2,C3,C4,C5)})

# Spending paths (23)
any 3 of C1..C5                no timelock
any 2 of C1d..C5d              coin unmoved for 25,920 blocks (about 180 days)
any 2 of R1..R3                coin unmoved for 52,560 blocks (about 1 year)
```

**Bitcoin enforces:** the quorum; that losing up to two council keys costs nothing; that losing
three costs a six-month wait; that losing the whole council still leaves a path for outsiders
after a year; and that the outsiders can do nothing while the council keeps refreshing.
**The legal document enforces:** the treasury policy and the resolution rule (no spend without a
recorded resolution, section 2.9); the stewards' duties and liability in the bylaws; the recovery
holders' agreement (when they may act, to whom they must pay, and that they act only on proof
that the council is gone or on a court order).

**Records:** descriptor and wallet-policy backups with each seed, with the council secretary, with
each recovery holder and in an encrypted copy in the register; every spend's resolution hash in
the register. **Failure modes:** refresh missed (the refresh is a self-transfer signed by the
primary quorum, done every quarter by a rotating three of the five, which also proves each key
still signs, section 5.2; portal alerts at 120, 150 and 165 days catch a missed quarter); fee
spikes at refresh time (start early; fees were 1 to 3 sat/vB on 2026-11-30 [@mempool2026api] but
can rise sharply); vendor or firmware bug, or a device tampered with before it arrived (no vendor
holds more than two of the five keys, devices bought from the maker, section 5); only three vendors
in production firmware (test a fourth signer before one is needed, section 1.2); a signer coerced
(three people are needed; publish that fact); recovery holders colluding (they must also wait a
year of no activity, which a living council never allows). **Maturity:** production, with the two
conditions in "At a glance"; Liana was built for exactly this shape and Nunchuk ships a Decaying
multisig template [@nunchuk2025miniscript]. **Tools:** Liana as coordinator, with Bitcoin Core or
Nunchuk as the independent second; Ledger, BitBox02 and Jade as signers in P2WSH. **Phase 1**
(before land, a smaller version held by the cooperative, which exists before any money moves).

### 2.4 Long-term reserve: higher threshold, longer delay

**Purpose.** Hold the bitcoin the village does not expect to touch for four years or more (section
4). **Parties:** the same council with separate keys, the same or separate recovery holders.

```
# Policy
or(95@thresh(4,pk(C1),pk(C2),pk(C3),pk(C4),pk(C5)),
   5@or(3@and(thresh(3,pk(C1d),pk(C2d),pk(C3d),pk(C4d),pk(C5d)),older(52560)),
        2@and(thresh(2,pk(R1),pk(R2),pk(R3)),older(65535))))

# P2WSH miniscript (compiled)
or_d(multi(4,C1,C2,C3,C4,C5),or_i(and_v(v:thresh(2,pkh(R1),a:pkh(R2),a:pkh(R3)),older(65535)),
  and_v(v:thresh(3,pkh(C1d),a:pkh(C2d),a:pkh(C3d),a:pkh(C4d),a:pkh(C5d)),older(52560))))

# Taproot alternative (compiled; not recommended for this fund, see 1.14)
tr(NUMS,{{and_v(v:multi_a(2,R1,R2,R3),older(65535)),
          and_v(v:multi_a(3,C1d,C2d,C3d,C4d,C5d),older(52560))},multi_a(4,C1,C2,C3,C4,C5)})

# Spending paths (18)
any 4 of C1..C5                no timelock
any 3 of C1d..C5d              coin unmoved for 52,560 blocks (about 1 year)
any 2 of R1..R3                coin unmoved for 65,535 blocks (about 455 days, the BIP-68 maximum)
```

Without covenants there is no on-chain "notice period" before a spend (section 1.3), so the delay
for a deliberate spend is procedural: the charter requires any reserve spend to be proposed in the
register 30 days before signing, and signers refuse a PSBT whose resolution is younger. The
on-chain delays protect against loss, not against a willing quorum. A delay longer than 455 days
needs an absolute timelock (`after()`), which must be rolled forward by re-funding each year.

**Bitcoin enforces:** a four-person quorum and long recovery delays. **The legal document
enforces:** the 30-day notice, the purposes the reserve may be used for, and the vote needed.
**Failure modes** are those of 2.3 plus a longer exposure to quantum risk (keep it in P2WSH, keep
its xpubs off any server, move it to a post-quantum output type once one activates). **Maturity:**
production. **Tools:** as 2.3. **Phase 2.**

### 2.5 Operating account

**Purpose.** Pay bills and receive dues without convening the council. Holds no more than one to two
months of spending. **Parties:** three operators (for example the treasurer and two deputies) and
the council as recovery.

```
# Policy
or(95@thresh(2,pk(O1),pk(O2),pk(O3)),5@and(thresh(3,pk(C1),pk(C2),pk(C3),pk(C4),pk(C5)),older(4320)))

# P2WSH miniscript (compiled)
or_d(multi(2,O1,O2,O3),and_v(v:thresh(3,pkh(C1),a:pkh(C2),a:pkh(C3),a:pkh(C4),a:pkh(C5)),older(4320)))

# Taproot alternative (compiled)
tr(NUMS,{and_v(v:multi_a(3,C1,C2,C3,C4,C5),older(4320)),multi_a(2,O1,O2,O3)})

# Spending paths (13)
any 2 of O1..O3                no timelock
any 3 of C1..C5                coin unmoved for 4,320 blocks (about 30 days)
```

**Bitcoin enforces:** two operators per payment; council recovery if operators vanish.
**The legal document enforces:** spending limits and the monthly reconciliation in the register.
**Failure modes:** operator collusion (bounded by the balance cap and monthly reconciliation);
mobile-signer compromise (operators use hardware signers too). **Maturity:** production. Here
Taproot is reasonable: the balance is small and short-lived. **Phase 1.**

### 2.6 Exit buyback

**Purpose.** Pay a leaving member the formula buyout set by the occupancy agreement, in
installments the village can afford, in a way the member can rely on. **Parties:** the leaving
member, the council.

Each installment is its own output, funded on the day the buyout is agreed:

```
# Policy (one tranche; T_i = 2028-01-01, reclaim date T_i + 1 year = 2029-01-01)
or(80@and(pk(leaver),after(1830297600)),
   20@or(15@and(pk(leaver_e),thresh(2,pk(C1),pk(C2),pk(C3),pk(C4),pk(C5))),
         5@and(thresh(3,pk(C1r),pk(C2r),pk(C3r),pk(C4r),pk(C5r)),after(1861920000))))

# P2WSH miniscript (compiled)
andor(pk(leaver),after(1830297600),or_i(and_v(v:thresh(3,pkh(C1r),a:pkh(C2r),a:pkh(C3r),
  a:pkh(C4r),a:pkh(C5r)),after(1861920000)),and_v(v:pkh(leaver_e),thresh(2,pkh(C1),a:pkh(C2),
  a:pkh(C3),a:pkh(C4),a:pkh(C5)))))

# Taproot alternative (compiled)
tr(NUMS,{{and_v(v:multi_a(3,C1r,C2r,C3r,C4r,C5r),after(1861920000)),
          and_v(v:pk(leaver_e),multi_a(2,C1,C2,C3,C4,C5))},and_v(v:pk(leaver),after(1830297600))})

# Spending paths (21)
leaver alone                   nLockTime >= 1830297600 (2028-01-01)
leaver_e + any 2 council       no timelock (early release by agreement, for hardship)
any 3 of C1r..C5r              nLockTime >= 1861920000 (2029-01-01; unclaimed, held for the estate)
```

**Bitcoin enforces:** once funded, the village cannot take an installment back before its reclaim
date, and the member can take it alone on its date. **The legal document enforces:** the buyout
amount (a dollar formula in the occupancy agreement, per the legal track), the choice between
dollars and bitcoin, and the rule that funding a tranche whose payout path the member controls is
payment in full of that installment, so the member carries bitcoin's price risk from funding day.
A member who wants dollars is paid in dollars; tranches are for members who choose bitcoin.

The cheaper alternative, presigned transactions from the treasury with future `nLockTime`, gives the
member no assurance at all: the treasury can spend the same coins first. Use it only as a
convenience on top of a legal obligation, never as the obligation's security.

**Failure modes:** member dies or loses keys (council reclaims after a year and pays the estate
under the agreement); the village cannot fund all tranches at once (fund each tranche when cash
allows and rely on the agreement for the rest; say so plainly to the member). **Maturity:**
production. **Phase 2.**

### 2.7 Dues

**Purpose.** Members pay monthly dues or fees for services. **Parties:** member, cooperative.

Bitcoin has no pull payments, so dues are invoices: the portal issues a unique on-chain address
derived from the operating account's descriptor (one address per invoice, for reconciliation and
privacy). Dollars remain an option. A Lightning invoice is added only once the village runs its own
node with a watchtower, or a self-hosted payment server such as BTCPay Server that handles both:
monthly dues gain little from Lightning while fees are 1 to 3 sat/vB [@mempool2026api], and a node
is a standing security job, as Core Lightning's and BTCPay Server's 2026 security releases show
[@cln2026releases] [@btcpay2026releases]. The receiving policy is 2.5. **Bitcoin enforces:** only
that a payment reached the village's address. **The legal document enforces:** the obligation to
pay, the amount, late fees and consequences. **Records:** invoice, txid or payment hash, date, and
the dollar value at receipt from a named price source (the legal track's accounting rule). **Failure
modes:** the server's watch-only xpub leaks (it reveals the operating account's history; acceptable
for a small operating account, never for the treasury or reserve); a Lightning node fails or goes
offline (fall back to on-chain). **Maturity:** production. **Tools:** Bitcoin Core or an Electrum
server for watch-only; LND or Core Lightning. **Phase 1.**

### 2.8 Internal exchange: a ledger that is not money, before any e-cash

**Purpose.** Let members trade work day to day without dollars, food and goods counted by the hours
they took, and keep working when the internet does not.

**Recommended now: a mutual credit (labor-hours) ledger.** Each member has a balance in hours that
starts at zero; a trade credits one member and debits the other; balances sum to zero; limits cap
how far negative anyone may go. Entries are agreed by both parties (email sign-in, later BIP-322)
and logged in the register; a paper book works in an outage and is reconciled later. It is not
redeemable for bitcoin or dollars, which keeps the cooperative clear of the legal track's rule that
the village never runs an internal balance redeemable for bitcoin. No spending policy applies.

What other exchanges learned sets its rules. Limits are not optional: the Community Exchange System
requires every exchange to set both [@ces2026charter]. Timebanks keep the debit limit near a working
week or two: Hour Exchange Portland allows 25 hours of debt before a member must earn again
[@hep2009handbook], a timebank the IRS ruled on could refuse service at 26 [@hourworld2017rulings],
and a German LETS allows about 20 to 27 hours' worth [@schroeder2002hannover]. The ledger takes Hour
Exchange Portland's limit. No timebank source gives a positive cap in hours; Sardex, an Italian
business network, lets a positive balance reach about ten times the credit line, since a large
positive balance is as bad as a large negative one [@littera2017sardex], while Greco warns that
freezing sellers at a cap is self-defeating [@greco2013clearing]. The ledger takes Sardex's ratio,
high enough to rarely bind. The limits are design inputs (`exchange_debit_limit_hours`,
`exchange_credit_limit_hours` in `data/inputs/economy.json`). Most timebanks let the provider record
a trade alone [@hep2009handbook], and recording takes effort enough that members underreport
[@collom2012timebank]; the Community Exchange System has the buyer sign a slip [@ces2026trade] and
mutual credit software offers trades the other side signs [@drupal2026mutualcredit]. The ledger lets
either side record and asks the other to confirm, one step each. The failure to plan for is members
leaving in debt: a LETS that tore departed members' pages from its book was left with credit nothing
could buy, and failed [@jackson1997accumulation], and a departing debtor's loss falls on all the
others [@greco2013clearing]. Exchanges move closed accounts' balances to a shared or dead account
[@collom2012timebank] [@september2023passbook]; the ledger does the same, in plain view, and a
member may leave only at zero.

**Tax is not settled, and the ledger does not pretend otherwise.** In the United States, a barter
club's credits are income when added to the account [@irs2026pub525], and a barter exchange files
Form 1099-B; the definition leaves out the informal exchange of similar services on a noncommercial
basis, and an exchange with fewer than 100 trades a year need not file [@irs2026form1099b]. Three
IRS rulings from 1985 to 2007 found timebanks were not barter exchanges where every hour counts the
same, no one incurs a contractual liability, there is no fee and members do not use hours in a
business; they expressly say nothing on whether a member earns income [@hourworld2017rulings]. In
2010 the IRS said the fair market value of services a timebank's members received would have been
their income, and a 2012 review finds the rulings few, without precedent and inconsistent
[@liee2012timebank]. The ledger keeps every feature those rulings relied on, and tells members that
hours they receive may still be income where they pay tax. Uruguay has no rule for timebanks that
this research found; services received in exchange (permuta) are income in kind under the IRAE
[@impo2007irae], which the IRPF applies to personal income [@impo2007irpf]. Electronic money under
Uruguay's financial inclusion law is issued against funds and convertible to cash [@impo2014dinero];
hours are neither, so on this reading they are not electronic money. A lawyer where the land lies
confirms both before the village relies on them.

**In the portal, from 2026-12-05.** Members at candidate, founding or resident may join the
exchange, at zero, by saying they understand hours are not money. Either side of a trade records it,
in quarter hours with the day and what was done, and the other confirms or declines it within 14
days or it lapses; the side that recorded it may withdraw it until then. The member who answers is
emailed once when it is recorded and reminded once two days before it lapses, by its number only,
never who or what. An entry that would carry either balance past a limit is refused when it is
recorded, and again when it is confirmed, under one lock so that two confirmations cannot pass a
limit together. Each confirmed entry is a ledger entry under no member holding only a salted hash of
the entry; every member in the exchange sees every balance, and only an entry's two sides see what
it says. A member leaves only at zero. An erased account's entries stay, unlinked, and its balance
shows as former members', so the balances still sum to zero. Only hours of work are recorded, never
a price for goods, and nothing in the exchange is for a business.

**Later, and only after counsel clears it: a Fedimint federation.** Technically Fedimint fits a
village well: guardians among members, e-cash that keeps moving on the village network if the
outside internet fails (e-cash consensus needs the guardians, not the internet), and a Lightning
gateway to the outside [@fedimint2026federations]. Its wallet is a guardian threshold multisig:

```
# Policy (a 4-guardian federation tolerating one faulty guardian)
thresh(3,pk(G1),pk(G2),pk(G3),pk(G4))

# P2WSH miniscript (compiled)
multi(3,G1,G2,G3,G4)

# Taproot alternative (compiled)
tr(NUMS,multi_a(3,G1,G2,G3,G4))
```

But a federation holds members' bitcoin and issues balances redeemable for it, which is custody
and possibly money transmission (legal track, section 3.5); it has had one dominant implementation
until this autumn [@tftc2026fedimint]; and Liquid showed in 2026 what a shared software bug does to
a threshold federation [@blockstream2026liquid]. Cashu is simpler but has a single custodian
[@cashu2026nuts]. **Bitcoin enforces:** that guardians need a quorum to move the deposit.
**The legal document enforces:** everything else, including what members are owed if the
federation fails. **Maturity:** the ledger is production; e-cash is experimental for this use.
**Phase 2** (ledger) to **Phase 3** (any e-cash pilot, with small balances and members who
understand they are trusting guardians).

### 2.9 Votes and decisions

**Purpose.** Make every decision traceable: who proposed what, who consented or objected, and what
was adopted. **Mechanism.** A proposal is a Ricardian document with a hash. A ballot is a small
canonical JSON object (proposal hash, choice, member key ID, time, random salt) signed with BIP-322
by the member's registered key or recorded through the email sign-in. The tally and the adopted
resolution are themselves register entries. Treasury and reserve spends cite a resolution hash, and
signers refuse a PSBT without one; the register's spend dossier (section 6.4) links the resolution
to the txid. An earlier draft also put the resolution hash in an `OP_RETURN` output of the spend;
that is dropped, because a hash that can be matched to a published record would mark the treasury's
coins, and so its balance, for anyone to watch.

**Bitcoin enforces:** nothing about the outcome; it timestamps the record. **The legal document
enforces:** quorum, consent rules and who may vote (the bylaws and charter). BIP-322 signatures are
not anonymous; elections that need a secret ballot use paper. **Maturity:** production.
**Phase 1.**

**In the portal, from 2026-12-05.** The founding circle's vote on the location follows this design
with signing optional: the charter counts a record made through the member's verified email sign-in
as their signature as much as one made with their key, so every ballot counts the same, and a member
who has proven a key may also sign theirs. The signed text names the site, the round, every region
in the member's order with its id, and the ballot's random salt. It therefore rebuilds the salted
fingerprint the ledger holds, and the signature, which stays in the member's own record, cannot be
used to test guesses at a ranking without that salt (section 2.10). The portal checks the signature
against the member's proven keys before it writes the ballot; the count, and what is published, do
not change.

**Decisions by consent, in the portal from 2026-12-05.** The circle's other decisions follow the
charter's sections 4 and 15 the same way. A member at founding or resident, or the founder, opens a
proposal with its words and its reasons; its roll is every member then at founding or resident,
fixed when it opens, and the ledger records its hash. Each member on the roll consents, or objects
with a reason saying how the proposal would harm the village's purpose, and may change the answer
until the round closes. The charter sets no quorum for consent, so the portal adds one: a decision
passes only when more than half the roll has answered and no one objects, so that silence never
counts as consent. An amendment stays open at least 30 days and needs no objection and 75 percent of
the whole roll consenting, or 90 percent for the purpose, leaving and due process; where the
Landholder's consent is also needed, it is recorded outside the portal. An objected proposal may be
revised, and after two objected rounds a vote decides, passing when 75 percent of the whole roll
votes yes. The roll and the founder see who answered and each objection's reason, as a meeting would;
in a vote they see only the counts. Every answer goes on the ledger as a salted hash, never the
answer or the member, and the member's receipt holds what rebuilds it; the Register publishes each
closed proposal with its words, reasons, counts and outcome, naming no one. As in the location vote,
the record made through the member's email sign-in is their signature. The server still knows who
voted how: a vote's secrecy holds against other members, not against whoever runs the portal, and a
vote that must be secret from them too uses paper.

**Why not OC Vote.** OrangeCheck's vote protocol was weighed for these votes and not used. A ballot
names one option and is weighed by the Bitcoin its address holds, or as one vote for any address
that passes a holdings threshold; anyone with an address may cast one; polls and ballots go to
public Nostr relays; and the count is plurality [@ocvote2026spec]. Its own rationale counts a voter
roll kept by an authority among the costs it avoids, trades receipt-freeness for needing no setup,
and leaves formal elections to systems that keep a roll [@ocvote2026why]. The village's binding
votes need what it leaves out: a roll of members, one equal vote each, as Uruguay's co-operative
law gives every member [@impo2008ley18407uy], a ranked count, and ballots that stay private. A
public, non-binding signal could use it if one is ever wanted.

### 2.10 The agreement register: Ricardian contracts, a Merkle log and OpenTimestamps

**Purpose.** One tamper-evident record of every agreement, signature, vote, key registration,
revocation and treasury resolution. **Parties:** everyone.

**Mechanism.**

1. Every agreement is a plain-text Ricardian document: one file readable by people and programs,
   with a version and parties, identified by its SHA-256 hash [@grigg_ricardian]. Text is normalized
   (UTF-8, Unicode NFC, LF line endings) before hashing so the same text always gives the same hash.
2. Each event (signature, vote, key registration) is a canonical JSON record with a random salt,
   so a low-entropy record such as a yes vote cannot be guessed from its hash.
3. Records are leaves of an append-only Merkle log built as Certificate Transparency builds its
   logs: domain-separated leaf and node hashes, signed tree heads, inclusion proofs for each
   record and consistency proofs that a later tree extends an earlier one [@ietf2021rfc9162].
4. Every day the current root is stamped with OpenTimestamps through at least three calendars, and
   proofs are upgraded once confirmed so they no longer depend on any calendar [@ots2026client].
5. Every quarter the latest chained root also goes on chain in an `OP_RETURN` output of a small
   transaction from the operating account, an anchor that needs no calendar at all. Never from the
   treasury or reserve: a published root in their transaction would mark their coins, and so their
   balances, for anyone to watch.
6. Roots and proofs are published; record contents are public or members-only by type.

**Bitcoin enforces:** that a root (and so every record under it) existed by a given block, and that
no record was altered or removed without breaking every later root. **The legal document
enforces:** the bylaws clause that adopts the register as the official index of records, with the
text of each document controlling. As the legal track puts it, a chain can prove that a document
existed, who signed it and when; it cannot prove the document is fair, lawful or what the parties
meant. Statutory records (articles, minutes, member register) stay conventional, with the hash as
their index.

**Records (redundancy):** the portal database; a public Git repository of roots and proofs; full
copies held by at least three members on separate media; a printed monthly sheet of roots kept with
the bylaws. **Failure modes:** server compromise (cannot rewrite history without breaking published
roots; members' copies detect it); calendar outage (several calendars run by three operators; any
one suffices); calendars slowed by a fee spike, since they run on small donated balances (section
1.7: the quarterly operating-account anchor in step 5 depends on no calendar, and the village may
donate to the calendars it uses); loss of
the portal (any member's copy rebuilds it). **Maturity:** production. **Tools:** the calendar
protocol spoken directly by the portal, and the OpenTimestamps Python client 0.8.0 or later to
upgrade and verify proofs (the JavaScript library is unmaintained since 2021) [@ots2026client]
[@ots2026python] [@otsjs2021npm]; a small Merkle log library; Git. **Phase 0.**

### 2.11 Inheritance and succession

**Purpose (members).** Let a member's own bitcoin pass to heirs without giving anyone access while
the member lives. The village offers this as a template; it never holds the keys.

```
# Policy
or(95@pk(owner),5@or(4@and(thresh(2,pk(H1),pk(H2),pk(X)),older(52560)),
                    1@and(and(pk(X2),pk(V)),older(65535))))

# P2WSH miniscript (compiled)
or_d(pk(owner),or_i(and_v(v:and_v(v:pkh(X2),pkh(V)),older(65535)),
  and_v(v:thresh(2,pkh(H1),a:pkh(H2),a:pkh(X)),older(52560))))

# Taproot alternative (compiled; the owner's key becomes the key path)
tr(owner,{and_v(v:and_v(v:pk(X2),pk(V)),older(65535)),and_v(v:multi_a(2,H1,H2,X),older(52560))})

# Spending paths (5)
owner alone                    no timelock
any 2 of H1, H2, X (executor)  coin unmoved for 52,560 blocks (about 1 year)
X2 + V (executor and a village-held backup key)   coin unmoved for 65,535 blocks (about 455 days)
```

**Bitcoin enforces:** no heir can spend while the owner keeps refreshing, and the heirs can spend
after the delay without the owner or any third party. **The legal document enforces:** the will.
E-SIGN's general rule does not reach the law governing wills, codicils and testamentary trusts
[@esign7003], so the will stays a conventional paper instrument that refers to the wallet and its
instructions; the script is how the will's instructions get carried out, not the will itself.

**Purpose (village signers).** When a council member dies, leaves or loses a key, the remaining
quorum moves every fund to a new descriptor with a new signer, recorded as a resolution; if the
council cannot reach quorum, the decaying and recovery paths in 2.3 and 2.4 take over.
**Failure modes:** the owner forgets to refresh and an heir path opens while they live (portal
reminders; a one-year lock is long enough to notice); heirs lack the descriptor (stored with the
will). **Maturity:** production; Liana, Nunchuk and Bitcoin Keeper all ship this shape
[@wizardsardine2026web] [@nunchuk2026desktop] [@bithyve2026keeper]. **Phase 0.**

**In the portal, from 2026-12-05.** A member sets refresh reminders for a wallet of their own: its
name, its shortest relative lock in blocks (the template's locks are offered) and the day its coins
last moved. The portal keeps nothing that finds the wallet, no address, descriptor or amount, so it
cannot see a refresh: the member marks one, and the dates start again from that day. The dates
follow the treasury's refresh rule (2.3) scaled to the lock, a planned refresh and alerts at the
same shares of it as the treasury's, then one when it may be open, counted at 144 blocks a day from
the start of the day the coins moved, so each is an estimate. Each is one email that names the
dates, never the wallet; a reminder set late sends only the latest one due. The same dates download
as a calendar file, named the same way, so an owner keeps them in a calendar of their own as well.
Only a relative lock restarts when the coins move; a lock to a date opens on its date whatever the
owner does.

### 2.12 Mutual aid pool

**Purpose.** Help a member through illness, injury or loss, paid from member contributions.
**Parties:** contributing members, five elected stewards, the council as recovery.

```
# Policy
or(90@thresh(3,pk(S1),pk(S2),pk(S3),pk(S4),pk(S5)),10@and(thresh(3,pk(C1),pk(C2),pk(C3),pk(C4),pk(C5)),older(52560)))

# P2WSH miniscript (compiled)
or_d(multi(3,S1,S2,S3,S4,S5),and_v(v:thresh(3,pkh(C1),a:pkh(C2),a:pkh(C3),a:pkh(C4),a:pkh(C5)),older(52560)))

# Taproot alternative (compiled)
tr(NUMS,{and_v(v:multi_a(3,C1,C2,C3,C4,C5),older(52560)),multi_a(3,S1,S2,S3,S4,S5)})

# Spending paths (20)
any 3 of S1..S5                no timelock
any 3 of C1..C5                coin unmoved for 52,560 blocks (about 1 year)
```

**Bitcoin enforces:** custody only. **The legal document enforces:** the pool's rules, which should
make every payout discretionary (no member has a contractual right to an indemnity), so the pool is
mutual aid rather than an insurance promise; the legal track and local counsel decide where that
line falls in the chosen state. Claims contain health information: the register holds only salted
hashes of them. **Maturity:** production. Hold most of the pool in dollars (its payouts are
near-term and in dollars). **Phase 3.**

### 2.13 Internal loans

**Purpose.** Let the village lend to a member (for example to finish a dwelling) or let a member
post bitcoin as collateral. **Parties:** borrower, lender, arbiter.

For a loan secured by bitcoin, the collateral sits in the same 2-of-3 shape as the founding escrow:

```
# Policy (T = maturity plus a grace period, here 2029-01-01)
or(95@thresh(2,pk(borrower),pk(lender),pk(arbiter)),5@and(pk(borrower_r),after(1861920000)))

# P2WSH miniscript (compiled)
or_d(multi(2,borrower,lender,arbiter),and_v(v:pkh(borrower_r),after(1861920000)))

# Taproot alternative (compiled)
tr(NUMS,{and_v(v:pk(borrower_r),after(1861920000)),multi_a(2,borrower,lender,arbiter)})

# Spending paths (4)
borrower + lender              no timelock (release on repayment)
lender + arbiter               no timelock (default, under the agreement)
borrower + arbiter             no timelock (lender unresponsive after repayment)
borrower_r alone               nLockTime >= 1861920000
```

**Bitcoin enforces:** nobody can take the collateral alone, and the borrower recovers it if lender
and arbiter vanish. **The legal document enforces:** the loan itself, its interest, what counts as
default and how collateral is valued. There is no automatic liquidation: that would need a price
oracle, and section 1.8 explains why the village uses none. Two cautions from the legal track:
members lending money to the village on notes risks creating securities, so avoid it unless counsel
approves; and a loan secured by the member's membership share, written into the occupancy
agreement, is usually simpler than bitcoin collateral. **Maturity:** production (escrow). **Phase
3.**

## 3. Verifying the policies compile

**Method.** In a scratch directory outside the repository, every policy above was compiled with
rust-miniscript 13.2.0 (2026-10-17) to a P2WSH Miniscript and to a Taproot descriptor (`compile_tr`
with a `NUMS` placeholder internal key) [@rustminiscript2026crate]. For each result the harness ran
the library's sanity check (no malleability, no timelock mixing, no repeated keys, resource limits)
and checked that the compiled script, lifted back to a semantic policy, is logically equivalent to
the original policy (entailment in both directions; for Taproot, the original policy or the internal
key). Each compiled P2WSH Miniscript and each Taproot leaf was then analyzed independently by
@bitcoinerlab/miniscript 2.0.1 (2026-11-05), a separate JavaScript implementation of Pieter Wuille's
analysis, in segwit v0 and Tapscript contexts, and its satisfier enumerated every non-malleable way
to spend [@bitcoinerlab2026miniscript]. All keys are placeholder names.

**Results.** All ten policies compile, are sane in both implementations, and are semantically
equivalent to their source in both P2WSH and Taproot form.

| Design | P2WSH script (bytes) | Max witness weight, P2WSH (WU) | Max witness weight, Taproot (WU) | Spending paths |
|---|---|---|---|---|
| Founding pledge `pk(member)` | 35 | 109 | 66 (key path) | 1 |
| Founding escrow | 139 | 287 | 304 | 4 |
| Treasury | 410 | 809 | 439 | 23 |
| Long-term reserve | 411 | 883 | 504 | 18 |
| Operating account | 251 | 718 | 443 | 13 |
| Exit buyback tranche | 356 | 859 | 506 | 21 |
| Mutual aid pool | 320 | 790 | 444 | 20 |
| Inheritance | 184 | 508 | 309 | 5 |
| Loan collateral | 139 | 287 | 304 | 4 |
| Fedimint-style federation | 139 | 360 | 372 | 4 |

Readings: Taproot roughly halves the worst-case witness for the five-key policies, because unused
branches stay hidden; for small policies P2WSH is as cheap or cheaper. The decaying and recovery
branches compile to `thresh(k, pkh(...), a:pkh(...))` rather than `multi`, which is what makes them
larger. Because each compiled script is logically equivalent to its policy, no spending path skips a
timelock the policy requires, and the satisfier lists each timelocked path with the `nLockTime` or
`nSequence` it needs.

**Spent on a real node (2026-12-01).** The project's own test, `tools/contracts/regtest.ts`, takes
each Miniscript in `data/contracts.json`, builds it with fresh software keys
(@bitcoinerlab/descriptors 3.2.1, @bitcoinerlab/miniscript 2.0.1, bitcoinjs-lib 7.0.5), and swaps
each distinct timelock for a short one in the same order: relative locks of 2, 4 and 6 blocks, and
absolute locks that stay dates, 20 and 40 minutes past the chain's median time past. On a private
regtest node running Bitcoin Core 32.1.0, for every non-malleable spending path, it funds a fresh
copy, tries the spend before the path's timelock opens, moves the chain on until it opens (mining
for an age, moving the node's clock forward for a date), and spends again. It does this in the
P2WSH form and again in the Taproot form of each design that has one, where the owner-only path
of the inheritance wallet spends by the key path and every other path by its own leaf. Every path
of all ten designs behaved as its policy says in both forms. Each timelocked spend was refused
while closed (relative locks as `non-BIP68-final`; dates as `non-final`, since consensus compares
them with the median time of the past eleven blocks [@bip113]), then accepted and mined; each
path without a timelock was accepted and mined at once.

The founding pledge was also run as the assurance contract it is. Three members each signed their
own coin with `SIGHASH_ALL|SIGHASH_ANYONECANPAY` against one fixed output. Two of the three
together were refused (`bad-txns-in-belowout`: inputs short of the output), all three with the goal
changed were refused for their signatures, and all three as signed were accepted and mined, in
both forms. The run is recorded in `data/derived/contract-tests.json`. What it does not show:

- *The real lock lengths.* Every relative lock in these designs counts blocks and fits BIP-68's 16
  bits; the reserve's and the inheritance wallet's 65,535 blocks is the largest value BIP-68 allows
  [@bip68]. The test proves the order and enforcement of the locks, not their length.
- *Real signers.* Software keys signed throughout, so no hardware device was exercised, and the
  wallet library chose each branch from the keys present, as a coordinator would. Two library
  behaviours had to be worked around, both found by this run: with every Taproot leaf left on the
  transaction being signed, a key that sits in more than one leaf ended with an invalid signature,
  so the signer keeps only the chosen leaf; and a key-path input lacked the tree's root its tweak
  needs [@bip341]. A coordinator built on the same libraries needs the same care.

So the designs now rest on more than compilation: Bitcoin Core 32.1 enforced each path's keys and
timelocks, at test lengths, in both forms, and the pledge's all-or-nothing rule. What remains for
the signet contract lab (section 6.1) is real devices.

To reproduce: parse each policy with `miniscript::policy::Concrete<String>`, call
`compile::<Segwitv0>()` and `compile_tr(Some("NUMS"))`, then pass each result to `compileMiniscript`
and `satisfier` from @bitcoinerlab/miniscript (with `{ tapscript: true }` for Taproot leaves).

## 4. Treasury policy for a village that buys land priced in dollars

### 4.1 The facts

- Bitcoin traded at $59,628 at 11:25 UTC on 2026-11-30 [@mempool2026api]. CoinGecko's all-time high
  is $126,080 on 2025-10-06, so the price then stood 52.7% below it; by 18:54 UTC it was $58,351,
  53.7% below [@coingecko2026btc]. These figures move by the hour.
- From the daily Coinbase price series on FRED (2014-12-01 to 2026-11-29), the deepest falls were
  83.8% (2017-12-16 to 2018-12-15), 76.7% (2021-11-08 to 2022-11-21) and 53.0% (2025-10-05 to
  2026-06-30, the low so far) [@fred2026cbbtcusd]. Calculation: running peak to trough on daily
  closes.
- Annualized volatility of daily log returns, same series: 93% in 2017, 64% in 2022, 53% in 2024,
  42% in 2025 and 43% in the twelve months to 2026-11-29 [@fred2026cbbtcusd].
- Holding-period returns, every start day in the same series: a one-year hold lost money in 28.2% of
  windows (worst 83.7% down), a two-year hold in 18.1% (worst 65.8% down), a three-year hold in
  0.15% (worst 10.9% down), a four-year hold in none, and a five-year hold in 0.44% (11 windows,
  worst 15.4% down, all starting in December 2017, January 2018 or November 2021, at cycle peaks)
  [@fred2026cbbtcusd]. A buyer at the 2021-11-08 peak was still 11.1% down on 2026-11-29. Twelve
  years of overlapping windows is a short record and says nothing certain about the next twelve.
- Three-month Treasury bills yielded 4.16% and one-year notes 4.56% on 2026-11-25 [@fred2026dtb3]
  [@fred2026dgs1]. Consumer prices rose 3.7% in the year to September 2026 (the October 2025 index
  is missing from the series) [@fred2026cpi].

### 4.2 The rule: match the currency to the liability's horizon

The land, the builders, the county tax collector and the insurer all bill in dollars. Bitcoin's
record says that over one or two years it can lose most of its dollar value, and over four or more
years it has so far mostly held or gained, with losses only for buyers near cycle peaks. So:

| Liability | Currency owed | Horizon | Hold it in |
|---|---|---|---|
| Land purchase, from contract signing to closing | Dollars | Weeks to months | Dollars (insured deposits or T-bills), converted the day the purchase contract is signed |
| Closing costs, property tax, insurance, loan payments | Dollars | Under 12 months | Dollars |
| Construction budget | Dollars | 1 to 3 years | Dollars (a T-bill ladder matched to the draw schedule) |
| Scheduled buybacks and mutual aid | Dollars (formula) | 0 to 3 years | Dollars, sized to expected exits |
| Equipment replacement, rebuilds after disaster, relocation fund | Mixed, partly global | 4 to 20 years | Bitcoin, with a dollar floor |
| Endowment for the village's long future | None fixed | 10 years and more | Bitcoin |

Two hard rules: **anything owed in dollars within 36 months is held in dollars**, and **the plan
must survive an 80% fall in bitcoin lasting three years without selling bitcoin to meet a dollar
obligation.** The 80% figure is the depth of the two worst falls in the record; three years is how
long the 2017 peak took to regain (to 2020-11-30), and the 2021 peak took 2.3 years (to 2024-03-04)
[@fred2026cbbtcusd]. Never borrow against bitcoin to buy land: a margin call at the bottom of a
cycle is how a reserve becomes a loss.

### 4.3 How much in bitcoin at each phase (design)

| Phase | Dollars | Bitcoin |
|---|---|---|
| 0: one household | The household's own choice | The household's own choice |
| 1: founding circle, before land | All of the entity's working cash for search, diligence and deposits | Pledged capital stays each member's own bitcoin in escrow (2.2) until a purchase contract is signed; the purchase amount is converted then. Entity treasury itself: 10% or less |
| 2: build | The whole construction budget plus 12 months of operating costs | Only what is not needed for four or more years; at most about 20% of the entity's assets while building |
| 3: village of 30 then 100 | 12 months of operating costs plus 36 months of scheduled buybacks and debt service | The long-term reserve: everything above the dollar bucket and a 12-month contingency, which may reach half or more of total reserves once the stress test in 4.2 passes |

These are design choices, not forecasts. The stress test, not the percentage, is the binding rule.

### 4.4 The case for bitcoin as the long-term reserve, stated with its costs

For a village built to survive institutional failure, bitcoin has properties no other reserve
combines: no counterparty between the village and its money, custody that can be split across
people and continents (sections 2.3 and 5), a fixed supply, and portability if members ever have to
move. Consumer prices rose 3.7% in the year to September 2026 while T-bills paid about 4.2%, so cash
roughly held its value before tax, and no better [@fred2026cpi] [@fred2026dtb3].

The costs are real. Bitcoin can halve within a year, as it did from October 2025; volatility of
around 40% a year is the calm end of its history; the record is short; and quantum computing is a
genuine, dated risk to old outputs (1.14). That is why bitcoin is the village's long horizon asset
and never its payroll.

## 5. When the internet is down, and how key holders stay safe

### 5.1 What a village can and cannot do in a long outage

**Can do:**

- **Sign.** Every signer in section 1.2 signs offline; PSBTs move by QR code or SD card. Signing
  never needed the internet.
- **Validate.** Blockstream Satellite broadcasts blocks and transactions worldwide for free, enough
  to sync a full node from scratch over satellite alone. It is receive-only; its paid message
  service is reached over the internet, not from the receiver [@blockstream2026satrepo]. The service
  was still maintained in 2026 (a downlink frequency update on 2026-05-26) and Blockstream lists Pro
  Kit and Base Station receivers [@blockstream2026satrepo] [@blockstream2026sathelp]. A village node
  with a satellite receiver keeps seeing the chain.
- **Broadcast, slowly.** A signed transaction is a few hundred bytes that any node anywhere can
  relay. It can be carried out on paper or a QR code to anywhere with a connection, read over a
  voice radio link, or passed over a mesh to someone connected. Mesh relays have been demonstrated
  (txTenna over goTenna meshes; Locha Mesh in Venezuela), but the public code for both has not been
  updated since 2022 and 2020 respectively [@myers2022txtenna] [@btcven2020locha]. Meshtastic
  firmware is actively developed [@meshtastic2026firmware]; this pass could not confirm a maintained
  Bitcoin relay built on it. Radio rules restrict what may be sent on amateur bands, so check them
  before relying on radio.
- **Trade internally.** The mutual credit ledger works on paper. A Fedimint federation whose
  guardians share the village network keeps reaching consensus and moving e-cash between members
  [@fedimint2026federations]; deposits, withdrawals and Lightning payments, which need the Bitcoin
  network and outside peers, wait until the link returns.

**Cannot do:** confirm a transaction without miners who can see it; be sure the chain the satellite
shows is the one most of the world follows during a partition (wait for many more confirmations
than usual before accepting a large payment); safely keep Lightning channels with outside peers
open for longer than their `to_self_delay` [@bolt2peer]; or stop timelocks maturing. Block height
keeps rising while the village is dark, so a recovery path can open during an outage. Refresh
early when trouble is foreseeable, and give recovery holders a written rule to wait for contact.

### 5.2 Operational security of key holders

- **Geography.** No region (one valley, one city, one fault zone) holds a quorum of any fund. For
  the 3-of-5 treasury: at most two keys in the village, at least two elsewhere in the country and
  the recovery keys in other regions or countries.
- **Vendors.** No vendor holds a quorum: in a 3-of-5, at most two keys per vendor, ideally across
  three vendors (for P2WSH today: Ledger, BitBox02 and Jade). Test a fourth now, so that losing one
  vendor does not break this rule. **The fourth is Specter DIY** (decided 2026-12-05). It signs
  these policies in P2WSH and in Taproot in stable firmware, and it is built from an off-the-shelf
  development board, so it shares no wallet maker's devices or shipping. Its cost is the setup: its
  keeper installs the secure bootloader and checks the firmware's signatures, a step a factory does
  for the others [@specter2026releases] [@specter2026readme]. Each alternative falls short on one
  count. Passport Core signs P2WSH Miniscript in stable firmware since 2.4.0, but its maker has not
  sold it for more than a year, so a new key cannot be bought from the maker; a member who already
  owns one may still hold a key on it [@foundation2026core240] [@foundation2026coreblog]. Krux's
  K210 hardware is discontinued [@krux2026releases]; Coldcard Edge is experimental by its maker's
  own description [@coinkite2026edge]; Keystone 3's release notes through 4.0.2 name no Miniscript
  [@keystone2026releases]. The test is the contract lab's (section 6.1, item 4): register the
  treasury's policy on signet, check its first addresses against Liana's and Bitcoin Core's, and
  spend by every path. The choice reopens if a maker that sells its devices ships these policies in
  stable firmware. Prefer anti-exfil signers for the keys that sign most often
  [@blockstream2026jade] [@bitbox2026firmware] [@fournier2024darkskippy]. Use at least two
  coordinator implementations (Liana, and Bitcoin Core or Nunchuk) to check every PSBT
  independently, which is the cheap lesson of the Liquid drain [@blockstream2026liquid].
- **Supply chain.** Buy every signing device directly from its maker, not a marketplace or a
  reseller's shelf; never use a device that arrives already set up or with a recovery phrase; check
  the maker's genuineness test before first use. Ledger's 2026 incident was devices bought genuine,
  tampered and resold [@ledger2026implant].
- **Updates.** Apply security releases for signers and coordinators within weeks, after checking
  them on signet; 2026 brought fixes for Jade, BitBox02, Bitcoin Core and Coldcard
  [@blockstream2026jade] [@bitbox2026firmware] [@optech2026nov27] [@coinkite2026status].
- **Entropy.** Add at least 50 private dice rolls when creating any seed on a device that accepts
  them; the Coldcard advisory names that as the threshold that kept seeds safe
  [@coinkite2026entropy].
- **A person on every large spend.** No payment above the operating account's cap is released by
  software alone, and nothing that needs the treasury quorum is signed in a hurry. The Liquid loss
  took 36 minutes from the bad mint to the payout, through a service with no size limit or review
  [@blockstream2026liquid].
- **Coercion.** Physical attacks on bitcoin holders have risen sharply: by a count of the rows in
  Lopp's public list (as of 2026-11-28), 79 in 2023, 110 in 2024, 178 in 2025 and 160 in 2026 to
  late November, with France prominent [@lopp2026attacks]; 2025 cases included a kidnapping in Paris
  in which the victim's finger was cut off [@france242025kidnap]. The defenses are structural: no
  person can move a village fund alone, timelocks mean nothing large moves fast, and the village
  says so publicly. Signers keep their role and holdings private, and duress features (Coldcard's
  trick and duress PINs) are a last layer for personal wallets [@coinkite2026pins]. Never publish
  which member holds which key.
- **Signing ceremonies.** Every spend: a resolution hash in the register; a PSBT built by one
  coordinator and checked by a second; amounts and addresses verified on each device's screen
  against the registered wallet policy; at least two signers present or on a live call; the signed
  transaction and resolution logged.
- **Audits and drills.** Quarterly, the treasury (and the mutual aid pool, once it exists) is
  refreshed on mainnet by a self-transfer that a different three of the five signers sign each time.
  That one act resets every relative timelock well inside the 180-day decay and proves each key
  still signs on the real wallet (earlier drafts proposed signet spends with the same seeds, which
  on some devices means re-entering a seed or resetting the device's network
  [@wizardsardine2026signers]). It carries no register root or other marker that would link the
  treasury's coins to the village in public (section 2.10). The reserve is refreshed the same way
  every six months, well inside its one-year decay (a block count, which runs ahead of the calendar
  whenever blocks come faster than ten minutes apart). Yearly, the full recovery procedure is
  rehearsed on signet with separate test seeds and short timelocks, including restoring a wallet
  from seeds and descriptor alone; backups are inspected in place.
- **Rotation.** When a signer leaves, the remaining quorum moves funds to a new descriptor the same
  month.

## 6. The members portal: what to build now and later

The portal uses email one-time-code sign-in for accounts. That proves control of an inbox, which is
not strong enough for anything involving money, so every action that moves or commits bitcoin uses
a registered key.

### 6.1 Now, before any entity or real keys

1. **Key registration with BIP-322 proof of control.** A challenge bound to member, domain, date and
   nonce; verification with a pinned verifier that reads the Complete format, recording with each
   signature its format (prefixed simple, unprefixed simple or legacy) and the verifier version;
   a P2WPKH identity address per member; revocation entries. Store addresses and xpub fingerprints
   only, never private keys or seeds.
2. **The agreement register (2.10).** Canonical text, SHA-256, a signature flow (BIP-322 or email
   sign-in), salted canonical records, an RFC 9162-style Merkle log with signed tree heads, daily
   OpenTimestamps stamping with proof upgrades, and a public page with the current root,
   inclusion and consistency proof downloads, and verification instructions.
3. **Signed, non-binding pledges.** A member states an intended contribution and signs it; no funds
   move. This gives the founding circle a real number before any escrow exists.

   **In the portal, from 2026-12-05.** Every pledge is recorded through the member's sign-in, and a
   member who has proven a key may also sign one with it. The signed text names the site, the
   amount and the conditions, says in the member's own words that the pledge binds no one and can
   be withdrawn at any time, and ends with a nonce new on every page, so one signed text backs one
   pledge. The portal checks the key and the signature before it writes the pledge, as it does for
   ballots (section 2.9), and a withdrawal is a ledger entry of its own beside it.

   **Why not OC Pledge.** OrangeCheck's pledge protocol was weighed for these pledges and not used.
   A pledge there names a bond and must resolve by one of a fixed set of mechanisms, such as a
   chain state, a counterparty's signed outcome or a published hash; a broken pledge, and one
   abandoned before it resolves, is recorded as broken against the swearer's address in a public
   ledger, with no honorable exit [@ocpledge2026spec]. Its rationale leaves commitments whose truth
   rests on the swearer's word, private commitments among them, to other venues [@ocpledge2026why].
   The founding circle's pledges differ on every count: they bind no one, can be withdrawn at any
   time, are kept private, and state an intention no public record can settle. The legal track keeps
   them so until counsel approves an offering (legal track, sections 3.8 and 7.3).
4. **A signet contract lab.** Members generate signet keys on their own devices, build the escrow,
   treasury and inheritance descriptors from this file, fund them from a faucet, spend through every
   path, and watch timelocks expire on short test values. This also tests real signers, which
   section 3's regtest run did not.
5. **Watch-only transparency, demo first.** A page that renders balances, UTXO ages and "refresh
   due" dates from a descriptor, shown on signet until real funds exist.

   **On the site, from 2026-12-05.** The watch page takes a contract built in the lab or a pasted
   descriptor with public keys only, refuses private and mainnet keys, and reads the test
   network's explorer from the visitor's browser. It shows each coin's age, when each lock opens
   on it, and whether a refresh is due or missed, with the treasury's planned refresh and alert
   days scaled to the descriptor's shortest lock. Watching the real treasury waits for
   village-controlled infrastructure (section 6.3).

### 6.2 Later

- A spend checker that runs in the member's browser (6.4). On the site for test networks from
  2026-12-05; checking real spends waits for village-controlled infrastructure (6.3).
- Escrow orchestration (2.2): wallet-policy files for each party's device and an all-or-nothing
  closing builder that emits one PSBT for the parties to pass among themselves. The portal builds
  and checks; it never signs, and it does not relay treasury PSBTs (6.4).

  **On the site for test networks, from 2026-12-05.** The escrow page builds each member's escrow
  from the circle's public keys and the policy in 2.2, refusing private and mainnet keys, and gives
  each party one file: the cooperative and the agent every escrow, a member their own, each as a
  BIP-388 wallet policy [@bip388], as one descriptor with receive and change paths, and as entries
  for a Bitcoin Core wallet. It finds the escrow coins in the funding transactions it is given and
  builds the closing for a known circle: one PSBT spending every coin, signed with the default
  `SIGHASH_ALL`, paying the goal, with the excess after the fee returned to each member's own escrow
  in proportion to what each put in, so excess stays in escrow rather than becoming fee; a share
  below the dust limit cannot be an output and the page says how much went to the fee. Its change
  outputs carry their scripts and key paths, so each signer's wallet knows them as its own escrow.
  A sample circle with keys made in the page can be signed there, coin by coin, to see the closing
  become valid only when every coin is signed and every signature stop holding when one coin is
  left out. The spend checker reads a closing against all the escrows at once. On a private
  Bitcoin Core node on regtest, with Core as every party's wallet, a watch-only wallet imported the
  cooperative's file as written and derived the same first addresses; each party's own wallet
  signed the closing; short of one signature Core could not finish it, and the node refused it
  changed after signing; complete, it was mined, paid the goal exactly and returned the excess to
  each escrow; and a second closing passed with one member unreachable, the cooperative and the
  agent signing for that member's coin. The open form, with `ALL|ANYONECANPAY` pledges, stays on the
  regtest run of 2.2 for now. A real round waits for village-controlled infrastructure (6.3).
- Treasury transparency for members: balances and refresh deadlines from descriptors held on
  village-controlled infrastructure, not on a public host; public figures as totals only.
- Timelock refresh scheduler with escalating alerts to signers. In the portal from 2026-12-05 for
  members' own wallets (2.11); the treasury's waits for its descriptor to live on
  village-controlled infrastructure (6.3).
- Dues invoices (2.7). Ballots (2.9) and the mutual credit ledger (2.8) are in the portal from
  2026-12-05.

### 6.3 Security notes

- **Address substitution is the main attack on a coordinator.** A compromised portal cannot steal
  from a multisig it holds no keys for, but it can show a wrong receive address or a wrong PSBT.
  Members verify every address on a hardware screen against a registered wallet policy, and every
  PSBT in a second coordinator.
- **Xpubs and descriptors are sensitive.** They reveal every address and balance (a target list for
  coercion) and every public key (long-exposure quantum risk). Keep reserve and treasury descriptors
  off the public internet; encrypt them at rest.
- **History must be checkable without trusting the server.** Published roots, OpenTimestamps proofs
  and members' own copies make silent rewriting detectable.
- **Supply chain.** Pin exact versions of signing and verification libraries, review upgrades, and
  record the verifier version with each signature (BIP-322 changed in 2026).
- **Privacy.** Membership lists, pledge amounts and holdings are private by default; salted hashes
  go in the public log, contents stay members-only.

### 6.4 Should the portal coordinate treasury PSBTs?

Not now. The case for it is convenience: signers in different places pass one PSBT around, collect
signatures and broadcast, and tools exist that do this (Nunchuk's Group Wallets relay encrypted
PSBTs through Nunchuk's server, keyed to the wallet's descriptors [@nunchuk2025group]). The case
against is stronger for this village. A relay makes the portal a place where a compromised server
can present a substituted PSBT to every signer at once (6.3); it would need the treasury descriptor
on a hosted server, which 6.3 rules out; it adds code to keep patched in a year when such code is
being searched for bugs faster than ever (1.15); and the treasury signs a few times a year, in
ceremonies that already pass the PSBT by file or QR code.

What the portal can usefully do is **check**, without holding anything sensitive:

- **A spend checker in the browser.** A member drops a PSBT and the resolution it claims to carry
  out into a page that runs entirely on their own machine; it decodes the PSBT against the
  descriptor the member supplies, and shows the outputs, amounts, fee, change and timelocks beside
  the resolution, flagging any difference. Written on a different codebase from Liana (Rust) and
  Bitcoin Core (C++), it is a third, independent reading of every spend, the implementation
  diversity whose absence cost Liquid [@blockstream2026liquid].

  **On the site, from 2026-12-05,** for test networks. The check page takes a PSBT, a descriptor
  (built in the lab or pasted with public keys only; several, one per line, for a spend across
  contracts such as an escrow round's closing) and the resolution's terms, written one per
  line as payments and a fee cap, and reads them in the visitor's browser with bitcoinjs, sending
  nothing anywhere. It names an output the terms do not name and the contract does not own, a
  payment missing or of the wrong amount, a fee over the cap, a coin from outside the contract, a
  coin whose stated value disagrees with the transaction it came from, a signature that does not
  hold, and any sighash but ALL. It shows which spending paths the transaction's locks leave open
  and how many signatures each coin still needs. For the dossier it gives the terms' SHA-256 and
  the transaction's id, which for SegWit inputs is fixed before anyone signs and stays the id of
  the signed spend. From the same day a decision by consent can carry such terms as a treasury
  resolution: the portal reads them as the checker does, shows them to the founding circle only,
  and puts their SHA-256 into the proposal's fingerprint, so the ledger holds it from the round's
  opening and the public record names it without the payees' addresses. A signer opens the checker
  from the adopted decision with its terms filled in, carried in the link's fragment, which no
  server sees, and the hash the checker shows must match the record's. Values are as the PSBT
  states them; a PSBT that carries each coin's whole parent transaction lets the page check them
  against the coin's id.
- **A spend dossier in the register.** For every treasury spend: the resolution hash, the hash of
  the unsigned PSBT that was checked, the signers' key fingerprints and the final txid, so anyone
  can later confirm that what was signed is what was resolved.

  **In the portal, from 2026-12-05,** for test networks. Under an adopted resolution, a founding
  member or the founder records each spend from its PSBT once every signer has signed and before it
  is finalized, since finalizing drops who signed. The register reads it against the resolution's
  terms without the contract, which stays off any public host (6.3): every payment at its amount,
  the fee within the cap from coins whose value the PSBT states, every input SegWit so the id is the
  spend's, and every signature holding for this transaction with `SIGHASH_ALL`. A difference refuses
  the record. Outputs the terms do not name are the change, which only a reading with the contract
  can confirm, so the recorder attests that the spend checker read it and named no difference. The
  register keeps the transaction's id, the PSBT's SHA-256, the fee and the signers by the master
  fingerprint the PSBT gives each key; a ledger entry ties the id to the terms' hash. The founding
  circle sees each spend in the portal; the decision's public record gives only how many and when,
  and the ledger only the entry's salted fingerprint, for the reason 2.9 dropped the resolution hash
  from the spend itself: a public link from a decision to its transaction would mark the treasury's
  coins. The id kept is the unsigned one; for SegWit inputs it is the id of the signed spend too.
- **Refresh reminders without balances.** Alerts that a quarterly refresh is due, sent by email,
  name no amounts or addresses, since email is the weakest channel the portal uses.

The question can be reopened if the village grows to many funds signing weekly. Then a relay that
the server cannot read (end-to-end encrypted to the signers, as Nunchuk's is) and that every signer
cross-checks in the spend checker would be the shape to build.

### 6.5 Should the portal encrypt private documents end to end?

Not now, and not with OC Lock, orangecheck's protocol for encrypting a file so that only the holder
of a named Bitcoin address can open it. Each recipient binds a key on each of their devices to
their address with one BIP-322 signature and publishes the binding on Nostr; a sender seals the
file to every live device of every recipient, and no server in between can read it
[@oclock2026spec]. It is built for one person handing a file to another who holds a Bitcoin wallet
[@oclock2026why]. The portal's private records are a different case (checked 2026-12-05):

- **The portal has to read what it keeps.** Its private records are applications, ballots and
  pledges. The stewards decide an application on a written criterion and must be able to show it
  again when the applicant asks them to reconsider (legal track, section 6.7); a round is counted
  from its ballots; members see pledges as totals. A record no one at the portal can read can do
  none of these jobs, and a ballot sealed to whoever counts it is readable by that counter, which
  is the protection the portal already gives.
- **An archive sealed to devices outlives the devices.** A device key never leaves its browser, the
  protocol recommends replacing it every 90 days, and a sealed file names its recipients inside
  what the sender signed [@oclock2026spec]. A file sealed for a steward who loses a laptop, or who
  steps down, has to be opened and sealed again for whoever follows, by someone who can still open
  it.
- **Most members hold no key.** A member who signs in by email code, or whose orangecheck account
  was made for them, has no Bitcoin key today. Encryption only key holders can use would give
  members two levels of privacy.
- **It would publish what is now private.** Each device binding is a public Nostr event that names
  the address, and a sealed file carries its sender's and recipients' addresses in plain text
  [@oclock2026spec]. Today a member's proven keys are seen only by that member and the founder.
- **It is not built for long keeping.** It uses X25519 key agreement with long-lived device keys,
  without forward secrecy and without a post-quantum layer, and its authors say so plainly
  [@oclock2026spec] [@oclock2026why]. A file meant to stay private for decades, copied today, could
  be opened if a large enough quantum computer is ever built: the long-exposure risk section 6.3
  already weighs for public keys.
- **Sealing waits on public relays.** A sender may seal only once enough Nostr relays have answered
  in full: four of five, in the reference set [@oclock2026spec]. That would make a core portal
  action wait on servers no one here runs.

What the portal does instead is keep the most sensitive material out of itself. Treasury
descriptors stay off hosted servers (section 6.3), and their encrypted copies use BIP-138, whose
key derives from the wallet's own public keys, so only someone who holds one of them can read a
copy [@bip138]. The portal never asks for a seller's personal details or a member's address: a
profile holds only a region and a country, in the member's own words.

The question reopens under section 6.4's condition: if the treasury ever signs often enough to need
a relay the server cannot read, OC Lock sealed to each signer's devices, with every PSBT checked
again in the spend checker, is the first shape to weigh. Its signers already hold keys, and a PSBT
needs to stay private only until its transaction confirms. It would also reopen if members asked
to send each other files the portal should not be able to read.

## 7. Open questions

- Which escrow agent will hold a key, and whether the chosen state treats that as money
  transmission (legal track).
- Whether to adopt Taproot for the treasury once Jade (or a replacement third vendor) signs Taproot
  Miniscript, weighed against Taproot's quantum exposure.
- Whether a covenant soft fork activates; if it does, a true vault for the long-term reserve.
- Whether a post-quantum output type activates, and the migration plan for every fund when it does.
- Whether the treasury's 180-day decay should become a year, which would ease the refresh burden
  but needs the policy recompiled and re-verified in both implementations (section 3); with
  quarterly refreshes the present value leaves two missed quarters of margin.
- Whether the village runs its own OpenTimestamps calendar, or supports the public ones, given how
  small their fee wallets were on 2026-11-30 (section 1.7).
