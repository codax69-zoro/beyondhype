"""SQLite / PostgreSQL repository layer for BeyondHype."""

import json
import os
import sqlite3
import uuid
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

ROOT_DIR = Path(__file__).resolve().parents[3]
DEFAULT_SQLITE_PATH = ROOT_DIR / "data" / "beyondhype.db"
PRODUCTS_SEED_PATH = ROOT_DIR / "data" / "curated_products.json"
SOURCES_SEED_PATH = ROOT_DIR / "data" / "sample_sources.json"

_SQLITE_SCHEMA = """
CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    category TEXT NOT NULL CHECK (
        category IN ('earbuds', 'headphones', 'smartphones', 'laptops', 'smartwatches', 'tablets')
    ),
    price_inr INTEGER NOT NULL CHECK (price_inr > 0),
    launch_date TEXT,
    official_marketing_phrases TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sources (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    platform TEXT NOT NULL CHECK (platform IN ('youtube', 'youtube_comment', 'reddit', 'first_party')),
    external_id TEXT NOT NULL,
    author_hash TEXT NOT NULL,
    url TEXT NOT NULL,
    published_at TEXT,
    raw_text TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    UNIQUE (platform, external_id)
);

CREATE INDEX IF NOT EXISTS idx_sources_product ON sources (product_id);

CREATE TABLE IF NOT EXISTS product_reports_cache (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL UNIQUE REFERENCES products(id) ON DELETE CASCADE,
    computed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metrics_json TEXT NOT NULL,
    synthesized_summary_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_ownership_reports (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    stage_day INTEGER NOT NULL CHECK (stage_day IN (0, 30, 90, 180, 365)),
    price_paid_inr INTEGER CHECK (price_paid_inr > 0),
    aspect_ratings_json TEXT NOT NULL,
    issues_text TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
"""


def get_sqlite_path() -> Path:
    """Resolve configured SQLite path."""
    raw = os.getenv("SQLITE_PATH", "").strip()
    if raw:
        path = Path(raw)
        return path if path.is_absolute() else ROOT_DIR / path
    return DEFAULT_SQLITE_PATH


