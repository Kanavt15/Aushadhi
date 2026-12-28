"""The 30 plants and every name a visitor or a source may use for them."""
import json
import re
from difflib import get_close_matches

from . import config

NAMES: dict[str, dict[str, list[str]]] = json.loads((config.DATA / "plants.json").read_text(encoding="utf-8"))

# "Brahmi" is in use for two different plants, so the app asks which one is meant.
CALLED_BRAHMI = ("brahmi", "mandukaparni")
_BRAHMI = re.compile(r"brahmi|ब्राह्मी", re.I)


def _pattern(names: list[str]) -> re.Pattern[str]:
    longest_first = sorted(names, key=len, reverse=True)
    # \w does not cover Hindi vowel signs, so the end of a Devanagari word is left open: हल्दी also matches हल्दीचा.
    parts = [re.escape(n) + ("" if re.search(r"[\u0900-\u097f]", n) else r"s?\b") for n in longest_first]
    return re.compile(r"(?<![\w\u0900-\u097f])(?:" + "|".join(parts) + ")", re.IGNORECASE)


def _all_names(names: dict[str, list[str]]) -> list[str]:
    # Papers shorten the genus after the first mention: W. somnifera.
    short = [f"{b.split()[0][0]}. {' '.join(b.split()[1:])}" for b in names["botanical"] if b != "Aloe vera"]
    return [n for group in names.values() for n in group] + short


PATTERNS = {plant: _pattern(_all_names(names)) for plant, names in NAMES.items()}


def find(text: str) -> list[str]:
    """Plants named in a text, in the order they appear."""
    hits = [(m.start(), plant) for plant, p in PATTERNS.items() if (m := p.search(text))]
    return [plant for _, plant in sorted(hits)]


def find_clear(text: str) -> tuple[list[str], bool]:
    """The plants a question names, and whether "Brahmi" is all it says, which leaves two plants open."""
    found = find(text)
    if "brahmi" not in found or not _BRAHMI.search(text) or "brahmi" in find(_BRAHMI.sub(" ", text)):
        return found, False
    if "mandukaparni" in found:  # "Brahmi, I mean Centella asiatica"
        return [p for p in found if p != "brahmi"], False
    return found, True


def only_a_relative(title: str) -> bool:
    """True for a title about another species of the same genus, such as Tinospora crispa, and none of our plants."""
    words = title.replace("-", " ")
    ours = [b.replace("-", " ") for names in NAMES.values() for b in names["botanical"]]
    if any(b.lower() in words.lower() for b in ours):
        return False
    genera = "|".join({b.split()[0] for b in ours})
    named = re.findall(rf"\b(?:{genera}) (?!with\b|extract|poly|and\b|leaf|root|oil\b|seed|for\b)[a-z]{{4,}}", words)
    # Close matches count as ours, because titles contain typing mistakes.
    species = [" ".join(b.split()[:2]) for b in ours]
    return bool(named) and not any(get_close_matches(n, species, cutoff=0.9) for n in named)


def with_paper_name(question: str, found: list[str]) -> str:
    """Adds the name most used in our papers if the question has another one: "Does Indian ginseng help? (ashwagandha)"."""
    missing = [NAMES[p]["papers"][0] for p in found if NAMES[p]["papers"][0].lower() not in question.lower()]
    return f"{question} ({', '.join(missing)})" if missing else question
