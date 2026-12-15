"""Evidence classification: commercial disclosure, ownership duration, and specificity."""

import re

_SPONSOR_PATTERNS = re.compile(
    r"(#ad\b|#sponsored\b|paid\s+promotion|sponsored\s+by|in\s+collaboration\s+with|"
    r"sent\s+(?:over\s+)?by\s+the\s+brand|review\s+unit\s+provided)",
    re.IGNORECASE,
)
_AFFILIATE_PATTERNS = re.compile(
    r"(amzn\.to|fkrt\.it|bit\.ly|affiliate\s+link|use\s+(?:my\s+)?code|"
    r"buy\s+from\s+link\s+in\s+description|commission\s+earned)",
    re.IGNORECASE,
)
_SELF_PURCHASE_PATTERNS = re.compile(
    r"(bought\s+(?:with\s+)?my\s+own\s+money|purchased\s+it\s+myself|"
    r"self[- ]purchased|not\s+sponsored|no\s+brand\s+involvement|"
    r"paid\s+(?:rs\.?|₹)\s*\d+)",
    re.IGNORECASE,
)

_DURATION_RULES: tuple[tuple[str, float, re.Pattern[str]], ...] = (
    (
        "180d_plus",
        0.9,
        re.compile(
            r"(\b(?:6|7|8|9|10|11|12|1[3-9]|24)\s*\+?\s*months?\b|"
            r"\b(?:1|2|3)\s*\+?\s*years?\b|\bafter\s+half\s+a\s+year\b|"
            r"\b6m\b|\b1y\b)",
            re.IGNORECASE,
        ),
    ),
    (
        "90_180d",
        0.85,
        re.compile(
            r"(\b(?:3|4|5)\s+months?\b|\b(?:90|100|120|150)\s+days?\b)",
            re.IGNORECASE,
        ),
    ),
    (
        "30_90d",
        0.8,
        re.compile(
            r"(\b(?:1|2)\s+months?\b|\b(?:4|5|6|7|8)\s+weeks?\b|\b(?:30|45|60)\s+days?\b)",
            re.IGNORECASE,
        ),
    ),
    (
        "lt_30d",
        0.75,
        re.compile(
            r"(\b(?:[2-9]|1\d|2\d)\s+days?\b|\b(?:1|2|3)\s+weeks?\b|"
            r"\bfirst\s+(?:week|impressions?)\b|\bunboxing\b)",
            re.IGNORECASE,
        ),
    ),
    (
        "launch",
        0.85,
        re.compile(r"(\blaunch\s+(?:day|week|review)\b|\bday\s+1\b)", re.IGNORECASE),
    ),
)

_CONCRETE_SIGNAL_RE = re.compile(
    r"(\b\d+(?:\.\d+)?\s*(?:hours?|hrs?|%|db|mm|days?|weeks?|months?|rs|₹)\b|"
    r"\b(?:hinge|left\s+bud|right\s+bud|battery\s+drain|service\s+center|firmware|"
    r"update|ear\s*tips?|cushion|peeling|crack|mic|traffic|metro|warranty)\b)",
    re.IGNORECASE,
)


def classify_commercial_disclosure(text: str, description: str = "") -> str:
    """Categorize commercial relationship disclosures neutrally."""
    combined = f"{text}\n{description}"
    if _SPONSOR_PATTERNS.search(combined):
        return "declared_sponsor"
    if _AFFILIATE_PATTERNS.search(combined):
        return "affiliate_only"
    if _SELF_PURCHASE_PATTERNS.search(combined):
        return "self_purchased_claim"
    return "undetermined"


def extract_ownership_duration(text: str, platform: str = "reddit") -> tuple[str, float]:
    """Infer ownership duration bucket and confidence from explicit usage cues."""
    for bucket, base_conf, pattern in _DURATION_RULES:
        if pattern.search(text):
            return bucket, base_conf
    if platform == "youtube":
        return "launch", 0.45
    return "unknown", 0.25


def compute_specificity_score(text: str) -> float:
    """Measure how concrete and detailed a source is (0.0 to 1.0)."""
    matches = len(_CONCRETE_SIGNAL_RE.findall(text))
    word_count = max(len(text.split()), 1)
    density = min(matches / 4.0, 0.7)
    length_factor = min(word_count / 60.0, 0.3)
    return round(min(density + length_factor, 1.0), 3)


def classify_evidence_type(
    platform: str,
    disclosure: str,
    duration_bucket: str,
    ownership_confidence: float,
) -> str:
    """Assign a single canonical evidence type keeping disclosure & duration coherent."""
    if platform == "youtube":
        if disclosure in ("declared_sponsor", "affiliate_only"):
            return "sponsored_creator"
        return "independent_creator"

    if duration_bucket in ("90_180d", "180d_plus") and ownership_confidence >= 0.7:
        return "long_term_owner"
    if duration_bucket == "30_90d" and ownership_confidence >= 0.7:
        return "short_term_owner"
    if duration_bucket in ("launch", "lt_30d") and ownership_confidence >= 0.7:
        return "initial_impression"
    return "unconfirmed_discussion"
