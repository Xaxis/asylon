# Ledger and treasury

The public record of every agreement and pledge, proven by Merkle receipts anchored to Bitcoin with OpenTimestamps, and the money arrangements the village will use.

<!-- covers: page:/ledger, page:/ledger/verify, api:GET /api/ledger/[file], cli:verify-receipt, page:/treasury, page:/treasury/[id], page:/treasury/lab, cli:contracts-regtest, cli:lab-e2e -->

## Sub-features

- ledger: batches with their tree root, anchored root and proof status; each links its `.ots` proof. The page says what is true of the salt (kept with the record and given to the member in the receipt) and of sealing (every night, sometimes more often when the job is run by hand).
- ledger/verify (trail `Public ledger / Check a receipt`): a member drops a receipt file and the browser checks every step (leaf, Merkle path, chained root, OpenTimestamps), without sending the receipt anywhere.
- api/ledger: `/api/ledger/<YYYY-MM-DD-HHMM>.ots`, the batch's proof for `ots verify -d <root>`.
- verify-receipt CLI: the same check from a terminal, plus Bitcoin block roots from two explorers once the proof is confirmed.
- treasury: the money path (see public-pages), then each arrangement (escrow, assurance pledge, multisig treasury, exit buyback, dues, Fedimint pilot) by phase. `/treasury/<id>` opens under the trail `Treasury / Phase <n> / <contract>`, the phase linking its group on `/treasury` (`#phase-<n>`), then the contract's `plain` sentence from `data/contracts.json` (check:data refuses a missing one or one with a technical term), then its purpose, keys and timelocks in words (`site/lib/keys.ts`) and limits; where the contract names an `agreement` (founding-escrow, founding-pledge-assurance, exit-buyback, dues), "What the agreement enforces" links the draft at `/charter/<id>`.
- treasury/lab: the contract lab, under the trail `Treasury / Try the contracts`. Builds any contract with a miniscript policy (`labContracts()` in `site/lib/agreements.ts`) with throwaway keys made in the browser (`site/lib/lab/contract.ts`), swaps each timelock for a few blocks, shows the tb1 address, polls the chosen test network's explorer (Mutinynet by default, or Signet) for coins, and spends by whichever path the chosen keys satisfy, back into the contract. Keys and built contracts live only in the browser's localStorage (`asylon-lab-v1`). `?c=<id>` picks the contract; each `/treasury/<id>` with a policy links there.
- contracts-regtest: every spending path of every contract on a private Bitcoin Core regtest node, timelocked paths tried early and late, in the SegWit form and again in the Taproot form (`onchain.taproot`, built by `buildTaproot`; the owner-only path of `tr(owner,...)` spends by the key path). Locks by date stay dates and open by moving the node's clock (`setmocktime`), checked against median time past. The founding pledge also runs as an assurance contract: three pledges signed `ALL|ANYONECANPAY` (`pledge`, `combinePledges`), two refused `bad-txns-in-belowout`, the goal altered refused for its signatures, all three mined. `--write` records `data/derived/contract-tests.json`, which the lab page prints.
- lab-e2e: drives `/treasury/lab` in Chromium with the page's `https://mutinynet.com/api` requests answered from a regtest node (Playwright routes, so the page has no test-only code).

## How to reach it

- `/ledger`, `/ledger/verify`, `/treasury`, `/treasury/founding-escrow`, `/treasury/exit-buyback`, `/treasury/lab`, `/treasury/lab?c=treasury`.
- A Bitcoin Core binary (25 or later) for the contract tools: none is installed system-wide. Download one from bitcoincore.org into a scratch folder and check it against `SHA256SUMS`.
- A batch proof: take an id from `/ledger`, e.g. `curl -sO http://localhost:4610/api/ledger/2026-11-30-1212.ots`.
- A receipt: signed-in members download one at `/members/receipts/<seq>`; `tools/site/portal.ts` makes one.

## How to check it

Static: `model/test/*.test.ts` covers Merkle receipts and OpenTimestamps parsing (`a receipt verifies, and fails if the record, salt or proof change`).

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
# with a receipt saved by the portal drive (see members.md):
node scripts/verify-receipt.ts /path/to/receipt.json; echo "exit $?"
# the lab's connect policy is its own; every other public page connects only to itself
curl -s -D - -o /dev/null $B/treasury/lab | grep -io "connect-src[^;]*"
curl -s -D - -o /dev/null $B/treasury | grep -io "connect-src[^;]*"
# every contract path in both forms on regtest (about 5 minutes alone), then the page itself in a browser (about 5)
node tools/contracts/regtest.ts --bitcoind $BITCOIND; echo "exit $?"
~/.claude/claude-core/bin/heavy node tools/contracts/lab-e2e.ts --bitcoind $BITCOIND --url $B --out /tmp/asylon-lab-shots; echo "exit $?"
```

Proves it when: regtest prints `ok` for every path and form and for both pledge runs, and its JSON has `"ok":true` (see `data/derived/contract-tests.json` for the last run's counts); lab-e2e prints `all N checks passed` (an early refund refused `non-final`, an early council spend refused `non-BIP68-final`, both accepted once open, a 2-of-3 spend, a key set that matches no path, axe clean, a 390 px phone with no sideways scroll); the lab's `connect-src` lists `https://mutinynet.com https://mempool.space` and `/treasury`'s does not; pages are `200`; the proof is `200 application/vnd.opentimestamps.v1`; a bad name is `404`; verify-receipt prints each step and exits `0` (a proof still pending on the calendars is reported, not failed).

## Gotchas

- Until launch the ledger shows test batches from the portal drive; they are wiped with the rest of the test data before go-live.
- A new batch's proof is pending for hours until a Bitcoin block confirms it; the daily cron upgrades it.
- verify-receipt calls mempool.space and blockstream.info only with a block height.
- The public faucets need a sign-in (Mutinynet's answers `401 Missing token` to a script), so nothing here funds the live lab automatically; lab-e2e proves the page on regtest instead. Signatures do not commit to a network, so a spend the page builds for signet is valid on regtest.
- After changing a policy in `data/contracts.json`, rerun `regtest.ts --write` and commit `data/derived/contract-tests.json` with it, or the lab page reports an old run.
- With every leaf left on the PSBT, a key that sits in more than one leaf ended with an invalid signature (seen with bitcoinjs-lib 7.0.5 on 2026-12-01), and the library leaves the tree's root off a key path input; `signTaproot` in `site/lib/lab/contract.ts` filters to the chosen leaf and sets the root. A lone pledge spends more than it holds, so bitcoinjs refuses to extract it; `pledge` reads the signed input instead.
- A relative timelock restarts whenever the coin moves, and the lab spends back into the contract, so a coin just spent must sit again before an age-locked path opens.
