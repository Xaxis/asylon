"""Builds data/targets.csv: published, open-source likely nuclear targets, used only to keep a village
away from them (research/threats/nuclear-grid.md, section 11, says how and why).

    python3 scripts/targets/build.py [--cache DIR] [--out FILE]

Reads (each source key is in research/sources/threats-nuclear.json):

- scripts/targets/facilities.py: facilities outside the United States, with their roles from the
  FAS Nuclear Notebooks and Wikipedia, each placed by a Wikipedia article or an OpenStreetMap point.
- scripts/targets/us.py: United States facilities, each placed by a named OPEN-RISOP row.
- scripts/targets/wikipedia-coordinates.json (committed, so the points are pinned): the primary
  coordinate of each Wikipedia article facilities.py names, and the article's title after
  redirects (wikipedia2026facilities), from the MediaWiki API (https://en.wikipedia.org/w/api.php,
  prop=coordinates), fetched 2026-11-30. Only a title that is not in it yet is fetched, and added.
- data/raw/cache/targets/open-risop-1.00-target-database.csv: OPEN-RISOP 1.00, the open
  reconstruction of a US target set (teter2022openrisop), from
  https://github.com/davidteter/OPEN-RISOP ("TARGET DATABASES" folder). Gives the US points and the
  Minuteman III silos, from which the three missile field rows are derived.
- data/raw/cache/ne_10m_populated_places_simple.geojson: Natural Earth 10m populated places v5.1.2,
  public domain (naturalearth2022places), shared with scripts/geo-cities.ts. Gives the cities of
  1 million or more people (pop_max) within 2,000 km of a candidate region.
- data/regions.csv: the candidate regions, for that 2,000 km test.

Writes data/targets.csv (the columns are in data/SCHEMA.md), or --out FILE, and nothing else
(apart from filling a missing input as below).

The OPEN-RISOP and Natural Earth files are gitignored caches of versioned releases: each one
missing is fetched once from the address above, and nothing is fetched when all inputs are
present. --cache DIR reads and fetches all three downloaded inputs (the Wikipedia coordinates
too) in DIR instead, which with an empty DIR proves the fetches reproduce the pinned inputs. A
Wikipedia coordinate fetched later can differ from the pinned one if the article was edited since
2026-11-30: diff the output and recheck each moved point's country before keeping it.
"""

import argparse
import csv
import json
import math
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
from facilities import FACILITIES  # noqa: E402
from us import US  # noqa: E402

CACHE = ROOT / "data/raw/cache"
WIKI_FILE = "wikipedia-coordinates.json"
RISOP_FILE = "open-risop-1.00-target-database.csv"
PLACES_FILE = "ne_10m_populated_places_simple.geojson"
RISOP_URL = (
    "https://raw.githubusercontent.com/davidteter/OPEN-RISOP/main/"
    "TARGET%20DATABASES/OPEN-RISOP%201.00%20TARGET%20DATABASE.csv"
)
PLACES_URL = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/"
    "geojson/ne_10m_populated_places_simple.geojson"
)
WIKI_API = "https://en.wikipedia.org/w/api.php"
AGENT = {"User-Agent": "open-research-data-script/1.0 (python urllib)"}
OUT = ROOT / "data/targets.csv"

NUCLEAR_STATES = {"US", "RU", "CN", "GB", "FR", "IN", "PK", "KP", "IL"}
CITY_MIN_POP = 1e6
CITY_MAX_KM = 2000
CITY_MERGE_KM = 30
KIND_ORDER = [
    "icbm_field", "ssbn_base", "bomber_base", "weapons_storage", "c2", "missile_defense",
    "early_warning", "space", "industrial", "naval_base", "air_base", "port", "city",
]


def km(lat1, lon1, lat2, lon2):
    """Great-circle distance in km (haversine, mean Earth radius)."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    h = (math.sin((p2 - p1) / 2) ** 2
         + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2)
    return 2 * 6371.0 * math.asin(math.sqrt(h))


# Caches ------------------------------------------------------------------------------------------

def get(url: str) -> bytes:
    """The body at `url`. Network errors, 429 and 5xx are retried, 6 tries in all; any other
    status, or the last failure, stops the build with the URL and what went wrong."""
    failure = ""
    for attempt in range(6):
        if attempt:
            time.sleep(5 + 10 * (attempt - 1))
        try:
            req = urllib.request.Request(url, headers=AGENT)
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            failure = f"HTTP {e.code} {e.reason}"
            if e.code != 429 and e.code < 500:
                break
        except OSError as e:
            failure = f"{type(e).__name__}: {e}"
    raise RuntimeError(f"could not fetch {url}: {failure}")


def download(url, path):
    if not path.exists():
        print(f"fetching {url}")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(get(url))


def wikipedia_coordinates(titles):
    """Each title's primary coordinate as [lat, lon, title after redirects], 40 titles a request."""
    out = {}
    for i in range(0, len(titles), 40):
        chunk = titles[i:i + 40]
        q = urllib.parse.urlencode({
            "action": "query", "prop": "coordinates", "titles": "|".join(chunk), "redirects": 1,
            "format": "json", "colimit": "max", "coprimary": "all",
        })
        d = json.loads(get(f"{WIKI_API}?{q}"))["query"]
        norm = {n["from"]: n["to"] for n in d.get("normalized", [])}
        red = {n["from"]: n["to"] for n in d.get("redirects", [])}
        pages = {p["title"]: p for p in d["pages"].values()}
        for t in chunk:
            t3 = red.get(norm.get(t, t), norm.get(t, t))
            p = pages.get(t3)
            if p and "coordinates" in p:
                c = next((x for x in p["coordinates"] if "primary" in x), p["coordinates"][0])
                out[t] = [c["lat"], c["lon"], t3]
            else:
                out[t] = [None, None, t3 if p and "missing" not in p else "MISSING"]
        time.sleep(1)
    return out


