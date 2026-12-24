---
name: verify
description: Verify Asylon (Next.js 16 site with public pages, an OTP members portal and API routes; the @asylon/model TypeScript package; Node data scripts; Vercel deploy tools). Has the feature map of where every route, endpoint and command lives, how to launch and health-check the site, and a proven recipe for checking each feature. Use to prove a change in this repo works, to find where a feature lives, or to see what a change could break.
---

# Verify Asylon

`FM=~/.claude/claude-core/bin/featuremap`

- **Where does a feature live?** Look it up in `features.json` (`id`, `entry`, `reach`,
  `tests`), then read `features/<area>.md` for its recipe.
- **What did my change touch?** `$FM affected` (add `--since <base>` on a branch).
  Every feature it lists is in scope.
- **Keeping it current:** when you add, rename, move or remove a feature, run
  `$FM generate --write`, update the matching `features/<area>.md`, and confirm
  `$FM check` exits 0. Commit this with the feature change. Command-line features
  are declared in `featuremap.config.json`.

## Static checks

| Check | Command | Proves | Baseline |
|---|---|---|---|
| text | `pnpm check:text` | no em or en dashes in any text, code or data | passes, 1s |
| data | `pnpm check:data` | every data file matches `data/SCHEMA.md`; a contract the money path names has the phase of the first step naming it; every cited key exists; the latest charter names the criteria `site/lib/stages.ts` names, in order; every region and country score, and every hospital distance, cites a source (one that cites none fails by name); no region's local density cites Wikipedia or citypopulation.de; every region value the model reads is in the model's unit (land cost in USD/acre, not CAD) and a land cost range cites a source; `data/derived/sites.json` carries the same strengths and weaknesses as `data/sites` (a note edited without `node scripts/build-data.ts` fails by region) | passes, 1s (186 sources listed but not cited on 2026-12-03) |
| lint | `pnpm lint` | Biome lint and formatting across the repo | passes, 2s |
| typecheck | `pnpm typecheck` | types in `model/` (with `scripts/`) and `site/` | passes, 4s |
| test | `pnpm test` | model tests (scoring, site choice, capacity, the Schulze count, Merkle receipts, OpenTimestamps) and site tests (stage criteria, BIP-322 vectors, the path to join, which version a member is told to sign, the cron heartbeat, the portal's signed events to Overlook, orangecheck, no session-level SET through the pooler, no query through the pool inside a transaction, every kind of page's breadcrumb trail, the vote's shortlist, ballots, quorum and pick, how a parcel threshold reads in hectares or acres, which version of a decision the region in force's country is shown, messages opening only with the privacy notice that names them) | 125 and 162 pass on 2026-12-02, a few seconds |
| verify | `pnpm check` | all of the above in order | passes, about 15s |
| build | `cd site && set -a && . ../.env && set +a && heavy pnpm exec next build` | production build of `site/` | passes, a few minutes under load; no "Dynamic filesystem access" warnings. Without `.env` it compiles, then stops prerendering `/ledger` (it reads the database: "asylon is missing or has invalid settings", 2026-12-14) |

Known pre-existing failures: none.

## Launch

Dev (hot reload; sign-in mail goes to files in `MAIL_DIR`):

```sh
cd site && set -a && . ../.env && set +a && export OWNER_EMAILS=test-steward@example.com ADMIN_EMAIL=test-admin@example.com
pnpm exec next dev --port 4610 > /tmp/asylon-4610.log 2>&1 & echo $! > /tmp/asylon-4610.pid
```

Production build (what Vercel serves; use for shots and the final check):

```sh
cd site && set -a && . ../.env && set +a && export OWNER_EMAILS=test-steward@example.com ADMIN_EMAIL=test-admin@example.com PUBLIC_ORIGIN=http://localhost:4611
heavy pnpm exec next build && (pnpm exec next start -p 4611 > /tmp/asylon-4611.log 2>&1 & echo $! > /tmp/asylon-4611.pid)
```

In a worktree, use the port in `.wt.json` instead of 4610 or 4611; other sessions may hold those.

Ready when: `curl -sf localhost:4610/ >/dev/null` succeeds (dev compiles a page on first hit, up to a minute).
Needs: `.env` at the repo root with `DATABASE_URL`, `CODE_SECRET`, `CRON_SECRET`, `MAIL_DIR`.
Public pages render without it; `/api/health` answers 503 and the portal fails without `DATABASE_URL`.

