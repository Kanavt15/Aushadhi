"""Writes the passages of each plant to a file that the web app can search by itself: uv run python -m app.ingest.publish

The live site has no server of its own, so its Ask searches these files on the visitor's device. Only sources that are CC BY or in the
public domain are in the database, so their text may be published again, with its source and licence beside it.
"""
import json

from .. import config, db, plants

OUT = config.DATA.parent / "web" / "public" / "passages"


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with db.connect() as connection:
        for plant in plants.NAMES:
            rows = connection.execute(
                """SELECT c.id, c.section, c.content, c.evidence_type, s.id AS source, s.title, s.url, s.licence, s.year, s.citation
                   FROM chunks c JOIN sources s ON s.id = c.source_id WHERE %s = ANY(c.plant_ids) ORDER BY c.id""", [plant]).fetchall()
            sources = {r["source"]: {k: r[k] for k in ("title", "url", "licence", "year", "citation")} for r in rows}
            passages = [[r["id"], r["section"], r["content"], r["evidence_type"]] for r in rows]
            text = json.dumps({"sources": sources, "passages": passages}, ensure_ascii=False, separators=(",", ":"))
            (OUT / f"{plant}.json").write_text(text + "\n", encoding="utf-8", newline="\n")
            print(f"{plant:14} {len(sources):3} sources {len(passages):4} passages {len(text) // 1000:5} KB")


if __name__ == "__main__":
    main()