def write_wiki(path, wiki):
    """One title a line, sorted. Dashes in titles are written as JSON escapes (text rules)."""
    lines = [f"  {json.dumps(t, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}"
             for t, v in sorted(wiki.items())]
    text = "{\n" + ",\n".join(lines) + "\n}\n"
    for dash in (chr(0x2013), chr(0x2014)):
        text = text.replace(dash, f"\\u{ord(dash):04x}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def load_inputs(cache=None):
    """The Wikipedia coordinates, OPEN-RISOP rows and Natural Earth places, fetching what is missing
    (all of it in `cache` when given)."""
    wiki_path = (cache or HERE) / WIKI_FILE
    risop_path = (cache or CACHE / "targets") / RISOP_FILE
    places_path = (cache or CACHE) / PLACES_FILE
    download(RISOP_URL, risop_path)
    download(PLACES_URL, places_path)
    titles = sorted({f[6] for f in FACILITIES if isinstance(f[6], str)})
    wiki = json.loads(wiki_path.read_text(encoding="utf-8")) if wiki_path.exists() else {}
    missing = [t for t in titles if t not in wiki]
    if missing:
        print(f"fetching {len(missing)} Wikipedia coordinates")
        wiki.update(wikipedia_coordinates(missing))
        write_wiki(wiki_path, wiki)
    with open(risop_path, encoding="utf-8-sig", newline="") as f:
        risop = list(csv.DictReader(f))
    places = json.loads(places_path.read_text(encoding="utf-8"))["features"]
    return wiki, risop, places


# Rows --------------------------------------------------------------------------------------------

rows = []


def add(id, name, country, lat, lon, kind, tier, radius, note, sources):
    rows.append(dict(
        id=id, name=name, country=country, lat=round(lat, 2), lon=round(lon, 2), kind=kind,
        tier=tier, radius_km=radius, note=note, sources=" ".join(dict.fromkeys(sources.split())),
    ))


def dashless(s):
    """Wikipedia titles may hold an en or em dash; the repository's text rules allow neither."""
    return s.replace("\u2013", "-").replace("\u2014", "-")


def facilities(wiki):
    for id, name, cc, kind, tier, radius, where, note, sources in FACILITIES:
        if isinstance(where, tuple):
            lat, lon = where
        else:
            lat, lon, title = wiki[where]
            assert lat is not None, f"{id}: Wikipedia {where!r} has no coordinate"
            note = f'{note}. Coordinates: Wikipedia "{dashless(title)}"'
        add(id, name, cc, lat, lon, kind, tier, radius, note, sources)


def united_states(risop):
    by_name = defaultdict(list)
    for r in risop:
        by_name[r["NAME"]].append(r)
    for id, name, kind, tier, risop_name, note, extra in US:
        hits = by_name[risop_name]
        assert hits, f"{id}: no OPEN-RISOP row named {risop_name!r}"
        r = hits[0]
        add(id, name, "US", float(r["LATITUDE"]), float(r["LONGITUDE"]), kind, tier, 0,
            f"{note}. Coordinates: OPEN-RISOP", f"teter2022openrisop {extra}")


def missile_fields(risop):
    """Each Minuteman III field as one row: the centroid of its silos, with a radius that covers
    95% of them."""
    fields = {
        "MALMSTROM": ("us-malmstrom-field", "Malmstrom AFB Minuteman III field (341st Missile Wing)", "Montana"),
        "MINOT": ("us-minot-field", "Minot AFB Minuteman III field (91st Missile Wing)", "North Dakota"),
        "WARREN": ("us-warren-field", "F. E. Warren AFB Minuteman III field (90th Missile Wing)", "Wyoming, Colorado and Nebraska"),
    }
    for key, (id, name, where) in fields.items():
        silos = [r for r in risop if r["SUBCLASS"] == "ICBM SILOS" and key in r["NAME"]]
        lccs = [r for r in risop if r["SUBCLASS"] == "ICBM LCCS" and key in r["NAME"]]
        lat = sum(float(r["LATITUDE"]) for r in silos) / len(silos)
        lon = sum(float(r["LONGITUDE"]) for r in silos) / len(silos)
        d = sorted(km(lat, lon, float(r["LATITUDE"]), float(r["LONGITUDE"])) for r in silos)
        radius = d[int(0.95 * (len(d) - 1))]
        add(id, name, "US", lat, lon, "icbm_field", 1, int(round(radius, -1)),
            f"{len(silos)} silos and {len(lccs)} launch control centres in {where}; centroid of silo "
            f"coordinates, radius covers 95% of silos (farthest {d[-1]:.0f} km). Silos are the "
            "classic ground-burst targets that drive most US fallout",
            "teter2022openrisop kristensen2026us")


def cities(places):
    """Cities of 1 million or more within 2,000 km of a candidate region, merging any within 30 km
    of a larger city or of a command row (or the Vladivostok and Dalian rows), which stand in for
    them."""
    with open(ROOT / "data/regions.csv", encoding="utf-8", newline="") as f:
        regions = [(float(r["lat"]), float(r["lon"])) for r in csv.DictReader(f)]
    near = []
    for x in places:
        p = x["properties"]
        if (p.get("pop_max") or 0) < CITY_MIN_POP:
            continue
        lat, lon = p["latitude"], p["longitude"]
        if min(km(lat, lon, a, b) for a, b in regions) <= CITY_MAX_KM:
            near.append(dict(name=p["nameascii"] or p["name"], iso=p["iso_a2"], lat=lat, lon=lon,
                             pop=p["pop_max"], cap=p["adm0cap"]))
    # Largest first; ties keep country order, then the file's.
    near.sort(key=lambda c: (c["iso"], -c["pop"]))
    near.sort(key=lambda c: -c["pop"])
    covered = [(r["lat"], r["lon"]) for r in rows
               if r["kind"] == "c2" or r["id"] in ("ru-vladivostok", "cn-dalian")]
    kept = []
    for c in near:
        if any(km(c["lat"], c["lon"], k["lat"], k["lon"]) < CITY_MERGE_KM for k in kept):
            continue
        if any(km(c["lat"], c["lon"], a, b) < CITY_MERGE_KM for a, b in covered):
            continue
        kept.append(c)
    used = {r["id"] for r in rows}
    for c in kept:
        id = f"{c['iso'].lower()}-{re.sub(r'[^a-z0-9]+', '-', c['name'].lower()).strip('-')}-city"
        assert id not in used, f"duplicate id {id}"
        used.add(id)
        tier = 2 if c["iso"] in NUCLEAR_STATES else 3
        why = ("city in a nuclear-armed state, a plausible countervalue or collateral target in a "
               "broad exchange" if tier == 2 else
               "plausible only in the broadest exchanges or as collateral to nearby military targets")
        cap = "national capital; " if c["cap"] == 1 else ""
        add(id, f"{c['name']} (city)", c["iso"], c["lat"], c["lon"], "city", tier, 0,
            f"{cap}metro population about {c['pop'] / 1e6:.1f} million (Natural Earth pop_max); {why}",
            "naturalearth2022places")


def write(out):
    ids = [r["id"] for r in rows]
    assert len(ids) == len(set(ids)), "duplicate ids"
    order = {k: i for i, k in enumerate(KIND_ORDER)}
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["id", "name", "country", "lat", "lon", "kind", "tier", "radius_km", "note", "sources"])
        for r in sorted(rows, key=lambda r: (r["tier"], order[r["kind"]], r["country"], r["id"])):
            w.writerow([r["id"], r["name"], r["country"], f"{r['lat']:.2f}", f"{r['lon']:.2f}",
                        r["kind"], r["tier"], r["radius_km"], r["note"], r["sources"]])


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Build data/targets.csv from the pinned and cached inputs.")
    ap.add_argument("--cache", type=Path, help="read and fetch the downloaded inputs in this folder")
    ap.add_argument("--out", type=Path, default=OUT, help="where to write (default data/targets.csv)")
    args = ap.parse_args()
    wiki, risop, places = load_inputs(args.cache.resolve() if args.cache else None)
    facilities(wiki)
    united_states(risop)
    missile_fields(risop)
    cities(places)
    write(args.out)
    tiers = Counter(r["tier"] for r in rows)
    print(f"wrote {args.out}: {len(rows)} rows, tier 1 {tiers[1]}, tier 2 {tiers[2]}, "
          f"tier 3 {tiers[3]}, {sum(r['kind'] == 'city' for r in rows)} cities")
