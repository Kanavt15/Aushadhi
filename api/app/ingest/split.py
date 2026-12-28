"""Reads a JATS article (PMC and LiverTox both use it) and splits it by its own sections."""
import re
import xml.etree.ElementTree as ET
from collections.abc import Iterator
from dataclasses import dataclass

LIMIT = 1500  # characters: about 350 tokens, one or two paragraphs
SMALL = 200

# Sections that hold no findings. Methods are left out too: they describe a study, not what it found.
SKIP = re.compile(
    r"\b(references?|bibliography|acknowledg\w*|funding|conflicts? of interest|competing interests?|disclosures?|author\w* contributions?|"
    r"supplementa\w+|abbreviations?|data availability|ethic\w+|consent|methods?|methodology|materials?|search strategy|statistic\w*|"
    r"publisher.s note|footnotes|chemical formula|product information|other reference links|annotated bibliography|notes)\b", re.I)


@dataclass
class Passage:
    section: str
    text: str


def words(node: ET.Element) -> str:
    """All text in a node, without reference numbers, tables and formulas."""
    out: list[str] = []

    def walk(e: ET.Element) -> None:
        skipped = e.tag in ("table-wrap", "fig", "disp-formula", "tex-math", "fn", "label") or (e.tag == "xref" and e.get("ref-type") in ("bibr", "fn", "table-fn"))
        if not skipped:
            out.append(e.text or "")
            for child in e:
                walk(child)
                out.append(child.tail or "")

    walk(node)
    text = re.sub(r"\s+", " ", "".join(out)).strip()
    text = re.sub(r"\s*[\[(](?:\s*[,;–\-]\s*)*[\])]", "", text)  # brackets left empty by removed reference numbers
    return re.sub(r"\s+([.,;)])", r"\1", text)


def sections(root: ET.Element) -> Iterator[Passage]:
    abstract = root.find(".//article-meta/abstract")
    if abstract is not None:
        yield Passage("Abstract", " ".join(words(p) for p in abstract.iter("p")))

    def walk(node: ET.Element, path: tuple[str, ...]) -> Iterator[Passage]:
        for child in node:
            if child.tag == "p" and (text := words(child)):
                yield Passage(" > ".join(path) or "Text", text)
            elif child.tag == "list":
                yield Passage(" > ".join(path) or "Text", " ".join(words(i) for i in child.iter("list-item")))
            elif child.tag == "sec":
                title = child.find("title")
                name = words(title) if title is not None else ""
                if not SKIP.search(name):
                    yield from walk(child, (*path, name) if name else path)

    body = root.find(".//body") if root.find(".//body") is not None else root.find(".//book-part/body")
    if body is not None:
        yield from walk(body, ())


def split(root: ET.Element) -> list[Passage]:
    """Joins short paragraphs of one section, and cuts long ones between sentences. Never mixes two sections."""
    out: list[Passage] = []
    for part in sections(root):
        pieces, current = [], ""
        for sentence in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", part.text):
            if current and len(current) + len(sentence) > LIMIT:
                pieces.append(current)
                current = ""
            current = f"{current} {sentence}".strip()
        pieces.append(current)
        for piece in pieces:
            last = out[-1] if out else None
            if last and last.section == part.section and len(last.text) + len(piece) < LIMIT:
                last.text += " " + piece
            else:
                out.append(Passage(part.section, piece))
    return [p for p in out if len(p.text) >= SMALL]