`DATABASE_URL` is production, through Supabase's transaction pooler (port 6543): a server connection
is shared by every client in turn, and a session-level `SET` stays on it for whoever borrows it next.
On 2026-12-02 one probe's `set default_transaction_read_only = on` made the live site's sign-in fail.
Never `SET` (or `set_config(..., false)`) through it. For a read-only probe use
`begin read only; ...; commit`, or `set local` inside a transaction. If writes fail with "read-only
transaction", check every server connection: hold 40 parallel transactions for a second each, read
`current_setting('default_transaction_read_only')` and `pg_backend_pid()`, and on any that says on run
`select set_config('default_transaction_read_only', 'off', false)` inside that same transaction.

## Doctor

```sh
P=4610; curl -s -o /dev/null -w "page %{http_code}\n" localhost:$P/ && curl -s localhost:$P/api/health && echo && \
  ss -ltnp "sport = :$P" | grep -o 'pid=[0-9]*' && cat /tmp/asylon-$P.pid
```

Healthy: `page 200`, `{"ok":true}`, and the listening pid belongs to the process tree you started
(`pstree -p $(cat /tmp/asylon-$P.pid)`). After a merge or fast-forward that changes many files under
the server's own checkout, restart it before driving anything: twice on 2026-12-01 Turbopack kept
serving stale modules (a 500 with `Cannot read properties of undefined` on a constant the current
source exports, and once a `FATAL ... Turbopack error` in the log), which only a restart cleared.
Curl the pages the change touches and grep the log for `⨯|FATAL` before handing the server to a run. For a production build, `curl -s localhost:4611/ | grep -o 'build [^<]*'`
shows the build marker in the footer.

## Drive

- **Pages:** curl the route and grep the rendered text the recipe names, then
  `heavy node tools/site/shots.ts --url http://localhost:$P --only /route` for axe, sideways scroll at
  390 px, side gutters, cramped headings (`tools/lib/spacing.ts`: a heading with no gap above the box it
  introduces, or above the first card of a grid it introduces), an in-page `#id` link with nothing to
  land on, and both themes. Look at the PNGs:
  the checks catch a heading sitting on its table, not a layout that is merely unbalanced.
- **Client components** (Village calculator, Location explorer, receipt check): drive them in
  Playwright (`playwright-core` with `tools/lib/chromium.ts`); curl only sees the default render.
- **Every browser context against a dev server** goes through `withoutHotReload(ctx)` from
  `tools/lib/chromium.ts`. `next dev` watches the whole repository, agents' worktrees under
  `.claude/worktrees/` included, and full-reloads every open page whenever they change files; without
  it a step fails at random ("element was detached from the DOM", the page navigating to itself, a 3D
  canvas never ready). The dev log then shows "Compiled" before each repeat of the same GET. The
  helper keeps the socket and drops only the messages that reload or patch the page: blocking the
  socket outright stops a Turbopack dev page from ever hydrating (a click then submits natively, as
  `GET /signin?`).
- **Wait for hydration before the first step on a page.** A fill on an input React controls, taken
  before hydration, is drawn over with React's state when hydration arrives, and a click on a button
  with only a handler does nothing; on a busy box this loses a step with no error. Call
  `hydrated(locator)` from `tools/lib/chromium.ts` on the control first, then check the change shows.
- **One set of addresses per runner.** Every drive's fixed addresses (`test-admin@example.com`,
  `test-steward@example.com`) are rows in the shared production database, and a drive's `finally`
  erases its steward: on 2026-12-02 one agent's portal.ts erased the steward under another's
  apply.ts. An agent or a parallel run passes its own suffix through `ADMIN` and `STEWARD`
  (`test-steward-oc@example.com`), gives its server the same in `OWNER_EMAILS` and `ADMIN_EMAIL`, and
  its own `MAIL_DIR`, so two servers never write codes for one address into one folder.
- **API:** curl with the real method and headers (cron needs `Authorization: Bearer $CRON_SECRET`), then
  a read-only request to confirm side effects.
- **Portal:** `node --env-file=.env tools/site/portal.ts` against the dev server drives the whole member path.
  A drive that signs in a fixed test address (test-admin, test-steward) clears that address's sign-in
  limits first with `clearTestLimits` (`tools/lib/limits.ts`): each address may ask for 10 codes a day.
- **CLI:** run the command; check stdout, the exit code and `git status --short data/derived`.

## Evidence

- Record the command and its decisive output: status plus body, the rendered text, the
  exit code, or the row read back.
- Capture both the action and the resulting state; check side effects through a
  second, read-only view.
- If a path is unreachable, name the missing precondition and prove the nearest
  real path. Never report it as verified.

## Cleanup

`kill $(cat /tmp/asylon-4610.pid)` (and 4611). Kill only what this run started: other sessions'
servers run on this machine. Keep evidence files outside anything you delete. The portal drive
deletes its own accounts; delete any other test account you made.
