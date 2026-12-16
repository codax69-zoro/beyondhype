"""Deterministic statistical engine with Empirical-Bayes ML blending across all categories."""

import math
from collections import defaultdict
from typing import Any

import numpy as np

from pipeline.ml.predictor import SupervisedAspectPredictor, blend_observed_with_ml_prior
from pipeline.models import (
    ALL_ASPECTS,
    DURATION_BUCKETS,
    MIN_ASPECT_SAMPLES,
    AspectMention,
    get_aspects_for_category,
)

PRIORITY_WEIGHTS: dict[str, float] = {
    "low": 1.0,
    "medium": 2.0,
    "high": 3.0,
    "essential": 4.0,
}

PERSONA_PRESETS: dict[str, dict[str, str]] = {
    "balanced": {aspect: "medium" for aspect in ALL_ASPECTS},
    "music_lover": {
        "sound_quality": "essential",
        "anc": "high",
        "comfort": "medium",
        "battery_longevity": "medium",
        "mic_quality": "low",
        "build_durability": "medium",
        "after_sales_service": "low",
        "display_quality": "medium",
        "camera_quality": "low",
        "performance_thermals": "medium",
        "software_updates": "medium",
        "keyboard_trackpad": "low",
        "health_accuracy": "low",
        "stylus_accessories": "low",
    },
    "office_calls": {
        "sound_quality": "medium",
        "anc": "high",
        "comfort": "essential",
        "battery_longevity": "high",
        "mic_quality": "essential",
        "build_durability": "medium",
        "after_sales_service": "medium",
        "display_quality": "high",
        "camera_quality": "medium",
        "performance_thermals": "high",
        "software_updates": "high",
        "keyboard_trackpad": "essential",
        "health_accuracy": "medium",
        "stylus_accessories": "medium",
    },
    "traveller": {
        "sound_quality": "medium",
        "anc": "essential",
        "comfort": "high",
        "battery_longevity": "essential",
        "mic_quality": "medium",
        "build_durability": "high",
        "after_sales_service": "medium",
        "display_quality": "medium",
        "camera_quality": "high",
        "performance_thermals": "medium",
        "software_updates": "medium",
        "keyboard_trackpad": "medium",
        "health_accuracy": "essential",
        "stylus_accessories": "low",
    },
    "creator_power": {
        "sound_quality": "high",
        "anc": "high",
        "comfort": "medium",
        "battery_longevity": "high",
        "mic_quality": "high",
        "build_durability": "high",
        "after_sales_service": "high",
        "display_quality": "essential",
        "camera_quality": "essential",
        "performance_thermals": "essential",
        "software_updates": "high",
        "keyboard_trackpad": "high",
        "health_accuracy": "medium",
        "stylus_accessories": "essential",
    },
}


def _positive_rate(scores: list[float], weights: list[float] | None = None) -> float:
    if not scores:
        return 0.0
    positives = np.array([1.0 if s > 0.05 else 0.0 for s in scores], dtype=float)
    if weights is None:
        return float(np.mean(positives))
    w = np.array(weights, dtype=float)
    if np.sum(w) <= 0:
        return float(np.mean(positives))
    return float(np.sum(positives * w) / np.sum(w))


def author_clustered_bootstrap_ci(
    mentions: list[AspectMention],
    n_bootstrap: int = 400,
    seed: int = 42,
) -> tuple[float, float]:
    """Compute 95% confidence interval resampling at the author_hash cluster level."""
    if not mentions:
        return 0.0, 0.0

    by_author: dict[str, list[float]] = defaultdict(list)
    for m in mentions:
        by_author[m.author_hash].append(1.0 if m.sentiment_score > 0.05 else 0.0)

    author_means = [float(np.mean(vals)) for vals in by_author.values()]
    if len(author_means) == 1:
        val = round(author_means[0] * 100.0, 1)
        return val, val

    rng = np.random.default_rng(seed)
    arr = np.array(author_means, dtype=float)
    n_clusters = len(arr)
    samples = np.empty(n_bootstrap, dtype=float)
    for idx in range(n_bootstrap):
        draw = rng.choice(arr, size=n_clusters, replace=True)
        samples[idx] = float(np.mean(draw))

    low, high = np.percentile(samples, [2.5, 97.5])
    return round(float(low) * 100.0, 1), round(float(high) * 100.0, 1)


