# Tools

Deploy to Vercel with live proof, and check every page in a real browser.

<!-- covers: cli:deploy, cli:shots -->

## Sub-features

- deploy: uploads the committed tree at HEAD (git archive, never the working tree) to the Vercel project `asylon` (team xaxis-projects), sets production settings once from `.env`, then proves a production domain serves this commit: headers, build marker, the visit counter on `/` with a CSP that lets it load and report (it fails if `OVERLOOK_SITE` is not set in Vercel's production environment) and none on `/signin`, assets, 404, `/signin`, `/api/health` and the ledger's signer on each reachable domain, and shots of every page on one of them (the custom domain when reachable, else the vercel.app one): every domain serves the same deployment, and a second pass took about 40 minutes more on a busy box for nothing new.
- deploy --check [SHA]: only the live proof.
- shots: every page in the sitemap (or `--only`) at desktop and 390 px, light and dark; axe violations, sideways scroll and gutters; JSON summary on stdout.

## How to reach it

- `tools/site/deploy.sh` (its browser step takes a heavy slot itself)
- `tools/site/deploy.sh --check`
- `~/.claude/claude-core/bin/heavy node tools/site/shots.ts --url http://localhost:4611 [--out DIR] [--only /a,/b]`

## How to check it

Static: `pnpm lint` and `pnpm typecheck` cover `tools/`.

Runtime:

```sh
heavy node tools/site/shots.ts --url http://localhost:4611 --only /,/location --out /tmp/asylon-shots | tail -c 300
timeout 7200 tools/site/deploy.sh --check; echo "exit $?"
```

Proves it when: shots ends with `"ok":true` and writes PNGs to the out dir (look at them); `deploy.sh --check` exits `0` and names the live SHA.

The stop message: start `bash -c 'echo $$ > pid; exec timeout 7200 tools/site/deploy.sh --check' 2> err` in the background, wait for `in slot` in `err` and two minutes more, then `kill -TERM $(cat pid)`, as the cap would. Proves it when `err` ends with `deploy.sh: stopped by SIGTERM before its checks finished; an outer timeout? Give the whole run 2 hours (timeout 7200).`, the exit is 143, no `deploy FAILED` line follows, and no Chromium or `/tmp/asylon-site.*` work dir is left (2026-12-12: shots.ts first printed `page.goto: net::ERR_ABORTED`, the cap's doing). After a deploy the message also names the deployment that went up and the `--check SHA` that proves it.

## Gotchas

- Commits must be authored by the owner (see CLAUDE.md), or Vercel's seat check blocks the deploy silently.
- deploy.sh copies a fixed list of settings from `.env` to Vercel production, only those not already there. orangecheck's domain token and keys (`OC_DOMAIN_VERIFY_TOKEN`, which the public layout serves as `<meta name="oc-domain-verify">` on every public page and never in the portal, then `OC_PROJECT_KEY`, `OC_SIGNING_SECRET`, `OC_CONNECT_KEY`, `OC_DOMAIN_VERIFIED`) are in it, and the deploy fails while they are in `.env` but the newest `agreements/privacy/v*.md` does not name orangecheck.
- shots on the whole sitemap takes over 10 minutes; run it under `heavy` and in the background.
- On a busy box the heavy wait plus shots take 30 minutes or more: cap deploy.sh at `timeout 7200`, never less. An outer `timeout` signals the whole process group, so Chromium dies first and shots.ts reports "Target page, context or browser has been closed" or `net::ERR_ABORTED`, which reads like a broken page; shorter caps cut it on 2026-12-10 and twice on 2026-12-12. deploy.sh now ends such a run with its own `stopped by SIG...` line: trust that line over the error above it.
- Browsers stay on SwiftShader (`tools/lib/chromium.ts`), never Vulkan.
