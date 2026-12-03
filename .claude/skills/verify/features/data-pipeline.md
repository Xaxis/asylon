# Data pipeline

The scripts that fetch public datasets (cached) and compute everything in `data/derived/`, which the site reads.

<!-- covers: cli:pnpm data, cli:build-plan, cli:geo-population, cli:nuclear-targets -->

## Sub-features

- build-data: runs the geo scripts if their output is missing (cities, relief, hazards, climate, population), scores every region, ranks it under each variant, picks the sites and writes `data/derived/sites.json`.
- build-plan: the capacity plans for the chosen region (10, 30, 100 people; both diets) and climates for every region, to `data/derived/plan.json` and `costs.csv`.
- geo-population: people within 50, 100 and 200 km from GHS-POP 1 km tiles (60 MB cache in `data/raw/cache/ghs-pop/`); `--at LAT,LON` prints any point.
- nuclear-targets: `data/targets.csv` from FAS, Wikipedia coordinates and OPEN-RISOP.

- geo-parcel: `scripts/geo-parcel.ts` writes `data/derived/parcel-facts.json`, per region with its own sources. The Ozarks: monthly creek flow at its USGS gauges (NWIS statistics service) and the share of prime farmland in its counties (NRCS Soil Data Access). The Lavalleja hills: CONEAT productivity of every rural padrón in the catastral sections under the search places and in the department (MGAP map service, cached as `data/raw/cache/coneat/`), and the nearest open flow gauge to each search place (Dinagua's station catalogue, `data/raw/cache/dinagua/`). `pnpm data` runs it only when the file is missing; run `node scripts/geo-parcel.ts` after changing it.
- geo-parcel-candidates: `scripts/geo-parcel-candidates.ts` measures each farm in `data/parcel-candidates.json` and writes `data/derived/parcel-candidates.json`: the padrón the listing states, or the one rural padrón in Lavalleja or Maldonado with the listing's area to the square metre lying within the place's radius plus 5 km, else the place the listing names; IDE Uruguay's 2.5 m terrain inside a padrón (shared reader in `scripts/lib/dem.ts`) or Copernicus GLO-30 over the radius (whole tiles cached as `data/raw/cache/cop30-tile-<tile>.tif`); IDE Uruguay's hydrography and MTOP's road network (`data/raw/cache/ideuy/`, `mtop/`), OpenStreetMap services and paved roads by Overpass (`osm/`, tried on two servers), CONEAT (`scripts/lib/coneat.ts`) and Dinagua's gauges and wells (`scripts/lib/dinagua.ts`, shared with geo-parcel). `pnpm data` runs it only when the file is missing; rerun it after changing the candidates (`check:data` fails until the farms match). Then `scripts/build-parcel-checks.ts`, after build-plan on every `pnpm data`, writes `data/derived/parcel-checks.json`: each farm against `parcelSpec()` at `plan_people` and 100 on both diets, and its price a hectare against the plan's.
- geo-terrain: `scripts/geo-terrain.ts` (after geo-parcel) builds the ground for every chosen region and every region in the top five under any variant of either ranking rule: a 2.4 km square from USGS 3DEP in the US (the Ozarks round the Bryant Creek gauge, cached as `data/raw/cache/3dep-bryant-256.tif`; others as `3dep-<id>-256.tif`), from Uruguay's national 2.5 m terrain model in Uruguay (Lavalleja round Solís de Mataojo; whole sheets cached as `data/raw/cache/ideuy-<sheet>.tif`, the sheet index as `ideuy-mdt-sheets.json`, the grid as `ideuy-<id>-256.f32`; the server is slow and resets range reads, so the sheets are downloaded whole), from the 1 m West Coast LiDAR survey for `nz-west-coast` (LINZ's public bucket; the tile index from its 843 STAC items cached as `data/raw/cache/linz-west-coast_2020-2022-tiles.json`, cloud-optimised tiles read by window, the grid as `linz-<id>-256.f32`; other surveys are added in `LINZ_SURVEYS`) and from Copernicus GLO-30 tiles elsewhere (read by window, cached as `data/raw/cache/cop30-<id>-256.f32`), traces the creek by flow accumulation, finds the flattest bench above it on open land (at most 10% water or built-up in WorldCover, so no village is drawn on a town or in the sea), and writes `site/public/terrain/<id>.{bin,json}` and `index.json` for the 3D scenes and page heads. It also writes `<id>.land.bin` (69,371 bytes): each cell's ESA WorldCover 2021 class (the majority of the 10 m pixels in it, read by window from the public COG tiles, cached as `data/raw/cache/worldcover-<name>-256.u8`), then an 18 km ring around the square, 121 cells of 150 m, with heights from 3DEP in the US and Copernicus GLO-30 elsewhere (cached as `3dep-<name>-ring-121.tif` or `cop30-<name>-ring-121.f32`) and its own WorldCover classes (`worldcover-<name>-ring-121.u8`); the `.json` gains `land` (WorldCover's notice and each class's share) and `ring`. The `.bin` stays byte for byte what it was: `sha256sum site/public/terrain/*.bin` before and after a rebuild match. Where the ring overlaps the square the two agree within about a metre (median) in every region. `--only id,id` builds some. `pnpm data` runs both when their output is missing (`--refresh` reruns them). `check:data` fails when a candidate lacks terrain, or a Copernicus, IDE Uruguay or LINZ square lacks the credit its licence asks for, or a square lacks its land cover, its ring, WorldCover's notice, a `.land.bin` of the right size, or the Copernicus notice on a ring read from GLO-30 (to prove it: blank `land.attribution` in one region's `.json`, see `1 problems`, restore it). To prove a change to the shared projected sampler leaves Uruguay alone: move `data/raw/cache/ideuy-uy-sierras-256.f32` aside, run `node scripts/geo-terrain.ts --only uy-sierras`, and `cmp` the new grid with the old (identical) and `git status site/public/terrain` (clean).

## How to reach it

- `pnpm data` (build-data, build-plan, build-parcel-checks, build-skills); `node scripts/build-data.ts --offline` (no fetching); `--refresh` refetches.
- `node scripts/geo-population.ts --at 37.2090,-93.2923`
- `python3 scripts/targets/build.py`

## How to check it

Static: `node scripts/check-data.ts` validates every data file against `data/SCHEMA.md` and every citation key, and fails a roadmap phase that `forms` an entity with fewer households than its `min_members` in `data/entities.json` (to prove it: put `uy-coop-vivienda-usuarios` in Phase 2's `forms`, see `forms uy-coop-vivienda-usuarios with 5 households, below its legal minimum of 10`, restore it); `pnpm check:text`.

Runtime:

```sh
node scripts/build-data.ts --offline | grep chosen
node scripts/build-plan.ts | tail -1
node scripts/geo-population.ts --at 37.2090,-93.2923
node scripts/check-data.ts | tail -1
git status --short data/derived
```

Proves it when: build-data prints the chosen region and backups; build-plan reports 6 plans and 78 cost rows; the Springfield point prints about 535,000 within 50 km; check-data ends `0 problems`; `data/derived` is unchanged unless an input changed.

## Gotchas

- `data/raw/cache/` is gitignored; a fresh clone fetches on first run (GHS tiles from the JRC server, Natural Earth, NOAA, USGS). `--offline` fails if the cache is empty.
- Research tracks write only their own files in `data/sites/`, `data/threats/`, `data/inputs/`; scripts merge them. Edit JSON as text, not by re-dumping it, or the diff reformats the whole file.
- A change in ranking can change the chosen sites; then `data/site-choice.json` must be rewritten (see location.md).
