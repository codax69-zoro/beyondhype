export type Category = "earbuds" | "headphones";
export type PriorityLevel = "low" | "medium" | "high" | "essential";
export type PresetKey = "balanced" | "music_lover" | "office_calls" | "traveller";

export const ASPECT_LABELS: Record<string, string> = {
  sound_quality: "Sound Quality",
  anc: "Noise Cancellation",
  comfort: "Comfort & Fit",
  battery_longevity: "Battery Longevity",
  mic_quality: "Call & Mic Quality",
  build_durability: "Build Durability",
  after_sales_service: "After-Sales Service",
};

export const DURATION_LABELS: Record<string, string> = {
  launch: "Launch",
  lt_30d: "< 30 Days",
  "30_90d": "30–90 Days",
  "90_180d": "90–180 Days",
  "180d_plus": "180+ Days",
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
  score: number | null;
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
