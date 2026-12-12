#!/usr/bin/env bash
# Deploys asylon.space to production on Vercel (project "asylon", team xaxis-projects) and proves
# the live URL serves this commit. Adapted from corerope.space tools/site/deploy.sh, adding the
# production settings the members portal needs and a check that the server reaches its database.
#
#   tools/site/deploy.sh               deploy HEAD, then check it
#   tools/site/deploy.sh --check       only check that the live URL serves HEAD
#   tools/site/deploy.sh --check SHA   only check that the live URL serves SHA
#
# What goes up is the committed tree at HEAD (git archive), never the working tree, so the build
# marker names exactly what went live and nothing untracked, like .env, is uploaded. Vercel builds
# it: pnpm installs the workspace from the root lockfile and builds site/, the project's root
# directory, which reads research/, data/ and agreements/ from the repository root.
#
# Production settings are created once and never printed or passed on a command line.
# DATABASE_URL, OWNER_EMAILS, ADMIN_EMAIL, MAIL_FROM, RESEND_API_KEY, OVERLOOK_SITE (the visit
# counter's site key, read at build) and OVERLOOK_KEY (signs the portal's events) come from .env;
# CODE_SECRET and CRON_SECRET are generated for production alone; PUBLIC_ORIGIN is
# https://asylon.space. A setting that already exists in Vercel is left as it is: to change one,
# delete it there first.
# RESEND_API_KEY is added as soon as .env has one; until then sign-in says mail is not set up.
#
# A deploy counts only when a production domain proves it:
#   - / answers 200 with the security headers and this commit's build marker, and carries
#     Overlook's visit counter with a CSP that lets it run; /signin does not carry it;
#   - its share card, icons, stylesheet, manifest, robots and sitemap answer with their types;
#   - a missing page is a 404, /signin answers 200 with Cross-Origin-Opener-Policy
#     same-origin-allow-popups (orangecheck's sign-in window), and /api/health reaches the database;
#   - every page is shot at desktop and phone width, light and dark, none scrolls sideways and axe
#     finds nothing serious (tools/site/shots.ts). Every domain serves the same deployment, so this
#     runs on one: the custom domain when it is reachable, else the vercel.app one. The checks above
#     run on each.
# The portal's end-to-end test (tools/site/portal.ts) runs against a local server only: it reads
# sign-in codes from MAIL_DIR and never from a real inbox.
# A custom domain whose DNS does not point at Vercel yet is skipped with the records it needs; the
# project's vercel.app domain is always checked.
#
# Needs VERCEL_TOKEN, from the environment or from .env in this checkout or the main checkout
# (worktrees have no .env). Run it directly: only the browser checks take a slot from
# ~/.claude/claude-core/bin/heavy, so a deploy waiting on Vercel's build holds none. On a busy box
# the whole run takes half an hour or more: cap it at 2 hours (timeout 7200), never less.
set -euo pipefail
heavy=()
[[ -x "$HOME/.claude/claude-core/bin/heavy" ]] && heavy=("$HOME/.claude/claude-core/bin/heavy")

team="xaxis-projects"
project="asylon"
apex="asylon.space"

check_only=0
want=""
case "${1:-}" in
"") ;;
--check)
  check_only=1
  want="${2:-}"
  ;;
*)
  echo "usage: tools/site/deploy.sh [--check [SHA]]" >&2
  exit 2
  ;;
esac

root="$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)"
sha="$(git -C "$root" rev-parse --short=7 "${want:-HEAD}^{commit}")" || {
  echo "deploy: $want is not a commit here" >&2
  exit 2
}

fail() {
  echo "deploy FAILED: $*" >&2
  exit 1
}

