# Asylon

An open research program, and the site that presents it, for a self-sustaining village of 10 to 100
people built to be as safe as practical from the realistic end games of advanced AI, from
pandemics and from large-scale destruction. A village, not a bunker.

Site: [asylon.space](https://asylon.space). The plan on one page, the summary the brief asks for
(where, why, the top three risks and what to decide next, kept current from the data):
[asylon.space/summary](https://asylon.space/summary).

## What is here

| Folder | What it holds |
|---|---|
| `research/` | The write-ups: threats, sites, the village, law and money, precedents, the red team. Every claim cites a source by key. |
| `research/sources/` | The bibliography, one file per research track. |
| `data/` | The datasets the site reads: threats, candidate regions, model inputs, contracts, the roadmap. `data/SCHEMA.md` is the contract. |
| `data/derived/` | What the scripts compute from public datasets and the research: climate, hazards, scores, the plan. |
| `model/` | The calculations as a TypeScript package: site scoring, threat weights, capacity and cost, the ledger's Merkle proofs. Pure functions, no I/O. |
| `scripts/` | Runners that fetch public data, compute `data/derived/`, and check the data and text. |
| `agreements/` | The charter and the other documents members sign, each identified by its SHA-256. |
| `site/` | The Next.js site: public pages, and the members portal. |
| `tools/` | Deploy and proof scripts. |

## Rules the work follows

- **Nothing invented.** Every number is a sourced input in `data/` or is derived in `model/`.
- **Every claim cites a source,** and a source nobody opened is not cited.
- **Honest limits.** For every threat: what a village can defend, what it can only soften, and
  what it cannot touch.
- **Lawful and defensive only.**

## Run it

Node 24 and pnpm.

```sh
pnpm install
pnpm data      # fetch public datasets (cached) and compute data/derived/
pnpm check     # text rules, data validation, types, lint, tests
pnpm dev       # the site on http://localhost:4610
```

The members portal needs a Postgres database and the settings named in `site/server/env.ts`; the
public pages need neither.

## Check a ledger receipt yourself

Members can download a receipt for anything they signed or pledged. It proves, without trusting
Asylon, that the record is in a batch whose root is timestamped in Bitcoin:

```sh
node scripts/verify-receipt.ts receipt.json
```

## Licence

Code under MIT; research, data and agreements under CC BY 4.0. See `LICENSE`.
