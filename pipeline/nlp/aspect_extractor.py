"""Aspect-based sentiment and severity extraction for audio hardware."""

import re

from pipeline.models import AspectMention, SourceRecord

ASPECT_KEYWORDS: dict[str, re.Pattern[str]] = {
    "sound_quality": re.compile(
        r"\b(sound|audio|bass|treble|vocals|mids|clarity|tuning|eq|ldac|drivers?)\b",
        re.IGNORECASE,
    ),
    "anc": re.compile(
        r"\b(anc|noise\s*cancel(?:ling|lation)|transparency|ambient|isolation)\b",
        re.IGNORECASE,
    ),
    "comfort": re.compile(
        r"\b(comfort|comfortable|clamp|fit|ear\s*tips?|cushions?|heavy|lightweight|pain|sweat)\b",
        re.IGNORECASE,
    ),
    "battery_longevity": re.compile(
        r"\b(battery|drain|backup|charging|charge|playback|hours?\s+backup|degrad\w*)\b",
        re.IGNORECASE,
    ),
    "mic_quality": re.compile(
        r"\b(mic|microphone|call\s+quality|calls|voice\s+pickup|traffic|wind|outdoor\s+calls)\b",
        re.IGNORECASE,
    ),
    "build_durability": re.compile(
        r"\b(build|hinge|plastic|crack\w*|peeling|durable|durability|broke|loose|scratches)\b",
        re.IGNORECASE,
    ),
    "after_sales_service": re.compile(
        r"\b(service\s*cent(?:er|re)|warranty|replacement|customer\s*support|rma|spare\s*parts|earpads?)\b",
        re.IGNORECASE,
    ),
}

_POS_WORDS = {
    "great", "excellent", "good", "solid", "clean", "clear", "clarity", "amazing",
    "best", "reliable", "impressive", "comfortable", "lightweight", "crisp",
    "punchy", "worth", "love", "value", "strong", "decent", "fine", "smooth",
    "unbeatable", "ergonomic", "balanced", "securely", "helpful", "awesome",
}
_NEG_WORDS = {
    "bad", "poor", "terrible", "worst", "awful", "horrible", "issue", "problem",
    "broken", "defective", "broke", "crack", "cracked", "peeling", "loose",
    "drain", "draining", "degraded", "degradation", "muffled", "unusable",
    "pathetic", "nightmare", "useless", "disappointed", "disappointing", "stopped",
    "dead", "overheating", "disconnect", "dropping", "hard", "painful",
    "expensive", "fragile", "creaks", "scratches", "slow", "corroded", "muddy",
    "weak", "tight", "heavy",
}
_SEVERE_MARKERS = {
    "dead", "broken", "defective", "broke", "cracked", "unusable",
    "nightmare", "pathetic", "stopped", "peeling", "degradation", "corroded",
}
_NEGATORS = {"not", "no", "never", "hardly", "barely", "dont", "don't", "isnt", "isn't"}

_SENTENCE_SPLIT_RE = re.compile(
    r"(?<=[.!?])\s+|\n+|;\s+|,\s+(?=(?:but|though|although|however|yet|while)\b)",
    re.IGNORECASE,
)


def _score_sentence_sentiment(sentence: str) -> tuple[float, str]:
    tokens = re.findall(r"[a-zA-Z']+", sentence.lower())
    score = 0.0
    severe_hit = False

    for idx, tok in enumerate(tokens):
        negated = idx > 0 and tokens[idx - 1] in _NEGATORS
        if tok in _POS_WORDS:
            score += -0.6 if negated else 0.7
        elif tok in _NEG_WORDS:
            score += 0.3 if negated else -0.8
            if tok in _SEVERE_MARKERS and not negated:
                severe_hit = True

    clamped = max(-1.0, min(1.0, round(score / 1.5, 3)))
    if severe_hit or clamped <= -0.6:
        severity = "high"
    elif clamped <= -0.2:
        severity = "moderate"
    else:
        severity = "low"
    return clamped, severity


def extract_aspect_mentions(source: SourceRecord) -> list[AspectMention]:
    """Extract structured aspect mentions from a single normalized source record."""
    sentences = [s.strip() for s in _SENTENCE_SPLIT_RE.split(source.normalized_text) if s.strip()]
    mentions: list[AspectMention] = []
    seen_aspects: set[str] = set()

    for sent_idx, sentence in enumerate(sentences):
        sentiment, severity = _score_sentence_sentiment(sentence)
        for aspect, pattern in ASPECT_KEYWORDS.items():
            if aspect in seen_aspects:
                continue
            if pattern.search(sentence):
                seen_aspects.add(aspect)
                mentions.append(
                    AspectMention(
                        id=f"{source.id}:{aspect}:{sent_idx}",
                        source_id=source.id,
                        product_id=source.product_id,
                        author_hash=source.author_hash,
                        aspect=aspect,
                        sentiment_score=sentiment,
                        severity=severity,
                        quote_span=sentence[:280],
                        url=source.url,
                        evidence_type=source.evidence_type,
                        ownership_duration_bucket=source.ownership_duration_bucket,
                        ownership_confidence=source.ownership_confidence,
                        specificity_score=source.specificity_score,
                    )
                )
    return mentions
