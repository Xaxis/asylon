# Ledger and treasury

The public record of every agreement and pledge, proven by Merkle receipts anchored to Bitcoin with OpenTimestamps, and the money arrangements the village will use.

<!-- covers: page:/ledger, page:/ledger/verify, api:GET /api/ledger/[file], cli:verify-receipt, page:/treasury, page:/treasury/[id] -->

## Sub-features

- ledger: batches with their tree root, anchored root and proof status; each links its `.ots` proof.
- ledger/verify: a member drops a receipt file and the browser checks every step (leaf, Merkle path, chained root, OpenTimestamps), without sending the receipt anywhere.
- api/ledger: `/api/ledger/<YYYY-MM-DD-HHMM>.ots`, the batch's proof for `ots verify -d <root>`.
- verify-receipt CLI: the same check from a terminal, plus Bitcoin block roots from two explorers once the proof is confirmed.
- treasury: each arrangement (escrow, assurance pledge, multisig treasury, exit buyback, dues, Fedimint pilot) with its phase, keys, timelocks and limits.

## How to reach it

- `/ledger`, `/ledger/verify`, `/treasury`, `/treasury/founding-escrow`, `/treasury/exit-buyback`.
- A batch proof: take an id from `/ledger`, e.g. `curl -sO http://localhost:4610/api/ledger/2026-11-30-1212.ots`.
- A receipt: signed-in members download one at `/members/receipts/<seq>`; `tools/site/portal.ts` makes one.

## How to check it

Static: `model/test/*.test.ts` covers Merkle receipts and OpenTimestamps parsing (`a receipt verifies, and fails if the record, salt or proof change`).

Runtime:

```sh
B=http://localhost:4610
for u in /ledger /ledger/verify /treasury /treasury/founding-escrow; do curl -s -o /dev/null -w "%{http_code} $u\n" $B$u; done
ID=$(curl -s $B/ledger | grep -o '/api/ledger/[0-9-]*\.ots' | head -1)
curl -s -o /dev/null -w "%{http_code} %{content_type}\n" $B$ID
curl -s -o /dev/null -w "%{http_code}\n" $B/api/ledger/nope.ots
# with a receipt saved by the portal drive (see members.md):
node scripts/verify-receipt.ts /path/to/receipt.json; echo "exit $?"
```

Proves it when: pages are `200`; the proof is `200 application/vnd.opentimestamps.v1`; a bad name is `404`; verify-receipt prints each step and exits `0` (a proof still pending on the calendars is reported, not failed).

## Gotchas

- Until launch the ledger shows test batches from the portal drive; they are wiped with the rest of the test data before go-live.
- A new batch's proof is pending for hours until a Bitcoin block confirms it; the daily cron upgrades it.
- verify-receipt calls mempool.space and blockstream.info only with a block height.
