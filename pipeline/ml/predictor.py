"""Supervised cross-product ML predictor with Empirical-Bayes shrinkage.

Predicts aspect scores for sparse aspects (1 <= n < 8) and brand-new products
(n = 0) across earbuds, headphones, smartphones, laptops, smartwatches, and tablets.
"""

from __future__ import annotations

import math
from typing import Any

import numpy as np
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import BayesianRidge, Ridge
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from pipeline.models import get_aspects_for_category

_SPEC_NUMERIC_COLS = [
    "log_price",
    "has_anc",
    "has_ldac",
    "has_dual_driver",
    "has_long_battery",
    "has_oled_display",
    "has_high_refresh",
    "has_fast_charge",
    "has_metal_build",
    "has_dedicated_gpu",
    "has_flagship_chip",
    "has_stylus_support",
    "product_prior",
    "category_prior",
]


def extract_spec_flags(official_phrases: list[str]) -> dict[str, int]:
    """Extract binary capability flags from official product spec phrases."""
    joined = " ".join(official_phrases).lower()
    return {
        "has_anc": int("anc" in joined or "noise cancel" in joined),
        "has_ldac": int("ldac" in joined or "hi-res" in joined or "hi-fi" in joined),
        "has_dual_driver": int("dual" in joined or "bamboo" in joined or "signature" in joined),
        "has_long_battery": int(
            any(
                tok in joined
                for tok in (
                    "14 days", "18 hours", "40 hour", "44 hour", "50 hour",
                    "70 hour", "75wh", "8000mah", "8840mah", "100 hour", "120 hour",
                )
            )
        ),
        "has_oled_display": int("oled" in joined or "amoled" in joined or "poled" in joined),
        "has_high_refresh": int("90hz" in joined or "120hz" in joined or "144hz" in joined),
        "has_fast_charge": int(
            any(tok in joined for tok in ("67w", "90w", "100w", "120w", "125w", "fast charg", "rapid charge", "flashcharge", "hypercharge"))
        ),
        "has_metal_build": int(
            any(tok in joined for tok in ("metal", "aluminum", "aluminium", "mil-spec", "military grade", "sapphire"))
        ),
        "has_dedicated_gpu": int("rtx" in joined or "dedicated" in joined or "graphics gpu" in joined),
        "has_flagship_chip": int(
            any(tok in joined for tok in ("snapdragon 8", "snapdragon 7+", "m2", "m3", "a16", "core ultra", "ryzen 7", "tensor"))
        ),
        "has_stylus_support": int("stylus" in joined or "pencil" in joined or "s pen" in joined or "smart pen" in joined),
    }


def _build_feature_row(
    product: dict[str, Any],
    aspect: str,
    product_mean_score: float,
    category_mean_score: float,
) -> dict[str, Any]:
    flags = extract_spec_flags(product.get("official_marketing_phrases", []))
    price_inr = max(int(product.get("price_inr", 5000)), 500)
    return {
        "category": product.get("category", "earbuds"),
        "brand": product.get("brand", "Other"),
        "aspect": aspect,
        "log_price": math.log1p(price_inr),
        **flags,
        "product_prior": product_mean_score,
        "category_prior": category_mean_score,
    }


def _make_estimator() -> tuple[Pipeline, Pipeline]:
    categorical_cols = ["category", "brand", "aspect"]
    preprocessor = ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_cols),
            ("num", StandardScaler(), _SPEC_NUMERIC_COLS),
        ]
    )
    ridge_pipe = Pipeline([("prep", preprocessor), ("model", Ridge(alpha=12.0))])
    bayes_pipe = Pipeline([("prep", preprocessor), ("model", BayesianRidge())])
    return ridge_pipe, bayes_pipe