def compute_creator_owner_divergence(mentions: list[AspectMention]) -> dict[str, Any]:
    """Compute creator vs. owner sentiment divergence with unweighted/weighted sensitivity."""
    creator_types = {"sponsored_creator", "independent_creator"}
    owner_types = {"initial_impression", "short_term_owner", "long_term_owner"}

    creator_mentions = [m for m in mentions if m.evidence_type in creator_types]
    owner_mentions = [m for m in mentions if m.evidence_type in owner_types]

    creator_unweighted = _positive_rate([m.sentiment_score for m in creator_mentions]) * 100.0
    owner_unweighted = _positive_rate([m.sentiment_score for m in owner_mentions]) * 100.0

    owner_weights = [
        max(m.ownership_confidence, 0.1) * max(m.specificity_score, 0.1) for m in owner_mentions
    ]
    owner_weighted = _positive_rate(
        [m.sentiment_score for m in owner_mentions], owner_weights
    ) * 100.0

    divergence_pts = round(owner_unweighted - creator_unweighted, 1)
    sensitivity_delta = round(abs(owner_weighted - owner_unweighted), 1)
    ci_low, ci_high = author_clustered_bootstrap_ci(owner_mentions)

    return {
        "creator_positive_pct": round(creator_unweighted, 1),
        "owner_positive_pct": round(owner_unweighted, 1),
        "owner_weighted_positive_pct": round(owner_weighted, 1),
        "divergence_pts": divergence_pts,
        "sensitivity_delta_pts": sensitivity_delta,
        "owner_ci_95": [ci_low, ci_high],
        "creator_author_count": len({m.author_hash for m in creator_mentions}),
        "owner_author_count": len({m.author_hash for m in owner_mentions}),
    }


def compute_lifecycle_cohorts(mentions: list[AspectMention]) -> list[dict[str, Any]]:
    """Aggregate sentiment across ownership duration cohorts."""
    cohorts: list[dict[str, Any]] = []
    for bucket in DURATION_BUCKETS:
        if bucket == "unknown":
            continue
        bucket_mentions = [m for m in mentions if m.ownership_duration_bucket == bucket]
        unique_authors = len({m.author_hash for m in bucket_mentions})
        if not bucket_mentions:
            cohorts.append(
                {
                    "bucket": bucket,
                    "positive_pct": None,
                    "sample_authors": 0,
                    "status": "insufficient_data",
                }
            )
            continue

        pos_pct = round(_positive_rate([m.sentiment_score for m in bucket_mentions]) * 100.0, 1)
        cohorts.append(
            {
                "bucket": bucket,
                "positive_pct": pos_pct,
                "sample_authors": unique_authors,
                "status": "ok" if unique_authors >= 3 else "low_sample",
            }
        )
    return cohorts


def extract_raw_aspect_stats(
    mentions: list[AspectMention],
    category: str | None = None,
) -> dict[str, dict[str, Any]]:
    """Extract raw unweighted aspect scores and author counts for a category's aspects."""
    stats: dict[str, dict[str, Any]] = {}
    for aspect in get_aspects_for_category(category):
        aspect_mentions = [m for m in mentions if m.aspect == aspect]
        unique_authors = len({m.author_hash for m in aspect_mentions})
        if not aspect_mentions:
            stats[aspect] = {
                "raw_score": None,
                "sample_authors": 0,
                "ci_95": None,
                "evidence_ids": [],
            }
            continue
        raw_pct = round(_positive_rate([m.sentiment_score for m in aspect_mentions]) * 100.0, 1)
        ci_low, ci_high = author_clustered_bootstrap_ci(aspect_mentions)
        stats[aspect] = {
            "raw_score": raw_pct,
            "sample_authors": unique_authors,
            "ci_95": [ci_low, ci_high],
            "evidence_ids": [m.source_id for m in aspect_mentions[:5]],
        }
    return stats


def compute_aspect_breakdown(
    mentions: list[AspectMention],
    min_samples: int = MIN_ASPECT_SAMPLES,
    predictor: SupervisedAspectPredictor | None = None,
    product: dict[str, Any] | None = None,
) -> dict[str, dict[str, Any]]:
    """Compute per-aspect scores, blending sparse/unseen aspects with supervised ML priors."""
    category = product.get("category") if product else None
    raw_stats = extract_raw_aspect_stats(mentions, category=category)
    observed_map = {
        a: float(s["raw_score"])
        for a, s in raw_stats.items()
        if s["sample_authors"] >= 2 and s["raw_score"] is not None
    }

    result: dict[str, dict[str, Any]] = {}
    for aspect in get_aspects_for_category(category):
        s = raw_stats[aspect]
        unique_authors = s["sample_authors"]
        raw_score = s["raw_score"]

        if predictor is not None and product is not None:
            ml_prior = predictor.predict_aspect(product, aspect, observed_product_scores=observed_map)
            blended = blend_observed_with_ml_prior(
                observed_score=raw_score,
                sample_authors=unique_authors,
                ml_predicted_score=ml_prior,
                verified_threshold=min_samples,
            )
            result[aspect] = {
                "status": "ok",
                "evidence_tier": blended["evidence_tier"],
                "badge_label": blended["badge_label"],
                "score": blended["score"],
                "measured_score": blended["measured_score"],
                "ml_predicted_score": blended["ml_predicted_score"],
                "sample_authors": unique_authors,
                "ci_95": s["ci_95"],
                "evidence_ids": s["evidence_ids"],
            }
            continue

        if unique_authors < min_samples:
            result[aspect] = {
                "status": "insufficient_data",
                "evidence_tier": "insufficient_data",
                "badge_label": "Not enough reviews",
                "score": None,
                "measured_score": raw_score,
                "ml_predicted_score": None,
                "sample_authors": unique_authors,
                "ci_95": None,
                "evidence_ids": s["evidence_ids"][:3],
            }
            continue

        result[aspect] = {
            "status": "ok",
            "evidence_tier": "verified_owners",
            "badge_label": f"Verified by {unique_authors} owners",
            "score": raw_score,
            "measured_score": raw_score,
            "ml_predicted_score": None,
            "sample_authors": unique_authors,
            "ci_95": s["ci_95"],
            "evidence_ids": s["evidence_ids"],
        }
    return result


