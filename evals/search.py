"""Compares the four search methods on the questions that have an answer in the sources: python ../evals/search.py

recall@5: share of questions with a right passage in the first five. MRR: mean of 1 / place of the first right passage.
"key" counts only the passages listed in questions.csv. "key or judged" also counts passages that a model judged to answer the
question (judged.csv), because the key lists a few passages for each question and the sources hold more.
The app translates questions before it searches, so Hindi and Marathi questions are searched here in English.
"""
import argparse
import csv
import json
import statistics
import time

from questions import HERE, load

from app import db, plants
from app.search import SQL, search

METHODS = [*SQL, "reranked"]


def first_place(found: list[str], right: set[str]) -> int | None:
    return next((n for n, item in enumerate(found, 1) if item in right), None)


def judged() -> dict[str, set[str]]:
    out: dict[str, set[str]] = {}
    with (HERE / "judged.csv").open(encoding="utf-8") as file:
        for row in csv.DictReader(file):
            if row["answers"] == "yes":
                out.setdefault(row["question"], set()).add(row["passage"])
    return out


def scores(places: list[int | None], name: str) -> dict[str, float]:
    found = [p for p in places if p]
    return {f"recall@5, {name}": round(len(found) / len(places), 3), f"MRR, {name}": round(sum(1 / p for p in found) / len(places), 3)}


def measure(split: str) -> dict:
    questions, also_right = [q for q in load(split) if q.gold], judged()
    results: dict = {"split": split, "questions": len(questions), "methods": {}, "missed": {}}
    with db.connect() as connection:
        search(connection, "warm up", None, 5)  # loads the models, so that the first question is not slower
        for method in METHODS:
            key, wide, times, missed = [], [], [], []
            for q in questions:
                named, _ = plants.find_clear(q.question)
                start = time.perf_counter()
                hits = [h.id for h in search(connection, plants.with_paper_name(q.english, named), named, 5, method)]
                times.append(time.perf_counter() - start)
                key.append(first_place(hits, set(q.gold)))
                wide.append(first_place(hits, {*q.gold, *also_right.get(q.id, ())}))
                if not wide[-1]:
                    missed.append(q.id)
            results["methods"][method] = scores(key, "key") | scores(wide, "key or judged") | {"median ms": round(statistics.median(times) * 1000)}
            results["missed"][method] = missed
    return results


if __name__ == "__main__":
    options = argparse.ArgumentParser()
    options.add_argument("--split", default="development", choices=["development", "held_out"])
    split = options.parse_args().split
    results = measure(split)
    (HERE / "results").mkdir(exist_ok=True)
    (HERE / "results" / f"search-{split}.json").write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    columns = list(results["methods"]["merged"])
    print(f"{split}, {results['questions']} questions\n| Method | " + " | ".join(columns) + " |\n|---" + "|---" * len(columns) + "|")
    for method, row in results["methods"].items():
        print(f"| {method} | " + " | ".join(str(row[c]) for c in columns) + " |")
    print("missed after reranking:", ", ".join(results["missed"]["reranked"]))
