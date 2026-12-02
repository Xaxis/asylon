# CLAUDE.md: Asylon

Asylon (asylon.space): an open research program, and the site that presents it, for a
self-sustaining village of 10 to 100 people built to be as safe as practical from the realistic end
games of advanced AI, from pandemics, and from large-scale destruction. Bitcoin and sovereign,
decentralized infrastructure are part of its ethos. The site has a public half (the research, the
location, the plan) and a members portal (email one-time-code sign-in, the pathway to join,
financial commitments and agreements recorded with Bitcoin-based mechanisms). The owner's request is
`00-BRIEF.md`. Read it first.

## Rules that shape every change

- **Nothing invented.** Every number is a sourced input in `data/` or is derived in `model/`
  (TypeScript, shared by `scripts/` and the site's calculators). Never type a model number into
  prose or a page by hand; read it from the model's output.
- **Every claim cites a source** in `research/sources/*.json` by key, `[@key]`. A source nobody
  opened is not cited. Date every time-sensitive fact.
- **Honest limits.** For every threat, say what a village can defend, can only soften, and cannot
  touch. Never oversell safety. Lawful and defensive only: no weapons specifications or offensive
  content.
- **Humane, calm, hopeful.** A village, not a bunker. No fearmongering, no hype.
- **No em dashes or en dashes** as punctuation anywhere: research, data notes, code, comments,
  commit messages. `pnpm check:text` fails on one.
- **The data contract is `data/SCHEMA.md`.** Research tracks write only their own files; scripts
  merge them.

## Layout

- `research/`: the write-ups. `research/sources/<track>.json`: the bibliography, one file per track.
- `data/`: datasets the site reads. `data/raw/` holds fetched public datasets (each fetch script
  names its source); `data/derived/` holds what scripts compute.
- `model/`: the calculations as a TypeScript package (`@asylon/model`): site scoring, capacity,
  costs. Pure functions, no I/O.
- `scripts/`: runners that fetch, compute and write `data/derived/` (`node scripts/<name>.ts`).
- `site/`: the Next.js app (public pages prerendered; `/members` and `/api` dynamic).
- `tools/`: deploy and live-proof scripts.

## Commands

```sh
pnpm install
pnpm data          # fetch (cached) and compute everything in data/derived/
pnpm check         # text rules, data validation, types, lint, tests
pnpm dev           # the site on http://localhost:4610
heavy pnpm build   # production build
tools/site/deploy.sh         # deploy HEAD to Vercel and prove it live (its browser step runs under heavy)
```

## Working here

- This repo is **public** and deploys through Vercel (team xaxis-projects), whose seat check reads
  the commit author. Commit as the owner, `Xaxis` with the personal address the global
  instructions give. The local hooks refuse any other author and block private project names,
  local paths and personal addresses in staged text.
- Private notes go in `.claude/handoffs/*.private.md` (gitignored). Never publish where the
  founder lives.
- Secrets live in `.env` (gitignored) and in the Vercel project, never in the repo.
- `DATABASE_URL` is production through a transaction pooler: never run a session-level `SET` on
  it (it stays on a shared connection and breaks the live site). Read-only probes use
  `begin read only ... commit`. See the verify skill; `site/test/pooler.test.ts` fails on one in code.
