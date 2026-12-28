"""Finds passages that answer a question but are missing from its answer key: python ../evals/judge_passages.py

The key in questions.csv was written by reading a few articles per plant, so other right passages are missing from it. This
collects the first five passages of every search method for each question and asks a language model one yes/no question about
each. The result, judged.csv, is a model's opinion: the README says how often a person agreed with it.
"""
import csv
from concurrent.futures import ThreadPoolExecutor

from questions import HERE, load
from pydantic import BaseModel

from app import db, plants
from app.providers import Usage, write
from app.search import SQL, search

FILE = HERE / "judged.csv"


class Verdict(BaseModel):
    answers: bool


SYSTEM = """You check search results. Answer true only if the passage itself states information that directly answers the question
(yes, no, partly, or "the evidence is unclear" all count as an answer). Answer false if it is only about the same plant or topic,
describes how a study was done without its result, or answers a different question."""


def judge(question: str, passage) -> bool:
    prompt = f"<question>{question}</question>\n<passage>{passage.title}. {passage.section}: {passage.content}</passage>"
    return Verdict.model_validate_json("".join(write(SYSTEM, prompt, Verdict, Usage()))).answers


if __name__ == "__main__":
    known = {(r["question"], r["passage"]): r["answers"] for r in csv.DictReader(FILE.open(encoding="utf-8"))} if FILE.exists() else {}
    pool = []
    with db.connect() as connection:
        for q in load("development") + load("held_out"):
            if q.gold:
                named, _ = plants.find_clear(q.question)
                found = {h.id: h for method in [*SQL, "reranked"] for h in search(connection, plants.with_paper_name(q.english, named), named, 5, method)}
                pool += [(q, h) for h in found.values() if (q.id, h.id) not in known and h.id not in q.gold]
    print(len(pool), "passages to judge", flush=True)
    # Written one by one, so that a run that stops can go on later.
    with FILE.open("a", encoding="utf-8", newline="") as file, ThreadPoolExecutor(4) as workers:
        out = csv.writer(file, lineterminator="\n")
        if not known:
            out.writerow(["question", "passage", "answers"])
        for (q, h), answers in zip(pool, workers.map(lambda item: judge(item[0].english, item[1]), pool)):
            known[q.id, h.id] = "yes" if answers else "no"
            out.writerow([q.id, h.id, known[q.id, h.id]])
            file.flush()
    print(sum(v == "yes" for v in known.values()), "of", len(known), "answer their question")