# --- the token --------------------------------------------------------------------------------
# shellcheck source=tools/lib/vercel.sh
. "$root/tools/lib/vercel.sh"
work="$(mktemp -d "${TMPDIR:-/tmp}/asylon-site.XXXXXX")"
trap 'rm -rf "$work"' EXIT
# A signal stops the run with a plain account of what went live. It is most often an outer
# `timeout`, which signals its whole process group: Chromium dies first, and shots.ts then reports
# "Target page, context or browser has been closed", which reads like a broken page but is the cap.
# On a busy box the shots alone take half an hour or more (twice in 2026-12 a shorter cap cut them).
deploying=0
deployment=""
stopped() { # stopped NAME NUMBER
  echo "deploy.sh: stopped by SIG$1 before its checks finished; an outer timeout? Give the whole run 2 hours (timeout 7200)." >&2
  if [[ -n "${deployment:-}" ]]; then
    echo "deploy.sh: $sha already went up as $deployment; prove it with tools/site/deploy.sh --check $sha" >&2
  elif [[ $deploying == 1 ]]; then
    echo "deploy.sh: $sha was going up and may go live anyway; see with tools/site/deploy.sh --check $sha" >&2
  fi
  exit $((128 + $2))
}
trap 'stopped TERM 15' TERM
trap 'stopped INT 2' INT
as_vercel_auth "$root" "$work" || fail "no token"
api() { as_api "$@"; }
body() { as_body "$@"; }
status() { as_status "$@"; }

# --- the project and its domains ----------------------------------------------------------------
settings='{"framework":"nextjs","rootDirectory":"site","sourceFilesOutsideRootDirectory":true,"nodeVersion":"24.x","buildCommand":null,"installCommand":null,"outputDirectory":null}'
res="$(api GET "/v9/projects/$project?slug=$team")"
if [[ "$(status "$res")" == 404 && $check_only == 0 ]]; then
  res="$(api POST "/v11/projects?slug=$team" "{\"name\":\"$project\",\"framework\":\"nextjs\"}")"
  [[ "$(status "$res")" == 200 ]] || fail "could not create project $project: $(body "$res" | head -c 400)"
  echo "created project $project"
fi
[[ "$(status "$res")" == 200 ]] || fail "project $project: $(status "$res") $(body "$res" | head -c 300)"
project_id="$(body "$res" | jq -er .id)"
org_id="$(body "$res" | jq -er .accountId)"

if [[ $check_only == 0 ]]; then
  res="$(api PATCH "/v9/projects/$project_id?slug=$team" "$settings")"
  [[ "$(status "$res")" == 200 ]] || fail "could not apply project settings: $(body "$res" | head -c 400)"
  have="$(body "$(api GET "/v9/projects/$project_id/domains?slug=$team")" | jq -r '.domains[].name')"
  add_domain() { # add_domain JSON NAME
    grep -qxF "$2" <<<"$have" && return 0
    local r
    r="$(api POST "/v10/projects/$project_id/domains?slug=$team" "$1")"
    [[ "$(status "$r")" == 200 ]] || fail "could not add $2: $(body "$r" | head -c 400)"
    echo "added domain $2"
  }
  add_domain "{\"name\":\"$apex\"}" "$apex"
  add_domain "{\"name\":\"www.$apex\",\"redirect\":\"$apex\",\"redirectStatusCode\":308}" "www.$apex"
fi

