"""Fetches, checks, labels, splits, embeds and stores every source: python -m app.ingest

Safe to run again: ids depend only on the source and position, unchanged text is not embedded twice, and what is no
longer in the selection is removed.
"""
import csv
import hashlib
import json
import xml.etree.ElementTree as ET
from collections import Counter
from dataclasses import dataclass, field
from datetime import date

from pgvector.psycopg import register_vector

from .. import config, db, plants
from ..providers import embed
from . import evidence, livertox, pmc
from .split import split


@dataclass
class Source:
    id: str
    title: str
    url: str
    licence: str
    year: int | None
    citation: str
    evidence_type: str
    root: ET.Element | None  # the text; downloaded only for chosen articles
    plant_ids: list[str] = field(default_factory=list)


def from_livertox() -> list[Source]:
    out = []
    for record, content in livertox.download().items():
        root = ET.fromstring(content)
        years = [int(y.text) for y in root.findall(".//book-part-meta//year") if y.text]
        title = root.findtext(".//book-part-meta/title-group/title") or record
        out.append(Source(
            id=f"livertox-{record}", title=f"LiverTox: {title}", url=f"https://www.ncbi.nlm.nih.gov/books/n/livertox/{record}/",
            licence="Public domain", year=max(years, default=None), citation="LiverTox, National Institute of Diabetes and Digestive and Kidney Diseases",
            evidence_type="review", root=root, plant_ids=[livertox.RECORDS[record]],
        ))
    return out


def from_pmc(skipped: Counter[str]) -> list[Source]:
    ncbi = pmc.NCBI()
    found = pmc.find_all(ncbi)
    articles = pmc.describe(ncbi, sorted({i for searches in found.values() for ids in searches for i in ids}))
    records = {p: json.loads(r) for p, r in pmc.download(sorted({a.pmcid for a in articles.values()}), "json").items()}
    chosen: dict[str, Source] = {}
    for plant, searches in found.items():
        for (wanted, _), ids in zip(pmc.SEARCHES, searches):
            for pmid in ids:
                if wanted == 0:
                    break
                article = articles.get(pmid)
                if article is None:
                    continue
                if plants.only_a_relative(article.title):
                    skipped["about another species"] += 1
                    continue
                if article.pmcid in chosen:
                    if plant not in chosen[article.pmcid].plant_ids:
                        chosen[article.pmcid].plant_ids.append(plant)
                        wanted -= 1
                    continue
                record, kind = records[article.pmcid], evidence.classify(article.title, article.abstract, article.types, article.mesh)
                if record is None:
                    skipped["not in the PMC bucket"] += 1
                elif record["is_retracted"] or "Retracted Publication" in article.types:
                    skipped["retracted"] += 1
                elif not pmc.usable(record):
                    skipped[f"licence {record['license_code'] or 'missing'}"] += 1
                elif kind is None:
                    skipped["kind of evidence unclear, or not about health"] += 1
                else:
                    chosen[article.pmcid] = Source(
                        id=article.pmcid, title=article.title, url=f"https://pmc.ncbi.nlm.nih.gov/articles/{article.pmcid}/",
                        licence=record["license_code"], year=article.year, citation=record["citation"], evidence_type=kind,
                        root=None, plant_ids=[plant],
                    )
                    wanted -= 1
    for pmcid, text in pmc.download(list(chosen), "xml").items():
        chosen[pmcid].root = ET.fromstring(text)
    return list(chosen.values())


def chunks_of(source: Source) -> list[dict]:
    rows = []
    for n, p in enumerate(split(source.root)):
        if evidence.is_borrowed(source.evidence_type, p.section):
            continue
        embedded = f"{source.title}\n{p.section}\n{p.text}"  # a paragraph often says "the extract" and only the title names the plant
        rows.append({
            "id": f"{source.id}#{n:03}", "source_id": source.id, "section": p.section, "content": p.text, "title": source.title,
            "plant_ids": plants.find(p.text) or source.plant_ids, "evidence_type": evidence.of_section(source.evidence_type, p.section),
            "embedded": embedded, "content_hash": hashlib.sha256(f"{config.EMBED_MODEL}\n{embedded}".encode()).hexdigest(),
        })
    return rows


