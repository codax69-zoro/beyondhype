"""Unit tests for Hinglish normalization, deduplication, and NLP classifiers."""

import unittest

from pipeline.cleaning.normalizer import deduplicate_texts, normalize_hinglish_text
from pipeline.models import SourceRecord
from pipeline.nlp.classifier import (
    classify_commercial_disclosure,
    classify_evidence_type,
    extract_ownership_duration,
)
from pipeline.nlp.talking_points import detect_repeated_talking_points


class TestCleaningAndNLP(unittest.TestCase):
    def test_hinglish_normalization(self) -> None:
        raw = "Check https://example.com sound is badiya and paisa vasool but mic is bekaar"
        norm = normalize_hinglish_text(raw)
        self.assertNotIn("https://", norm)
        self.assertIn("very good", norm)
        self.assertIn("great value for money", norm)
        self.assertIn("poor quality", norm)

    def test_deduplicate_near_identical_reviews(self) -> None:
        texts = [
            "Battery lasts 30 hours and sound clarity is awesome",
            "Battery lasts 30 hours and sound clarity is awesome",
            "Hinge cracked after six months of daily commute use",
        ]
        reps = deduplicate_texts(texts, similarity_threshold=0.85)
        self.assertEqual(reps[0], reps[1])
        self.assertNotEqual(reps[0], reps[2])

    def test_disclosure_and_ownership_duration(self) -> None:
        self.assertEqual(
            classify_commercial_disclosure("Great bass", "Buy via amzn.to/xyz"),
            "affiliate_only",
        )
        self.assertEqual(
            classify_commercial_disclosure("Review unit #ad", ""),
            "declared_sponsor",
        )
        self.assertEqual(
            classify_commercial_disclosure("Bought with my own money", ""),
            "self_purchased_claim",
        )
        bucket, conf = extract_ownership_duration("Using for 8 months daily", platform="reddit")
        self.assertEqual(bucket, "180d_plus")
        self.assertGreaterEqual(conf, 0.85)
        self.assertEqual(
            classify_evidence_type("reddit", "undetermined", bucket, conf),
            "long_term_owner",
        )

    def test_repeated_talking_points_detection(self) -> None:
        sources = [
            SourceRecord(
                id="yt1",
                product_id="p1",
                platform="youtube",
                external_id="e1",
                author_hash="c1",
                url="https://yt/1",
                raw_text="Lightweight wireless noise cancelling headphones with processor v1.",
                normalized_text="Lightweight wireless noise cancelling headphones with processor v1.",
                evidence_type="sponsored_creator",
                commercial_disclosure="declared_sponsor",
                ownership_duration_bucket="launch",
                ownership_confidence=0.45,
                specificity_score=0.5,
            ),
            SourceRecord(
                id="yt2",
                product_id="p1",
                platform="youtube",
                external_id="e2",
                author_hash="c2",
                url="https://yt/2",
                raw_text="Lightweight wireless noise cancelling headphones with integrated processor v1.",
                normalized_text="Lightweight wireless noise cancelling headphones with integrated processor v1.",
                evidence_type="independent_creator",
                commercial_disclosure="affiliate_only",
                ownership_duration_bucket="launch",
                ownership_confidence=0.45,
                specificity_score=0.5,
            ),
        ]
        clusters = detect_repeated_talking_points(
            sources,
            official_marketing_phrases=["lightweight wireless noise cancelling headphones"],
        )
        self.assertTrue(len(clusters) >= 1)
        self.assertEqual(clusters[0].creator_count, 2)
        self.assertTrue(clusters[0].matches_official_spec)


if __name__ == "__main__":
    unittest.main()
