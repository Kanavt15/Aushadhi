import json

import pytest
from fastapi.testclient import TestClient

from app import config, main


@pytest.fixture
def client(database, monkeypatch):
    calls = []

    def fake(question, plant=None, viewing=None, free_only=False):
        calls.append(question)
        yield {"event": "status", "step": "searching"}
        yield {"event": "limit"} if free_only else {"event": "claim", "text": "A claim"}
        if not free_only:
            yield {"event": "answered", "actions": []}
        yield {"event": "done", "language": "en", "plants": ["ginger"], "top_score": 3.0, "tokens_in": 1000, "tokens_out": 100, "cost": 0.4}

    monkeypatch.setattr(main.flow, "ask", fake)
    monkeypatch.setattr(main, "limits", main.Limits())
    with TestClient(main.app) as c:
        c.calls, c.database = calls, database
        yield c


def ask(client, question="Is ginger safe?", **more):
    reply = client.post("/ask", json={"question": question, **more})
    assert reply.status_code == 200
    return [json.loads(line[6:]) for line in reply.text.split("\n\n") if line]


def test_events_are_streamed_without_internal_numbers(client):
    events = ask(client)
    assert [e["event"] for e in events] == ["status", "claim", "answered", "done"] and events[-1] == {"event": "done"}


def test_a_repeated_question_comes_from_the_cache(client):
    first, second = ask(client), ask(client, "is GINGER safe")
    assert client.calls == ["Is ginger safe?"] and second == first[1:]
    assert client.database.execute("SELECT cached, cost::float FROM requests ORDER BY id").fetchall() == [{"cached": False, "cost": pytest.approx(0.4)}, {"cached": True, "cost": 0}]


def test_the_question_is_never_stored(client):
    ask(client, "Is ginger safe for my secret illness?")
    for table in ("requests", "answers"):
        assert "secret" not in str(client.database.execute(f"SELECT * FROM {table}").fetchall())


def test_a_visitor_can_ask_only_so_often_but_an_emergency_always_passes(client, monkeypatch):
    monkeypatch.setattr(config, "PER_MINUTE", 2)
    assert [ask(client, q)[0]["event"] for q in ("one", "two", "three")] == ["status", "status", "limit"]
    assert ask(client, "I was poisoned")[0]["event"] == "status"


def test_the_day_has_a_spending_limit(client):
    for question in ("one", "two", "three"):  # 0.40 dollars each, and the limit is 1
        ask(client, question)
    assert [e["event"] for e in ask(client, "four")] == ["status", "limit", "done"]


def test_bad_input_is_refused(client):
    assert client.post("/ask", json={"question": "x" * 301}).status_code == 422
    assert client.post("/ask", json={"question": "Is it safe?", "plant": "hemlock"}).status_code == 422
