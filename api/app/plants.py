"""The 30 plants and every name a visitor or a source may use for them."""
import json
import re
from difflib import get_close_matches

from . import config

NAMES: dict[str, dict[str, list[str]]] = json.loads((config.DATA / "plants.json").read_text(encoding="utf-8"))

# In use for two different plants, so the app asks when the answer depends on it.
AMBIGUOUS = {"brahmi": ("brahmi", "mandukaparni"), "ब्राह्मी": ("brahmi", "mandukaparni")}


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
