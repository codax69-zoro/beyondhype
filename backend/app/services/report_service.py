"""Report loading, comparison, ML prediction, and recommendation service."""

from typing import Any

from backend.app.db import database as db
from backend.app.services.synthesizer import synthesize_product_summary
from pipeline.ml.predictor import (
    SupervisedAspectPredictor,
    build_predictor_from_catalog,
    evaluate_leave_one_product_out,
    predict_new_product_profile,
)
from pipeline.models import ALL_ASPECTS
from pipeline.runner import build_product_metrics, extract_catalog_observations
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
            if aspect in ALL_ASPECTS:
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


_PREDICTOR_CACHE: SupervisedAspectPredictor | None = None
_CV_METRICS_CACHE: dict[str, Any] | None = None
_BASE_METRICS_CACHE: dict[str, dict[str, Any]] = {}


def invalidate_ml_caches() -> None:
    """Reset in-memory ML predictor and base metrics caches after new feedback."""
    global _PREDICTOR_CACHE, _CV_METRICS_CACHE
    _PREDICTOR_CACHE = None
    _CV_METRICS_CACHE = None
    _BASE_METRICS_CACHE.clear()


def _get_catalog_observations() -> list[dict[str, Any]]:
    products = db.list_products()
    paired = [(p, get_combined_sources(p["id"])) for p in products]
    return extract_catalog_observations(paired)


def get_catalog_predictor() -> SupervisedAspectPredictor:
    """Train (and cache) supervised aspect predictor across catalog observations."""
    global _PREDICTOR_CACHE
    if _PREDICTOR_CACHE is None:
        _PREDICTOR_CACHE = build_predictor_from_catalog(_get_catalog_observations())
    return _PREDICTOR_CACHE


def get_ml_cv_metrics() -> dict[str, Any]:
    """Return Leave-One-Product-Out CV evaluation metrics for the supervised model."""
    global _CV_METRICS_CACHE
    if _CV_METRICS_CACHE is None:
        _CV_METRICS_CACHE = evaluate_leave_one_product_out(_get_catalog_observations())
    return _CV_METRICS_CACHE


def _get_base_product_metrics(product: dict[str, Any]) -> dict[str, Any]:
    """Compute and cache base metrics (aspects, divergence, cohorts, talking points)."""
    pid = product["id"]
    if pid not in _BASE_METRICS_CACHE:
        raw_sources = get_combined_sources(pid)
        predictor = get_catalog_predictor()
        _BASE_METRICS_CACHE[pid] = build_product_metrics(
            product=product,
            raw_sources=raw_sources,
            user_priorities=PERSONA_PRESETS["balanced"],
            predictor=predictor,
        )
    return _BASE_METRICS_CACHE[pid]


def warm_caches() -> None:
    """Pre-warm predictor and per-product base metrics on server startup."""
    get_catalog_predictor()
    for product in db.list_products():
        _get_base_product_metrics(product)


def get_product_report(
    product_id: str,
    preset: str | None = None,
    overrides: dict[str, str] | None = None,
) -> dict[str, Any] | None:
    """Compute metrics (with ML priors for sparse aspects) and grounded synthesis."""
    product = db.get_product(product_id)
    if not product:
        return None

    priorities = resolve_priorities(preset=preset, overrides=overrides)
    base_metrics = _get_base_product_metrics(product)
    metrics = {
        **base_metrics,
        "suitability": compute_personalized_suitability(base_metrics["aspects"], priorities),
    }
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
    category: str | None = None,
) -> list[dict[str, Any]]:
    """Rank all curated products by personalized suitability score using cached base metrics."""
    priorities = resolve_priorities(preset=preset, overrides=overrides)
    ranked: list[dict[str, Any]] = []

    for product in db.list_products(category=category):
        if max_price_inr is not None and product["price_inr"] > max_price_inr:
            continue
        metrics = _get_base_product_metrics(product)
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


def predict_unseen_product(payload: dict[str, Any]) -> dict[str, Any]:
    """Predict aspect scorecard and closest peer alternatives for a brand-new gadget."""
    flag_to_phrase = {
        "has_anc": "active noise cancellation",
        "has_ldac": "ldac hi-res audio",
        "has_dual_driver": "dual dynamic drivers",
        "has_long_battery": "18 hours 50 hour battery life",
        "has_oled_display": "120hz amoled oled display",
        "has_high_refresh": "120hz 144hz refresh rate",
        "has_fast_charge": "100w fast charging",
        "has_metal_build": "aluminum metal build",
        "has_dedicated_gpu": "rtx dedicated graphics gpu",
        "has_flagship_chip": "snapdragon 8 m3 flagship processor",
        "has_stylus_support": "stylus pen support",
    }
    phrases = [text for key, text in flag_to_phrase.items() if payload.get(key)]

    synthetic_product = {
        "id": "predicted-preview",
        "name": payload["name"],
        "brand": payload["brand"],
        "category": payload["category"],
        "price_inr": int(payload["price_inr"]),
        "official_marketing_phrases": phrases,
    }
    predictor = get_catalog_predictor()
    predicted_aspects = predict_new_product_profile(predictor, synthetic_product)
    priorities = resolve_priorities(
        preset=payload.get("preset"),
        overrides=payload.get("priorities"),
    )
    suitability = compute_personalized_suitability(predicted_aspects, priorities)

    # Find up to 3 closest curated alternatives in the same category and price band
    peers = [
        p
        for p in db.list_products(category=payload["category"])
    ]
    peers.sort(key=lambda p: abs(p["price_inr"] - int(payload["price_inr"])))

    sorted_aspects = sorted(
        predicted_aspects.items(),
        key=lambda item: item[1]["score"] or 0.0,
        reverse=True,
    )
    return {
        "product": synthetic_product,
        "aspects": predicted_aspects,
        "suitability": suitability,
        "expected_strengths": [a[0] for a in sorted_aspects[:2]],
        "watch_out_areas": [a[0] for a in sorted_aspects[-2:]],
        "closest_existing_models": peers[:3],
        "cv_metrics": get_ml_cv_metrics(),
    }


def save_ownership_feedback(payload: dict[str, Any]) -> dict[str, Any]:
    """Persist Day 0/30/90/180/365 user ownership submission in SQL."""
    created = db.insert_user_ownership_report(payload)
    invalidate_ml_caches()
    return created


def list_ownership_feedback(product_id: str | None = None) -> list[dict[str, Any]]:
    """List submitted first-party ownership feedback records."""
    return db.list_user_ownership_reports(product_id=product_id)
