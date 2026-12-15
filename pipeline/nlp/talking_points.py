"""Repeated talking-point clustering across creator transcripts."""

import re

import numpy as np
from sklearn.cluster import AgglomerativeClustering
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_distances

from pipeline.models import SourceRecord, TalkingPointCluster

_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+|\n+")


def _matches_official_copy(phrase: str, official_phrases: list[str]) -> bool:
    phrase_tokens = set(re.findall(r"[a-z0-9]+", phrase.lower()))
    if not phrase_tokens:
        return False
    for official in official_phrases:
        official_tokens = set(re.findall(r"[a-z0-9]+", official.lower()))
        if not official_tokens:
            continue
        overlap = len(phrase_tokens & official_tokens) / max(len(official_tokens), 1)
        if overlap >= 0.5:
            return True
    return False


def detect_repeated_talking_points(
    creator_sources: list[SourceRecord],
    official_marketing_phrases: list[str],
    distance_threshold: float = 0.65,
    min_creators: int = 2,
) -> list[TalkingPointCluster]:
    """Identify phrases repeated across multiple creator sources neutrally.

    Shared phrasing is reported as 'Repeated Talking Points' and cross-checked
    against official brand spec copy—never framed as proof of collusion.
    """
    if len(creator_sources) < min_creators:
        return []

    sentences: list[str] = []
    source_ids: list[str] = []
    author_hashes: list[str] = []

    for src in creator_sources:
        for chunk in _SENTENCE_SPLIT_RE.split(src.normalized_text):
            clean_chunk = chunk.strip()
            if len(clean_chunk.split()) >= 4:
                sentences.append(clean_chunk)
                source_ids.append(src.id)
                author_hashes.append(src.author_hash)

    if len(sentences) < min_creators:
        return []

    vectorizer = TfidfVectorizer(ngram_range=(1, 3), stop_words="english")
    matrix = vectorizer.fit_transform(sentences)
    dist_matrix = cosine_distances(matrix)

    clustering = AgglomerativeClustering(
        n_clusters=None,
        metric="precomputed",
        linkage="average",
        distance_threshold=distance_threshold,
    )
    labels = clustering.fit_predict(dist_matrix)

    clusters: list[TalkingPointCluster] = []
    product_id = creator_sources[0].product_id
    total_creators = len({s.author_hash for s in creator_sources})

    for label in np.unique(labels):
        indices = np.where(labels == label)[0]
        unique_authors = {author_hashes[i] for i in indices}
        if len(unique_authors) < min_creators:
            continue

        rep_phrase = min((sentences[i] for i in indices), key=len)
        member_ids = sorted({source_ids[i] for i in indices})
        clusters.append(
            TalkingPointCluster(
                id=f"{product_id}:tp:{int(label)}",
                product_id=product_id,
                representative_phrase=rep_phrase,
                creator_count=len(unique_authors),
                total_creators=total_creators,
                matches_official_spec=_matches_official_copy(
                    rep_phrase, official_marketing_phrases
                ),
                member_source_ids=member_ids,
            )
        )

    clusters.sort(key=lambda c: c.creator_count, reverse=True)
    return clusters