def rank_silent_dealbreakers(
    mentions: list[AspectMention],
    user_priorities: dict[str, str] | None = None,
    category: str | None = None,
) -> list[dict[str, Any]]:
    """Rank minority severe issues using D = F * S * R * C with consumer-friendly labels."""
    priorities = user_priorities or PERSONA_PRESETS["balanced"]
    severity_map = {"low": 0.25, "moderate": 0.6, "high": 1.0}
    dealbreakers: list[dict[str, Any]] = []

    for aspect in get_aspects_for_category(category):
        aspect_mentions = [m for m in mentions if m.aspect == aspect]
        unique_authors = {m.author_hash for m in aspect_mentions}
        if not unique_authors:
            continue

        neg_mentions = [m for m in aspect_mentions if m.sentiment_score <= -0.2]
        neg_authors = {m.author_hash for m in neg_mentions}
        if not neg_authors:
            continue

        freq = len(neg_authors) / len(unique_authors)
        avg_severity = float(np.mean([severity_map.get(m.severity, 0.5) for m in neg_mentions]))
        priority_level = priorities.get(aspect, "medium")
        relevance = PRIORITY_WEIGHTS.get(priority_level, 2.0) / 4.0
        confidence = float(
            np.mean(
                [
                    (m.ownership_confidence + m.specificity_score) / 2.0
                    for m in neg_mentions
                ]
            )
        )
        sample_scale = min(math.log1p(len(neg_authors)) / math.log1p(5), 1.0)
        d_score = round(freq * avg_severity * relevance * confidence * sample_scale, 4)

        if avg_severity >= 0.75:
            severity_label = "Major Issue"
        elif avg_severity >= 0.45:
            severity_label = "Moderate Issue"
        else:
            severity_label = "Minor Annoyance"

        dealbreakers.append(
            {
                "aspect": aspect,
                "dealbreaker_score": d_score,
                "severity_label": severity_label,
                "reported_authors": len(neg_authors),
                "sampled_authors": len(unique_authors),
                "summary_note": (
                    f"Mentioned by {len(neg_authors)} of {len(unique_authors)} "
                    f"owners who talked about {aspect.replace('_', ' ')}."
                ),
                "evidence_ids": [m.source_id for m in neg_mentions[:4]],
            }
        )

    dealbreakers.sort(key=lambda item: item["dealbreaker_score"], reverse=True)
    return dealbreakers[:5]


def compute_personalized_suitability(
    aspect_breakdown: dict[str, dict[str, Any]],
    user_priorities: dict[str, str],
) -> dict[str, Any]:
    """Compute Multi-Criteria Decision Analysis (MCDA) suitability score (0-100)."""
    weighted_sum = 0.0
    total_weight = 0.0
    missing_essential: list[str] = []
    compromises: list[str] = []
    forecast_count = 0

    tier_confidence = {
        "verified_owners": 1.0,
        "early_estimate": 0.9,
        "ai_forecast": 0.75,
    }

    for aspect, info in aspect_breakdown.items():
        weight = PRIORITY_WEIGHTS.get(user_priorities.get(aspect, "medium"), 2.0)
        if info["status"] != "ok" or info["score"] is None:
            if weight >= 3.0:
                missing_essential.append(aspect)
            continue

        tier = info.get("evidence_tier", "verified_owners")
        if tier == "ai_forecast":
            forecast_count += 1

        eff_weight = weight * tier_confidence.get(tier, 1.0)
        score = float(info["score"])
        weighted_sum += score * eff_weight
        total_weight += eff_weight
        if weight >= 3.0 and score < 65.0:
            compromises.append(f"{aspect.replace('_', ' ')} ({score}%)")

    if total_weight == 0:
        return {
            "suitability_score": None,
            "verdict": "Needs More Reviews",
            "compromises": compromises,
            "missing_high_priority_aspects": missing_essential,
        }

    uncertainty_penalty = len(missing_essential) * 5.0
    raw_score = (weighted_sum / total_weight) - uncertainty_penalty
    final_score = round(max(0.0, min(100.0, raw_score)), 1)

    if final_score >= 78.0 and not compromises:
        verdict = "Great Match"
    elif final_score >= 62.0:
        verdict = "Good, With Trade-Offs"
    else:
        verdict = "Not Ideal For You"

    return {
        "suitability_score": final_score,
        "verdict": verdict,
        "compromises": compromises,
        "missing_high_priority_aspects": missing_essential,
        "forecast_aspects_used": forecast_count,
    }
