"""Collects openly licensed outdoor photos of the 30 plants, and of other plants: python ../leaf/fetch.py

Photos come from iNaturalist through its official API, only those under CC0 or CC BY. The files go to api/.cache/leaf/photos, which is
not in git. photos.csv, which is, lists every photo with its photographer, licence and link.
"""
import csv
import json
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx

HERE = Path(__file__).parent
PHOTOS = HERE.parent / "api" / ".cache" / "leaf" / "photos"
API = "https://api.inaturalist.org/v1/observations"
PER_PLANT, PER_PHOTOGRAPHER = 160, 4
OTHERS = 1600
ENOUGH = 80  # below this, photos that nobody else has confirmed are used too
# Where our name is not the one that iNaturalist uses
NAMES = {"hibiscus": "Hibiscus × rosa-sinensis"}


def observations(http: httpx.Client, **query) -> list[dict]:
    time.sleep(1)  # the API asks for no more than about one request a second
    reply = http.get(API, params={"photo_license": "cc0,cc-by", "photos": "true", "per_page": 200, **query})
    return reply.raise_for_status().json()["results"]


def row(label: str, o: dict) -> dict | None:
    photo = next((p for p in o["photos"] if p["license_code"] in ("cc0", "cc-by")), None)
    if not photo or not o.get("taxon"):
        return None
    return {
        "photo": photo["id"], "label": label, "species": o["taxon"]["name"], "photographer": o["user"]["id"], "licence": photo["license_code"].upper().replace("-", " "),
        "attribution": photo["attribution"], "link": f"https://www.inaturalist.org/observations/{o['id']}", "file": photo["url"].replace("/square.", "/medium."),
    }


def limited(rows: list[dict], most: int) -> list[dict]:
    """At most a few photos from one photographer, so that one garden does not stand for a species."""
    seen: dict[int, int] = {}
    out = []
    for r in rows:
        seen[r["photographer"]] = seen.get(r["photographer"], 0) + 1
        if seen[r["photographer"]] <= PER_PHOTOGRAPHER:
            out.append(r)
    return out[:most]


def taxon(http: httpx.Client, names: list[str]) -> tuple[int, str]:
    """The id of exactly this species. A search by name alone also returns its relatives."""
    for name in names:
        time.sleep(1)
        found = http.get("https://api.inaturalist.org/v1/taxa", params={"q": name, "rank": "species,hybrid", "per_page": 30}).raise_for_status().json()["results"]
        for t in found:
            if t["name"].replace("× ", "") == name.replace("× ", ""):
                return t["id"], t["name"]
    raise SystemExit(f"iNaturalist does not know {names}")


def garden_plants(http: httpx.Client, wanted: set[str]) -> list[dict]:
    plants, out = json.loads((HERE.parent / "data" / "plants.json").read_text(encoding="utf-8")), []
    for id, names in plants.items():
        if id not in wanted:
            continue
        taxon_id, name = taxon(http, [NAMES.get(id, names["botanical"][0]), *names["botanical"]])
        found: dict[int, dict] = {}
        # Garden plants never reach research grade. Where that is not enough, take those whose names people agree on, then any.
        for query in ({"quality_grade": "research"}, {"identifications": "most_agree"}, {}):
            for page in (1, 2, 3):
                if len(limited(list(found.values()), PER_PLANT)) >= (PER_PLANT if query else ENOUGH):
                    break
                got = observations(http, taxon_id=taxon_id, page=page, **query)
                found |= {r["photo"]: r for o in got if (r := row(id, o))}
                if len(got) < 200:
                    break
        chosen = limited(list(found.values()), PER_PLANT)
        out += chosen
        print(f"{id:14} {name:28} {len(chosen)}", flush=True)
    return out


def other_plants(http: httpx.Client) -> list[dict]:
    """Flowering plants seen in India that are not in the garden. Month by month, because the newest photos come from few people."""
    ours = {n for names in json.loads((HERE.parent / "data" / "plants.json").read_text(encoding="utf-8")).values() for n in names["botanical"]} | set(NAMES.values())
    found: dict[int, dict] = {}
    for month in range(1, 13):
        for page in (1, 2, 3):
            for o in observations(http, taxon_id=47125, place_id=6681, quality_grade="research", month=month, page=page):
                if (r := row("other", o)) and not any(r["species"].startswith(n) for n in ours):
                    found[r["photo"]] = r
    chosen = limited(list(found.values()), OTHERS)
    print(f"other {len(chosen)} photos of {len({r['species'] for r in chosen})} species by {len({r['photographer'] for r in chosen})} people", flush=True)
    return chosen


def download(http: httpx.Client, r: dict) -> bool:
    path = PHOTOS / f"{r['photo']}.jpg"
    for _ in range(3):
        if path.exists():
            return True
        try:
            reply = http.get(r["file"])
            if reply.status_code == 200 and reply.headers["content-type"].startswith("image/"):
                path.write_bytes(reply.content)
        except httpx.HTTPError:
            time.sleep(1)
    return path.exists()


if __name__ == "__main__":
    PHOTOS.mkdir(parents=True, exist_ok=True)
    listed = HERE / "photos.csv"
    rows = []
    if listed.exists():
        with listed.open(encoding="utf-8", newline="") as file:
            rows = list(csv.DictReader(file))
    have = {r["label"] for r in rows}  # a plant that is already listed is not looked up again
    with httpx.Client(timeout=40) as http:
        rows += garden_plants(http, set(json.loads((HERE.parent / "data" / "plants.json").read_text(encoding="utf-8"))) - have)
        rows += [] if "other" in have else other_plants(http)
        with ThreadPoolExecutor(12) as workers:
            got = list(workers.map(lambda r: download(http, r), rows))
    rows = [r for r, ok in zip(rows, got) if ok]
    with listed.open("w", encoding="utf-8", newline="") as file:
        out = csv.DictWriter(file, fieldnames=list(rows[0]), lineterminator="\n")
        out.writeheader()
        out.writerows(rows)
    print(f"{len(rows)} photos, {sum(not ok for ok in got)} could not be fetched")