@contextmanager
def get_connection(db_path: Path | None = None) -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection with row_factory and foreign keys enabled."""
    target = db_path or get_sqlite_path()
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db(db_path: Path | None = None, seed: bool = True) -> None:
    """Initialize database tables and optionally seed curated products and pilot sources."""
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='products'"
        ).fetchone()
        if row and "'smartphones'" not in (row["sql"] or ""):
            # Upgrade legacy 2-category schema cleanly while keeping user_ownership_reports if compatible
            conn.executescript(
                """
                PRAGMA foreign_keys = OFF;
                DROP TABLE IF EXISTS product_reports_cache;
                DROP TABLE IF EXISTS sources;
                DROP TABLE IF EXISTS products;
                PRAGMA foreign_keys = ON;
                """
            )
        conn.executescript(_SQLITE_SCHEMA)

    if seed:
        if PRODUCTS_SEED_PATH.exists():
            with PRODUCTS_SEED_PATH.open("r", encoding="utf-8") as handle:
                upsert_products(json.load(handle), db_path=db_path)
        if SOURCES_SEED_PATH.exists():
            with SOURCES_SEED_PATH.open("r", encoding="utf-8") as handle:
                upsert_sources(json.load(handle), db_path=db_path)


def upsert_products(products: list[dict[str, Any]], db_path: Path | None = None) -> int:
    """Insert or update curated product catalog entries."""
    with get_connection(db_path) as conn:
        for p in products:
            conn.execute(
                """
                INSERT INTO products (id, name, brand, category, price_inr, launch_date, official_marketing_phrases)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    brand = excluded.brand,
                    category = excluded.category,
                    price_inr = excluded.price_inr,
                    launch_date = excluded.launch_date,
                    official_marketing_phrases = excluded.official_marketing_phrases
                """,
                (
                    p["id"],
                    p["name"],
                    p["brand"],
                    p["category"],
                    int(p["price_inr"]),
                    p.get("launch_date"),
                    json.dumps(p.get("official_marketing_phrases", [])),
                ),
            )
    return len(products)


def upsert_sources(sources: list[dict[str, Any]], db_path: Path | None = None) -> int:
    """Insert or update permitted raw source records."""
    with get_connection(db_path) as conn:
        for s in sources:
            conn.execute(
                """
                INSERT INTO sources (id, product_id, platform, external_id, author_hash, url, published_at, raw_text, description)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(platform, external_id) DO UPDATE SET
                    raw_text = excluded.raw_text,
                    description = excluded.description,
                    url = excluded.url,
                    published_at = excluded.published_at
                """,
                (
                    s["id"],
                    s["product_id"],
                    s["platform"],
                    s.get("external_id", s["id"]),
                    s["author_hash"],
                    s["url"],
                    s.get("published_at"),
                    s["raw_text"],
                    s.get("description", ""),
                ),
            )
    return len(sources)


def list_products(
    category: str | None = None,
    db_path: Path | None = None,
) -> list[dict[str, Any]]:
    """Return curated products from SQLite, initializing on first access."""
    init_db(db_path=db_path, seed=True)
    with get_connection(db_path) as conn:
        if category:
            rows = conn.execute(
                "SELECT * FROM products WHERE category = ? ORDER BY price_inr ASC",
                (category,),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM products ORDER BY price_inr ASC").fetchall()

    return [_row_to_product(r) for r in rows]


def get_product(product_id: str, db_path: Path | None = None) -> dict[str, Any] | None:
    """Fetch a single product by ID."""
    init_db(db_path=db_path, seed=True)
    with get_connection(db_path) as conn:
        row = conn.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone()
    return _row_to_product(row) if row else None


def get_sources_for_product(
    product_id: str,
    db_path: Path | None = None,
) -> list[dict[str, Any]]:
    """Fetch raw source records for a product."""
    init_db(db_path=db_path, seed=True)
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM sources WHERE product_id = ?",
            (product_id,),
        ).fetchall()
    return [dict(r) for r in rows]


def save_report_cache(
    product_id: str,
    metrics: dict[str, Any],
    summary: dict[str, Any],
    db_path: Path | None = None,
) -> None:
    """Cache computed metrics and grounded synthesis JSON per product."""
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO product_reports_cache (id, product_id, metrics_json, synthesized_summary_json)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(product_id) DO UPDATE SET
                computed_at = CURRENT_TIMESTAMP,
                metrics_json = excluded.metrics_json,
                synthesized_summary_json = excluded.synthesized_summary_json
            """,
            (
                f"rep-{product_id}",
                product_id,
                json.dumps(metrics),
                json.dumps(summary),
            ),
        )


def insert_user_ownership_report(
    payload: dict[str, Any],
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Persist a Day 0/30/90/180/365 user ownership submission in SQL."""
    init_db(db_path=db_path, seed=True)
    record_id = f"usr-{uuid.uuid4().hex[:10]}"
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO user_ownership_reports (id, product_id, stage_day, price_paid_inr, aspect_ratings_json, issues_text)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                record_id,
                payload["product_id"],
                int(payload["stage_day"]),
                payload.get("price_paid_inr"),
                json.dumps(payload.get("aspect_ratings", {})),
                payload.get("issues_text", ""),
            ),
        )
    return {"id": record_id, **payload}


def list_user_ownership_reports(
    product_id: str | None = None,
    db_path: Path | None = None,
) -> list[dict[str, Any]]:
    """List submitted first-party user ownership reports."""
    init_db(db_path=db_path, seed=True)
    with get_connection(db_path) as conn:
        if product_id:
            rows = conn.execute(
                "SELECT * FROM user_ownership_reports WHERE product_id = ? ORDER BY created_at DESC",
                (product_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM user_ownership_reports ORDER BY created_at DESC"
            ).fetchall()
    result: list[dict[str, Any]] = []
    for r in rows:
        item = dict(r)
        item["aspect_ratings"] = json.loads(item.pop("aspect_ratings_json", "{}"))
        result.append(item)
    return result


def _row_to_product(row: sqlite3.Row) -> dict[str, Any]:
    data = dict(row)
    data["official_marketing_phrases"] = json.loads(
        data.pop("official_marketing_phrases", "[]")
    )
    return data
