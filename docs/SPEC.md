# BeyondHype — Product Intelligence & Ownership Analytics Specification

**Tagline:** *Know the product beyond the launch.*

## 1. Purpose & Core Shift
BeyondHype is an evidence-based product intelligence platform analyzing how product performance, user satisfaction, and reliability evolve across the ownership lifecycle. Instead of trying to prove creators are dishonest, BeyondHype answers:
1. What was promised at launch vs. what owners experience over time?
2. Which specific product aspects drive satisfaction changes after 30, 90, 180, or 365 days?
3. What commercial disclosures and repeated talking points appear in media coverage?
4. What minority severe issues ("silent dealbreakers") affect specific buyer profiles?
5. Is this product suitable for an individual buyer's weighted priorities?

## 2. MVP Scope (Earbuds & Wireless Headphones — India)
- **Curated Catalog:** 10–15 popular earbuds and over-ear wireless headphones in India (₹1,500–₹25,000).
- **7 Core Capabilities:**
  1. Creator–Owner Sentiment Divergence ($G = P_{\text{owner}} - P_{\text{creator}}$)
  2. Ownership Lifecycle Cohorts (`launch`, `lt_30d`, `30_90d`, `90_180d`, `180d_plus`)
  3. Aspect-Level Intelligence across 7 aspects (`sound_quality`, `anc`, `comfort`, `battery_longevity`, `mic_quality`, `build_durability`, `after_sales_service`) with `Insufficient Data` guard ($n < 8$)
  4. Personalized Product Suitability via Multi-Criteria Decision Analysis (MCDA)
  5. Commercial Relationship Disclosure & Repeated Talking-Point Analysis
  6. Silent Dealbreaker Risk Ranking ($D = F \times S \times R \times C$)
  7. Clickable Evidence & Product Comparison

## 3. Statistical & AI Principles
- Separate `ownership_duration`, `ownership_confidence`, `specificity_score`, `source_independence`, and `commercial_disclosure` instead of multiplying subjective weights ($W = T \times S \times H \times V$).
- Always compute unweighted and weighted estimates plus sensitivity delta.
- Use author/source-level clustered bootstrapping for confidence intervals.
- Python computes every score; Gemini synthesizes verified JSON outputs strictly referencing real `evidence_id` values.
