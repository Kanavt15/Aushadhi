"""How often a person agrees with the model that marks claims.

1. python ../evals/agreement.py --make     writes claims_to_grade.csv: 30 claims with their passages, in random order, without the model's mark
2. Fill in the column "supported" by hand: yes if the passages say it, no if they do not.
3. python ../evals/agreement.py            prints the agreement
"""
import argparse
import csv
import json
import random

from questions import HERE

from app import db

SHEET = HERE / "claims_to_grade.csv"


def claims() -> dict[str, dict]:
    out = {}
    for split in ("held_out", "development"):
        for row in json.loads((HERE / "results" / f"answers-{split}.json").read_text(encoding="utf-8"))["answers"]:
            for n, claim in enumerate(row["claims"]):
                if claim["supported"] is not None:
                    out[f"{row['id']}/{n}"] = {**claim, "question": row["english"]}
    return out


def make() -> None:
    marked, rng = claims(), random.Random(2026)
    # Few claims were marked as wrong. Taking up to ten of them shows whether the model is right when it objects, too.
    objected = [c for c in marked if not marked[c]["supported"]]
    wrong = rng.sample(objected, min(10, len(objected)))
    chosen = wrong + rng.sample([c for c in marked if marked[c]["supported"]], 30 - len(wrong))
    rng.shuffle(chosen)
    with db.connect() as connection, SHEET.open("w", encoding="utf-8-sig", newline="") as file:
        out = csv.writer(file, lineterminator="\n")
        out.writerow(["claim_id", "supported", "claim", "question", "passages", "links"])
        for id in chosen:
            c = marked[id]
            rows = connection.execute("SELECT id, content FROM chunks WHERE id = ANY(%s)", ([s["id"] for s in c["sources"]],)).fetchall()
            out.writerow([id, "", c["text"], c["question"], "\n\n".join(f"{r['id']}: {r['content']}" for r in rows), " ".join(s["url"] for s in c["sources"])])


def compare() -> None:
    marked = claims()
    with SHEET.open(encoding="utf-8-sig", newline="") as file:
        graded = [(marked[r["claim_id"]]["supported"], r["supported"].strip().lower() == "yes") for r in csv.DictReader(file) if r["supported"].strip()]
    if not graded:
        raise SystemExit("Nothing is graded yet.")
    for mark, name in ((True, "supported"), (False, "not supported")):
        same = [person == mark for model, person in graded if model == mark]
        print(f"The model said {name}: the person agreed on {sum(same)} of {len(same)}")
    print(f"Agreement: {sum(m == p for m, p in graded)} of {len(graded)}")


if __name__ == "__main__":
    options = argparse.ArgumentParser()
    options.add_argument("--make", action="store_true")
    make() if options.parse_args().make else compare()
