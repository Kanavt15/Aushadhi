"""Makes the real photos on the plant pages: python ../leaf/pictures.py, in api/

They are a few of the openly licensed photos in photos.csv, chosen by looking at them. Each is cropped to 4:3 and made smaller,
which the pages say, with the photographer, the licence and a link.
"""
import csv
import io
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx
from PIL import Image, ImageOps

HERE = Path(__file__).parent
FILES = HERE.parent / "web" / "public" / "real"
LIST = HERE.parent / "web" / "src" / "plants" / "real.json"
SIZE = (640, 480)
# The id of the photo at iNaturalist, and what it shows
CHOSEN = json.loads((HERE / "pictures.json").read_text(encoding="utf-8"))


def make(http: httpx.Client, plant: str, n: int, row: dict, shows: str) -> dict:
    path = FILES / f"{plant}-{n}.webp"
    if not path.exists():
        reply = http.get(row["file"].replace("/medium.", "/large.")).raise_for_status()
        photo = ImageOps.exif_transpose(Image.open(io.BytesIO(reply.content))).convert("RGB")
        ImageOps.fit(photo, SIZE, Image.Resampling.LANCZOS).save(path, quality=72, method=6)
    # Someone who gives up all rights (CC0) is often not named.
    by = "" if row["attribution"] == "no rights reserved" else row["attribution"].removeprefix("(c) ").split(", some rights")[0].split(", no rights")[0]
    return {"shows": shows, "by": by, "licence": row["licence"], "link": row["link"]}


if __name__ == "__main__":
    FILES.mkdir(parents=True, exist_ok=True)
    with (HERE / "photos.csv").open(encoding="utf-8", newline="") as file:
        rows = {r["photo"]: r for r in csv.DictReader(file)}
    jobs = [(plant, n, rows[photo], shows) for plant, photos in CHOSEN.items() for n, (photo, shows) in enumerate(photos, 1)]
    with httpx.Client(timeout=40) as http, ThreadPoolExecutor(6) as workers:
        made = list(workers.map(lambda job: make(http, *job), jobs))
    out: dict[str, list[dict]] = {}
    for (plant, *_), photo in zip(jobs, made):
        out.setdefault(plant, []).append(photo)
    LIST.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(f"{len(jobs)} photos of {len(out)} plants, {sum(p.stat().st_size for p in FILES.iterdir()) // 1024} KB")
