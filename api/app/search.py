"""Finds the passages that can answer a question. Four methods, so they can be compared: evals/search.py does that."""
from dataclasses import dataclass

import psycopg

from .providers import embed, rerank

POOL = 40  # how many candidates each search hands to the merge
RERANKED = 20  # how many merged candidates the reranker reads


@dataclass
class Hit:
    id: str
    source_id: str
    title: str
    url: str
    licence: str
    year: int | None
    section: str
    content: str
    evidence_type: str
    plant_ids: list[str]
    score: float


_FIELDS = "c.id, c.source_id, s.title, s.url, s.licence, s.year, c.section, c.content, c.evidence_type, c.plant_ids"

# Any word of the question may match. Postgres does not know that a rare word says more than a common one, so each word is
# weighted by ln(passages / passages with the word), counted among the passages of the chosen plants. The plant's own name is
# in nearly all of those, so it weighs almost nothing and words such as "liver" decide.
_KEYWORD = """
  SELECT id, row_number() OVER (ORDER BY sum(rarity * ts_rank(keywords, word)) DESC, id) AS place
  FROM (
    SELECT c.id, c.keywords, w.word, ln(p.total::float / count(*) OVER (PARTITION BY w.word)) AS rarity
    FROM (SELECT quote_literal(lexeme)::tsquery AS word FROM unnest(to_tsvector('english', %(question)s))) w
    JOIN chunks c ON c.keywords @@ w.word AND (%(plants)s::text[] IS NULL OR c.plant_ids && %(plants)s::text[])
      AND (%(kinds)s::text[] IS NULL OR c.evidence_type = ANY(%(kinds)s::text[]))
    CROSS JOIN (SELECT count(*) AS total FROM chunks WHERE %(plants)s::text[] IS NULL OR plant_ids && %(plants)s::text[]) p
  ) matches
  GROUP BY id
  ORDER BY place LIMIT %(pool)s"""

# <=> is the cosine distance: 0 for the same direction.
_VECTOR = """
  SELECT c.id, row_number() OVER (ORDER BY c.embedding <=> %(vector)s::vector, c.id) AS place
  FROM chunks c
  WHERE (%(plants)s::text[] IS NULL OR c.plant_ids && %(plants)s::text[])
    AND (%(kinds)s::text[] IS NULL OR c.evidence_type = ANY(%(kinds)s::text[]))
  ORDER BY place LIMIT %(pool)s"""

_ONE = f"""
  WITH ranked AS ({{search}})
  SELECT {_FIELDS}, 1.0 / ranked.place AS score
  FROM ranked JOIN chunks c USING (id) JOIN sources s ON s.id = c.source_id
  ORDER BY ranked.place LIMIT %(limit)s"""

# Reciprocal rank fusion: each search gives 1 / (60 + place), and a passage found by both gets both amounts.
# It uses places only, because keyword scores and cosine distances are on scales that cannot be added. The keyword search gets
# half the weight: on the development questions it was much weaker, because visitors and papers use different words.
_MERGED = f"""
  WITH keyword AS ({_KEYWORD}), vector AS ({_VECTOR}),
  merged AS (
    SELECT id, coalesce(0.5 / (60 + keyword.place), 0) + coalesce(1.0 / (60 + vector.place), 0) AS score
    FROM keyword FULL JOIN vector USING (id)
  )
  SELECT {_FIELDS}, merged.score
  FROM merged JOIN chunks c USING (id) JOIN sources s ON s.id = c.source_id
  ORDER BY merged.score DESC, c.id LIMIT %(limit)s"""

SQL = {"keyword": _ONE.format(search=_KEYWORD), "vector": _ONE.format(search=_VECTOR), "merged": _MERGED}


def search(db: psycopg.Connection, question: str, plants: list[str] | None = None, limit: int = 5, method: str = "reranked", kinds: list[str] | None = None) -> list[Hit]:
    """`plants` keeps only passages about those plants, and `kinds` only those kinds of evidence. Without them, all passages are searched."""
    reranked = method == "reranked"
    values = {
        "question": question, "plants": plants or None, "kinds": kinds, "pool": POOL, "limit": RERANKED if reranked else limit,
        "vector": None if method == "keyword" else str(embed([question])[0]),
    }
    hits = [Hit(**{**row, "score": float(row["score"])}) for row in db.execute(SQL["merged" if reranked else method], values)]
    if not reranked or not hits:
        return hits
    for hit, score in zip(hits, rerank(question, [f"{h.title}. {h.section}. {h.content}" for h in hits])):
        hit.score = score
    return sorted(hits, key=lambda h: -h.score)[:limit]
