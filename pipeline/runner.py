"""End-to-end deterministic report pipeline runner across all tech categories."""

from dataclasses import asdict
from typing import Any

from pipeline.cleaning.normalizer import deduplicate_texts, normalize_hinglish_text
from pipeline.ml.predictor import SupervisedAspectPredictor
from pipeline.models import AspectMention, SourceRecord
from pipeline.nlp.aspect_extractor import extract_aspect_mentions
from pipeline.nlp.classifier import (
    classify_commercial_disclosure,
    classify_evidence_type,
    compute_specificity_score,
    extract_ownership_duration,
)
from pipeline.nlp.talking_points import detect_repeated_talking_points
from pipeline.stats.engine import (
    PERSONA_PRESETS,
    compute_aspect_breakdown,
    compute_creator_owner_divergence,
    compute_lifecycle_cohorts,
    compute_personalized_suitability,
    extract_raw_aspect_stats,
    rank_silent_dealbreakers,
)


def process_raw_sources(raw_items: list[dict[str, Any]]) -> list[SourceRecord]:
    """Normalize, deduplicate, and classify raw permitted source items."""
    if not raw_items:
        return []

    normalized_texts = [normalize_hinglish_text(item["raw_text"]) for item in raw_items]
    rep_indices = deduplicate_texts(normalized_texts)

    records: list[SourceRecord] = []
    for idx, item in enumerate(raw_items):
        norm_text = normalized_texts[idx]
        platform = item["platform"]
        description = item.get("description", "")
        disclosure = classify_commercial_disclosure(norm_text, description)
        duration_bucket, own_conf = extract_ownership_duration(norm_text, platform=platform)
        specificity = compute_specificity_score(norm_text)
        evidence_type = classify_evidence_type(
            platform=platform,
            disclosure=disclosure,
            duration_bucket=duration_bucket,
            ownership_confidence=own_conf,
        )
        rep_idx = rep_indices[idx]
        dup_cluster = f"dup:{raw_items[rep_idx]['id']}" if rep_idx != idx else None

        records.append(
            SourceRecord(
                id=item["id"],
                product_id=item["product_id"],
                platform=platform,
                external_id=item.get("external_id", item["id"]),
                author_hash=item["author_hash"],
                url=item["url"],
                raw_text=item["raw_text"],
                normalized_text=norm_text,
                evidence_type=evidence_type,
                commercial_disclosure=disclosure,
                ownership_duration_bucket=duration_bucket,
                ownership_confidence=own_conf,
                specificity_score=specificity,
                published_at=item.get("published_at"),
                duplicate_cluster_id=dup_cluster,
            )
        )
    return records


def extract_product_mentions(
    raw_sources: list[dict[str, Any]],
    category: str | None = None,
) -> tuple[list[SourceRecord], list[AspectMention]]:
    """Process sources and extract independent category-aware aspect mentions."""
    sources = process_raw_sources(raw_sources)
    independent_sources = [s for s in sources if s.duplicate_cluster_id is None]
    mentions: list[AspectMention] = []
    for src in independent_sources:
        mentions.extend(extract_aspect_mentions(src, category=category))
    return independent_sources, mentions


def extract_catalog_observations(
    products_with_sources: list[tuple[dict[str, Any], list[dict[str, Any]]]],
) -> list[dict[str, Any]]:
    """Extract raw aspect observations across the catalog for supervised training."""
    observations: list[dict[str, Any]] = []
    for product, raw_sources in products_with_sources:
        cat = product.get("category")
        _, mentions = extract_product_mentions(raw_sources, category=cat)
        observations.append(
            {
                "product": product,
                "raw_aspect_stats": extract_raw_aspect_stats(mentions, category=cat),
            }
        )
    return observations


def build_product_metrics(
    product: dict[str, Any],
    raw_sources: list[dict[str, Any]],
    user_priorities: dict[str, str] | None = None,
    min_aspect_samples: int = 8,
    predictor: SupervisedAspectPredictor | None = None,
) -> dict[str, Any]:
    """Run the complete deterministic pipeline for a single product."""
    category = product.get("category")
    independent_sources, mentions = extract_product_mentions(raw_sources, category=category)

    creator_sources = [s for s in independent_sources if s.platform == "youtube"]
    talking_points = detect_repeated_talking_points(
        creator_sources,
        product.get("official_marketing_phrases", []),
    )

    disclosure_counts: dict[str, int] = {}
    for src in creator_sources:
        disclosure_counts[src.commercial_disclosure] = (
            disclosure_counts.get(src.commercial_disclosure, 0) + 1
        )

    divergence = compute_creator_owner_divergence(mentions)
    cohorts = compute_lifecycle_cohorts(mentions)
    aspects = compute_aspect_breakdown(
        mentions,
        min_samples=min_aspect_samples,
        predictor=predictor,
        product=product,
    )
    dealbreakers = rank_silent_dealbreakers(
        mentions,
        user_priorities=user_priorities,
        category=category,
    )
    suitability = compute_personalized_suitability(
        aspects, user_priorities or PERSONA_PRESETS["balanced"]
    )

    evidence_lookup = {
        src.id: {
            "id": src.id,
            "platform": src.platform,
            "url": src.url,
            "evidence_type": src.evidence_type,
            "commercial_disclosure": src.commercial_disclosure,
            "ownership_duration_bucket": src.ownership_duration_bucket,
            "quote": src.normalized_text[:280],
        }
        for src in independent_sources
    }

    return {
        "product": product,
        "total_raw_sources": len(raw_sources),
        "independent_sources": len(independent_sources),
        "deduplicated_removed": len(raw_sources) - len(independent_sources),
        "divergence": divergence,
        "lifecycle_cohorts": cohorts,
        "aspects": aspects,
        "dealbreakers": dealbreakers,
        "suitability": suitability,
        "commercial_breakdown": disclosure_counts,
        "repeated_talking_points": [asdict(tp) for tp in talking_points],
        "evidence_lookup": evidence_lookup,
    }
