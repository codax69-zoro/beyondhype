# BeyondHype — Product Intelligence & Ownership Analytics

> **Know the product beyond the launch.**

BeyondHype is an evidence-based product intelligence platform that analyzes how product performance, user satisfaction, and reliability evolve across the ownership lifecycle—helping Indian buyers make confident, personalized purchasing decisions.

## Core Pillars
1. **Hype vs. Reality Divergence:** Compares creator launch sentiment against short-term and long-term owner cohorts without assuming creator dishonesty.
2. **Ownership Lifecycle Cohorts:** Tracks aspect-level shifts across Launch, `<30d`, `30–90d`, `90–180d`, and `180d+` usage windows.
3. **Evidence Transparency:** Separates commercial disclosures, repeated talking points, and Hinglish-normalized citations—enforcing an `Insufficient Data` guard ($n < 8$).
4. **Personalized Suitability:** Multi-Criteria Decision Analysis (MCDA) ranking products for *Music Lovers*, *Office Calls*, *Travellers*, or custom priorities.

## Evaluation Snapshot (24 Held-Out Samples across 6 Product Groups)
- **Commercial Disclosure Macro-F1:** `1.00`
- **Ownership Duration Macro-F1:** `1.00`
- **Hinglish Aspect Sentiment Macro-F1:** `0.9583`
- **Citation & Numeric Grounding Validation:** `100%` across all 12 curated audio products

## Repository Layout
```text
beyondhype/
├── .github/                # PR templates, issue templates, CODEOWNERS, CI workflow
├── backend/                # FastAPI service, SQLite/PostgreSQL persistence, grounding validator
├── data/                   # Curated 12-product India audio catalog, pilot fixture, gold benchmark
├── docs/                   # SPEC.md, VALIDATION_WEEK1.md, EVALUATION.md
├── frontend/               # 5-page Next.js + Tailwind CSS + Recharts consumer UI
├── notebooks/              # Executed EDA, benchmark evaluation, and sensitivity ablation notebooks
├── pipeline/               # Cleaning, NLP classifiers, permitted ingestion, stats engine, eval
└── tests/                  # Unit, ingestion, evaluation, API, and grounding tests
```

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

### 3. Permitted Data Ingestion (Optional Live APIs)
Copy `.env.example` to `.env`, add your authorized `YOUTUBE_API_KEY`, `REDDIT_CLIENT_ID`, and `REDDIT_CLIENT_SECRET`, then run:
```powershell
python -m pipeline.ingestion.ingest_cli --all --source all
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for branch naming, scientific integrity, and PR rules.
