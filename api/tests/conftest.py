"""A database of its own for the tests, and stand-ins for the models, so the tests need no GPU, key or download."""
import hashlib
import re
from collections.abc import Iterator

import psycopg
import pytest

from app import db, search


@pytest.fixture(scope="session")
def test_url() -> Iterator[str]:
    server = db.url()
    with psycopg.connect(server, autocommit=True) as connection:
        connection.execute("DROP DATABASE IF EXISTS aushadhi_test WITH (FORCE)")
        connection.execute("CREATE DATABASE aushadhi_test")
    yield re.sub(r"(//[^/]*/)[^?]*", r"\1aushadhi_test", server, count=1)


def fake_embed(texts: list[str]) -> list[list[float]]:
    """Texts that share words get similar vectors."""
    out = []
    for text in texts:
        vector = [0.001] * 1024
        for word in re.findall(r"\w{4,}", text.lower()):
            vector[int(hashlib.md5(word.encode()).hexdigest(), 16) % 1024] += 1
        out.append(vector)
    return out


@pytest.fixture
def database(test_url, monkeypatch):
    monkeypatch.setattr(db, "url", lambda: test_url)
    monkeypatch.setattr(search, "embed", fake_embed)
    monkeypatch.setattr(search, "rerank", lambda question, texts: [sum(w in t.lower() for w in re.findall(r"\w{4,}", question.lower())) for t in texts])
    with db.connect() as connection:
        connection.execute("DROP TABLE IF EXISTS chunks, sources, answers, requests")
        db.create_tables(connection)
        yield connection
