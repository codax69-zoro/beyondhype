"""Canonical domain models, category registry, and constants for BeyondHype."""

from dataclasses import dataclass, field

CATEGORIES: tuple[str, ...] = (
    "earbuds",
    "headphones",
    "smartphones",
    "laptops",
    "smartwatches",
    "tablets",
)

CATEGORY_ASPECTS: dict[str, tuple[str, ...]] = {
    "earbuds": (
        "sound_quality",
        "anc",
        "comfort",
        "battery_longevity",
        "mic_quality",
        "build_durability",
        "after_sales_service",
    ),
    "headphones": (
        "sound_quality",
        "anc",
        "comfort",
        "battery_longevity",
        "mic_quality",
        "build_durability",
        "after_sales_service",
    ),
    "smartphones": (
        "display_quality",
        "camera_quality",
        "performance_thermals",
        "software_updates",
        "battery_longevity",
        "build_durability",
        "after_sales_service",
    ),
    "laptops": (
        "display_quality",
        "performance_thermals",
        "keyboard_trackpad",
        "sound_quality",
        "battery_longevity",
        "build_durability",
        "after_sales_service",
    ),
    "smartwatches": (
        "health_accuracy",
        "display_quality",
        "comfort",
        "software_updates",
        "battery_longevity",
        "build_durability",
        "after_sales_service",
    ),
    "tablets": (
        "display_quality",
        "performance_thermals",
        "stylus_accessories",
        "software_updates",
        "battery_longevity",
        "build_durability",
        "after_sales_service",
    ),
}

# Backwards-compatible default audio tuple
ASPECTS: tuple[str, ...] = CATEGORY_ASPECTS["earbuds"]

ALL_ASPECTS: tuple[str, ...] = (
    "sound_quality",
    "anc",
    "comfort",
    "battery_longevity",
    "mic_quality",
    "build_durability",
    "after_sales_service",
    "display_quality",
    "camera_quality",
    "performance_thermals",
    "software_updates",
    "keyboard_trackpad",
    "health_accuracy",
    "stylus_accessories",
)

EVIDENCE_TYPES: tuple[str, ...] = (
    "sponsored_creator",
    "independent_creator",
    "initial_impression",
    "short_term_owner",
    "long_term_owner",
    "unconfirmed_discussion",
)

DISCLOSURE_TYPES: tuple[str, ...] = (
    "declared_sponsor",
    "affiliate_only",
    "self_purchased_claim",
    "undetermined",
)

DURATION_BUCKETS: tuple[str, ...] = (
    "launch",
    "lt_30d",
    "30_90d",
    "90_180d",
    "180d_plus",
    "unknown",
)

MIN_ASPECT_SAMPLES = 8


def get_aspects_for_category(category: str | None) -> tuple[str, ...]:
    """Return the canonical 7 decision aspects for a product category."""
    if category and category in CATEGORY_ASPECTS:
        return CATEGORY_ASPECTS[category]
    return ASPECTS


@dataclass(slots=True)
class SourceRecord:
    """Normalized source record from permitted APIs or user ownership reports."""

    id: str
    product_id: str
    platform: str
    external_id: str
    author_hash: str
    url: str
    raw_text: str
    normalized_text: str
    evidence_type: str
    commercial_disclosure: str
    ownership_duration_bucket: str
    ownership_confidence: float
    specificity_score: float
    published_at: str | None = None
    duplicate_cluster_id: str | None = None


@dataclass(slots=True)
class AspectMention:
    """Single aspect-level sentiment and severity observation tied to a source."""

    id: str
    source_id: str
    product_id: str
    author_hash: str
    aspect: str
    sentiment_score: float
    severity: str
    quote_span: str
    url: str
    evidence_type: str
    ownership_duration_bucket: str
    ownership_confidence: float
    specificity_score: float
    timestamp_sec: int | None = None


@dataclass(slots=True)
class TalkingPointCluster:
    """Cluster of repeated creator phrases cross-checked against brand copy."""

    id: str
    product_id: str
    representative_phrase: str
    creator_count: int
    total_creators: int
    matches_official_spec: bool
    member_source_ids: list[str] = field(default_factory=list)
