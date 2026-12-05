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
tools/site/deploy.sh --check; echo "exit $?"
```

Proves it when: shots ends with `"ok":true` and writes PNGs to the out dir (look at them); `deploy.sh --check` exits `0` and names the live SHA.

## Gotchas

- Commits must be authored by the owner (see CLAUDE.md), or Vercel's seat check blocks the deploy silently.
- deploy.sh copies a fixed list of settings from `.env` to Vercel production, only those not already there. orangecheck's domain token and keys (`OC_DOMAIN_VERIFY_TOKEN`, which the public layout serves as `<meta name="oc-domain-verify">` on every public page and never in the portal, then `OC_PROJECT_KEY`, `OC_SIGNING_SECRET`, `OC_CONNECT_KEY`, `OC_DOMAIN_VERIFIED`) are in it, and the deploy fails while they are in `.env` but the newest `agreements/privacy/v*.md` does not name orangecheck.
- shots on the whole sitemap takes over 10 minutes; run it under `heavy` and in the background.
- Browsers stay on SwiftShader (`tools/lib/chromium.ts`), never Vulkan.
