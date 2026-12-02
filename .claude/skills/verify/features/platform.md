# Platform

What browsers, crawlers and the deploy check need: health, icons, share card, manifest, robots and sitemap.

<!-- covers: api:GET /api/health, api:GET /apple-icon, api:GET /opengraph-image, api:GET /manifest.webmanifest, api:GET /robots.txt, api:GET /sitemap.xml -->

## Sub-features

- health: `{"ok":true}` when the server reaches its database, `503 {"ok":false}` when not. Says nothing else.
- icons: `/icon.svg`, `/apple-icon` (PNG); share card `/opengraph-image` (PNG).
- manifest, robots (allows public pages, disallows `/members` and `/api`), sitemap (every public page, from the data).

## How to reach it

- The URLs above on any running instance.

## How to check it

Static: `pnpm check`.

Runtime:

```sh
B=http://localhost:4611
curl -s $B/api/health
for u in /apple-icon /manifest.webmanifest /robots.txt /sitemap.xml /icon.svg; do curl -s -o /dev/null -w "%{http_code} %{content_type} $u\n" $B$u; done
OG=$(curl -s $B/ | grep -o 'property="og:image" content="[^"]*' | head -1 | sed -E 's#.*content="https?://[^/]*##')
curl -s -o /dev/null -w "%{http_code} %{content_type} $OG\n" "$B$OG"
curl -s $B/sitemap.xml | grep -c '<loc>'
```

Proves it when: health is `{"ok":true}`; each asset is `200` with `image/png`, `application/manifest+json`, `text/plain`, `application/xml` or `image/svg+xml`; the sitemap lists every public page (138 today).

## Gotchas

- The share card lives in the `(site)` route group, so Next serves it at a hashed path such as
  `/opengraph-image-12o0cb?<hash>`; bare `/opengraph-image` is a 404 by design. Follow the page's
  `og:image` meta, as `tools/site/deploy.sh` does.
- The sitemap uses `https://asylon.space` URLs whatever the host; `tools/site/shots.ts` rewrites them to the base it is given.
- Public pages carry a static CSP from `next.config.ts`, which allows `https://overlook.technology` (the visit counter, public-pages.md) in `script-src` and `connect-src` and nowhere else; `/members`, `/signin` and `/api` carry a nonce CSP from `proxy.ts`, which never names it. HSTS and `upgrade-insecure-requests` are on only when `PUBLIC_ORIGIN` is https, so a local `next start` must set `PUBLIC_ORIGIN=http://localhost:4611`.