# --- production settings ------------------------------------------------------------------------
# from_env KEY: the value of KEY in this checkout's .env, quotes removed, or nothing.
from_env() {
  local line v
  [[ -f "$root/.env" ]] || return 0
  line="$(grep -E "^$1=" "$root/.env" | tail -n 1 || true)"
  v="${line#"$1"=}"
  v="${v%\"}" && v="${v#\"}"
  v="${v%\'}" && v="${v#\'}"
  printf '%s' "$v"
}
if [[ $check_only == 0 ]]; then
  res="$(api GET "/v9/projects/$project_id/env?slug=$team")"
  [[ "$(status "$res")" == 200 ]] || fail "could not list settings: $(body "$res" | head -c 300)"
  have_env="$(body "$res" | jq -r '.envs[] | select(.target | index("production")) | .key')"
  # set_env KEY: creates KEY for production from $VALUE, which never reaches a command line. $TYPE
  # is Vercel's kind of variable: "encrypted" unless set ("sensitive" can never be read back).
  set_env() {
    grep -qxF "$1" <<<"$have_env" && return 0
    if [[ -z "${VALUE:-}" ]]; then
      echo "note: $1 is not set in .env, so production runs without it"
      return 0
    fi
    (umask 077 && VALUE="$VALUE" jq -n --arg k "$1" --arg t "${TYPE:-encrypted}" \
      '{key: $k, value: env.VALUE, type: $t, target: ["production"]}' >"$work/env.json")
    local r
    r="$(as_api_file POST "/v10/projects/$project_id/env?slug=$team" "$work/env.json")"
    rm -f "$work/env.json"
    [[ "$(status "$r")" == 201 || "$(status "$r")" == 200 ]] ||
      fail "could not set $1: $(body "$r" | jq -r '.error.message // empty' | head -c 200)"
    echo "set $1 for production"
  }
  # orangecheck's keys go live only with a privacy notice that names orangecheck: /privacy shows the
  # newest version, so the notice and what it describes ship in the same deploy, never later.
  if [[ -n "$(from_env OC_CONNECT_KEY)$(from_env OC_PROJECT_KEY)" ]]; then
    notice="$(find "$root/agreements/privacy" -name 'v*.md' | sort -V | tail -n 1)"
    grep -q "orangecheck" "$notice" ||
      fail "orangecheck keys are in .env, but the newest privacy notice ($(basename "$notice")) does not name orangecheck"
  fi
  for key in DATABASE_URL OWNER_EMAILS ADMIN_EMAIL MAIL_FROM RESEND_API_KEY OVERLOOK_SITE OVERLOOK_KEY \
    OC_DOMAIN_VERIFY_TOKEN OC_PROJECT_KEY OC_SIGNING_SECRET OC_CONNECT_KEY OC_DOMAIN_VERIFIED; do
    VALUE="$(from_env "$key")" set_env "$key"
  done
  # The ledger's stamp key (site/server/oc/stamp.ts): Production only and Sensitive, so previews never
  # sign and nobody can read it back (agreed with orangecheck, 2026-12-04). It must sign as the
  # address the ledger lists as current, or it is not uploaded. A rotation replaces it by hand.
  stamp_key="$(from_env ASYLON_STAMP_KEY)"
  if [[ -n "$stamp_key" ]]; then
    ASYLON_STAMP_KEY="$stamp_key" node --input-type=module -e '
      import { stampSigner } from "'"$root"'/site/server/oc/stamp.ts";
      try {
        stampSigner({ ASYLON_STAMP_KEY: process.env.ASYLON_STAMP_KEY, VERCEL_ENV: "production" });
      } catch (e) {
        console.error(e.message);
        process.exit(1);
      }
    ' 2>"$work/stamp.err" || fail "ASYLON_STAMP_KEY in .env: $(tail -n 1 "$work/stamp.err")"
  fi
  VALUE="$stamp_key" TYPE=sensitive set_env ASYLON_STAMP_KEY
  unset stamp_key
  VALUE="https://$apex" set_env PUBLIC_ORIGIN
  VALUE="$(openssl rand -hex 32)" set_env CODE_SECRET
  VALUE="$(openssl rand -hex 24)" set_env CRON_SECRET
fi

# --- deploy -----------------------------------------------------------------------------------
if [[ $check_only == 0 ]]; then
  if [[ -n "$(git -C "$root" status --porcelain -- site research data agreements model scripts package.json pnpm-lock.yaml pnpm-workspace.yaml)" ]]; then
    echo "note: uncommitted changes are not deployed; HEAD ($sha) is"
  fi
  mkdir "$work/src"
  git -C "$root" archive --format=tar HEAD | tar -x -C "$work/src"
  mkdir "$work/src/.vercel"
  printf '{"projectId":"%s","orgId":"%s"}\n' "$project_id" "$org_id" >"$work/src/.vercel/project.json"

  as_vercel_cli
  echo "deploying $sha to $project (production) ..."
  deploying=1
  if ! "${as_vercel[@]}" deploy --prod --yes --global-config "$work/vercel" --cwd "$work/src" \
    --build-env "ASYLON_BUILD=$sha" --meta "commit=$sha" >"$work/deploy.log" 2>&1; then
    tail -n 40 "$work/deploy.log" >&2
    fail "vercel deploy"
  fi
  deployment="$(grep -oE 'https://[a-zA-Z0-9.-]+\.vercel\.app' "$work/deploy.log" | sed -n 1p || true)"
  echo "deployed: ${deployment:-unknown}"
