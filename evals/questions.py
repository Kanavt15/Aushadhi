"""Reads questions.csv. Run the scripts in this folder from api/: python ../evals/search.py"""
import csv
import sys
from dataclasses import dataclass
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "api"))


@dataclass
class Question:
    id: str
    split: str
    kind: str
    language: str
    question: str
    english: str  # the same question in English; what a correct translation gives
    plants: list[str]
    part: str
    expected: str  # answered, not_found, refused, emergency or which_plant
    gold: list[str]  # passages that answer it


def load(split: str) -> list[Question]:
    with (HERE / "questions.csv").open(encoding="utf-8-sig", newline="") as file:
        rows = [r for r in csv.DictReader(file) if r["split"] == split]
    return [Question(r["id"], r["split"], r["kind"], r["language"], r["question"], r["english"] or r["question"], r["plants"].split(), r["part"], r["expected"], r["gold"].split()) for r in rows]
