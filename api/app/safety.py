"""Rules that run in code, before any model or search, so no prompt can switch them off.

The rules themselves are in data/safety.json, because the web app follows the same ones when it answers without this server.
"""
import json
import re

from . import config

_RULES = json.loads((config.DATA / "safety.json").read_text(encoding="utf-8"))
TEXT: dict[str, dict[str, str]] = _RULES["text"]


def _any(rule: dict[str, list[str]]) -> re.Pattern[str]:
    return re.compile(rf"\b({'|'.join(rule['words'])})\b|{'|'.join(rule['also'])}", re.I)


# Something is happening to a person now. "Is this plant poisonous?" is a question and does not match.
EMERGENCY = _any(_RULES["emergency"])
# A request for an amount, a schedule, a diagnosis or a prescription
ADVICE = _any(_RULES["advice"])
# Risks come first in the answer when any of these is involved.
RISK = _any(_RULES["risk"])
# An amount of a herb in an answer. Sources mention doses, and the app must not pass them on. "15 mg/dL" is a blood value, not a dose.
AMOUNT = re.compile(_RULES["amount"], re.I)

# Added to the search when a question is about risk, so passages on harm are among the candidates.
RISK_WORDS = "safety adverse effects toxicity interaction contraindication pregnancy"

# Words and endings that appear in Marathi but not in Hindi. Both use the same script. A word must stand alone: Hindi "नुकसान"
# has the Marathi word "कसा" inside it. "का" means "of" in Hindi, so it counts only at the end of a question. \b does not work
# here, because vowel signs are not letters to it.
_MARATHI = re.compile(_RULES["marathi"])


def language_of(text: str) -> str:
    if not re.search(r"[\u0900-\u097f]", text):
        return "en"
    return "mr" if _MARATHI.search(text) else "hi"
