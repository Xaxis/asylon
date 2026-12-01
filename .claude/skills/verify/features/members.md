# Members portal

People interested sign in with a one-time code by email, then record their profile, skills, agreements, pledges and keys, and stewards move them along the path.

<!-- covers: page:/signin, page:/members*, api:POST /api/auth/*, api:GET /members/*, api:GET /api/cron/daily, cli:portal-e2e, cli:admin-e2e, cli:settings-e2e -->

## Sub-features

- signin: email, then a 6-digit code (`/api/auth/code`, `/api/auth/verify`); rate limited; `/api/auth/signout`.
- members home and welcome: the member's stage and next steps.
- profile, skills, directory: who the member is and what they bring; the directory shows only members who opted in.
- agreements: read and sign each document by typed name or with a Bitcoin key (BIP-322); keys page manages the member's keys. A key must be a single-key native segwit (P2WPKH) address, and the ledger record of each key and key signature names its form (`signature_format`) and the verifier that read it (`verifier`), from `site/lib/signature.ts`.
- pledges: pledge and withdraw; nothing moves money. The page says where a pledge could lead, in the money path's order, with its summary strip (`components/MoneyPath.tsx`) linking to `/join#money`.
- receipts: every ledger entry for the member, each as a JSON receipt at `/members/receipts/<seq>`.
- phase-0: the household checklist with progress, read from `data/phase0.json` through `site/server/phase0.ts` (the same file the public page reads). Ticks are stored by item id in `asylon.checklist`; ids are never renamed, only added. Each item's "More" goes to its section of the public page's guidance (`/roadmap/phase-0#<guide>`) or a public page, never back into the portal.
- account: export all data (`/members/account/export`) and delete the account.
- admin: the founder's panel at `/members/admin`, open only to `ADMIN_EMAIL` (`requireAdmin` in `site/server/auth/viewer.ts`). Signed out, it redirects to sign-in; any other member, steward or not, gets the same 404 as an address that matches no page (`components/NothingHere.tsx`). The admin is always a steward too, and only the admin sees the Admin link. The overview counts members, signatures, keys, pledges, notices and the ledger's health; Documents lists every `agreements/<id>/v<n>.md` with its published state and publishes one version (`site/server/documents.ts`, which `site/scripts/publish-documents.ts` also uses). The overview's "Seal a batch now" and "Stamp and upgrade proofs now" call the cron's own `sealBatch`, `stampBatch` and `upgradeBatches`. Stewards (`/members/admin/stewards`) appoints a member a steward by email with a note and removes them again (`asylon.steward_appointments`, migration 0005; a removal closes the row), each change on the ledger as a `steward` entry; `isSteward` reads `OWNER_EMAILS`, the admin and the open appointments. Members (`/members/admin/members`, each at `/members/admin/members/<id>`) shows a member's whole record and lets the admin end all their sessions, clear the sign-in limits on an address (`clearLimitsOf` in `site/server/auth/limits.ts`: buckets `code-...:` and `guess-...:` followed by the address), and erase the member behind their address typed in full. Erasing is `eraseMember` in `site/server/members.ts`, the same function the Account page's own deletion calls, so it does exactly what the privacy notice promises. Audit (`/members/admin/audit`) lists the last 100 admin and steward actions from `asylon.audit_log`, newest first.
- settings: the founder's settings at `/members/admin/settings` (admin only, like the rest of the panel). Three keys: `location.ranking` (which rule, the floors, the balance, the gate, the severity step, unknown odds, equal protection weights, a multiplier on any criterion, regions left out), `location.pin` (the founder's own primary and two backups, with a public reason; a backup in the primary's country warns, never refuses) and `plan.people` (10 to 100). Each save needs a reason and is a new row in the append-only `asylon.settings_versions` (migration 0006; the latest row per key is in force, a null value is back to the published default), with an `admin.setting_saved` audit row and a `setting` ledger entry (key, version, sha256 of the canonical value and of the reason, no address), all in one transaction (`saveSetting` in `site/server/settings.ts`). Values are parsed at the edge by `site/lib/settings.ts` (zod: refused, never repaired; a value equal to the default is stored as the default) and read back the same way, so a row the schema refuses is never in force. The ranking form wraps `components/RankingExplorer.tsx`, which runs `chooseUnder` in the browser and shows what the site would show, the research's decision and both rules' picks, and the top ten. The page lists every version with its date, reason and who ("the founder" or a steward's name). A save calls `revalidatePath("/", "layout")`, so the prerendered public pages regenerate on their next visit.
- stewards: steward-only view to move members between stages. Every move names the written criterion it rests on (`CRITERIA` in `site/lib/stages.ts`, the `criterion` column of `asylon.stage_history`, migration 0004); the server refuses a move without one.
- Forms: every portal form posts through `useKeptForm` (`site/components/portal/useKeptForm.ts`), so a refused submission keeps what was typed and an accepted one clears to the new defaults.
- cron: `/api/cron/daily` with `Authorization: Bearer $CRON_SECRET` upgrades proofs, seals and stamps a batch, sweeps expired codes. When every step worked, production then pings Overlook's "Daily ledger seal" heartbeat (`site/server/heartbeat.ts`, after the response through `after()`): a bare POST to `OVERLOOK_HEARTBEAT_URL` (in `.env` and Vercel's production environment, never in the repo or a log), 5 s at most, a failure logged by its kind alone and never failing the job. Only `VERCEL_ENV=production` pings, so the dev server, which reads the same `.env`, never reports the production job alive. Overlook expects a beat once a day with an hour's grace and alerts when one is missed.

## How to reach it

- `/signin`, then everything under `/members` (redirects to `/signin` when signed out).
- The whole path in one run: `tools/site/portal.ts` (below).
- The admin panel: sign in as `ADMIN_EMAIL`, then the Admin link, or `/members/admin` and its six sections. The whole panel in one run: `tools/site/admin.ts` (below).

## How to check it

Static: `pnpm check`. It runs `site/test/*.test.ts`: the stage criteria against their migration, the settings' schemas, read-back and fallback (`settings.test.ts`), which regions show under which settings and what the pages say (`pick.test.ts`), BIP-322's own test vectors (`site/test/bip322/`, copied from bitcoin/bips) against the pinned verifier, and the cron's heartbeat (`heartbeat.test.ts`: only production has a URL; a beat is one bodiless POST, sent through the real fetch to a local server; a 404, a network error, a hang past the timeout and a bad URL each return `failed` without throwing, and no log line holds the URL). The rest of the portal is proven by the drive below.

The heartbeat end to end, without running the job (it seals the production ledger): from `site/`, a script that imports `beat` and `heartbeatUrl` from `server/heartbeat.ts`, loads `../.env` and calls `beat(heartbeatUrl({ ...process.env, VERCEL_ENV: "production" }))` prints `sent`; Overlook's project page for Asylon then says "Daily ledger seal · Last beat <that minute> UTC, expected every 1 day" after its next collection. Never print the URL.

Runtime (dev server only, so codes go to `MAIL_DIR`):

```sh
B=http://localhost:4610
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" $B/members          # signed out
curl -s -o /dev/null -w "%{http_code}\n" $B/api/cron/daily                     # no secret
node --env-file=.env tools/site/portal.ts; echo "exit $?"
```

Proves it when: `/members` redirects to `/signin`; the cron without a secret is `401`; portal.ts exits `0` after signing in a fresh member, completing every step, being refused a Taproot key, signing one agreement by name and one with a generated Bitcoin key, pledging and withdrawing, being refused a move that names no criterion and then moved by the steward with one (the form keeping its stage and note across the refusal, and the member's export recording the criterion), sealing and stamping a batch, checking a receipt independently (its key signature naming its form and verifier) and deleting both test accounts. It ends `all 41 checks passed; shots in <dir>` (41 on 2026-11-30).

Admin (dev server with `OWNER_EMAILS=test-steward@example.com ADMIN_EMAIL=test-admin@example.com`):

```sh
heavy bash -c "timeout 2400 node --env-file=.env tools/site/admin.ts"; echo "exit $?"
```

Proves it when admin.ts exits `0`. It signs in the admin, a plain member, a member to act on and the steward; the admin sees every overview section, seals and stamps the ledger, publishes a test document from a test-only folder (`agreements/test-admin-doc-<time>/`, kind privacy, so no member is ever offered it; charter v2 is only checked to show a Publish button, never pressed), appoints and removes a steward (both on the ledger), clears the member's sign-in limits (a code request refused before and answered after), ends their session and erases them (each ledger entry keeps its leaf, loses record and salt). Each action is refused first where it needs confirming, read back from the database, and found in the audit log under the admin alone. The plain member, the appointed steward and the steward by the settings each get the ordinary 404 on the panel and on a member's page, never see the Admin link, and a direct POST of a captured admin action from their sessions answers 404 and changes nothing. Every admin page passes axe with no sideways scroll at 390 and 1440, light and dark. It deletes its accounts, the test document's rows and its folder, and ends `all N checks passed; shots in <dir>`.

Settings (the same dev server; against a production build, sign in on the dev server and drive `next start` on another port, which shares the database and the session cookie):

```sh
heavy bash -c "timeout 2400 node --env-file=.env tools/site/settings.ts"; echo "exit $?"
SIGNIN=http://localhost:4610 ORIGIN=http://localhost:4632 heavy bash -c "timeout 2400 node --env-file=.env tools/site/settings.ts"
```

Proves it when settings.ts exits `0`. It refuses to start while any setting is in force (those are the founder's). It checks that a village of 5, a save with no reason and a tampered ranking are each refused with nothing written; saves a ranking that leaves the research's primary out (the preview naming the new pick first), then the earlier balanced rule, then a pin of a region with no write-up and no ground with a backup in its own country (warned), then a village of 50. Each save is read back as its version row, audit row and ledger entry with no address in it, and `/location`, `/`, `/summary`, the region pages, `/village` and `/terrain/contours.svg` then follow it and say whose choice it is and what the research picks. A plain member gets the 404 and its replayed POST writes nothing; signed out redirects to sign-in. The settings page passes axe with no sideways scroll at 390 and 1440, light and dark. Then each setting goes back to its default and the pages lose every notice. It deletes its accounts, its versions and its ledger entries, and ends `all N checks passed; shots in <dir>`.

## Gotchas

- Run the dev server with `OWNER_EMAILS=test-steward@example.com` (see `../SKILL.md`). Never a real address.
- `MAIL_DIR` is ignored when `NODE_ENV` is production: against `next start`, sign-in either fails ("mail is not set up") or, once a Resend key exists, sends real mail.
- Codes are rate limited per address and per IP (`site/server/auth/flow.ts`). The steward is one fixed address, allowed 10 codes a day, so a day of repeated drives fails at the steward's sign-in (`waiting for getByLabel('Code')`, a `429` from `/api/auth/code` in the server log). Its windows can be ended early, which touches no one else's: `update asylon.rate_limits set reset_at = now() where bucket like 'code-%:test-steward@example.com%' and reset_at > now()`.
- The database is the production one until launch; the drive cleans up its own accounts but its ledger entries remain until the pre-launch wipe.
- admin.ts asks for about 7 codes a run, one of them the shared steward's. While working on a change, start the dev server with a second test address in `OWNER_EMAILS` and run admin.ts with `STEWARD=<that address>`, so `test-steward@example.com` keeps its codes for the final runs.
- admin.ts and settings.ts each sign in the admin and delete it at the end, so two runs at once (two sessions, or a worktree beside the main checkout) break each other. Give each server its own `ADMIN_EMAIL` (another `@example.com` test address) and pass the same address to the run as `ADMIN`.
- A settings save regenerates the public pages on their next visit, not at once: the first load after a save can still be the old page (settings.ts reloads until it changes). With the database unreachable, every page shows the published defaults and says nothing about settings; `/location#settings` says they could not be read.
- `ADMIN_EMAIL` must be exactly one address; unset, no one is admin and every admin page is a 404. Set it in Vercel to the founder's address only; never put that address in the repository.
- In dev, a new export added to an existing server module can stay "not a function" until the dev server restarts (Turbopack keeps the old module); restart before reading it as a bug.
