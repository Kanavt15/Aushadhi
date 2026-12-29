"""Where the 30 plants come from and how they grow, from Kew's World Checklist of Vascular Plants (CC BY 3.0).

Download wcvp.zip from https://sftp.kew.org/pub/data-repositories/WCVP/, then: uv run python -m app.ingest.kew path/to/wcvp.zip
Kew shortens many words ("Trop. & Subtrop. Asia") and has its own terms for forms of growth. Both are written out here.
"""
import io
import json
import re
import sys
import zipfile
from pathlib import Path

PLANTS = Path(__file__).parents[3] / "web" / "src" / "plants"
AREAS = {
    "Subtrop.": "subtropical", "Trop.": "tropical", "Temp.": "temperate", "NE.": "north-eastern", "NW.": "north-western", "SW.": "south-western", "SC.": "south-central",
    "N.": "northern", "S.": "southern", "E.": "eastern", "W.": "western", "C.": "central", "Pen.": "Peninsula", "Mts.": "Mountains", "Medit.": "Mediterranean",
    "Jawa": "Java", "Tropics": "tropics", "Subtropics": "subtropics", "Subcontinent": "subcontinent", "&": "and", "as a cultigen": "known only as a cultivated plant,",
}
FORMS = {
    "perennial or rhizomatous geophyte": "perennial that rests as a rhizome under the ground", "rhizomatous geophyte": "perennial that rests as a rhizome under the ground",
    "rhizomatous hydrogeophyte": "water plant that rests as a rhizome in the mud", "succulent perennial": "perennial with thick, juicy leaves",
    "liana": "woody climber", "subshrub": "small shrub",
}


def written_out(text: str, words: dict[str, str]) -> str:
    text = re.sub("|".join(rf"(?<!\w){re.escape(w)}(?!\w)" for w in words), lambda m: words[m[0]], text)
    return text[0].upper() + text[1:]


def facts(row: dict[str, str]) -> dict[str, str]:
    return {
        "family": row["family"], "growth": written_out(row["lifeform_description"], FORMS), "climate": row["climate_description"].capitalize(),
        "native": written_out(row["geographic_area"], AREAS),
    }


def read(archive: Path, wanted: dict[str, str]) -> dict[str, dict[str, str]]:
    """The facts of the plants with these ids. The file has no quotation marks around values, so a split at each bar is enough, and quick."""
    found = {}
    with zipfile.ZipFile(archive) as files, files.open("wcvp_names.csv") as raw:
        lines = io.TextIOWrapper(raw, encoding="utf-8")
        columns = next(lines).rstrip("\n").split("|")
        at = columns.index("powo_id")
        for line in lines:
            values = line.rstrip("\n").split("|")
            if plant := wanted.get(values[at]):
                row = dict(zip(columns, values, strict=True))
                assert row["taxon_status"] == "Accepted", f"{row['taxon_name']} is no longer the accepted name"
                found[plant] = facts(row)
    return found


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    ids = {}
    for file in PLANTS.glob("*.ts"):
        text = file.read_text(encoding="utf-8")
        if powo := re.search(r"powoId: '([^']+)'", text):
            ids[powo[1]] = re.search(r"\bid: '([^']+)'", text)[1]
    found = read(Path(sys.argv[1]), ids)
    if missing := set(ids.values()) - set(found):
        raise SystemExit(f"Not in the checklist: {missing}")
    (PLANTS / "kew.json").write_text(json.dumps(dict(sorted(found.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    for plant, f in sorted(found.items()):
        print(f"{plant:13}", *f.values(), sep=" | ")