fi

# The browser checks come from the same commit as the site they prove.
tools="$root/tools/site"
if [[ $check_only == 0 ]]; then
  ln -s "$root/node_modules" "$work/src/node_modules"
  tools="$work/src/tools/site"
fi

# --- prove it ---------------------------------------------------------------------------------
listing="$(as_production_domains "$project_id" "$team")" || fail "no domain listing"
mapfile -t domains <<<"$listing"
[[ -n "${domains[0]:-}" ]] || fail "the project has no production domain"

dns_todo=()
live=()
for domain in "${domains[@]}"; do
  if [[ "$domain" == *.vercel.app ]]; then
    live+=("$domain")
    continue
  fi
  cfg="$(body "$(api GET "/v6/domains/$domain/config?slug=$team")")"
  if [[ "$(jq -r '.misconfigured' <<<"$cfg")" == "false" ]]; then
    live+=("$domain")
  else
    dns_todo+=("$domain")
  fi
done
[[ -n "${live[0]:-}" ]] || fail "no production domain is reachable yet"

# The one domain whose pages are all shot: the first custom domain reachable, else the first.
shot_domain="${live[0]}"
for domain in "${live[@]}"; do
  if [[ "$domain" != *.vercel.app ]]; then
    shot_domain="$domain"
    break
  fi
done
shots="${TMPDIR:-/tmp}/asylon-site-$sha"
mkdir -p "$shots"
find "${TMPDIR:-/tmp}" -maxdepth 1 -type d -name 'asylon-site-*' ! -path "$shots" -mmin +1440 \
  -exec rm -rf {} + 2>/dev/null || true
checks=0

expect_asset() { # expect_asset URL CONTENT-TYPE-PREFIX
  local h
  h="$(curl -sS --max-time 30 -D - -o /dev/null "$1")"
  grep -qE '^HTTP/[0-9.]+ 200' <<<"$h" || fail "$1: $(head -n 1 <<<"$h")"
  grep -qi "^content-type: $2" <<<"$h" || fail "$1: content-type is not $2"
  echo "  ok  $1 (200, $2)"
  checks=$((checks + 1))
}

