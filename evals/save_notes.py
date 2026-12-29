"""Writes the notes on the plant pages: python ../evals/save_notes.py [plant ...]

The app answers the same questions about every plant, each from the kinds of evidence that can answer it. The claims pass the same
checks as any answer. Then somebody reads each claim against its passages: a claim that says more than its passages goes into
notes_rejected.csv with the reason, and never reaches a page.

A question that the file of a plant already answers is not asked again. So a second run only takes out what was rejected since.
"""
import argparse
import csv
import json
from collections import Counter
from datetime import date
from difflib import SequenceMatcher

from questions import HERE

from app import config, flow, plants

OUT = HERE.parent / "web/src/pages/notes"
REJECTED = HERE / "notes_rejected.csv"
COUNTS = HERE / "results" / "notes.json"
PEOPLE = ["systematic_review", "human_trial"]
TOPICS = {
    # Asked apart, because one wide question left out warnings about pregnancy and the liver that the sources give.
    "risks": (["What side effects, risks or interactions with medicines does {} have?", "Is {} safe in pregnancy or breastfeeding?", "Can {} harm the liver?"], None),
    "people": (["What did studies in people find about {}?"], PEOPLE),
    "lab": (["What did animal or laboratory studies find about {}?"], ["animal_or_lab"]),
    "tradition": (["What is {} traditionally used for?"], ["traditional_use", "review"]),
}
# Narrower questions, where the sources hold something that the wide ones missed or got wrong.
MORE = {
    ("brahmi", "risks"): ["Does {} interact with medicines for the thyroid?"],
    ("brahmi", "people"): ["Does {} improve memory or attention in adults?"],
    ("pomegranate", "people"): ["Does {} lower blood sugar in people?"],
    ("punarnava", "lab"): ["What did studies in rats find about {}?"],
    ("sadaphuli", "lab"): ["What did studies in rats or mice find about {}?"],
}


def add(topic: dict, plant: str, question: str, kinds: list[str] | None) -> None:
    events = list(flow.ask(question, viewing=plant, kinds=kinds))
    if events[-2]["event"] == "error":
        raise SystemExit(f"{question}: {events[-2]}")
    for e in events:
        if e["event"] == "claim" and not any(SequenceMatcher(None, e["text"], c["text"]).ratio() > 0.75 for c in topic["claims"]):
            topic["claims"].append({k: e[k] for k in ("text", "evidence", "sources")})
    topic["questions"].append(question)


def save(notes: dict) -> None:
    with REJECTED.open(encoding="utf-8", newline="") as file:
        out = [r for r in csv.DictReader(file) if r["plant"] == notes["plant"]]
    for name, topic in notes["topics"].items():
        topic["claims"] = [{**c, "text": flow.without_numbers(c["text"])} for c in topic["claims"] if c["text"] not in {r["claim"] for r in out}]
        topic["rejected"] = sum(r["topic"] == name for r in out)
    # An article about a mixture can be filed under another plant of it, so what a note cites is listed too.
    cited = {s["id"].split("#")[0] for t in notes["topics"].values() for c in t["claims"] for s in c["sources"]}
    with (config.DATA / "sources.csv").open(encoding="utf-8", newline="") as file:
        articles = [r for r in csv.DictReader(file) if notes["plant"] in r["plants"].split() or r["id"] in cited]
    notes["articles"] = [{**{k: r[k] for k in ("id", "title", "url", "licence", "year")}, "evidence": r["evidence_type"]} for r in sorted(articles, key=lambda r: r["year"], reverse=True)]
    (OUT / f"{notes['plant']}.json").write_text(json.dumps(notes, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("plants", nargs="*")
    parser.add_argument("--again", action="store_true", help="ask every question again")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    for plant in args.plants or plants.NAMES:
        path = OUT / f"{plant}.json"
        notes = json.loads(path.read_text(encoding="utf-8")) if path.exists() and not args.again else {"plant": plant, "topics": {}}
        # "Brahmi" alone means two plants, so those two are asked about by their botanical names.
        name = plants.NAMES[plant]["botanical" if plant in plants.CALLED_BRAHMI else "en"][0]
        for topic, (questions, kinds) in TOPICS.items():
            kept = notes["topics"].setdefault(topic, {"questions": [], "claims": []})
            for question in (q.format(name) for q in questions + MORE.get((plant, topic), [])):
                if question not in kept["questions"]:
                    add(kept, plant, question, kinds)
                    notes |= {"recorded": f"{date.today().day} {date.today():%B %Y}", "model": config.LLM_MODEL}
        save(notes)
        print(plant, {t: len(v["claims"]) for t, v in notes["topics"].items()}, flush=True)
    published = sum(len(t["claims"]) for p in plants.NAMES for t in json.loads((OUT / f"{p}.json").read_text(encoding="utf-8"))["topics"].values())
    with REJECTED.open(encoding="utf-8", newline="") as file:
        faults = Counter(r["fault"] for r in csv.DictReader(file))
    counts = {"written": published + faults.total(), "published": published, "rejected": faults.total(), "faults": dict(faults.most_common())}
    COUNTS.write_text(json.dumps(counts, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(counts)
