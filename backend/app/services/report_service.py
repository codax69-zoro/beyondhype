"""Report loading, comparison, and personalized recommendation service."""

import json
import uuid
from pathlib import Path
from typing import Any

from pipeline.models import ASPECTS
from pipeline.runner import build_product_metrics
from pipeline.stats.engine import PERSONA_PRESETS, compute_personalized_suitability
from backend.app.services.synthesizer import synthesize_product_summary

ROOT_DIR = Path(__file__).resolve().parents[3]
PRODUCTS_PATH = ROOT_DIR / "data" / "curated_products.json"
SAMPLE_SOURCES_PATH = ROOT_DIR / "data" / "sample_sources.json"
USER_FEEDBACK_PATH = ROOT_DIR / "data" / "user_ownership_reports.jsonl"


def load_curated_products() -> list[dict[str, Any]]:
    """Load the curated 10-15 audio product catalog."""
    with PRODUCTS_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def load_sources_for_product(product_id: str) -> list[dict[str, Any]]:
    """Load local sample/ingested sources for a given product ID."""
    if not SAMPLE_SOURCES_PATH.exists():
        return []
    with SAMPLE_SOURCES_PATH.open("r", encoding="utf-8") as handle:
        all_sources = json.load(handle)
    return [src for src in all_sources if src["product_id"] == product_id]


def resolve_priorities(
    preset: str | None = None,
    overrides: dict[str, str] | None = None,
) -> dict[str, str]:
    """Merge a persona preset with per-aspect priority overrides."""
    base = dict(PERSONA_PRESETS.get(preset or "balanced", PERSONA_PRESETS["balanced"]))
    if overrides:
        for aspect, level in overrides.items():
            if aspect in ASPECTS:
                base[aspect] = level
    return base


def get_product_report(
    product_id: str,
    preset: str | None = None,
    overrides: dict[str, str] | None = None,
) -> dict[str, Any] | None:
    """Compute metrics and grounded synthesis for a single product."""
    products = {p["id"]: p for p in load_curated_products()}
    product = products.get(product_id)
    if not product:
        return None

    priorities = resolve_priorities(preset=preset, overrides=overrides)
    raw_sources = load_sources_for_product(product_id)
    metrics = build_product_metrics(
        product=product,
        raw_sources=raw_sources,
        user_priorities=priorities,
    )
    synthesis = synthesize_product_summary(metrics)
    return {
        "metrics": metrics,
        "summary": synthesis,
        "priorities_used": priorities,
    }


def compare_products(
    product_a_id: str,
    product_b_id: str,
    preset: str | None = None,
) -> dict[str, Any] | None:
    """Build side-by-side comparison payload for two curated products."""
    report_a = get_product_report(product_a_id, preset=preset)
    report_b = get_product_report(product_b_id, preset=preset)
    if not report_a or not report_b:
        return None
    return {
        "product_a": report_a,
        "product_b": report_b,
    }


def recommend_products(
    preset: str | None = None,
    overrides: dict[str, str] | None = None,
    max_price_inr: int | None = None,
) -> list[dict[str, Any]]:
    """Rank curated products by personalized suitability score."""
    priorities = resolve_priorities(preset=preset, overrides=overrides)
    ranked: list[dict[str, Any]] = []

    for product in load_curated_products():
        if max_price_inr is not None and product["price_inr"] > max_price_inr:
            continue
        raw_sources = load_sources_for_product(product["id"])
        metrics = build_product_metrics(
            product=product,
            raw_sources=raw_sources,
            user_priorities=priorities,
        )
        suitability = compute_personalized_suitability(metrics["aspects"], priorities)
        ranked.append(
            {
                "product": product,
                "suitability": suitability,
                "divergence": metrics["divergence"],
                "independent_sources": metrics["independent_sources"],
            }
        )

    ranked.sort(
        key=lambda row: (
            row["suitability"]["suitability_score"] is not None,
            row["suitability"]["suitability_score"] or -1.0,
        ),
        reverse=True,
    )
    return ranked


def save_ownership_feedback(payload: dict[str, Any]) -> dict[str, Any]:
    """Persist lightweight Day 0/30/90/180/365 user feedback record locally."""
    USER_FEEDBACK_PATH.parent.mkdir(parents=True, exist_ok=True)
    record = {"id": f"usr-{uuid.uuid4().hex[:10]}", **payload}
    with USER_FEEDBACK_PATH.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(record) + "\n")
    return record