class SupervisedAspectPredictor:
    """Ensemble of Ridge Regression + BayesianRidge with Leave-One-Out support."""

    def __init__(self) -> None:
        self.ridge_pipe: Pipeline | None = None
        self.rf_pipe: Pipeline | None = None
        self.global_mean: float = 72.0
        self.category_means: dict[str, float] = {}
        self.aspect_means: dict[str, float] = {}

    def fit(self, training_rows: list[dict[str, Any]]) -> "SupervisedAspectPredictor":
        """Fit supervised regressors on observed (product, aspect) records."""
        if not training_rows:
            return self

        import pandas as pd

        df = pd.DataFrame(training_rows)
        self.global_mean = float(df["target_score"].mean())
        self.category_means = df.groupby("category")["target_score"].mean().to_dict()
        self.aspect_means = df.groupby("aspect")["target_score"].mean().to_dict()

        feature_cols = ["category", "brand", "aspect", *_SPEC_NUMERIC_COLS]
        X = df[feature_cols]
        y = df["target_score"].to_numpy(dtype=float)
        weights = df["sample_weight"].to_numpy(dtype=float)

        ridge, bayes = _make_estimator()
        ridge.fit(X, y, model__sample_weight=weights)
        bayes.fit(X, y, model__sample_weight=weights)
        self.ridge_pipe = ridge
        self.rf_pipe = bayes
        return self

    def predict_aspect(
        self,
        product: dict[str, Any],
        aspect: str,
        observed_product_scores: dict[str, float] | None = None,
    ) -> float:
        """Predict an aspect score (0-100) for an existing sparse or brand-new product."""
        cat = product.get("category", "earbuds")
        cat_prior = float(self.category_means.get(cat, self.global_mean))

        if observed_product_scores:
            other_vals = [v for k, v in observed_product_scores.items() if k != aspect]
            prod_prior = float(np.mean(other_vals)) if other_vals else cat_prior
        else:
            prod_prior = cat_prior

        if self.ridge_pipe is None or self.rf_pipe is None:
            return round(float(self.aspect_means.get(aspect, prod_prior)), 1)

        import pandas as pd

        row = _build_feature_row(product, aspect, prod_prior, cat_prior)
        X_one = pd.DataFrame([row])
        pred_ridge = float(self.ridge_pipe.predict(X_one)[0])
        pred_bayes = float(self.rf_pipe.predict(X_one)[0])
        blended = 0.6 * pred_ridge + 0.4 * pred_bayes
        return round(max(15.0, min(98.0, blended)), 1)


def prepare_training_rows(
    catalog_observations: list[dict[str, Any]],
    min_authors_for_train: int = 2,
) -> list[dict[str, Any]]:
    """Convert raw catalog aspect stats into supervised training rows."""
    cat_scores: dict[str, list[float]] = {}
    prod_scores: dict[str, list[float]] = {}
    for item in catalog_observations:
        cat = item["product"].get("category", "earbuds")
        pid = item["product"]["id"]
        for _, stats in item["raw_aspect_stats"].items():
            if stats["sample_authors"] >= min_authors_for_train and stats["raw_score"] is not None:
                cat_scores.setdefault(cat, []).append(float(stats["raw_score"]))
                prod_scores.setdefault(pid, []).append(float(stats["raw_score"]))

    all_vals = [v for vals in cat_scores.values() for v in vals]
    global_avg = float(np.mean(all_vals)) if all_vals else 72.0

    rows: list[dict[str, Any]] = []
    for item in catalog_observations:
        product = item["product"]
        pid = product["id"]
        cat = product.get("category", "earbuds")
        cat_avg = float(np.mean(cat_scores[cat])) if cat_scores.get(cat) else global_avg
        p_vals = prod_scores.get(pid, [])
        p_avg = float(np.mean(p_vals)) if p_vals else cat_avg

        for aspect, stats in item["raw_aspect_stats"].items():
            n_auth = int(stats["sample_authors"])
            raw = stats["raw_score"]
            if n_auth >= min_authors_for_train and raw is not None:
                other_vals = [
                    float(s["raw_score"])
                    for a, s in item["raw_aspect_stats"].items()
                    if a != aspect
                    and s["sample_authors"] >= min_authors_for_train
                    and s["raw_score"] is not None
                ]
                prod_prior = float(np.mean(other_vals)) if other_vals else p_avg
                row = _build_feature_row(product, aspect, prod_prior, cat_avg)
                row["product_id"] = pid
                row["target_score"] = float(raw)
                row["sample_weight"] = min(float(n_auth), 10.0) / 10.0
                rows.append(row)
    return rows


