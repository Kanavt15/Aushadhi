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

# Any word may match, and passages that match more and rarer words rank higher.
# plainto_tsquery joins words with & (all must match), which finds nothing for a full question, so & becomes |.
_KEYWORD = """
  SELECT c.id, row_number() OVER (ORDER BY ts_rank_cd(c.keywords, q.query, 1) DESC, c.id) AS place
  FROM chunks c, (SELECT replace(plainto_tsquery('english', %(question)s)::text, '&', '|')::tsquery AS query) q
  WHERE c.keywords @@ q.query AND (%(plants)s::text[] IS NULL OR c.plant_ids && %(plants)s::text[])
  ORDER BY place LIMIT %(pool)s"""

# <=> is the cosine distance: 0 for the same direction.
_VECTOR = """
  SELECT c.id, row_number() OVER (ORDER BY c.embedding <=> %(vector)s::vector, c.id) AS place
  FROM chunks c
  WHERE (%(plants)s::text[] IS NULL OR c.plant_ids && %(plants)s::text[])
  ORDER BY place LIMIT %(pool)s"""

_ONE = f"""
  WITH ranked AS ({{search}})
  SELECT {_FIELDS}, 1.0 / ranked.place AS score
  FROM ranked JOIN chunks c USING (id) JOIN sources s ON s.id = c.source_id
  ORDER BY ranked.place LIMIT %(limit)s"""

# Reciprocal rank fusion: each search gives 1 / (60 + place), and a passage found by both gets both amounts.
# It uses places only, because keyword scores and cosine distances are on scales that cannot be added.
_MERGED = f"""
  WITH keyword AS ({_KEYWORD}), vector AS ({_VECTOR}),
  merged AS (
    SELECT id, coalesce(1.0 / (60 + keyword.place), 0) + coalesce(1.0 / (60 + vector.place), 0) AS score
    FROM keyword FULL JOIN vector USING (id)
  )
  SELECT {_FIELDS}, merged.score
  FROM merged JOIN chunks c USING (id) JOIN sources s ON s.id = c.source_id
  ORDER BY merged.score DESC, c.id LIMIT %(limit)s"""

SQL = {"keyword": _ONE.format(search=_KEYWORD), "vector": _ONE.format(search=_VECTOR), "merged": _MERGED}


def search(db: psycopg.Connection, question: str, plants: list[str] | None = None, limit: int = 5, method: str = "reranked") -> list[Hit]:
    """`plants` keeps only passages about those plants. Without it, all passages are searched."""
    reranked = method == "reranked"
    values = {
        "question": question, "plants": plants or None, "pool": POOL, "limit": RERANKED if reranked else limit,
        "vector": None if method == "keyword" else str(embed([question])[0]),
    }
    hits = [Hit(**{**row, "score": float(row["score"])}) for row in db.execute(SQL["merged" if reranked else method], values)]
    if not reranked or not hits:
        return hits
    for hit, score in zip(hits, rerank(question, [f"{h.title}. {h.section}. {h.content}" for h in hits])):
        hit.score = score
    return sorted(hits, key=lambda h: -h.score)[:limit]