def store(sources: list[Source]) -> dict[str, int]:
    with db.connect() as connection:
        db.create_tables(connection)
        register_vector(connection)
        today = date.today()
        rows = [row for s in sources for row in chunks_of(s)]
        known = {r["id"]: r["content_hash"] for r in connection.execute("SELECT id, content_hash FROM chunks")}
        changed = [r for r in rows if known.get(r["id"]) != r["content_hash"]]
        for r, vector in zip(changed, embed([r["embedded"] for r in changed])):
            r["embedding"] = vector
        for s in sources:
            connection.execute(
                """INSERT INTO sources (id, title, url, licence, year, citation, evidence_type, plant_ids, fetched_on)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                   ON CONFLICT (id) DO UPDATE SET title = excluded.title, url = excluded.url, licence = excluded.licence, year = excluded.year,
                     citation = excluded.citation, evidence_type = excluded.evidence_type, plant_ids = excluded.plant_ids""",
                (s.id, s.title, s.url, s.licence, s.year, s.citation, s.evidence_type, s.plant_ids, today))
        with connection.cursor() as cursor:
            cursor.executemany(
                f"""INSERT INTO chunks (id, source_id, plant_ids, section, content, evidence_type, content_hash, embedding, keywords)
                   VALUES (%(id)s, %(source_id)s, %(plant_ids)s, %(section)s, %(content)s, %(evidence_type)s, %(content_hash)s, %(embedding)s::vector,
                     {db.KEYWORDS})
                   ON CONFLICT (id) DO UPDATE SET plant_ids = excluded.plant_ids, section = excluded.section, content = excluded.content,
                     evidence_type = excluded.evidence_type, content_hash = excluded.content_hash, embedding = excluded.embedding, keywords = excluded.keywords""",
                changed)
            # Labels and plants can change without the text changing, for example after a rule is corrected.
            cursor.executemany("UPDATE chunks SET plant_ids = %(plant_ids)s, evidence_type = %(evidence_type)s WHERE id = %(id)s", rows)
        connection.execute("DELETE FROM chunks WHERE NOT id = ANY(%s)", ([r["id"] for r in rows],))
        connection.execute("DELETE FROM sources WHERE NOT id = ANY(%s)", ([s.id for s in sources],))
        connection.execute("DELETE FROM answers")  # they may cite passages that changed
        write_csv(connection)
        write_counts(connection)
    return {"sources": len(sources), "chunks": len(rows), "embedded now": len(changed)}


def write_counts(connection) -> None:
    """How many sources of each kind the app has for a plant. The compare panel shows it."""
    counts: dict[str, dict[str, int]] = {}
    for r in connection.execute("SELECT unnest(plant_ids) AS plant, evidence_type, count(*) AS n FROM sources GROUP BY 1, 2 ORDER BY 1, 2"):
        counts.setdefault(r["plant"], {})[r["evidence_type"]] = r["n"]
    (config.DATA / "evidence_counts.json").write_text(json.dumps(counts, indent=1) + "\n", encoding="utf-8", newline="\n")


def write_csv(connection) -> None:
    with (config.DATA / "sources.csv").open("w", encoding="utf-8", newline="") as file:
        out = csv.writer(file, lineterminator="\n")
        out.writerow(["id", "title", "url", "licence", "year", "fetched_on", "evidence_type", "plants"])
        for r in connection.execute("SELECT * FROM sources ORDER BY id"):
            out.writerow([r["id"], r["title"], r["url"], r["licence"], r["year"], r["fetched_on"], r["evidence_type"], " ".join(r["plant_ids"])])


if __name__ == "__main__":
    skipped: Counter[str] = Counter()
    sources = from_livertox() + from_pmc(skipped)
    print(json.dumps({**store(sources), "skipped": dict(skipped.most_common())}, indent=2))
