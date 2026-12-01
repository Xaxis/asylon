# Members portal

People interested sign in with a one-time code by email, then record their profile, skills, agreements, pledges and keys, and stewards move them along the path.

<!-- covers: page:/signin, page:/members*, api:POST /api/auth/*, api:GET /members/*, api:GET /api/cron/daily, cli:portal-e2e -->

## Sub-features

- signin: email, then a 6-digit code (`/api/auth/code`, `/api/auth/verify`); rate limited; `/api/auth/signout`.
- members home and welcome: the member's stage and next steps.
- profile, skills, directory: who the member is and what they bring; the directory shows only members who opted in.
- agreements: read and sign each document by typed name or with a Bitcoin key (BIP-322); keys page manages the member's keys. A key must be a single-key native segwit (P2WPKH) address, and the ledger record of each key and key signature names its form (`signature_format`) and the verifier that read it (`verifier`), from `site/lib/signature.ts`.
- pledges: pledge and withdraw; nothing moves money. The page says where a pledge could lead, in the money path's order, with its summary strip (`components/MoneyPath.tsx`) linking to `/join#money`.
- receipts: every ledger entry for the member, each as a JSON receipt at `/members/receipts/<seq>`.
- phase-0: the household checklist with progress.
- account: export all data (`/members/account/export`) and delete the account.
- admin: the founder's panel at `/members/admin`, open only to `ADMIN_EMAIL` (`requireAdmin` in `site/server/auth/viewer.ts`). Signed out, it redirects to sign-in; any other member, steward or not, gets the same 404 as an address that matches no page (`components/NothingHere.tsx`). The admin is always a steward too, and only the admin sees the Admin link. The overview counts members, signatures, keys, pledges, notices and the ledger's health; Documents lists every `agreements/<id>/v<n>.md` with its published state and publishes one version (`site/server/documents.ts`, which `site/scripts/publish-documents.ts` also uses). The overview's "Seal a batch now" and "Stamp and upgrade proofs now" call the cron's own `sealBatch`, `stampBatch` and `upgradeBatches`. Stewards (`/members/admin/stewards`) appoints a member a steward by email with a note and removes them again (`asylon.steward_appointments`, migration 0005; a removal closes the row), each change on the ledger as a `steward` entry; `isSteward` reads `OWNER_EMAILS`, the admin and the open appointments. Members (`/members/admin/members`, each at `/members/admin/members/<id>`) shows a member's whole record and lets the admin end all their sessions, clear the sign-in limits on an address (`clearLimitsOf` in `site/server/auth/limits.ts`: buckets `code-...:` and `guess-...:` followed by the address), and erase the member behind their address typed in full. Erasing is `eraseMember` in `site/server/members.ts`, the same function the Account page's own deletion calls, so it does exactly what the privacy notice promises. Audit (`/members/admin/audit`) lists the last 100 admin and steward actions from `asylon.audit_log`, newest first.
- stewards: steward-only view to move members between stages. Every move names the written criterion it rests on (`CRITERIA` in `site/lib/stages.ts`, the `criterion` column of `asylon.stage_history`, migration 0004); the server refuses a move without one.
- Forms: every portal form posts through `useKeptForm` (`site/components/portal/useKeptForm.ts`), so a refused submission keeps what was typed and an accepted one clears to the new defaults.
- cron: `/api/cron/daily` with `Authorization: Bearer $CRON_SECRET` upgrades proofs, seals and stamps a batch, sweeps expired codes.

## How to reach it

- `/signin`, then everything under `/members` (redirects to `/signin` when signed out).
- The whole path in one run: `tools/site/portal.ts` (below).

## How to check it

Static: `pnpm check`. It runs `site/test/*.test.ts`: the stage criteria against their migration, and BIP-322's own test vectors (`site/test/bip322/`, copied from bitcoin/bips) against the pinned verifier. The rest of the portal is proven by the drive below.

Runtime (dev server only, so codes go to `MAIL_DIR`):

```sh
B=http://localhost:4610
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" $B/members          # signed out
curl -s -o /dev/null -w "%{http_code}\n" $B/api/cron/daily                     # no secret
node --env-file=.env tools/site/portal.ts; echo "exit $?"
```

Proves it when: `/members` redirects to `/signin`; the cron without a secret is `401`; portal.ts exits `0` after signing in a fresh member, completing every step, being refused a Taproot key, signing one agreement by name and one with a generated Bitcoin key, pledging and withdrawing, being refused a move that names no criterion and then moved by the steward with one (the form keeping its stage and note across the refusal, and the member's export recording the criterion), sealing and stamping a batch, checking a receipt independently (its key signature naming its form and verifier) and deleting both test accounts. It ends `all 41 checks passed; shots in <dir>` (41 on 2026-11-30).

## Gotchas

- Run the dev server with `OWNER_EMAILS=test-steward@example.com` (see `../SKILL.md`). Never a real address.
- `MAIL_DIR` is ignored when `NODE_ENV` is production: against `next start`, sign-in either fails ("mail is not set up") or, once a Resend key exists, sends real mail.
- Codes are rate limited per address and per IP (`site/server/auth/flow.ts`). The steward is one fixed address, allowed 10 codes a day, so a day of repeated drives fails at the steward's sign-in (`waiting for getByLabel('Code')`, a `429` from `/api/auth/code` in the server log). Its windows can be ended early, which touches no one else's: `update asylon.rate_limits set reset_at = now() where bucket like 'code-%:test-steward@example.com%' and reset_at > now()`.
- The database is the production one until launch; the drive cleans up its own accounts but its ledger entries remain until the pre-launch wipe.