for domain in "${live[@]}"; do
  url="https://$domain"
  echo "checking $url"
  marker="<meta name=\"asylon-build\" content=\"$sha\"/>"
  for _ in $(seq 1 24); do
    curl -sS --max-time 30 -D "$work/page.headers" -o "$work/page.html" "$url/" || true
    grep -qF "$marker" "$work/page.html" 2>/dev/null && break
    sleep 5
  done
  grep -qE '^HTTP/[0-9.]+ 200' "$work/page.headers" || fail "$url/: $(head -n 1 "$work/page.headers")"
  grep -qF "$marker" "$work/page.html" ||
    fail "$url/ does not serve $sha (it has: $(grep -oE 'asylon-build" content="[^"]*"' "$work/page.html" || echo 'no marker'))"
  grep -qi '^x-content-type-options: nosniff' "$work/page.headers" || fail "$url/: no X-Content-Type-Options"
  grep -qi '^referrer-policy: strict-origin-when-cross-origin' "$work/page.headers" || fail "$url/: wrong Referrer-Policy"
  grep -qi '^x-frame-options: DENY' "$work/page.headers" || fail "$url/: no X-Frame-Options DENY"
  grep -qi "^content-security-policy: default-src 'self'" "$work/page.headers" || fail "$url/: no Content-Security-Policy"
  echo "  ok  $url/ (200, build $sha, nosniff, referrer-policy, frame DENY, CSP)"
  checks=$((checks + 1))

  # Overlook's visit counter (site/components/VisitCounter.tsx): on public pages, allowed to load
  # and to report, and never on sign-in or the portal.
  for directive in script-src connect-src; do
    grep -qiE "^content-security-policy:.*$directive [^;]*https://overlook\.technology" "$work/page.headers" ||
      fail "$url/: the CSP's $directive does not allow https://overlook.technology"
  done
  grep -qF 'https://overlook.technology/s.js' "$work/page.html" ||
    fail "$url/ has no visit counter: is OVERLOOK_SITE set in Vercel's production environment?"
  echo "  ok  $url/ carries Overlook's visit counter, and its CSP lets it load and report"
  checks=$((checks + 1))

  og="$(grep -oE '<meta property="og:image" content="[^"]+"' "$work/page.html" | sed -nE '1s/.*content="([^"]+)"/\1/p' | sed 's/&amp;/\&/g' || true)"
  [[ "$og" == "https://$apex/"* ]] || fail "og:image is not on https://$apex: ${og:-missing}"
  expect_asset "$url${og#"https://$apex"}" "image/png"
  css="$(grep -oE 'href="/_next/static/[^"]+\.css"' "$work/page.html" | sed -nE '1s/href="([^"]+)"/\1/p' || true)"
  [[ -n "$css" ]] || fail "no stylesheet linked from $url/"
  expect_asset "$url$css" "text/css"
  expect_asset "$url/icon.svg" "image/svg+xml"
  touch_icon="$(grep -oE '<link rel="apple-touch-icon" href="[^"]+"' "$work/page.html" | sed -nE '1s/.*href="([^"]+)"/\1/p' | sed 's/&amp;/\&/g' || true)"
  [[ -n "$touch_icon" ]] || fail "$url/ names no apple-touch-icon"
  expect_asset "$url$touch_icon" "image/png"
  expect_asset "$url/manifest.webmanifest" "application/manifest+json"
  expect_asset "$url/robots.txt" "text/plain"
  expect_asset "$url/sitemap.xml" "application/xml"

  code="$(curl -sS --max-time 30 -o /dev/null -w '%{http_code}' "$url/no-such-page")"
  [[ "$code" == 404 ]] || fail "$url/no-such-page returned $code, not 404"
  echo "  ok  $url/no-such-page (404)"
  checks=$((checks + 1))

  curl -sS --max-time 30 -D "$work/signin.headers" -o "$work/signin.html" "$url/signin" || true
  grep -qE '^HTTP/[0-9.]+ 200' "$work/signin.headers" || fail "$url/signin: $(head -n 1 "$work/signin.headers")"
  ! grep -qF 'https://overlook.technology/s.js' "$work/signin.html" || fail "$url/signin carries the visit counter"
  # orangecheck's sign-in window hands its token back to this page: `same-origin` would cut it off.
  grep -qi '^cross-origin-opener-policy: same-origin-allow-popups' "$work/signin.headers" ||
    fail "$url/signin: Cross-Origin-Opener-Policy is not same-origin-allow-popups"
  health="$(curl -sS --max-time 30 "$url/api/health" || true)"
  [[ "$(jq -r '.ok // false' <<<"$health" 2>/dev/null)" == "true" ]] || fail "$url/api/health: ${health:-no answer}"
  echo "  ok  $url/signin (200, no visit counter, opener policy allows the sign-in window) and $url/api/health (the database answers)"
  checks=$((checks + 1))

  # The ledger names the address its stamps are signed by (site/server/oc/stamp.ts): that page is
  # what ties the key to Asylon.
  signer="$(grep -oE 'address: "bc1[0-9a-z]+", from: "[0-9-]+", to: null' "$root/site/server/oc/stamp.ts" | grep -oE 'bc1[0-9a-z]+' || true)"
  [[ -n "$signer" ]] || fail "site/server/oc/stamp.ts lists no current ledger signer"
  curl -sS --max-time 30 -o "$work/ledger.html" "$url/ledger" || true
  grep -qF "$signer" "$work/ledger.html" || fail "$url/ledger does not name the ledger's signer $signer"
  echo "  ok  $url/ledger names the ledger's signing address $signer"
  checks=$((checks + 1))

  # An app signs a member in to the MCP server with OAuth (site/lib/oauth.ts): the members endpoint
  # answers a request without a token with where to sign in, and the metadata names this site.
  as_meta="$(curl -sS --max-time 30 "$url/.well-known/oauth-authorization-server" || true)"
  [[ "$(jq -r '.issuer // empty' <<<"$as_meta" 2>/dev/null)" == "https://$apex" ]] ||
    fail "$url/.well-known/oauth-authorization-server does not name https://$apex as its issuer"
  [[ "$(jq -r '.code_challenge_methods_supported | join(",")' <<<"$as_meta" 2>/dev/null)" == "S256" ]] ||
    fail "$url/.well-known/oauth-authorization-server does not require PKCE with S256"
  curl -sS --max-time 30 -D "$work/mcp.headers" -o /dev/null -X POST -H 'content-type: application/json' \
    -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' "$url/api/mcp/member" || true
  grep -qE '^HTTP/[0-9.]+ 401' "$work/mcp.headers" || fail "$url/api/mcp/member without a token: $(head -n 1 "$work/mcp.headers")"
  grep -qi "^www-authenticate: Bearer resource_metadata=\"https://$apex/.well-known/oauth-protected-resource/api/mcp/member\"" "$work/mcp.headers" ||
    fail "$url/api/mcp/member's 401 does not name its protected resource metadata"
  echo "  ok  $url/api/mcp/member (401 naming where to sign in) and its OAuth metadata (issuer https://$apex, PKCE S256)"
  checks=$((checks + 1))

  if [[ "$domain" != "$shot_domain" ]]; then
    echo "  ok  $url serves the same deployment as https://$shot_domain, whose every page is shot"
    continue
  fi
  name="${domain//./-}"
  # Its problems go straight to stderr as each is found, so a run cut short still shows them.
  if ! "${heavy[@]}" node "$tools/shots.ts" --url "$url" --out "$shots/$name" >"$work/shots.log"; then
    fail "the pages' shots on $url (tools/site/shots.ts; shots in $shots/$name)"
  fi
  echo "  ok  every page answers as it should, no sideways scroll at 390 px, axe clean; shots in $shots/$name"
  checks=$((checks + 1))
