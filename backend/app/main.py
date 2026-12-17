"""FastAPI application entry point for BeyondHype."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from backend.app.db.database import get_product
from backend.app.schemas import (
    OwnershipFeedbackRequest,
    PredictProductRequest,
    PriorityProfileRequest,
)
from backend.app.services.report_service import (
    compare_products,
    get_ml_cv_metrics,
    get_product_report,
    list_ownership_feedback,
    load_curated_products,
    predict_unseen_product,
    recommend_products,
    save_ownership_feedback,
    warm_caches,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    warm_caches()
    yield


app = FastAPI(
    title="BeyondHype API",
    description="Real Buyer Reviews & Predictive Tech Guide",
    version="0.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check() -> dict[str, str]:
    """Liveness check endpoint."""
    return {"status": "ok", "service": "beyondhype"}


@app.get("/products")
def list_products(category: str | None = None) -> list[dict]:
    """List curated products, optionally filtered by category."""
    return load_curated_products(category=category)


@app.get("/products/{product_id}/report")
def read_product_report(
    product_id: str,
    preset: str | None = Query(default="balanced"),
) -> dict:
    """Return full deterministic metrics, ML priors, and grounded summary."""
    report = get_product_report(product_id, preset=preset)
    if not report:
        raise HTTPException(status_code=404, detail="Product not found")
    return report


@app.get("/compare")
def compare_two_products(
    product_a: str,
    product_b: str,
    preset: str | None = Query(default="balanced"),
) -> dict:
    """Compare two curated products side by side."""
    result = compare_products(product_a, product_b, preset=preset)
    if not result:
        raise HTTPException(status_code=404, detail="One or both products not found")
    return result


@app.post("/recommend")
def recommend_by_priorities(
    profile: PriorityProfileRequest,
    max_price_inr: int | None = Query(default=None, gt=0),
    category: str | None = Query(default=None),
) -> list[dict]:
    """Rank curated products according to personalized priority weights."""
    return recommend_products(
        preset=profile.preset,
        overrides=profile.priorities,
        max_price_inr=max_price_inr,
        category=category,
    )


@app.post("/predict-product")
def predict_new_product(request: PredictProductRequest) -> dict:
    """Predict all 7 aspect scores and fit for a brand-new unseen audio gadget."""
    return predict_unseen_product(request.model_dump())


@app.get("/ml-metrics")
def read_ml_metrics() -> dict:
    """Return Leave-One-Product-Out CV accuracy for the supervised predictor."""
    return get_ml_cv_metrics()


@app.get("/ownership-feedback")
def read_ownership_feedback(product_id: str | None = None) -> list[dict]:
    """List first-party ownership feedback submissions."""
    return list_ownership_feedback(product_id=product_id)


@app.post("/ownership-feedback", status_code=201)
def submit_ownership_feedback(feedback: OwnershipFeedbackRequest) -> dict:
    """Submit a Day 0/30/90/180/365 first-party ownership experience report."""
    if not get_product(feedback.product_id):
        raise HTTPException(status_code=404, detail="Product not found")
    return save_ownership_feedback(feedback.model_dump())
