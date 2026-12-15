"""Text cleaning, Hinglish normalization, and near-duplicate clustering."""

import re
from typing import Iterable

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

HINGLISH_REPLACEMENTS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"\bpaisa\s+vasool\b", re.IGNORECASE), "great value for money"),
    (re.compile(r"\bbekaa?r\b", re.IGNORECASE), "poor quality"),
    (re.compile(r"\bghatiya\b", re.IGNORECASE), "terrible quality"),
    (re.compile(r"\bbakwa?s\b", re.IGNORECASE), "bad performance"),
    (re.compile(r"\bnikamma\b", re.IGNORECASE), "useless"),
    (re.compile(r"\bdikkat\b", re.IGNORECASE), "problem issue"),
    (re.compile(r"\bkhara?b\b", re.IGNORECASE), "broken defective"),
    (re.compile(r"\bchala?\s*gaya\b", re.IGNORECASE), "stopped working"),
    (re.compile(r"\bbadiya\b|\bbadhiya\b", re.IGNORECASE), "very good"),
    (re.compile(r"\bmast\b|\bjhakaas\b", re.IGNORECASE), "excellent"),
    (re.compile(r"\bservice\s*cent(?:er|re)\b", re.IGNORECASE), "after sales service center"),
    (re.compile(r"\bdrain\s*ho\s*raha\b", re.IGNORECASE), "draining fast"),
    (re.compile(r"\btut\s*gaya\b|\btoot\s*gaya\b", re.IGNORECASE), "broke physically"),
)

_WHITESPACE_RE = re.compile(r"\s+")
_URL_RE = re.compile(r"https?://\S+")


def normalize_hinglish_text(text: str) -> str:
    """Clean URLs/whitespace and map common Indian Hinglish consumer terms to English."""
    cleaned = _URL_RE.sub(" ", text)
    for pattern, replacement in HINGLISH_REPLACEMENTS:
        cleaned = pattern.sub(replacement, cleaned)
    return _WHITESPACE_RE.sub(" ", cleaned).strip()


def deduplicate_texts(
    texts: Iterable[str],
    similarity_threshold: float = 0.88,
) -> list[int]:
    """Return cluster representative IDs (0-based index of first item in each cluster).

    Near-identical copy-pasted reviews receive the same representative index so downstream
    statistics can treat them as a single independent piece of evidence.
    """
    items = list(texts)
    if not items:
        return []
    if len(items) == 1:
        return [0]

    vectorizer = TfidfVectorizer(ngram_range=(1, 2), min_df=1)
    matrix = vectorizer.fit_transform(items)
    sim = cosine_similarity(matrix)

    cluster_rep = list(range(len(items)))
    for idx in range(len(items)):
        if cluster_rep[idx] != idx:
            continue
        matches = np.where(sim[idx] >= similarity_threshold)[0]
        for match_idx in matches:
            if match_idx > idx and cluster_rep[match_idx] == match_idx:
                cluster_rep[int(match_idx)] = idx
    return cluster_rep