def blend_observed_with_ml_prior(
    observed_score: float | None,
    sample_authors: int,
    ml_predicted_score: float,
    verified_threshold: int = 8,
    smoothing_k: float = 5.0,
) -> dict[str, Any]:
    """Combine partial owner evidence with supervised ML prior via Empirical Bayes."""
    if sample_authors >= verified_threshold and observed_score is not None:
        return {
            "score": round(observed_score, 1),
            "evidence_tier": "verified_owners",
            "badge_label": f"Verified by {sample_authors} owners",
            "measured_score": round(observed_score, 1),
            "ml_predicted_score": round(ml_predicted_score, 1),
        }

    if sample_authors > 0 and observed_score is not None:
        blended = (
            sample_authors * observed_score + smoothing_k * ml_predicted_score
        ) / (sample_authors + smoothing_k)
        return {
            "score": round(blended, 1),
            "evidence_tier": "early_estimate",
            "badge_label": f"Early estimate ({sample_authors} owners + AI)",
            "measured_score": round(observed_score, 1),
            "ml_predicted_score": round(ml_predicted_score, 1),
        }

    return {
        "score": round(ml_predicted_score, 1),
        "evidence_tier": "ai_forecast",
        "badge_label": "AI forecast from similar models",
        "measured_score": None,
        "ml_predicted_score": round(ml_predicted_score, 1),
    }


def evaluate_leave_one_product_out(
    catalog_observations: list[dict[str, Any]],
) -> dict[str, Any]:
    """Evaluate supervised aspect prediction via Leave-One-Product-Out CV."""
    rows = prepare_training_rows(catalog_observations, min_authors_for_train=2)
    if len(rows) < 6:
        return {"cv_samples": len(rows), "lopo_mae": None, "lopo_rmse": None}

    product_ids = sorted({r["product_id"] for r in rows})
    errors: list[float] = []

    for held_out_pid in product_ids:
        train_rows = [r for r in rows if r["product_id"] != held_out_pid]
        test_rows = [r for r in rows if r["product_id"] == held_out_pid]
        if len(train_rows) < 4 or not test_rows:
            continue

        model = SupervisedAspectPredictor().fit(train_rows)
        held_item = next(
            item["product"] for item in catalog_observations if item["product"]["id"] == held_out_pid
        )
        for tr in test_rows:
            pred = model.predict_aspect(held_item, tr["aspect"], observed_product_scores=None)
            errors.append(pred - tr["target_score"])

    if not errors:
        return {"cv_samples": 0, "lopo_mae": None, "lopo_rmse": None}

    arr = np.array(errors, dtype=float)
    return {
        "cv_samples": len(errors),
        "cv_products": len(product_ids),
        "lopo_mae": round(float(np.mean(np.abs(arr))), 2),
        "lopo_rmse": round(float(np.sqrt(np.mean(arr ** 2))), 2),
    }


def build_predictor_from_catalog(
    catalog_observations: list[dict[str, Any]],
) -> SupervisedAspectPredictor:
    """Train the global supervised predictor across all available catalog observations."""
    rows = prepare_training_rows(catalog_observations, min_authors_for_train=2)
    return SupervisedAspectPredictor().fit(rows)


def predict_new_product_profile(
    predictor: SupervisedAspectPredictor,
    product: dict[str, Any],
) -> dict[str, dict[str, Any]]:
    """Predict the 7 category-specific aspect scores for a brand-new unseen product."""
    result: dict[str, dict[str, Any]] = {}
    for aspect in get_aspects_for_category(product.get("category")):
        pred_score = predictor.predict_aspect(product, aspect, observed_product_scores=None)
        result[aspect] = {
            "status": "ok",
            "evidence_tier": "ai_forecast",
            "badge_label": "AI forecast from similar models",
            "score": pred_score,
            "measured_score": None,
            "ml_predicted_score": pred_score,
            "sample_authors": 0,
            "ci_95": None,
            "evidence_ids": [],
        }
    return result
