"""Four-pillar benchmark evaluation and baseline ablation runner for BeyondHype."""

import json
from pathlib import Path
from typing import Any

from sklearn.metrics import f1_score

from backend.app.services.report_service import (
    get_ml_cv_metrics,
    get_product_report,
    load_curated_products,
)
from pipeline.cleaning.normalizer import normalize_hinglish_text
from pipeline.models import SourceRecord
from pipeline.nlp.aspect_extractor import extract_aspect_mentions
from pipeline.nlp.classifier import (
    classify_commercial_disclosure,
    classify_evidence_type,
    compute_specificity_score,
    extract_ownership_duration,
)

ROOT_DIR = Path(__file__).resolve().parents[2]
GOLD_PATH = ROOT_DIR / "data" / "gold_benchmark.json"


def evaluate_nlp_pipeline(gold_path: Path = GOLD_PATH) -> dict[str, Any]:
    """Evaluate disclosure, ownership duration, and aspect sentiment on held-out items."""
    with gold_path.open("r", encoding="utf-8") as handle:
        items = json.load(handle)

    disc_true, disc_pred = [], []
    dur_true, dur_pred = [], []
    pol_true, pol_pred = [], []

    for row in items:
        norm = normalize_hinglish_text(row["raw_text"])
        disc = classify_commercial_disclosure(norm, row.get("description", ""))
        dur, conf = extract_ownership_duration(norm, platform=row["platform"])
        spec = compute_specificity_score(norm)
        ev_type = classify_evidence_type(row["platform"], disc, dur, conf)

        src = SourceRecord(
            id=row["id"],
            product_id=row["held_out_group"],
            platform=row["platform"],
            external_id=row["id"],
            author_hash=row["id"],
            url="https://example.com",
            raw_text=row["raw_text"],
            normalized_text=norm,
            evidence_type=ev_type,
            commercial_disclosure=disc,
            ownership_duration_bucket=dur,
            ownership_confidence=conf,
            specificity_score=spec,
        )
        mentions = extract_aspect_mentions(src, category=row.get("category"))
        matched = [m for m in mentions if m.aspect == row["expected_aspect"]]
        if not matched:
            pred_polarity = "missing"
        else:
            pred_polarity = "positive" if matched[0].sentiment_score > 0.05 else "negative"

        disc_true.append(row["expected_disclosure"])
        disc_pred.append(disc)
        dur_true.append(row["expected_duration"])
        dur_pred.append(dur)
        pol_true.append(row["expected_polarity"])
        pol_pred.append(pred_polarity)

    grounding_and_ablation = []
    for product in load_curated_products():
        pid = product["id"]
        rep = get_product_report(pid)
        if not rep:
            continue
        metrics = rep["metrics"]
        div = metrics["divergence"]
        cohorts = metrics["lifecycle_cohorts"]
        long_term = next((c["positive_pct"] for c in cohorts if c["bucket"] == "180d_plus"), None)
        naive_aggregate_pct = round(
            (div["creator_positive_pct"] + div["owner_positive_pct"]) / 2.0, 1
        )
        grounding_and_ablation.append(
            {
                "product_id": pid,
                "validated": rep["summary"]["validated"],
                "naive_aggregate_pct": naive_aggregate_pct,
                "creator_pct": div["creator_positive_pct"],
                "owner_pct": div["owner_positive_pct"],
                "long_term_180d_pct": long_term,
                "divergence_pts": div["divergence_pts"],
                "sensitivity_delta_pts": div["sensitivity_delta_pts"],
                "top_dealbreaker": (
                    metrics["dealbreakers"][0]["aspect"] if metrics["dealbreakers"] else None
                ),
            }
        )

    return {
        "benchmark_samples": len(items),
        "held_out_groups": len({r["held_out_group"] for r in items}),
        "disclosure_macro_f1": round(
            float(f1_score(disc_true, disc_pred, average="macro", zero_division=0)), 4
        ),
        "duration_macro_f1": round(
            float(f1_score(dur_true, dur_pred, average="macro", zero_division=0)), 4
        ),
        "aspect_polarity_macro_f1": round(
            float(f1_score(pol_true, pol_pred, average="macro", zero_division=0)), 4
        ),
        "supervised_predictor_lopo_cv": get_ml_cv_metrics(),
        "grounding_and_ablation": grounding_and_ablation,
    }


if __name__ == "__main__":
    print(json.dumps(evaluate_nlp_pipeline(), indent=2))
