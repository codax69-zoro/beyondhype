"""Report loading, comparison, and personalized recommendation service."""

from typing import Any

from backend.app.db import database as db
from backend.app.services.synthesizer import synthesize_product_summary
from pipeline.models import ASPECTS
from pipeline.runner import build_product_metrics
from pipeline.stats.engine import PERSONA_PRESETS, compute_personalized_suitability


def load_curated_products(category: str | None = None) -> list[dict[str, Any]]:
    """Load the curated audio product catalog from the database."""
    return db.list_products(category=category)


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


def _first_party_as_sources(product_id: str) -> list[dict[str, Any]]:
    """Convert submitted Page 5 ownership check-ins into first-party source records."""
    reports = db.list_user_ownership_reports(product_id=product_id)
    converted: list[dict[str, Any]] = []
    for item in reports:
        text = (item.get("issues_text") or "").strip()
        if not text:
            continue
        stage_day = int(item.get("stage_day", 0))
        duration_prefix = f"Using for {stage_day} days. " if stage_day > 0 else "Day 0 purchase. "
        converted.append(
            {
                "id": item["id"],
                "product_id": product_id,
                "platform": "first_party",
                "external_id": item["id"],
                "author_hash": f"fp_{item['id']}",
                "url": "/ownership",
                "published_at": item.get("created_at"),
                "raw_text": f"{duration_prefix}{text}",
                "description": "Self purchased first-party ownership check-in",
            }
        )
    return converted


def get_combined_sources(product_id: str) -> list[dict[str, Any]]:
    """Combine permitted API/seed sources with first-party ownership reports."""
    return db.get_sources_for_product(product_id) + _first_party_as_sources(product_id)


def get_product_report(
    product_id: str,
    preset: str | None = None,
    overrides: dict[str, str] | None = None,
) -> dict[str, Any] | None:
    """Compute metrics and grounded synthesis for a single product."""
    product = db.get_product(product_id)
    if not product:
        return None

    priorities = resolve_priorities(preset=preset, overrides=overrides)
    raw_sources = get_combined_sources(product_id)
    metrics = build_product_metrics(
        product=product,
        raw_sources=raw_sources,
        user_priorities=priorities,
    )
    synthesis = synthesize_product_summary(metrics)
    db.save_report_cache(product_id, metrics, synthesis)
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

    for product in db.list_products():
        if max_price_inr is not None and product["price_inr"] > max_price_inr:
            continue
        raw_sources = get_combined_sources(product["id"])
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
    """Persist Day 0/30/90/180/365 user ownership submission in SQL."""
    return db.insert_user_ownership_report(payload)


def list_ownership_feedback(product_id: str | None = None) -> list[dict[str, Any]]:
    """List submitted first-party ownership feedback records."""
    return db.list_user_ownership_reports(product_id=product_id)
