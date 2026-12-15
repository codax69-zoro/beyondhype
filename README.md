# BeyondHype — Product Intelligence & Ownership Analytics

> **Know the product beyond the launch.**

BeyondHype is an evidence-based product intelligence platform that analyzes how product performance, user satisfaction, and reliability evolve across the ownership lifecycle—helping Indian buyers make confident, personalized purchasing decisions.

## Core Pillars
1. **Hype vs. Reality Divergence:** Compares creator launch sentiment against short-term and long-term owner cohorts without assuming creator dishonesty.
2. **Ownership Lifecycle Cohorts:** Tracks aspect-level shifts across Launch, `<30d`, `30–90d`, `90–180d`, and `180d+` usage windows.
3. **Evidence Transparency:** Separates commercial disclosures, repeated talking points, and Hinglish-normalized citations—enforcing an `Insufficient Data` guard ($n < 8$).
4. **Personalized Suitability:** Multi-Criteria Decision Analysis (MCDA) ranking products for *Music Lovers*, *Office Calls*, *Travellers*, or custom priorities.

## Repository Layout
```text
beyondhype/
├── .github/                # PR templates, issue templates, CODEOWNERS, CI workflow
├── backend/                # FastAPI service, PostgreSQL schema, grounding validator
├── data/                   # Curated 12-product India audio catalog & pilot fixture
├── docs/                   # SPEC.md, VALIDATION_WEEK1.md, EVALUATION.md
├── pipeline/               # Hinglish normalization, NLP classifiers, statistical engine
└── tests/                  # Deterministic unit, pipeline, API, and grounding tests
```

## Quickstart
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m unittest discover -s tests -v
uvicorn backend.app.main:app --reload
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for branch naming, scientific integrity, and PR rules.
