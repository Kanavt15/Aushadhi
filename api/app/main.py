"""The web API: python -m uvicorn app.main:app

POST /ask streams the events of the answer flow. Around the flow are a limit per visitor, a spending limit per day, a cache
for repeated questions, and a log that never holds a question.
"""
import hashlib
import json
import re
import time
from collections import defaultdict, deque
from collections.abc import Iterator
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from psycopg.types.json import Jsonb
from pydantic import AfterValidator, BaseModel, Field

from . import config, db, flow, plants

# Kept for repeated questions. The fixed texts cost nothing to make again, and an error should be tried again.
CACHED = {"answered", "not_found"}


@asynccontextmanager
async def start(_: FastAPI):
    with db.connect() as connection:
        db.create_tables(connection)
    yield


app = FastAPI(title="Aushadhi", lifespan=start)
app.add_middleware(CORSMiddleware, allow_origins=config.ALLOWED_ORIGINS, allow_methods=["GET", "POST"], allow_headers=["content-type"])


def known(plant: str | None) -> str | None:
    if plant is not None and plant not in plants.NAMES:
        raise ValueError("unknown plant")
    return plant


Plant = Annotated[str | None, AfterValidator(known)]


class Ask(BaseModel):
    question: str = Field(min_length=2, max_length=300)
    plant: Plant = None  # the reply to "which Brahmi do you mean?"
    viewing: Plant = None  # the plant on screen, for "Is it safe?"


class Limits:
    """Counts requests in memory, so it starts again with the server. One server is enough for this app."""

    def __init__(self) -> None:
        self.times: dict[str, deque[float]] = defaultdict(deque)

    def allows(self, visitor: str, now: float) -> bool:
        times = self.times[visitor]
        while times and times[0] < now - 86400:
            times.popleft()
        if len(times) >= config.PER_DAY or sum(t > now - 60 for t in times) >= config.PER_MINUTE:
            return False
        times.append(now)
        if len(self.times) > 10_000:  # forget visitors who have not been here today
            self.times = defaultdict(deque, {v: t for v, t in self.times.items() if t and t[-1] > now - 86400})
        return True


limits = Limits()


def visitor(request: Request) -> str:
    # Behind a hosting proxy every request comes from the proxy, which adds the real address at the end of this header.
    forwarded = request.headers.get("x-forwarded-for", "") if config.BEHIND_PROXY else ""
    address = forwarded.split(",")[-1].strip() or (request.client.host if request.client else "")
    return hashlib.sha256(address.encode()).hexdigest()


def cache_key(ask: Ask) -> str:
    words = re.sub(r"[\W_]+", " ", ask.question.lower()) if ask.question.isascii() else ask.question.strip()
    return hashlib.sha256(json.dumps([config.LLM_MODEL, words.strip(), ask.plant, ask.viewing]).encode()).hexdigest()


def spent_today(connection) -> float:
    row = connection.execute("SELECT coalesce(sum(cost), 0) AS cost FROM requests WHERE at >= date_trunc('day', now())").fetchone()
    return float(row["cost"])


def answer(ask: Ask) -> Iterator[dict]:
    started, first, outcome, shown = time.perf_counter(), None, "error", []
    key = cache_key(ask)
    with db.connect() as connection:
        saved = connection.execute("SELECT events FROM answers WHERE key = %s", (key,)).fetchone()
        over = not saved and spent_today(connection) >= config.DAILY_LIMIT_USD
    if saved:
        source: Iterator[dict] = iter(saved["events"])
    else:
        # Emergencies and fixed replies need no model, so they still work when the day's money is spent.
        source = flow.ask(ask.question, ask.plant, ask.viewing, free_only=over)
    done: dict = {}
    for event in source:
        if event["event"] == "done":
            done = event
            continue
        if event["event"] != "status":
            first = first or time.perf_counter()
            outcome = event["event"]
            shown.append(event)
        yield event
    now = time.perf_counter()
    with db.connect() as connection:
        if not saved and outcome in CACHED:
            connection.execute("INSERT INTO answers (key, events) VALUES (%s, %s) ON CONFLICT (key) DO NOTHING", (key, Jsonb([*shown, {**done, "tokens_in": 0, "tokens_out": 0, "cost": 0}])))
        connection.execute(
            """INSERT INTO requests (outcome, language, plants, cached, first_ms, total_ms, tokens_in, tokens_out, cost, top_score)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
            (outcome, done.get("language"), done.get("plants", []), bool(saved), round(((first or now) - started) * 1000), round((now - started) * 1000),
             done.get("tokens_in", 0), done.get("tokens_out", 0), done.get("cost", 0), done.get("top_score")))
    yield {"event": "done"}


@app.post("/ask")
def ask(body: Ask, request: Request) -> StreamingResponse:
    # An emergency is answered even for a visitor who has used up their questions.
    allowed = limits.allows(visitor(request), time.time()) or flow.is_emergency(body.question)
    events = answer(body) if allowed else iter([{"event": "limit"}, {"event": "done"}])
    lines = (f"data: {json.dumps(e, ensure_ascii=False)}\n\n" for e in events)
    return StreamingResponse(lines, media_type="text/event-stream", headers={"cache-control": "no-store", "x-accel-buffering": "no"})


@app.get("/health")
def health() -> dict:
    with db.connect() as connection:
        return {"ok": True, "passages": connection.execute("SELECT count(*) AS n FROM chunks").fetchone()["n"]}
