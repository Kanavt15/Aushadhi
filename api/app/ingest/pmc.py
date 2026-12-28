"""Open-access articles, only through NCBI's official services.

PubMed (E-utilities) finds articles and says what kind of study each one is. The PMC bucket on AWS then gives the
licence, whether the article was retracted, and the text. https://pmc.ncbi.nlm.nih.gov/tools/pmcaws
"""
import json
import threading
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

import httpx

from .. import config
from ..plants import NAMES
from .split import words

EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"
BUCKET = "https://pmc-oa-opendata.s3.amazonaws.com"

# All three allow copying, changing and commercial use, with credit. NC and ND licences are left out.
LICENCES = {"CC0", "CC BY", "CC BY-SA"}

# Articles to take per plant for each kind of question, best evidence first.
SEARCHES = [
    (5, '("systematic review"[pt] OR "meta-analysis"[pt])'),
    (6, '("randomized controlled trial"[pt] OR "clinical trial"[pt])'),
    (3, '"case reports"[pt]'),
    (3, "(safety[ti] OR toxicity[ti] OR interaction*[ti] OR pregnan*[ti] OR hepatotoxic*[ti] OR adverse[ti])"),
    (3, "(ethnobotan*[ti] OR ethnopharmacolog*[ti] OR traditional[ti] OR ayurved*[ti] OR review[pt])"),
    (3, "(animals[mesh:noexp] OR vitro[ti] OR rats[ti] OR mice[ti])"),
]


@dataclass
class Article:
    pmcid: str
    title: str
    abstract: str
    types: set[str]
    mesh: set[str]
    year: int | None


class NCBI:
    """Two requests a second. NCBI allows three without a key, but turns some away at that speed."""

    def __init__(self) -> None:
        self.http = httpx.Client(timeout=30, transport=httpx.HTTPTransport(retries=3))
        self.next = 0.0
        self.lock = threading.Lock()

    def get(self, path: str, **params: str | int) -> httpx.Response:
        for attempt in range(4):
            with self.lock:  # each request takes the next free slot
                start = self.next = max(self.next + 0.5, time.monotonic())
            time.sleep(max(0, start - time.monotonic()))
            reply = self.http.post(f"{EUTILS}/{path}", data={"db": "pubmed", "tool": "aushadhi", **params})
            if reply.status_code not in (429, 500, 502, 503):
                break
            time.sleep(3 * 2**attempt)
        return reply.raise_for_status()


def find_all(ncbi: NCBI) -> dict[str, list[list[str]]]:
    with ThreadPoolExecutor(4) as pool:
        return dict(zip(NAMES, pool.map(lambda plant: find(ncbi, plant), NAMES)))


def names_in_title(plant: str) -> str:
    names = NAMES[plant]
    common = [n for n in names["en"] if n not in {"mint", "arjun", "aloe", "hibiscus", "anar", "lotus", "periwinkle"}]
    return "(" + " OR ".join(f'"{n}"[ti]' for n in names["botanical"] + common) + ")"


def find(ncbi: NCBI, plant: str) -> list[list[str]]:
    """PubMed ids for one plant, one list per search. Asks for extra, because some will have the wrong licence.

    Results are kept in api/.cache/pubmed. Delete that folder to look for newer articles.
    """
    cached = config.CACHE / "pubmed" / f"{plant}.json"
    if cached.exists():
        return json.loads(cached.read_text())
    found = []
    for wanted, kind in SEARCHES:
        term = f'{names_in_title(plant)} AND {kind} AND "pubmed pmc open access"[filter] AND english[la]'
        result = ncbi.get("esearch.fcgi", term=term, retmode="json", retmax=wanted * 5, sort="relevance").json()
        found.append(result["esearchresult"]["idlist"])
    cached.parent.mkdir(parents=True, exist_ok=True)
    cached.write_text(json.dumps(found))
    return found


def describe(ncbi: NCBI, pmids: list[str]) -> dict[str, Article]:
    out = {}
    for i in range(0, len(pmids), 200):
        root = ET.fromstring(ncbi.get("efetch.fcgi", id=",".join(pmids[i : i + 200]), retmode="xml").content)
        for a in root.iter("PubmedArticle"):
            pmcid = a.find("./PubmedData/ArticleIdList/ArticleId[@IdType='pmc']")
            title, year = a.find(".//ArticleTitle"), a.findtext(".//JournalIssue/PubDate/Year") or a.findtext(".//ArticleDate/Year")
            if pmcid is None or title is None:
                continue
            out[a.findtext(".//MedlineCitation/PMID") or ""] = Article(
                pmcid=(pmcid.text or "").split(".")[0],
                title=words(title).rstrip("."),
                abstract=" ".join(words(t) for t in a.iter("AbstractText")),
                types={t.text or "" for t in a.iter("PublicationType")},
                mesh={m.text or "" for m in a.iter("DescriptorName")},
                year=int(year) if year else None,
            )
    return out


def usable(meta: dict | None) -> bool:
    return bool(meta) and meta["license_code"] in LICENCES and not meta["is_retracted"]


def _get(http: httpx.Client, pmcid: str, kind: str) -> bytes:
    """One file of an article, kept in api/.cache so that another run does not ask again."""
    file = config.CACHE / "pmc" / f"{pmcid}.{kind}"
    if not file.exists():
        for attempt in range(5):
            try:
                reply = http.get(f"{BUCKET}/{pmcid}.1/{pmcid}.1.{kind}")
                break
            except httpx.TransportError:  # a dropped connection; with a thousand requests some always are
                if attempt == 4:
                    raise
                time.sleep(2**attempt)
        if reply.status_code not in (200, 403, 404):  # 403 or 404: this article has no version 1
            reply.raise_for_status()
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(reply.content if reply.status_code == 200 else b"null")
    return file.read_bytes()


def download(pmcids: list[str], kind: str) -> dict[str, bytes]:
    """`kind` is 'json' for the licence and retraction record, or 'xml' for the text."""
    with httpx.Client(timeout=60, transport=httpx.HTTPTransport(retries=3)) as http, ThreadPoolExecutor(24) as pool:
        return dict(zip(pmcids, pool.map(lambda p: _get(http, p, kind), pmcids)))
