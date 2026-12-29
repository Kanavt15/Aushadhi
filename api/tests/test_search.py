import xml.etree.ElementTree as ET

import pytest

from app import config
from app.ingest import __main__ as ingest
from app.search import SQL, search

from .conftest import fake_embed

ABSTRACTS = {
    "PMC1": ("Ginger for nausea: a trial", ["ginger"], "human_trial", "Ginger reduced nausea in pregnant women. " * 6),
    "PMC2": ("Ginger and the liver of rats", ["ginger"], "animal_or_lab", "Ginger protected the liver of rats that were given a toxin. " * 5),
    "PMC3": ("Turmeric and the liver", ["turmeric"], "case_report", "Turmeric was followed by liver injury in one woman. " * 6),
}


def sources() -> list[ingest.Source]:
    return [
        ingest.Source(id=i, title=title, url=f"https://example.org/{i}", licence="CC BY", year=2024, citation="", evidence_type=kind, plant_ids=plants,
                      root=ET.fromstring(f"<article><front><article-meta><abstract><p>{text}</p></abstract></article-meta></front></article>"))
        for i, (title, plants, kind, text) in ABSTRACTS.items()
    ]


@pytest.fixture
def filled(database, monkeypatch, tmp_path):
    monkeypatch.setattr(ingest, "embed", fake_embed)
    monkeypatch.setattr(config, "DATA", tmp_path)
    ingest.store(sources())
    return database


def test_running_ingestion_again_adds_and_embeds_nothing(filled):
    assert ingest.store(sources()) == {"sources": 3, "chunks": 3, "embedded now": 0}
    assert filled.execute("SELECT count(*) AS n FROM chunks").fetchone()["n"] == 3


def test_a_source_that_is_no_longer_chosen_is_removed(filled):
    ingest.store(sources()[:2])
    assert {r["id"] for r in filled.execute("SELECT id FROM sources")} == {"PMC1", "PMC2"}


@pytest.mark.parametrize("method", [*SQL, "reranked"])
def test_each_method_finds_the_passage(filled, method):
    assert search(filled, "Does ginger protect the liver?", ["ginger"], 5, method)[0].source_id == "PMC2"


def test_only_passages_of_the_chosen_plant_are_searched(filled):
    assert {h.source_id for h in search(filled, "liver injury", ["turmeric"])} == {"PMC3"}


@pytest.mark.parametrize("method", [*SQL, "reranked"])
def test_only_the_chosen_kinds_of_evidence_are_searched(filled, method):
    assert {h.source_id for h in search(filled, "ginger liver nausea", ["ginger"], 5, method, ["human_trial"])} == {"PMC1"}


def test_a_question_is_a_value_and_never_sql(filled):
    assert search(filled, "'; DROP TABLE chunks; -- liver | & !", None, 5, "keyword")
    assert filled.execute("SELECT count(*) AS n FROM chunks").fetchone()["n"] == 3
