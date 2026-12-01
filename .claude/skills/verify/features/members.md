# Members portal

People interested sign in with a one-time code by email, then record their profile, skills, agreements, pledges and keys, and stewards move them along the path.

<!-- covers: page:/signin, page:/members*, api:POST /api/auth/*, api:GET /members/*, api:GET /api/cron/daily, cli:portal-e2e -->

## Sub-features

- signin: email, then a 6-digit code (`/api/auth/code`, `/api/auth/verify`); rate limited; `/api/auth/signout`.
- members home and welcome: the member's stage and next steps.
- profile, skills, directory: who the member is and what they bring; the directory shows only members who opted in.
- agreements: read and sign each document by typed name or with a Bitcoin key (BIP-322); keys page manages the member's keys.
- pledges: pledge and withdraw; nothing moves money.
- receipts: every ledger entry for the member, each as a JSON receipt at `/members/receipts/<seq>`.
- phase-0: the household checklist with progress.
- account: export all data (`/members/account/export`) and delete the account.
- stewards: steward-only view to move members between stages. Every move names the written criterion it rests on (`CRITERIA` in `site/lib/stages.ts`, the `criterion` column of `asylon.stage_history`, migration 0004); the server refuses a move without one.
- Forms: every portal form posts through `useKeptForm` (`site/components/portal/useKeptForm.ts`), so a refused submission keeps what was typed and an accepted one clears to the new defaults.
- cron: `/api/cron/daily` with `Authorization: Bearer $CRON_SECRET` upgrades proofs, seals and stamps a batch, sweeps expired codes.

## How to reach it

- `/signin`, then everything under `/members` (redirects to `/signin` when signed out).
- The whole path in one run: `tools/site/portal.ts` (below).

## How to check it

Static: `pnpm check`. There are no site unit tests; the portal is proven by the drive below.

Runtime (dev server only, so codes go to `MAIL_DIR`):

```sh
B=http://localhost:4610
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" $B/members          # signed out
curl -s -o /dev/null -w "%{http_code}\n" $B/api/cron/daily                     # no secret
node --env-file=.env tools/site/portal.ts; echo "exit $?"
```

Proves it when: `/members` redirects to `/signin`; the cron without a secret is `401`; portal.ts exits `0` after signing in a fresh member, completing every step, signing one agreement by name and one with a generated Bitcoin key, pledging and withdrawing, being refused a move that names no criterion and then moved by the steward with one (the form keeping its stage and note across the refusal, and the member's export recording the criterion), sealing and stamping a batch, checking a receipt independently and deleting both test accounts. It ends `all 39 checks passed; shots in <dir>` (39 on 2026-11-30).

## Gotchas

- Run the dev server with `OWNER_EMAILS=test-steward@example.com` (see `../SKILL.md`). Never a real address.
- `MAIL_DIR` is ignored when `NODE_ENV` is production: against `next start`, sign-in either fails ("mail is not set up") or, once a Resend key exists, sends real mail.
- Codes are rate limited per address and per IP; a burst of failed drives can lock the test addresses for a while.
- The database is the production one until launch; the drive cleans up its own accounts but its ledger entries remain until the pre-launch wipe.
