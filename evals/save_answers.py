"""Records the five answers the site shows when the API is away: python ../evals/save_answers.py

They are real answers of the app, unedited, with the date and the model that wrote them. Read them against their passages before
publishing: nobody checks them again when a visitor sees them.
"""
import json
from datetime import date

from questions import HERE

from app import config, flow

QUESTIONS = [
    "Does ashwagandha root extract help people sleep?",
    "Can aloe vera harm the liver?",
    "Does ginger help with nausea in pregnancy?",
    "Does gotu kola improve memory?",
    "क्या गिलोय से लिवर को नुकसान हो सकता है?",
]

if __name__ == "__main__":
    answers = []
    for question in QUESTIONS:
        events = [e for e in flow.ask(question) if e["event"] not in ("status", "done")]
        if events[-1]["event"] != "answered":
            raise SystemExit(f"Not answered, so nothing was saved: {question} {events[-1]}")
        answers.append({"question": question, "events": events})
    saved = {"recorded": f"{date.today().day} {date.today():%B %Y}", "model": config.LLM_MODEL, "answers": answers}
    (HERE.parent / "web/src/ask/saved.json").write_text(json.dumps(saved, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for a in answers:
        print(f"\n## {a['question']}")
        for e in a["events"]:
            print(" ", e.get("text") or e.get("actions"))
            for s in e.get("sources", []):
                print(f"      [{s['evidence']}] {s['id']} {s['section']}: {s['passage']}")
