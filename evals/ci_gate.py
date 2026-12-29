"""A small search test for CI: python ../evals/ci_gate.py

It loads the passages that were judged for the development questions into an empty database, runs the app's own SQL and
reranker on them, and fails when recall@5 or MRR drops more than ALLOWED_DROP below the recorded result. The vectors were made once
with bge-m3 and are stored next to the passages, so CI needs no GPU. With fewer passages to choose from than the real database, the
scores are higher than the ones in the README and only good for noticing a change.

--record makes the files again from the full database.
"""
import argparse
import csv
import json
import re
import sys

import numpy as np
from questions import HERE, load

import psycopg
from app import db, plants, search
from search import first_place, judged

FILES = HERE / "ci"
ALLOWED_DROP = 0.03
SOURCE = ["id", "title", "url", "licence", "year", "citation", "evidence_type", "plant_ids", "fetched_on"]
CHUNK = ["id", "source_id", "plant_ids", "section", "content", "evidence_type", "language", "content_hash"]


def asked() -> list[tuple]:
    """Each question with its plants, its search text and the passages that answer it."""
    right, out = judged(), []
    for q in load("development"):
        if q.gold:
            named, _ = plants.find_clear(q.question)
            out.append((q.id, named, plants.with_paper_name(q.english, named), {*q.gold, *right.get(q.id, ())}))
    return out


def record() -> None:
    questions = asked()
    with (HERE / "judged.csv").open(encoding="utf-8") as file:
        ids = {row["passage"] for row in csv.DictReader(file)}
    ids |= {passage for _, _, _, right in questions for passage in right}
    with db.connect() as connection:
        chunks = connection.execute(f"SELECT {', '.join(CHUNK)}, embedding::text AS vector FROM chunks WHERE id = ANY(%s) ORDER BY id", (list(ids),)).fetchall()
        sources = connection.execute(f"SELECT {', '.join(SOURCE)} FROM sources WHERE id = ANY(%s) ORDER BY id", ([c["source_id"] for c in chunks],)).fetchall()
    vectors = np.array([json.loads(c.pop("vector")) for c in chunks], dtype=np.float16)
    texts = [text for _, _, text, _ in questions]
    np.savez_compressed(FILES / "vectors.npz", passages=vectors, questions=np.array(search.embed(texts), dtype=np.float16))
    (FILES / "passages.json").write_text(json.dumps({"sources": sources, "chunks": chunks, "questions": texts}, default=str, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")


def fill(connection: psycopg.Connection, saved: dict, vectors: np.ndarray) -> None:
    db.create_tables(connection)
    titles = {s["id"]: s["title"] for s in saved["sources"]}
    with connection.cursor() as cursor:
        cursor.executemany(f"INSERT INTO sources ({', '.join(SOURCE)}) VALUES ({', '.join(f'%({c})s' for c in SOURCE)})", saved["sources"])
        cursor.executemany(
            f"INSERT INTO chunks ({', '.join(CHUNK)}, embedding, keywords) VALUES ({', '.join(f'%({c})s' for c in CHUNK)}, %(vector)s, {db.KEYWORDS})",
            [{**c, "title": titles[c["source_id"]], "vector": str(v.tolist())} for c, v in zip(saved["chunks"], vectors)])


def measure() -> dict[str, dict[str, float]]:
    saved = json.loads((FILES / "passages.json").read_text(encoding="utf-8"))
    vectors = np.load(FILES / "vectors.npz")
    stored = dict(zip(saved["questions"], vectors["questions"]))
    search.embed = lambda texts: [stored[t].tolist() for t in texts]
    server = db.url()
    with psycopg.connect(server, autocommit=True) as connection:
        connection.execute("DROP DATABASE IF EXISTS aushadhi_ci WITH (FORCE)")
        connection.execute("CREATE DATABASE aushadhi_ci")
    out = {}
    with psycopg.connect(re.sub(r"(//[^/]*/)[^?]*", r"\1aushadhi_ci", server, count=1), row_factory=psycopg.rows.dict_row) as connection:
        fill(connection, saved, vectors["passages"])
        for method in [*search.SQL, "reranked"]:
            places = [first_place([h.id for h in search.search(connection, text, named, 5, method)], right) for _, named, text, right in asked()]
            out[method] = {"recall@5": round(sum(p is not None for p in places) / len(places), 3), "MRR": round(sum(1 / p for p in places if p) / len(places), 3)}
    return out


if __name__ == "__main__":
    options = argparse.ArgumentParser()
    options.add_argument("--record", action="store_true")
    recorded = FILES / "expected.json"
    if options.parse_args().record:
        FILES.mkdir(exist_ok=True)
        record()
        recorded.write_text(json.dumps(measure(), indent=2) + "\n", encoding="utf-8")
        sys.exit()
    expected, now, failed = json.loads(recorded.read_text(encoding="utf-8")), measure(), False
    for method, scores in now.items():
        for name, value in scores.items():
            before = expected[method][name]
            bad = value < before - ALLOWED_DROP
            failed |= bad
            print(f"{method:9} {name:9} {value:.3f}  recorded {before:.3f}{'  TOO LOW' if bad else ''}")
    sys.exit(failed)
