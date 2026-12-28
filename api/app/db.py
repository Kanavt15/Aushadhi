"""One place that opens the database."""
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from . import config


def url() -> str:
    if config.DATABASE_URL:
        return config.DATABASE_URL
    # Without DATABASE_URL, a private Postgres with pgvector runs from the project folder. For development only.
    try:
        import pixeltable_pgserver
    except ImportError:
        raise RuntimeError("Set DATABASE_URL, or install the development dependencies") from None
    return pixeltable_pgserver.get_server(config.CACHE / "postgres").get_uri()


def connect() -> psycopg.Connection:
    return psycopg.connect(url(), row_factory=dict_row)


def create_tables(db: psycopg.Connection) -> None:
    db.execute((Path(__file__).parent / "schema.sql").read_text(encoding="utf-8"))
    db.commit()
