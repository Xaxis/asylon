# Ledger and treasury

The public record of every agreement and pledge, proven by Merkle receipts anchored to Bitcoin with OpenTimestamps, and the money arrangements the village will use.

<!-- covers: page:/ledger, page:/ledger/verify, api:GET /api/ledger/[file], cli:verify-receipt, page:/treasury, page:/treasury/[id], page:/treasury/lab, page:/treasury/watch, cli:contracts-regtest, cli:lab-e2e -->

## Sub-features

- ledger: batches with their tree root, anchored root and proof status; each links its `.ots` proof. The page says what is true of the salt (kept with the record and given to the member in the receipt) and of sealing (every night, sometimes more often when the job is run by hand).
- ledger stamps (OC Stamp, since 2026-12-04; `site/server/oc/stamp.ts`, `stampLedger` in `site/server/ledger.ts`, migration 0013): the daily cron describes each new batch in a canonical JSON document (`batchDocument`), stores it once in `ledger_batches.stamp_doc` and signs an OC Stamp envelope over it (`ledger_batches.stamp`) with `ASYLON_STAMP_KEY`, sends its id to the OpenTimestamps calendars (stamp-ots `DEFAULT_CALENDARS`), and upgrades pending stamps, marking one confirmed only through `verifiedAnchor` against mempool.space headers. `/ledger` shows a Signed column ("Check the signature" links `https://stamp.ochk.io/v#<base64url envelope>`, then the stamp's block or "Timestamp pending"; batches sealed earlier say "Before signing began") and a "Who signs" section naming every address in `LEDGER_SIGNERS` with its dates. The admin's "Stamp now" runs the same step. The direct OpenTimestamps proof of each root keeps running beside it.
- ledger/verify (trail `Public ledger / Check a receipt`): a member drops a receipt file and the browser checks every step (leaf, Merkle path, chained root, OpenTimestamps), without sending the receipt anywhere.
- api/ledger: `/api/ledger/<YYYY-MM-DD-HHMM>.ots`, the batch's proof for `ots verify -d <root>`; `<id>.json`, the stamp's signed document byte for byte (`access-control-allow-origin: *`, cached immutable; it is the stamp's `content.ref`); `<id>.stamp`, the envelope as canonical bytes (RFC 8785 and a final LF). A batch with no stamp answers 404 for both.
- ledger-stamp drive (`tools/site/ledger-stamp.ts`): the stamps end to end against a local server and database with a throwaway key.
- verify-receipt CLI: the same check from a terminal, plus Bitcoin block roots from two explorers once the proof is confirmed.
- treasury: the money path (see public-pages), then each arrangement (escrow, assurance pledge, multisig treasury, exit buyback, dues, Fedimint pilot) by phase. `/treasury/<id>` opens under the trail `Treasury / Phase <n> / <contract>`, the phase linking its group on `/treasury` (`#phase-<n>`), then the contract's `plain` sentence from `data/contracts.json` (check:data refuses a missing one or one with a technical term), then its purpose, keys and timelocks in words (`site/lib/keys.ts`) and limits; where the contract names an `agreement` (founding-escrow, founding-pledge-assurance, exit-buyback, dues), "What the agreement enforces" links the draft at `/charter/<id>`.
- treasury/lab: the contract lab, under the trail `Treasury / Try the contracts`. Builds any contract with a miniscript policy (`labContracts()` in `site/lib/agreements.ts`) with throwaway keys made in the browser (`site/lib/lab/contract.ts`), swaps each timelock for a few blocks, shows the tb1 address, polls the chosen test network's explorer (Mutinynet by default, or Signet) for coins, and spends by whichever path the chosen keys satisfy, back into the contract. Keys and built contracts live only in the browser's localStorage (`asylon-lab-v1`). `?c=<id>` picks the contract; each `/treasury/<id>` with a policy links there.
- treasury/watch (since 2026-12-05; research/bitcoin-contracts.md 6.1 item 5): watch a contract without its keys, under the trail `Treasury / Watch a contract`. Takes a contract the lab built in this browser (read from `asylon-lab-v1` through `loadLab` in `site/lib/lab/chains.ts`, which the lab shares) or a pasted descriptor, and refuses a private key, a mainnet key or address, and anything the descriptors library cannot read (`refusal`, `addressAt` in `site/lib/watch.ts`). Asks the chosen test network's Esplora explorer directly (the page has the lab's `connect-src`): a ranged descriptor is scanned on each chain until `GAP` addresses in a row were never used, up to `MAX_INDEX`. Shows the balance, each coin's age, the block each relative lock opens on it, and a status for the most urgent coin: no refresh due, refresh due, refresh missed (alert n of 3), or lock open. The treasury's `refresh` rule in `data/contracts.json` (planned day and alert days of its shortest lock; check:data ties them to the miniscript and the mitigations) is scaled to the watched descriptor's shortest relative lock (`marks`); a lab lock of two blocks fits the planned refresh only. For a lab contract it names each test lock's real length. `/treasury` and the lab link it.
- watch drive (`tools/site/watch.ts`): the page in Chromium against a running server, no database. Mutinynet's explorer is answered by Playwright routes (a fake chain whose tip the run moves) for the refusals, the gap scan and every stage; a lab contract is injected into localStorage; then, live and read only, a contract built in the lab survives a reload and is the one the page watches, and a fresh descriptor reads Mutinynet's real tip and no coins.
- contracts-regtest: every spending path of every contract on a private Bitcoin Core regtest node, timelocked paths tried early and late, in the SegWit form and again in the Taproot form (`onchain.taproot`, built by `buildTaproot`; the owner-only path of `tr(owner,...)` spends by the key path). Locks by date stay dates and open by moving the node's clock (`setmocktime`), checked against median time past. The founding pledge also runs as an assurance contract: three pledges signed `ALL|ANYONECANPAY` (`pledge`, `combinePledges`), two refused `bad-txns-in-belowout`, the goal altered refused for its signatures, all three mined. `--write` records `data/derived/contract-tests.json`, which the lab page prints.
- lab-e2e: drives `/treasury/lab` in Chromium with the page's `https://mutinynet.com/api` requests answered from a regtest node (Playwright routes, so the page has no test-only code).

## How to reach it

- `/ledger`, `/ledger/verify`, `/treasury`, `/treasury/founding-escrow`, `/treasury/exit-buyback`, `/treasury/lab`, `/treasury/lab?c=treasury`, `/treasury/watch`.
- A Bitcoin Core binary (25 or later) for the contract tools: none is installed system-wide. Download one from bitcoincore.org into a scratch folder and check it against `SHA256SUMS`.
- A batch proof: take an id from `/ledger`, e.g. `curl -sO http://localhost:4610/api/ledger/2026-11-30-1212.ots`.
- A receipt: signed-in members download one at `/members/receipts/<seq>`; `tools/site/portal.ts` makes one.

## How to check it

Static: `model/test/*.test.ts` covers Merkle receipts and OpenTimestamps parsing (`a receipt verifies, and fails if the record, salt or proof change`). `site/test/oc-stamp.test.ts` covers the stamps: the document is canonical; only a key that signs as the one current listed address signs in production, previews never, a local run never as the ledger; a stamp verifies with stamp-core against exactly the stored bytes; calendars down leaves it unanchored and a later run anchors it; confirmed only when `verifiedAnchor` checks a header. `site/test/watch.test.ts` covers the watch page's library: a private or mainnet key refused; timelocks read as Bitcoin reads them (BIP-68 time units, BIP-65 dates); the refresh rule landing on the treasury's own days at its own lock and scaled to any other; each coin's stage by confirmations; a ranged multipath descriptor deriving the same addresses as its keys; the gap scan.

Runtime:

```sh
B=http://localhost:4610
for u in /ledger /ledger/verify /treasury /treasury/founding-escrow; do curl -s -o /dev/null -w "%{http_code} $u\n" $B$u; done
curl -s $B/treasury/founding-escrow | sed 's/<!-- -->//g' | grep -o 'refund key alone</td><td>after 2027-10-01'   # keys and locks in words: prints that line
curl -s $B/treasury/founding-escrow | grep -o 'Your share of the land waits in an escrow of your own' | head -1   # the plain lead first: prints that sentence
for c in founding-escrow founding-pledge-assurance exit-buyback dues; do curl -s $B/treasury/$c | grep -o 'href="/charter/[a-z-]*">Read the draft agreement'; done   # each governed contract links its agreement
ID=$(curl -s $B/ledger | grep -o '/api/ledger/[0-9-]*\.ots' | head -1)
curl -s -o /dev/null -w "%{http_code} %{content_type}\n" $B$ID
curl -s -o /dev/null -w "%{http_code}\n" $B/api/ledger/nope.ots
# a stamped batch (from 2026-12-04): the document, the envelope, and the address the page names
SID=$(curl -s $B/ledger | grep -o '/api/ledger/[0-9-]*\.stamp' | head -1)
curl -s -o /dev/null -w "%{http_code} %{content_type}\n" $B${SID%.stamp}.json $B$SID
curl -s $B/ledger | grep -o 'bc1qfugnw2083u6x956xnad4jfuanpj3m4mrhcxpxg' | head -1
# the stamps end to end: PGlite on 54644 migrated to 0013, a dev server on 4644 with a throwaway
# ASYLON_STAMP_KEY and a CRON_SECRET of its own (no .env), then:
DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54644/postgres ORIGIN=http://localhost:4644 \
  CRON_SECRET=... ASYLON_STAMP_KEY=... ~/.claude/claude-core/bin/heavy node tools/site/ledger-stamp.ts
# with a receipt saved by the portal drive (see members.md):
node scripts/verify-receipt.ts /path/to/receipt.json; echo "exit $?"
# the lab's and the watch page's connect policy is their own; every other public page connects only to itself
curl -s -D - -o /dev/null $B/treasury/lab | grep -io "connect-src[^;]*"
curl -s -D - -o /dev/null $B/treasury/watch | grep -io "connect-src[^;]*"
curl -s -D - -o /dev/null $B/treasury | grep -io "connect-src[^;]*"
# every contract path in both forms on regtest (about 5 minutes alone), then the page itself in a browser (about 5)
node tools/contracts/regtest.ts --bitcoind $BITCOIND; echo "exit $?"
~/.claude/claude-core/bin/heavy node tools/contracts/lab-e2e.ts --bitcoind $BITCOIND --url $B --out /tmp/asylon-lab-shots; echo "exit $?"
# the watch page: any server will do (a dev server with no DATABASE_URL serves it); reads Mutinynet live
ORIGIN=$B SHOTS=/tmp/asylon-watch-shots ~/.claude/claude-core/bin/heavy node tools/site/watch.ts; echo "exit $?"
```

Proves it when: regtest prints `ok` for every path and form and for both pledge runs, and its JSON has `"ok":true` (see `data/derived/contract-tests.json` for the last run's counts); lab-e2e prints `all N checks passed` (an early refund refused `non-final`, an early council spend refused `non-BIP68-final`, both accepted once open, a 2-of-3 spend, a key set that matches no path, axe clean, a 390 px phone with no sideways scroll); the lab's and the watch page's `connect-src` list `https://mutinynet.com https://mempool.space` and `/treasury`'s does not; the watch drive prints `all 50 checks passed` (2026-12-05, against a dev server on 4651 with no database: refusals before any request, 25 addresses for the gap scan, each stage from no refresh due to lock open, a lab contract's real locks named, a lab contract surviving a reload and watched, Mutinynet's live tip, axe clean with no sideways scroll at 390 and 1440, no console errors); pages are `200`; the proof is `200 application/vnd.opentimestamps.v1`; a bad name is `404`; the `.json` and `.stamp` are `200 application/json` and the page prints the ledger address; ledger-stamp prints `all N checks passed` (it ends by opening the link on stamp.ochk.io, which must show the signer); verify-receipt prints each step and exits `0` (a proof still pending on the calendars is reported, not failed).

## Gotchas

- Next.js renders its own `role="alert"` route announcer on every page, so a drive finds a page's error by its class, not `getByRole("alert")`. On the watch page the status line names blocks too: wait on `[data-tip="<n>"]`, not on text.
- The lab used to save its store in the same commit it restored it, so React's second mount in development read back an empty store and a reload lost every contract (fixed 2026-12-05: saving waits for a `restored` state). Production mounts once, which is why it went unseen; the watch drive's reload step catches it.
- Until launch the ledger shows test batches from the portal drive; they are wiped with the rest of the test data before go-live.
- A new batch's proof is pending for hours until a Bitcoin block confirms it; the daily cron upgrades it.
- The ledger stamp key: `ASYLON_STAMP_KEY` (fresh mainnet P2WPKH, `bc1qfugnw2083u6x956xnad4jfuanpj3m4mrhcxpxg`, from 2026-12-04) is in `.env` and on Vercel for Production only, Sensitive (deploy.sh uploads it only if it signs as the listed current address). Never fund it and never link it to Asylon's orangecheck account (agreed with orangecheck). A local server refuses it (`stampSigner`): local runs sign with a throwaway key as its own address, so test batches never carry the ledger's signature. Production without the key fails the cron's stamp step (`ledger_stamp_error`), which silences the heartbeat.
- A rotation: add the new address to `LEDGER_SIGNERS` with its `from` date, give the old one a `to` date, replace the Vercel variable by hand (set_env only adds), and keep both listed.
- The stored `stamp_doc` is never re-serialized: a different byte is a different hash. The envelope's `ots` is rewritten as it upgrades; its `id` never changes.
- verify-receipt calls mempool.space and blockstream.info only with a block height.
- The public faucets need a sign-in (Mutinynet's answers `401 Missing token` to a script), so nothing here funds the live lab automatically; lab-e2e proves the page on regtest instead. Signatures do not commit to a network, so a spend the page builds for signet is valid on regtest.
- After changing a policy in `data/contracts.json`, rerun `regtest.ts --write` and commit `data/derived/contract-tests.json` with it, or the lab page reports an old run.
- With every leaf left on the PSBT, a key that sits in more than one leaf ended with an invalid signature (seen with bitcoinjs-lib 7.0.5 on 2026-12-01), and the library leaves the tree's root off a key path input; `signTaproot` in `site/lib/lab/contract.ts` filters to the chosen leaf and sets the root. A lone pledge spends more than it holds, so bitcoinjs refuses to extract it; `pledge` reads the signed input instead.
- A relative timelock restarts whenever the coin moves, and the lab spends back into the contract, so a coin just spent must sit again before an age-locked path opens.
