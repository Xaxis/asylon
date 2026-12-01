# Members portal

People interested sign in with a one-time code by email, then record their profile, skills, agreements, pledges and keys, and stewards move them along the path.

<!-- covers: page:/signin, page:/members*, api:POST /api/auth/*, api:GET /members/*, api:GET /api/cron/daily, cli:portal-e2e, cli:admin-e2e, api:POST /api/mcp, api:GET /api/mcp, api:DELETE /api/mcp, cli:mcp-e2e -->

## Sub-features

- signin: email, then a 6-digit code (`/api/auth/code`, `/api/auth/verify`); rate limited; `/api/auth/signout`.
- members home and welcome: the member's stage and next steps.
- profile, skills, directory: who the member is and what they bring; the directory shows only members who opted in.
- agreements: read and sign each document by typed name or with a Bitcoin key (BIP-322); keys page manages the member's keys. A key must be a single-key native segwit (P2WPKH) address, and the ledger record of each key and key signature names its form (`signature_format`) and the verifier that read it (`verifier`), from `site/lib/signature.ts`.
- pledges: pledge and withdraw; nothing moves money. The page says where a pledge could lead, in the money path's order, with its summary strip (`components/MoneyPath.tsx`) linking to `/join#money`.
- receipts: every ledger entry for the member, each as a JSON receipt at `/members/receipts/<seq>`.
- phase-0: the household checklist with progress, read from `data/phase0.json` through `site/server/phase0.ts` (the same file the public page reads). Ticks are stored by item id in `asylon.checklist`; ids are never renamed, only added. Each item's "More" goes to its section of the public page's guidance (`/roadmap/phase-0#<guide>`) or a public page, never back into the portal.
- account: export all data (`/members/account/export`) and delete the account. Access tokens for the MCP server are made, named, listed and revoked here (`TokenForm.tsx`, `site/server/tokens.ts`, `asylon.access_tokens` in migration 0008): `asy_` and 32 random bytes, shown once, stored as its SHA-256 only, lasting 7 to 365 days (90 by default), at most 20 live. Scopes are `read`, `propose`, `steward`, `admin`, capped by role when made and again on every use (`capScopes` in `site/lib/scopes.ts`): a member may give read and propose, a steward also steward, the founder also admin. "Sign out everywhere else" and the admin's "End all sessions" revoke every token too; deleting the account deletes them. `/members/account/connect` shows the exact `claude mcp add` line and the Claude Desktop config for this deploy's origin, and every tool by scope from `site/lib/mcp-tools.ts`.
- MCP server: `/api/mcp` (`site/app/api/mcp/route.ts`), Streamable HTTP with the SDK's web-standard transport answering JSON, stateless, POST only (GET and DELETE are 405). `Authorization: Bearer asy_...` signs a token in (`site/server/mcp/caller.ts`); no header is a signed-out caller with the public read tools only; an unknown, revoked or expired token is 401 with `WWW-Authenticate: Bearer error="invalid_token"`. A request with an `Origin` other than this site's is 403. Rate limits: 60 a minute and 1,000 an hour per address prefix, 120 a minute per token. Tools are specs in `site/lib/mcp-tools.ts` (zod input, scope, read-only and open-world hints, a description written for an agent) and handlers in `site/server/mcp/handlers.ts`; a caller is offered only the tools its scopes allow, and each answer is structured content plus the same JSON as text. Public: `get_connection`, `list_regions`, `get_region`, `get_choice`, `get_source`, `list_threats`, `get_threat`, `get_roadmap`, `plan_village` (overrides make it a labelled what-if, each echoed with its published value), `model_point` (`site/lib/point.ts` over `model/src/point.ts`: scores only the criteria a point gives by the published rules and lists the rest with the research fields and `data/SCHEMA.md` rubrics they need). Propose: `propose_place`, `my_proposals`, `withdraw_proposal`. Steward: `list_proposals`. Admin: `feature_proposal`, `unfeature_proposal`, `hand_to_research`, `mark_scored`, `decline_proposal`, `read_audit_log` (addresses masked). Writes go through `site/server/proposals.ts`, the same functions the portal forms use, and are audited under the member with `via: "mcp"` and the token's name. Where settings and application tools go is written at the top of `site/server/mcp/server.ts`.
- places: `/members/places`, a member proposes a place (name, point, country, why, up to three leads) and withdraws their own while proposed or featured (`asylon.proposals`, migration 0008). States and who moves them: `TRANSITIONS` in `site/lib/proposals.ts`. Erasing a member deletes their proposals the public never saw (a trigger in 0008); featured ones stay without them.
- admin: the founder's panel at `/members/admin`, open only to `ADMIN_EMAIL` (`requireAdmin` in `site/server/auth/viewer.ts`). Signed out, it redirects to sign-in; any other member, steward or not, gets the same 404 as an address that matches no page (`components/NothingHere.tsx`). The admin is always a steward too, and only the admin sees the Admin link. The overview counts members, signatures, keys, pledges, notices and the ledger's health; Documents lists every `agreements/<id>/v<n>.md` with its published state and publishes one version (`site/server/documents.ts`, which `site/scripts/publish-documents.ts` also uses). The overview's "Seal a batch now" and "Stamp and upgrade proofs now" call the cron's own `sealBatch`, `stampBatch` and `upgradeBatches`. Stewards (`/members/admin/stewards`) appoints a member a steward by email with a note and removes them again (`asylon.steward_appointments`, migration 0005; a removal closes the row), each change on the ledger as a `steward` entry; `isSteward` reads `OWNER_EMAILS`, the admin and the open appointments. Members (`/members/admin/members`, each at `/members/admin/members/<id>`) shows a member's whole record and lets the admin end all their sessions, clear the sign-in limits on an address (`clearLimitsOf` in `site/server/auth/limits.ts`: buckets `code-...:` and `guess-...:` followed by the address), and erase the member behind their address typed in full. Erasing is `eraseMember` in `site/server/members.ts`, the same function the Account page's own deletion calls, so it does exactly what the privacy notice promises. Audit (`/members/admin/audit`) lists the last 100 admin and steward actions from `asylon.audit_log`, newest first. Candidates (`/members/admin/candidates`) lists every proposal with its point on a locator map, its proposer by name, what the point gives and needs (`pointReport`), and the founder's decisions: feature (with the public reason), hand to research, mark scored (with a region id the deploy has scored), take off the site, decline. A decision that changes what the public sees revalidates `/location`. Tokens (`/members/admin/tokens`) lists every member's tokens, whose, scopes and last use, and revokes any.
- stewards: steward-only view to move members between stages. Every move names the written criterion it rests on (`CRITERIA` in `site/lib/stages.ts`, the `criterion` column of `asylon.stage_history`, migration 0004); the server refuses a move without one.
- Forms: every portal form posts through `useKeptForm` (`site/components/portal/useKeptForm.ts`), so a refused submission keeps what was typed and an accepted one clears to the new defaults.
- cron: `/api/cron/daily` with `Authorization: Bearer $CRON_SECRET` upgrades proofs, seals and stamps a batch, sweeps expired codes.

## How to reach it

- `/signin`, then everything under `/members` (redirects to `/signin` when signed out).
- The whole path in one run: `tools/site/portal.ts` (below).
- The admin panel: sign in as `ADMIN_EMAIL`, then the Admin link, or `/members/admin` and its sections. The whole panel in one run: `tools/site/admin.ts` (below).
- The MCP server: `POST /api/mcp` with JSON-RPC; the whole of it in one run: `tools/site/mcp.ts` (below).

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

Admin (dev server with `OWNER_EMAILS=test-steward@example.com ADMIN_EMAIL=test-admin@example.com`):

```sh
heavy bash -c "timeout 2400 node --env-file=.env tools/site/admin.ts"; echo "exit $?"
```

Proves it when admin.ts exits `0`. It signs in the admin, a plain member, a member to act on and the steward; the admin sees every overview section, seals and stamps the ledger, publishes a test document from a test-only folder (`agreements/test-admin-doc-<time>/`, kind privacy, so no member is ever offered it; charter v2 is only checked to show a Publish button, never pressed), appoints and removes a steward (both on the ledger), clears the member's sign-in limits (a code request refused before and answered after), ends their session and erases them (each ledger entry keeps its leaf, loses record and salt). Each action is refused first where it needs confirming, read back from the database, and found in the audit log under the admin alone. The plain member, the appointed steward and the steward by the settings each get the ordinary 404 on the panel and on a member's page, never see the Admin link, and a direct POST of a captured admin action from their sessions answers 404 and changes nothing. Every admin page passes axe with no sideways scroll at 390 and 1440, light and dark. It deletes its accounts, the test document's rows and its folder, and ends `all N checks passed; shots in <dir>`.

MCP server (dev server with `ADMIN_EMAIL` a test address; a second one, such as `test-mcp-admin@example.com`, keeps the shared admin's codes and account for admin.ts):

```sh
B=http://localhost:4610
curl -s $B/api/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | head -c 300; echo
heavy bash -c "timeout 2400 env ORIGIN=$B ADMIN=test-mcp-admin@example.com node --env-file=.env tools/site/mcp.ts"; echo "exit $?"
```

Proves it when the signed-out `tools/list` names the public tools only, and mcp.ts exits `0` with `all 44 checks passed` (44 on 2026-12-01, more with shots). It initializes and lists tools signed out; models a point (nuclear distance scored, water left to research, no overall score or rank); is refused a latitude of 95, a foreign `Origin` (403), a GET (405), an unknown and a malformed token (401). A new member makes a token on the Account page (only read and propose offered; only its hash stored), is offered proposing and no steward or admin tool, proposes a place (audited with `via: "mcp"` and the token's name) and is refused `feature_proposal` and `read_audit_log`. The admin's token lists every proposal with the proposer's name and no address, features the place, hands it to research, is refused marking it scored as an unknown region; `/location` then shows it with the founder's reason at one decimal (`about 34.0°S, 54.9°W`) and without the precise point, the proposer's name or any address; declining it takes it off `/location`; the member cannot withdraw a declined place; `read_audit_log` shows each decision with no address whole. The SDK's own client connects with the member's token, lists the same tools and calls one. A revoked token and an expired one are 401. The new pages pass axe with no sideways scroll at 390 and 1440, light and dark (`SHOTS=0` skips that). Both test accounts are deleted through their Account pages, which removes their tokens and the declined proposal.

Static: `site/test/tokens.test.ts` (role caps, hashing, expiry, bearer parsing), `site/test/mcp-tools.test.ts` (every tool's input refused when bad, tools offered per scope, hints), `site/test/proposals.test.ts` (every transition, the migration's statuses, the public point), `model/test/point.test.ts` (a point is never scored on what it cannot compute; each region's own point reproduces its published scores).

## Gotchas

- Run the dev server with `OWNER_EMAILS=test-steward@example.com` (see `../SKILL.md`). Never a real address.
- `MAIL_DIR` is ignored when `NODE_ENV` is production: against `next start`, sign-in either fails ("mail is not set up") or, once a Resend key exists, sends real mail.
- Codes are rate limited per address and per IP (`site/server/auth/flow.ts`). The steward is one fixed address, allowed 10 codes a day, so a day of repeated drives fails at the steward's sign-in (`waiting for getByLabel('Code')`, a `429` from `/api/auth/code` in the server log). Its windows can be ended early, which touches no one else's: `update asylon.rate_limits set reset_at = now() where bucket like 'code-%:test-steward@example.com%' and reset_at > now()`.
- The database is the production one until launch; the drive cleans up its own accounts but its ledger entries remain until the pre-launch wipe.
- admin.ts asks for about 7 codes a run, one of them the shared steward's. While working on a change, start the dev server with a second test address in `OWNER_EMAILS` and run admin.ts with `STEWARD=<that address>`, so `test-steward@example.com` keeps its codes for the final runs.
- `ADMIN_EMAIL` must be exactly one address; unset, no one is admin and every admin page is a 404. Set it in Vercel to the founder's address only; never put that address in the repository.
- In dev, a new export added to an existing server module can stay "not a function" until the dev server restarts (Turbopack keeps the old module); restart before reading it as a bug.
- mcp.ts asks for two codes a run, a new member's and the admin's, and deletes the admin's account at the end, as admin.ts does. Two runs sharing one test admin at once break each other. It signs in through `/api/auth/code` and `/api/auth/verify` and submits the Account page forms over plain HTTP, so only the shots need a browser; all runs on one machine share the hourly code budget per address (`code-ip-h`, 20), so a burst of proof runs across worktrees ends in a 429 for a few minutes.
- `next dev` reloads every open page when any checkout under `.claude/worktrees/` changes. mcp.ts blocks the page's hot-reload socket (`/_next/hmr`) so a page is never reloaded under a step.