done

dns_ok() { [[ "$(body "$(api GET "/v6/domains/$1/config?slug=$team")" | jq -r .misconfigured)" == "false" ]]; }
if dns_ok "www.$apex"; then
  code="$(curl -sS --max-time 30 -o /dev/null -w '%{http_code} %{redirect_url}' "https://www.$apex/" || true)"
  [[ "$code" == "308 https://$apex/" ]] || fail "https://www.$apex/ answers '$code', not a 308 to https://$apex/"
  echo "  ok  https://www.$apex/ (308 to https://$apex/)"
  checks=$((checks + 1))
else
  dns_todo+=("www.$apex")
fi

echo "site ok: $sha is live at ${live[*]/#/https://} ($checks checks passed)"
for domain in "${dns_todo[@]}"; do
  cfg="$(body "$(api GET "/v6/domains/$domain/config?slug=$team")")"
  if [[ "$domain" == "$apex" ]]; then
    echo "waiting for DNS: $domain needs an A record for the bare domain (host @):"
    jq -r '.recommendedIPv4 // [] | map(select(.rank == 1)) | .[].value[] | "    A      @    \(.)"' <<<"$cfg"
  else
    echo "waiting for DNS: $domain needs a CNAME record (host www):"
    jq -r '.recommendedCNAME // [] | map(select(.rank == 1)) | .[].value | "    CNAME  www  \(.)"' <<<"$cfg"
  fi
done
