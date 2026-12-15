# Evaluation Protocol (4 Pillars)

To prove BeyondHype outperforms generic LLM prompts and simple sentiment averages, every release must evaluate four layers:

## 1. ML & Information Extraction
- Maintain a manually annotated gold benchmark (~350–500 snippets across the 10–15 curated audio products).
- **Strict Split Rule:** Split train/test at the **product** or **creator** level—never random comment splits—to avoid topic/author leakage.
- Metrics: Precision, Recall, and Macro-F1 for commercial disclosure, ownership duration, and Hinglish aspect sentiment.

## 2. Statistical Robustness
- Sensitivity delta: difference between unweighted cohort positive rates and confidence/specificity-weighted rates.
- Sample coverage: % of aspects meeting the $n \ge 8$ evidence threshold.
- Clustered bootstrap CI width per product and aspect.

## 3. AI Grounding & Citation Validity
- Automated validator checks:
  - 100% of cited `evidence_id` values exist in the product's retrieved evidence set.
  - Zero hallucinated numerical percentages outside the computed JSON metrics.
- Human audit check: Does each cited quote genuinely entail the summarized claim?

## 4. Competitive & Consumer Benchmarking
Compare three systems on the same curated products:
1. Traditional aggregate sentiment baseline
2. Standalone single-prompt Gemini / ChatGPT summary
3. Full BeyondHype pipeline
