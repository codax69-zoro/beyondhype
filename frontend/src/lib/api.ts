export type Category = "earbuds" | "headphones";
export type PriorityLevel = "low" | "medium" | "high" | "essential";
export type PresetKey = "balanced" | "music_lover" | "office_calls" | "traveller";
export type EvidenceTier = "verified_owners" | "early_estimate" | "ai_forecast" | "insufficient_data";

export const ASPECT_LABELS: Record<string, string> = {
  sound_quality: "Sound Quality",
  anc: "Noise Cancellation",
  comfort: "Comfort & Fit",
  battery_longevity: "Battery Life",
  mic_quality: "Mic & Call Quality",
  build_durability: "Build Quality",
  after_sales_service: "Customer Service",
};

export const DURATION_LABELS: Record<string, string> = {
  launch: "Day 1",
  lt_30d: "Under 1 Month",
  "30_90d": "1–3 Months",
  "90_180d": "3–6 Months",
  "180d_plus": "6+ Months",
};

export const DISCLOSURE_LABELS: Record<string, string> = {
  declared_sponsor: "Paid Sponsorship",
  affiliate_only: "Affiliate Link",
  self_purchased_claim: "Bought It Myself",
  undetermined: "Not Mentioned",
};

export const PLATFORM_LABELS: Record<string, string> = {
  youtube: "YouTube Review",
  youtube_comment: "YouTube Owner Comment",
  reddit: "Reddit Owner",
  first_party: "Community Check-In",
};

export const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  low: "Don't Care",
  medium: "Nice to Have",
  high: "Important",
  essential: "Must Have",
};

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: Category;
  price_inr: number;
  launch_date?: string;
  official_marketing_phrases: string[];
}

export interface EvidenceItem {
  id: string;
  platform: string;
  url: string;
  evidence_type: string;
  commercial_disclosure: string;
  ownership_duration_bucket: string;
  quote: string;
}

export interface AspectInfo {
  status: "ok" | "insufficient_data";
  evidence_tier?: EvidenceTier;
  badge_label?: string;
  score: number | null;
  measured_score?: number | null;
  ml_predicted_score?: number | null;
  sample_authors: number;
  ci_95: [number, number] | null;
  evidence_ids: string[];
}

export interface ProductReportResponse {
  metrics: {
    product: Product;
    total_raw_sources: number;
    independent_sources: number;
    deduplicated_removed: number;
    divergence: {
      creator_positive_pct: number;
      owner_positive_pct: number;
      owner_weighted_positive_pct: number;
      divergence_pts: number;
      sensitivity_delta_pts: number;
      owner_ci_95: [number, number];
      creator_author_count: number;
      owner_author_count: number;
    };
    lifecycle_cohorts: Array<{
      bucket: string;
      positive_pct: number | null;
      sample_authors: number;
      status: string;
    }>;
    aspects: Record<string, AspectInfo>;
    dealbreakers: Array<{
      aspect: string;
      dealbreaker_score: number;
      severity_label?: string;
      reported_authors: number;
      sampled_authors: number;
      summary_note: string;
      evidence_ids: string[];
    }>;
    suitability: {
      suitability_score: number | null;
      verdict: string;
      compromises: string[];
      missing_high_priority_aspects: string[];
      forecast_aspects_used?: number;
    };
    commercial_breakdown: Record<string, number>;
    repeated_talking_points: Array<{
      id: string;
      representative_phrase: string;
      creator_count: number;
      total_creators: number;
      matches_official_spec: boolean;
      member_source_ids: string[];
    }>;
    evidence_lookup: Record<string, EvidenceItem>;
  };
  summary: {
    mode: string;
    validated: boolean;
    bullets: Array<{ text: string; evidence_ids: string[] }>;
  };
  priorities_used: Record<string, PriorityLevel>;
}

export interface PredictProductResponse {
  product: Product;
  aspects: Record<string, AspectInfo>;
  suitability: {
    suitability_score: number | null;
    verdict: string;
    compromises: string[];
  };
  expected_strengths: string[];
  watch_out_areas: string[];
  closest_existing_models: Product[];
  cv_metrics: {
    cv_samples: number;
    cv_products?: number;
    lopo_mae: number | null;
    lopo_rmse: number | null;
  };
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

export async function fetchProducts(category?: string): Promise<Product[]> {
  const url = category ? `${API_BASE}/products?category=${category}` : `${API_BASE}/products`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load products");
  return res.json();
}

export async function fetchProductReport(
  productId: string,
  preset: PresetKey = "balanced"
): Promise<ProductReportResponse> {
  const res = await fetch(`${API_BASE}/products/${productId}/report?preset=${preset}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to load product report");
  return res.json();
}

export async function fetchComparison(
  productA: string,
  productB: string,
  preset: PresetKey = "balanced"
): Promise<{ product_a: ProductReportResponse; product_b: ProductReportResponse }> {
  const res = await fetch(
    `${API_BASE}/compare?product_a=${productA}&product_b=${productB}&preset=${preset}`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error("Failed to compare products");
  return res.json();
}

export async function fetchRecommendations(payload: {
  preset?: PresetKey;
  priorities?: Record<string, PriorityLevel>;
  maxPriceInr?: number;
}) {
  const query = payload.maxPriceInr ? `?max_price_inr=${payload.maxPriceInr}` : "";
  const res = await fetch(`${API_BASE}/recommend${query}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      preset: payload.preset ?? null,
      priorities: payload.priorities ?? {},
    }),
  });
  if (!res.ok) throw new Error("Failed to rank products");
  return res.json();
}

export async function predictNewProduct(payload: {
  name: string;
  brand: string;
  category: Category;
  price_inr: number;
  has_anc: boolean;
  has_ldac: boolean;
  has_dual_driver: boolean;
  has_long_battery: boolean;
  preset: PresetKey;
}): Promise<PredictProductResponse> {
  const res = await fetch(`${API_BASE}/predict-product`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to predict product");
  return res.json();
}

export async function fetchOwnershipFeedback(productId?: string) {
  const url = productId
    ? `${API_BASE}/ownership-feedback?product_id=${productId}`
    : `${API_BASE}/ownership-feedback`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load ownership feedback");
  return res.json();
}

export async function submitOwnershipFeedback(payload: {
  product_id: string;
  stage_day: number;
  price_paid_inr?: number;
  aspect_ratings: Record<string, number>;
  issues_text: string;
}) {
  const res = await fetch(`${API_BASE}/ownership-feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to submit ownership feedback");
  return res.json();
}
