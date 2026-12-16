# BeyondHype — Real Buyer Reviews & Predictive Tech Guide

> **See how tech actually holds up after months of real use.**

BeyondHype is an evidence-led product intelligence platform that analyzes how **smartphones, laptops, earbuds, headphones, smartwatches, and tablets** hold up across the ownership lifecycle—combining verified owner experiences with supervised ML priors for newer releases.

## Scale & Capabilities
- **42 Curated Devices across 21 Brands & 6 Categories** (Earbuds, Headphones, Smartphones, Laptops, Smartwatches, Tablets)
- **Hype vs. Reality Divergence:** Compares creator launch sentiment against short-term and long-term owner cohorts without assuming creator dishonesty.
- **Ownership Lifecycle Cohorts:** Tracks sentiment shifts across Day 1, `< 1 Month`, `1–3 Months`, `3–6 Months`, and `6+ Months` usage windows.
- **Supervised ML Cross-Product Predictor:** `Ridge` + `BayesianRidge` ensemble with Empirical-Bayes shrinkage ($k=5$) to blend sparse reviews and forecast brand-new devices via `POST /predict-product`.
- **Google Stitch Editorial UI:** Warm ivory (`#FAFAF1`), muted sage (`#3D5340`), dusty terracotta (`#8A4F38`), and `Crimson Pro` + `PT Sans` + `Spline Sans Mono` typography.

## Evaluation Snapshot (36 Held-Out Samples across 16 Product Groups)
- **Commercial Disclosure Macro-F1:** `1.00`
- **Ownership Duration Macro-F1:** `1.00`
- **Hinglish Aspect Sentiment Macro-F1:** `0.9717`
- **Supervised Predictor Leave-One-Product-Out CV:** `209` samples across `42` products (`lopo_mae: 22.65`, `lopo_rmse: 27.89`)
- **Citation & Numeric Grounding Validation:** `100%` across all `42` products

## Quickstart

### 1. Backend & Pipeline (FastAPI + SQLite/PostgreSQL)
```powershell
pip install -r requirements.txt
python -m unittest discover -s tests -v
python -m pipeline.eval.run_eval
uvicorn backend.app.main:app --reload
```

### 2. Frontend (Next.js)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` (with FastAPI running on `http://127.0.0.1:8000`).

See [CONTRIBUTING.md](CONTRIBUTING.md) for branch naming, scientific integrity, and PR rules.
