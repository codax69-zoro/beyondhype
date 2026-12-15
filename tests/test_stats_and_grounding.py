"""Tests for statistical engine, grounding validator, and FastAPI endpoints."""

import unittest

from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.services.report_service import get_product_report
from backend.app.validators.grounding import validate_grounded_summary
from pipeline.models import AspectMention
from pipeline.stats.engine import (
    PERSONA_PRESETS,
    compute_aspect_breakdown,
    compute_personalized_suitability,
)


class TestStatsGroundingAndAPI(unittest.TestCase):
    def test_insufficient_data_guard_enforced(self) -> None:
        mentions = [
            AspectMention(
                id=f"m{i}",
                source_id=f"s{i}",
                product_id="p1",
                author_hash=f"auth{i}",
                aspect="anc",
                sentiment_score=0.8,
                severity="low",
                quote_span="ANC works well",
                url="https://example.com",
                evidence_type="long_term_owner",
                ownership_duration_bucket="180d_plus",
                ownership_confidence=0.9,
                specificity_score=0.7,
            )
            for i in range(4)
        ]
        breakdown = compute_aspect_breakdown(mentions, min_samples=8)
        self.assertEqual(breakdown["anc"]["status"], "insufficient_data")
        self.assertIsNone(breakdown["anc"]["score"])

    def test_personalization_changes_score_by_persona(self) -> None:
        report = get_product_report("sony-wh-ch720n", preset="music_lover")
        self.assertIsNotNone(report)
        aspects = report["metrics"]["aspects"]
        music_fit = compute_personalized_suitability(aspects, PERSONA_PRESETS["music_lover"])
        office_fit = compute_personalized_suitability(aspects, PERSONA_PRESETS["office_calls"])
        # Sound quality is strong while mic/build lag in sample data, so music_lover > office_calls
        self.assertGreater(music_fit["suitability_score"], office_fit["suitability_score"])

    def test_grounding_validator_rejects_hallucinations(self) -> None:
        metrics = {"divergence": {"creator_positive_pct": 90.0}}
        valid_ids = {"src-1"}

        ok, errs = validate_grounded_summary(
            [{"text": "Creators are 90.0% positive.", "evidence_ids": ["src-1"]}],
            valid_ids,
            metrics,
        )
        self.assertTrue(ok, msg=f"Unexpected errors: {errs}")

        bad_num_ok, bad_num_errs = validate_grounded_summary(
            [{"text": "Creators are 99.5% positive.", "evidence_ids": ["src-1"]}],
            valid_ids,
            metrics,
        )
        self.assertFalse(bad_num_ok)
        self.assertTrue(any("ungrounded number" in e for e in bad_num_errs))

        bad_id_ok, bad_id_errs = validate_grounded_summary(
            [{"text": "Creators are 90.0% positive.", "evidence_ids": ["fake-id"]}],
            valid_ids,
            metrics,
        )
        self.assertFalse(bad_id_ok)
        self.assertTrue(any("unknown evidence_ids" in e for e in bad_id_errs))

    def test_fastapi_endpoints(self) -> None:
        client = TestClient(app)

        health = client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["status"], "ok")

        products = client.get("/products")
        self.assertEqual(products.status_code, 200)
        self.assertEqual(len(products.json()), 12)

        report = client.get("/products/sony-wh-ch720n/report?preset=music_lover")
        self.assertEqual(report.status_code, 200)
        body = report.json()
        self.assertTrue(body["summary"]["validated"])
        self.assertIn("divergence", body["metrics"])
        self.assertIn("dealbreakers", body["metrics"])

        missing = client.get("/products/nonexistent/report")
        self.assertEqual(missing.status_code, 404)

        rec = client.post("/recommend", json={"preset": "music_lover"})
        self.assertEqual(rec.status_code, 200)
        self.assertEqual(rec.json()[0]["product"]["id"], "sony-wh-ch720n")


if __name__ == "__main__":
    unittest.main()
