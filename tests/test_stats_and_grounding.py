"""Tests for statistical engine, grounding validator, evaluation, and FastAPI endpoints."""

import unittest

from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.services.report_service import get_product_report
from backend.app.validators.grounding import validate_grounded_summary
from pipeline.eval.run_eval import evaluate_nlp_pipeline
from pipeline.ingestion.reddit_client import fetch_reddit_product_evidence
from pipeline.ingestion.youtube_client import fetch_youtube_product_evidence
from pipeline.ml.predictor import blend_observed_with_ml_prior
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

    def test_ingestion_requires_explicit_credentials(self) -> None:
        with self.assertRaises(RuntimeError):
            fetch_youtube_product_evidence("sony-wh-ch720n", "Sony WH-CH720N", api_key="")
        with self.assertRaises(RuntimeError):
            fetch_reddit_product_evidence("sony-wh-ch720n", "Sony WH-CH720N")

    def test_empirical_bayes_ml_blending_tiers(self) -> None:
        verified = blend_observed_with_ml_prior(82.0, 10, 70.0)
        self.assertEqual(verified["evidence_tier"], "verified_owners")
        self.assertEqual(verified["score"], 82.0)

        early = blend_observed_with_ml_prior(80.0, 3, 60.0, smoothing_k=5.0)
        self.assertEqual(early["evidence_tier"], "early_estimate")
        self.assertAlmostEqual(early["score"], 67.5, places=1)

        forecast = blend_observed_with_ml_prior(None, 0, 73.4)
        self.assertEqual(forecast["evidence_tier"], "ai_forecast")
        self.assertEqual(forecast["score"], 73.4)

    def test_eval_benchmark_runs(self) -> None:
        metrics = evaluate_nlp_pipeline()
        self.assertEqual(metrics["benchmark_samples"], 36)
        self.assertGreaterEqual(metrics["disclosure_macro_f1"], 0.85)
        self.assertGreaterEqual(metrics["duration_macro_f1"], 0.85)
        self.assertGreaterEqual(metrics["aspect_polarity_macro_f1"], 0.8)
        self.assertIsNotNone(metrics["supervised_predictor_lopo_cv"]["lopo_mae"])
        self.assertEqual(len(metrics["grounding_and_ablation"]), 42)
        self.assertTrue(all(g["validated"] for g in metrics["grounding_and_ablation"]))

    def test_fastapi_endpoints(self) -> None:
        client = TestClient(app)

        health = client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["status"], "ok")

        products = client.get("/products")
        self.assertEqual(products.status_code, 200)
        self.assertEqual(len(products.json()), 42)

        laptops = client.get("/products?category=laptops")
        self.assertEqual(laptops.status_code, 200)
        self.assertEqual(len(laptops.json()), 10)

        report = client.get("/products/sony-wh-ch720n/report?preset=music_lover")
        self.assertEqual(report.status_code, 200)
        body = report.json()
        self.assertTrue(body["summary"]["validated"])
        self.assertIn("divergence", body["metrics"])
        self.assertIn("dealbreakers", body["metrics"])

        phone_report = client.get("/products/google-pixel-8a/report")
        self.assertEqual(phone_report.status_code, 200)
        self.assertIn("camera_quality", phone_report.json()["metrics"]["aspects"])

        cmp_resp = client.get("/compare?product_a=sony-wh-ch720n&product_b=oneplus-buds-3")
        self.assertEqual(cmp_resp.status_code, 200)
        self.assertIn("product_a", cmp_resp.json())

        missing = client.get("/products/nonexistent/report")
        self.assertEqual(missing.status_code, 404)

        rec = client.post("/recommend?category=laptops", json={"preset": "office_calls"})
        self.assertEqual(rec.status_code, 200)
        ranked = rec.json()
        self.assertEqual(len(ranked), 10)
        top = ranked[0]
        self.assertIsNotNone(top["suitability"]["suitability_score"])
        self.assertGreaterEqual(top["suitability"]["suitability_score"], 0.0)
        self.assertLessEqual(top["suitability"]["suitability_score"], 100.0)

        fb_post = client.post(
            "/ownership-feedback",
            json={
                "product_id": "sony-wh-ch720n",
                "stage_day": 180,
                "price_paid_inr": 8999,
                "aspect_ratings": {"sound_quality": 5, "build_durability": 3},
                "issues_text": "Sound stays great, cushions show mild wear.",
            },
        )
        self.assertEqual(fb_post.status_code, 201)
        fb_list = client.get("/ownership-feedback?product_id=sony-wh-ch720n")
        self.assertEqual(fb_list.status_code, 200)
        self.assertGreaterEqual(len(fb_list.json()), 1)

        pred_resp = client.post(
            "/predict-product",
            json={
                "name": "OnePlus Buds 4 Concept",
                "brand": "OnePlus",
                "category": "earbuds",
                "price_inr": 5999,
                "has_anc": True,
                "has_ldac": True,
                "has_dual_driver": True,
                "has_long_battery": True,
                "preset": "music_lover",
            },
        )
        self.assertEqual(pred_resp.status_code, 200)
        pred_body = pred_resp.json()
        self.assertEqual(len(pred_body["aspects"]), 7)
        self.assertIsNotNone(pred_body["suitability"]["suitability_score"])
        self.assertGreaterEqual(len(pred_body["closest_existing_models"]), 1)

        laptop_pred = client.post(
            "/predict-product",
            json={
                "name": "Lenovo IdeaPad Pro 5i",
                "brand": "Lenovo",
                "category": "laptops",
                "price_inr": 89990,
                "has_oled_display": True,
                "has_high_refresh": True,
                "has_metal_build": True,
                "has_flagship_chip": True,
                "has_long_battery": True,
                "preset": "creator_power",
            },
        )
        self.assertEqual(laptop_pred.status_code, 200)
        self.assertIn("keyboard_trackpad", laptop_pred.json()["aspects"])

        ml_resp = client.get("/ml-metrics")
        self.assertEqual(ml_resp.status_code, 200)
        self.assertIsNotNone(ml_resp.json()["lopo_mae"])


if __name__ == "__main__":
    unittest.main()
