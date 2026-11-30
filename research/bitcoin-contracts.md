# Bitcoin custody, contracts and records

Research track: bitcoin. Current as of 2026-11-30.

This track designs every financial arrangement and agreement the village needs, with Bitcoin at the
center, and draws an honest line between what Bitcoin script enforces and what only a court can.
It is research, not legal or financial advice. The legal structure it assumes (a land trust, a
housing cooperative, a charter adopted by reference, and a founding LLC before land) comes from the
legal track in `research/legal-governance.md`; where the two meet, this file follows that one.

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
  longer delays; a 2-of-3 operating account; timelocked exit tranches; dues by unique address or
  Lightning; BIP-322 signatures on the charter, agreements and votes; an append-only Merkle register
  anchored with OpenTimestamps; personal inheritance wallets with timelocked heirs. All of these use
  only consensus rules active since 2015 to 2021 and compile with two independent Miniscript
  implementations (section 3).
- **Usable with care:** the escrowed assurance contract (it relies on `SIGHASH_ALL|ANYONECANPAY`,
  which not every signer supports); Taproot versions of the policies (narrower signer support, and
  Taproot outputs are exposed to a future quantum attacker); MuSig2 key paths.
- **Experimental, not for village money yet:** Fedimint or Cashu as an internal currency (custody of
  members' bitcoin raises money transmission questions, and Fedimint has one dominant codebase);
  Ark; Discreet Log Contracts; FROST; anything that needs a covenant soft fork, none of which is
  active.

**Biggest risks**, in order: a shared software or hardware fault reaching a signing quorum (the
Coldcard seed-entropy bug disclosed 2026-07-30 and the Liquid federation drain of 2026-09-06 are
this year's lessons); physical coercion of known key holders; holding bitcoin against dollar
obligations that fall due within a few years; losing the wallet descriptor, which makes a
timelocked wallet unrecoverable even with every seed; and a missed timelock refresh that silently
opens a recovery path.

**What the members portal should build first** (section 6): key registration with BIP-322 proof of
control, the agreement register (canonical text, SHA-256, signatures, a Merkle log with daily
OpenTimestamps anchoring and a public root), non-binding signed pledges, and a signet contract lab.
It never holds a private key.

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
addresses [@bip388]; BIP-389 multipath descriptors (Draft) put receive and change in one string
[@bip389]. Bitcoin Core added watch-only P2WSH Miniscript in 24.0.1, signing in 25.0 and Miniscript
inside Taproot leaves in 26.0 [@core25notes] [@core26notes] [@corebipsdoc]. The latest release is
32.1 (2026-10-27); 32.0 was tagged but never released [@core321notes] [@corelifecycle].

Support for policies with timelocked recovery paths, as of 2026-11:

| Wallet or signer (version, date) | Miniscript in P2WSH | Miniscript in Taproot | Notes |
|---|---|---|---|
| Liana 16.0 (2026-11-03) | Yes | Yes, default | Purpose-built for recovery paths; Liana Business 2.0 stable the same day, with optional professional keys behind long timelocks [@wizardsardine2026liana16] [@wizardsardine2026web] |
| Bitcoin Core 32.1 (2026-10-27) | Yes | Yes | Descriptor wallets; the reference recovery tool [@core321notes] |
| Nunchuk Desktop 2.9.6 (2026-11-26) | Yes, since 1.9.49 (2025-08-27) | Unconfirmed | Imports Liana descriptors; timelocked inheritance plans [@nunchuk2026desktop] |
| Bitcoin Keeper 2.6.6 (2026-11-30) | Yes (Enhanced Vaults) | Unconfirmed | Inheritance and emergency keys under timelocks [@bithyve2026keeper] |
| Sparrow 2.5.7 (2026-11-25) | No | No | Single-sig and multisig only [@sparrow2026releases] [@sparrow2026policy] |
| Ledger Bitcoin app 2.6.0 (2026-11-12) | Yes, since 2.1.0 | Yes, since 2.2.0 | Wallet policies; MuSig2 since 2.4.0 [@ledger2026btcapp] |
| BitBox02 9.29.0 (2026-11-19) | Yes, since 9.15.0 | Yes, since 9.21.0 | Anti-klepto signing [@bitbox2026firmware] [@wizardsardine2026signers] |
| Jade and Jade Plus 1.0.42 (2026-11-25) | Yes | No | Anti-exfil signing [@blockstream2026jade] [@wizardsardine2026signers] |
| Coldcard Mk4, Mk5, Q standard firmware | No | No | Miniscript only in Edge firmware [@coinkite2026changelog] |
| Coldcard Edge 6.6.2X (2026-11-17) | Yes | Yes | The vendor calls Edge "recommended only for developers and early adopters for experimental use" [@coinkite2026edge] |
| Specter DIY 1.10.5 (2026-09-06) | Yes | Yes | Do-it-yourself hardware [@specter2026releases] |
| Krux 26.09.0 (2026-10-03) | Yes | Yes | Its K210 hardware is discontinued [@krux2026releases] |
| Passport Core 2.4.0 beta (2026-11-23) | Beta only | Unconfirmed | Stable 2.3.11 is multisig only [@foundation2026core] |
| Trezor, SeedSigner, Passport Prime | No | No | Multisig only [@trezor2026changelog] [@seedsigner2026releases] [@foundation2026keyos] |
| Keystone 3 | Unconfirmed | Unconfirmed | Not found in release notes [@keystone2026releases] |

The practical consequence: a timelocked treasury that wants three or more hardware vendors in
production firmware has Ledger, BitBox02 and Jade in P2WSH, and loses Jade in Taproot. That is the
main reason the designs below default to P2WSH.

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
reached status Complete on 2026-04-15 with breaking changes (a human-readable prefix, and proof of
funds encoded as a PSBT) [@bip322] [@optech2026bip322]. Bitcoin Core never merged it (the pull
request was closed in 2023) [@coreprs24058] [@corebipsdoc]. Support exists in Sparrow (updated to
the Complete version in 2.5.1, 2026-05-22), Coldcard (March 2026), the Ledger app 2.6.0
(2026-11-12), and in the libraries bip322-js 4.0.1 and the rust-bitcoin bip322 crate
[@sparrow2026releases] [@optech2026coldcard] [@ledger2026btcapp] [@acken2026bip322js]
[@rustbitcoin2026bip322]. Older implementations may not verify signatures made under the Complete
version, so the portal must pin one verifier version and record which version verified each
signature.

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
[@ots2026client]. Redundancy comes from stamping with several calendars and keeping upgraded
proofs, which are then independent of every calendar.

### 1.8 Discreet Log Contracts

DLCs settle a contract between two parties according to an oracle's signed attestation, without the
oracle seeing the contract. The specification repository has not changed since 2023-06; the 10101
trading product's repository is archived (last updated 2025-04); the rust-dlc library was still
updated in 2026-03 [@dlcspecs2023repo] [@get101012025archive] [@p2pderivatives2026rustdlc]. This
pass could not confirm a public oracle in regular operation. Nothing in the village needs a price or
event oracle, and a single oracle would be a new trusted party, so DLCs are not used.

### 1.9 Lightning

On 2026-11-03 the public Lightning network had 15,904 nodes, 28,940 channels and 3,194.7 BTC of
capacity [@mempool2026lnstats]; LND released 0.21.8 on 2026-11-11 [@lnd2026releases]. Lightning is
right for dues and small payments. It is fragile in an outage: a channel's `to_self_delay` is the
window in which a node must see and punish an old state broadcast by its peer [@bolt2peer], so a
node cut off for longer than that window can lose funds unless a connected watchtower acts for it.

### 1.10 Fedimint

Fedimint is federated Chaumian e-cash: guardians hold deposits in a threshold multisig and issue
blind-signed notes; guardians reach consensus with AlephBFT, which keeps working with a minority of
guardians offline or malicious and halts until enough return if a majority disconnects; the signing
threshold is a majority such as 3-of-4 or 5-of-7; a Lightning gateway connects the federation to
Lightning and its contracts are designed so the gateway cannot steal [@fedimint2026federations].
Guardians are chosen at founding, with four as the recommended minimum [@fedimint2026setup].
Deposits go to the federation multisig, tweaked per deposit [@fedimint2026wallet]. The latest
release is 0.13.1 (2026-11-26) [@fedimint2026releases]. Until September 2026 every federation ran
the same codebase; on 2026-09-30 developers ran one federation on three independent implementations
at a Berlin hackday, which a co-founder of Fedi and Fedimint framed as a fix for software
monoculture [@tftc2026fedimint].

That monoculture risk is not hypothetical. On 2026-09-06, Liquid's 11-of-15 federation paid out
about 4,000 BTC against L-BTC minted from nothing through what reconstructions point to as a
range-proof cache flaw in Elements; no key was compromised, and the federation's signers approved
the withdrawal because the shared software treated the state as valid. About 3,400 BTC came back;
about 598.5 BTC did not [@trm2026liquid]. A threshold of independent people does not protect against
one bug that all of them run.

### 1.11 Cashu

Cashu is single-mint Chaumian e-cash, specified as numbered NUTs. Pay-to-pubkey locking (NUT-11)
and DLEQ proofs (NUT-12) let a receiver check offline that a note is locked to their key and was
signed by the mint [@cashu2026nuts]. The Rust dev kit CDK is at 0.18.3 (2026-10-29) and the Python
mint Nutshell at 0.22.1 (2026-11-03) [@cashu2026cdk] [@cashu2026nutshell]. A mint is a single
custodian. A 4-of-5 "Federated Cashu" design using blind BLS signatures was presented on 2026-10-01
and is not in production [@tftc2026fedimint].

### 1.12 Ark

Ark lets an operator batch many users' off-chain outputs (VTXOs) into shared on-chain transactions
without covenants, with a unilateral exit path. Arkade's server `arkd` reached 0.9.27 on 2026-11-30 and
runs covenantless; its defaults include a VTXO tree expiry of 604,672 seconds (about a week) and a
24-hour unilateral exit delay, so users must come online to refresh before expiry [@arkade2026arkd].
Second says its Bark implementation is live on mainnet [@second2026site]. Both are young; neither is
a place for village reserves.

### 1.13 Covenants and vaults

No covenant opcode is active on mainnet as of 2026-11 [@bipsreadme].

| Proposal | BIP status (2026-11) | Activation activity |
|---|---|---|
| OP_CHECKTEMPLATEVERIFY | BIP-119, Draft [@bip119] | A June 2025 letter with 66 signatories asked for review of CTV and CSFS within six months [@obeirne2025letter] [@optech2025jul]; a CTV-only activation client signals on version bit 5 from 2026-03-30 to 2027-03-30 at a 90% threshold; no lock-in found [@ctvactivation2026] |
| OP_CAT (Tapscript) | BIP-347, Complete [@bip347] | Active only on signet via Bitcoin Inquisition [@inquisition2026releases] |
| OP_CHECKSIGFROMSTACK, OP_INTERNALKEY | BIP-348, BIP-349, Draft [@bip348] [@bip349] | None on mainnet |
| OP_TEMPLATEHASH and its bundle | BIP-446 and BIP-448, Draft (2026) [@bip446] [@bip448] | Signet only |
| OP_CHECKCONTRACTVERIFY | BIP-443, Draft [@bip443] | None |
| OP_VAULT | BIP-345, Closed, replaced by BIP-443 [@bip345] | None |

Two activation efforts ran in 2026. The CTV client's signaling window is open until 2027-03-30
(table above). BIP-110, a temporary data-limiting fork, reached its mandatory phase and failed:
only 51 of 2,016 blocks signaled before that phase; when enforcing nodes split off
at block 961,632 on 2026-08-08, one pool mined two blocks on that chain and it stalled; the BIP was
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
[@optech2026quantum] [@optech2026shrincs].

BIP-360's own table lists P2TR as vulnerable to long-exposure attacks and P2WSH as safe until
spent [@bip360]. A Taproot output's key is on chain from the moment it is funded, even with an
unspendable internal key, because a quantum attacker could compute the private key of the tweaked
output key directly. So the long-term reserve stays in P2WSH, its extended public keys are treated
as secrets (an xpub reveals every public key it derives), and the village moves to a
post-quantum output type when one activates.

### 1.15 Signing devices and vendor diversity

Three events define the 2026 threat picture for signers:

- **Coldcard's seed-entropy bug.** A 2021 build error made seed generation use a software PRNG
  instead of the hardware RNG. Mk2 and Mk3 seeds carry about 40 bits of effective entropy and Mk4,
  Mk5 and Q seeds about 72 bits; attackers reproduced affected keys offline and took funds. Seeds
  mixed with at least 50 private dice rolls, or protected by a strong, unique BIP-39 passphrase,
  were not considered at risk, and new firmware does not repair an old seed [@coinkite2026entropy].
  In a multisig with at most two keys from that vendor, the bug alone could not have reached a
  quorum.
- **Dark Skippy** (disclosed 2024). Malicious signer firmware can leak a seed through signature
  nonces in as few as two signatures; anti-exfil signing protocols defeat it
  [@fournier2024darkskippy]. Jade and BitBox02 implement anti-exfil (anti-klepto)
  [@blockstream2026jade] [@bitbox2026firmware].
- **The Liquid drain** (section 1.10): a full signing quorum approving a bad withdrawal because
  every signer ran the same validation code [@trm2026liquid].

The rule that follows: no single vendor, firmware or wallet codebase may control a signing
quorum, and seeds are generated with user entropy (dice) wherever the device accepts it.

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
[@nunchuk2025recovery]. Every seed backup is stored with a copy of its wallet's descriptor.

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
| 2.1 | Membership, key registration and charter | BIP-322 signature on the charter hash, register, OpenTimestamps | Production | Phase 0 |
| 2.2 | Founding capital | 2-of-3 escrow with refund timelock; escrowed assurance contract at closing | Production (escrow); experimental (assurance signing) | Phase 1 |
| 2.3 | Village treasury | 3-of-5, decaying to 2-of-5 after 180 days, recovery 2-of-3 after a year | Production | Phase 1 |
| 2.4 | Long-term reserve | 4-of-5, decaying to 3-of-5 after a year, recovery after 455 days | Production | Phase 2 |
| 2.5 | Operating account | 2-of-3, council recovery after 30 days | Production | Phase 1 |
| 2.6 | Exit buyback | Timelocked tranche outputs | Production | Phase 2 |
| 2.7 | Dues | Unique addresses or Lightning invoices to the operating account | Production | Phase 1 |
| 2.8 | Internal exchange | Mutual credit ledger now; Fedimint pilot only after legal review | Production (ledger); experimental (e-cash) | Phase 2 to 3 |
| 2.9 | Votes and decisions | BIP-322 signed ballots in the register | Production | Phase 1 |
| 2.10 | Agreement register | Ricardian text, signatures, Merkle log, OpenTimestamps | Production | Phase 0 |
| 2.11 | Inheritance and succession | Timelocked heirs for personal wallets; key rotation for village signers | Production | Phase 0 |
| 2.12 | Mutual aid pool | 3-of-5 stewards, council recovery after a year | Production | Phase 3 |
| 2.13 | Internal loans | Written note; 2-of-3 collateral escrow with refund timelock | Production (escrow); avoid member-to-village notes | Phase 3 |

### 2.1 Membership, key registration and charter acceptance

**Purpose.** Admit a member, bind them to the charter, and give them a registered key for every
later signature. **Parties:** the member, the cooperative (or the founding LLC before land).

**Mechanism.** The portal issues a challenge (member ID, domain, date, random nonce). The member
signs it with a BIP-322 signature from a dedicated identity address (P2WPKH or P2TR, single key,
never used for funds) and the portal records the address. The member then signs a statement that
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
between BIP-322 versions (pin the verifier). **Tools:** Sparrow, Coldcard, Ledger 2.6.0 or a
software wallet for signing; bip322-js on the server. **Phase 0.**

### 2.2 Founding capital: escrow with a refund path, closed as an assurance contract

**Purpose.** Raise the money to buy land without anyone handing it over before the deal is real.
**Parties:** each member, the cooperative or founding LLC, and an independent escrow agent (for
example a law firm or a title company willing to hold a key under a written escrow agreement).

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

For pledges that should stay fully revocable (an early, informal round), the plain Lighthouse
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
the register. **Failure modes:** refresh missed (calendar alerts from the portal at 120, 150 and
165 days; the refresh is a self-transfer signed by the primary quorum); fee spikes at refresh time
(start early; fees were 1 to 2 sat/vB on 2026-11-30 [@mempool2026api] but can rise sharply);
vendor or firmware bug (no vendor holds more than two of the five keys, section 5); a signer
coerced (three people are needed; publish that fact); recovery holders colluding (they must also
wait a year of no activity, which a living council never allows). **Maturity:** production; Liana
was built for exactly this shape. **Tools:** Liana or Bitcoin Core as coordinator; Ledger, BitBox02
and Jade as signers in P2WSH. **Phase 1** (before land, a smaller version under the founding LLC).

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

Bitcoin has no pull payments, so dues are invoices: the portal issues either a unique on-chain
address derived from the operating account's descriptor (one address per invoice, for
reconciliation and privacy) or a Lightning invoice from the village's own node. Dollars remain an
option. The receiving policy is 2.5. **Bitcoin enforces:** only that a payment reached the
village's address. **The legal document enforces:** the obligation to pay, the amount, late fees
and consequences. **Records:** invoice, txid or payment hash, date, and the dollar value at receipt
from a named price source (the legal track's accounting rule). **Failure modes:** the server's
watch-only xpub leaks (it reveals the operating account's history; acceptable for a small
operating account, never for the treasury or reserve); a Lightning node fails or goes offline
(fall back to on-chain). **Maturity:** production. **Tools:** Bitcoin Core or an Electrum server for
watch-only; LND or Core Lightning. **Phase 1.**

### 2.8 Internal exchange: a ledger that is not money, before any e-cash

**Purpose.** Let members trade labor, food and goods day to day without dollars, and keep working
when the internet does not.

**Recommended now: a mutual credit (labor-hours) ledger.** Each member has a balance in hours that
starts at zero; a trade credits one member and debits the other; balances sum to zero; limits cap
how far negative anyone may go. Entries are signed by both parties (BIP-322 or email sign-in) and
logged in the register; a paper book works in an outage and is reconciled later. It is not
redeemable for bitcoin or dollars, which keeps the cooperative clear of the legal track's rule that
the village never runs an internal balance redeemable for bitcoin. No spending policy applies.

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
a threshold federation [@trm2026liquid]. Cashu is simpler but has a single custodian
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
signers refuse a PSBT without one; optionally the spend carries the resolution hash in an
`OP_RETURN` output so the chain itself links money to decision.

**Bitcoin enforces:** nothing about the outcome; it timestamps the record. **The legal document
enforces:** quorum, consent rules and who may vote (the bylaws and charter). BIP-322 signatures are
not anonymous; elections that need a secret ballot use paper. **Maturity:** production.
**Phase 1.**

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
5. Roots and proofs are published; record contents are public or members-only by type.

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
roots; members' copies detect it); calendar outage (several calendars; any one suffices); loss of
the portal (any member's copy rebuilds it). **Maturity:** production. **Tools:** OpenTimestamps
client or its JavaScript library; a small Merkle log library; Git. **Phase 0.**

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
`nSequence` it needs. The policies have not yet been spent on signet with real devices; that is the
first job of the contract lab (section 6).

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
  three vendors (for P2WSH today: Ledger, BitBox02 and Jade, with Specter DIY or Coldcard Edge as a
  fourth only after testing). Prefer anti-exfil signers for the keys that sign most often
  [@blockstream2026jade] [@bitbox2026firmware] [@fournier2024darkskippy]. Use at least two
  coordinator implementations (Liana and Bitcoin Core) to check every PSBT independently, which is
  the cheap lesson of the Liquid drain [@trm2026liquid].
- **Entropy.** Add at least 50 private dice rolls when creating any seed on a device that accepts
  them; the Coldcard advisory names that as the threshold that kept seeds safe
  [@coinkite2026entropy].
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
- **Audits and drills.** Quarterly, each signer proves their key still signs (a signet spend with
  the same seeds is the cleanest proof); yearly, the full recovery procedure is rehearsed on signet
  with short timelocks, including restoring a wallet from seeds and descriptor alone; backups are
  inspected in place.
- **Rotation.** When a signer leaves, the remaining quorum moves funds to a new descriptor the same
  month.

## 6. The members portal: what to build now and later

The portal uses email one-time-code sign-in for accounts. That proves control of an inbox, which is
not strong enough for anything involving money, so every action that moves or commits bitcoin uses
a registered key.

### 6.1 Now, before any entity or real keys

1. **Key registration with BIP-322 proof of control.** A challenge bound to member, domain, date and
   nonce; verification with a pinned bip322-js version; one identity address per member; revocation
   entries. Store addresses and xpub fingerprints only, never private keys or seeds.
2. **The agreement register (2.10).** Canonical text, SHA-256, a signature flow (BIP-322 or email
   sign-in), salted canonical records, an RFC 9162-style Merkle log with signed tree heads, daily
   OpenTimestamps stamping with proof upgrades, and a public page with the current root,
   inclusion and consistency proof downloads, and verification instructions.
3. **Signed, non-binding pledges.** A member states an intended contribution and signs it; no funds
   move. This gives the founding circle a real number before any escrow exists.
4. **A signet contract lab.** Members generate signet keys on their own devices, build the escrow,
   treasury and inheritance descriptors from this file, fund them from a faucet, spend through every
   path, and watch timelocks expire on short test values. This also tests real signers against the
   policies, which section 3 could not.
5. **Watch-only transparency, demo first.** A page that renders balances, UTXO ages and "refresh
   due" dates from a descriptor, shown on signet until real funds exist.

### 6.2 Later

- Escrow orchestration (2.2): wallet-policy files for each party's device, PSBT coordination, an
  all-or-nothing closing builder. The portal coordinates; it never signs.
- Treasury transparency for members: balances and refresh deadlines from descriptors held on
  village-controlled infrastructure, not on a public host; public figures as totals only.
- Timelock refresh scheduler with escalating alerts to signers.
- Dues invoices (2.7), ballots (2.9) and the mutual credit ledger (2.8).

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

## 7. Open questions

- Which escrow agent will hold a key, and whether the chosen state treats that as money
  transmission (legal track).
- Whether to adopt Taproot for the treasury once Jade (or a replacement third vendor) signs Taproot
  Miniscript, weighed against Taproot's quantum exposure.
- Whether a covenant soft fork activates; if it does, a true vault for the long-term reserve.
- Whether a post-quantum output type activates, and the migration plan for every fund when it does.
