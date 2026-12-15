# Contributing & Repository Rules

BeyondHype follows strict engineering and scientific-integrity rules so every metric remains reproducible and interview-defensible.

## 1. Git Workflow & Branch Rules
- **Protected `main` branch:** Never commit experimental code directly to `main` once the remote repo is live. Open a branch and merge via Pull Request after CI passes.
- **Branch Naming:**
  - `feat/<short-name>` — new pipeline, statistical, API, or UI features
  - `fix/<short-name>` — bug fixes
  - `data/<short-name>` — dataset curation, schema migrations, or annotation updates
  - `docs/<short-name>` — specification, README, or evaluation documentation
- **Commit Messages:** Use Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`).

## 2. Scientific & Data Integrity Rules
1. **Deterministic Computation First:** All divergence scores, cohort metrics, confidence intervals, dealbreaker rankings, and suitability scores must be computed in Python/SQL. LLMs (Gemini) only format and summarize verified JSON outputs.
2. **Evidence Grounding:** Every generated summary bullet must cite valid `evidence_id` records present in the database, and no unverified percentages may appear.
3. **No Unsupported Claims:**
   - Do not equate affiliate links or shared phrasing with dishonesty—report *Commercial Disclosure* and *Repeated Talking Points*.
   - Do not report online complaint shares as absolute product failure rates.
   - Display `Insufficient Data` whenever an aspect has fewer than 8 independent sources.
4. **Zero Data Leakage in Evaluation:** Always split train/validation/test sets at the **product** or **creator** level, never randomly by comment.
5. **Permitted Data Only:** Only ingest data via authorized APIs, official transcripts/datasets, or explicit first-party user submissions. Never commit `.env` files or API keys.

## 3. Verification Before Every Commit
```powershell
python -m compileall -q pipeline backend tests
python -m unittest discover -s tests -v
```
