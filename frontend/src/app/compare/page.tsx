"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Sparkles } from "lucide-react";
import {
  ASPECT_LABELS,
  Category,
  CATEGORY_LABELS,
  fetchComparison,
  fetchProducts,
  PresetKey,
  Product,
  ProductReportResponse,
} from "@/lib/api";

function CompareContent() {
  const searchParams = useSearchParams();
  const initialA = searchParams.get("a") || "apple-macbook-air-m2";
  const initialB =
    searchParams.get("b") ||
    (initialA === "asus-zenbook-14-oled" ? "apple-macbook-air-m2" : "asus-zenbook-14-oled");

  const [products, setProducts] = useState<Product[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<"all" | Category>("all");
  const [productA, setProductA] = useState(initialA);
  const [productB, setProductB] = useState(initialB);
  const [preset, setPreset] = useState<PresetKey>("balanced");
  const [result, setResult] = useState<{
    product_a: ProductReportResponse;
    product_b: ProductReportResponse;
  } | null>(null);

  useEffect(() => {
    fetchProducts().then(setProducts).catch(() => {});
  }, []);

  const selectableProducts = useMemo(() => {
    if (categoryFilter === "all") return products;
    return products.filter((p) => p.category === categoryFilter);
  }, [products, categoryFilter]);

  useEffect(() => {
    if (!productA || !productB) return;
    fetchComparison(productA, productB, preset).then(setResult).catch(() => {});
  }, [productA, productB, preset]);

  const comparisonAspects = useMemo(() => {
    if (!result) return [];
    const keys = new Set([
      ...Object.keys(result.product_a.metrics.aspects),
      ...Object.keys(result.product_b.metrics.aspects),
    ]);
    return Array.from(keys);
  }, [result]);

  return (
    <div className="space-y-8">
      <section className="rounded-[8px] border border-light-outline-variant bg-light-surface-low p-6 sm:p-8">
        <p className="font-mono text-xs text-sage-accent">Side-by-side ledger</p>
        <h1 className="mt-1 font-display text-[34px] leading-tight tracking-[-0.02em] text-light-on-surface sm:text-[42px]">
          Compare two products
        </h1>
        <p className="mt-1 text-sm text-light-on-surface-variant">
          Filter by category and compare price, long-term reliability, and every feature score side by side.
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {(["all", "smartphones", "laptops", "earbuds", "headphones", "smartwatches", "tablets"] as const).map(
            (cat) => (
              <button
                key={cat}
                onClick={() => {
                  setCategoryFilter(cat);
                  const subset = cat === "all" ? products : products.filter((p) => p.category === cat);
                  if (subset.length >= 2) {
                    setProductA(subset[0].id);
                    setProductB(subset[1].id);
                  }
                }}
                className={`rounded-[6px] px-3 py-1 text-xs transition duration-[140ms] ${
                  categoryFilter === cat
                    ? "bg-light-primary font-bold text-white"
                    : "border border-light-outline-variant bg-light-surface text-light-on-surface-variant"
                }`}
              >
                {cat === "all" ? "All tech" : CATEGORY_LABELS[cat]}
              </button>
            )
          )}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <select
            value={productA}
            onChange={(e) => setProductA(e.target.value)}
            className="rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2 text-sm text-light-on-surface"
          >
            {selectableProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (₹{p.price_inr.toLocaleString("en-IN")})
              </option>
            ))}
          </select>
          <select
            value={productB}
            onChange={(e) => setProductB(e.target.value)}
            className="rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2 text-sm text-light-on-surface"
          >
            {selectableProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (₹{p.price_inr.toLocaleString("en-IN")})
              </option>
            ))}
          </select>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as PresetKey)}
            className="rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2 text-sm text-light-on-surface"
          >
            <option value="balanced">Everyday user</option>
            <option value="creator_power">Creator &amp; power</option>
            <option value="office_calls">Office &amp; calls</option>
            <option value="traveller">Traveller</option>
            <option value="music_lover">Music lover</option>
          </select>
        </div>
      </section>

      {result && (
        <div className="overflow-hidden rounded-[8px] border border-light-outline-variant bg-light-surface-lowest">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-light-outline-variant bg-light-surface-low font-mono text-xs text-stone-grey">
              <tr>
                <th className="px-5 py-3.5 font-normal">Feature</th>
                <th className="px-5 py-3.5 font-bold text-light-on-surface">
                  {result.product_a.metrics.product.name}
                </th>
                <th className="px-5 py-3.5 font-bold text-light-on-surface">
                  {result.product_b.metrics.product.name}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/60">
              <tr>
                <td className="px-5 py-3.5 text-light-on-surface-variant">Price</td>
                <td className="px-5 py-3.5 font-mono tabular-nums">
                  ₹{result.product_a.metrics.product.price_inr.toLocaleString("en-IN")}
                </td>
                <td className="px-5 py-3.5 font-mono tabular-nums">
                  ₹{result.product_b.metrics.product.price_inr.toLocaleString("en-IN")}
                </td>
              </tr>
              <tr className="bg-light-surface-low/50">
                <td className="px-5 py-3.5 font-bold text-light-on-surface">Your match score</td>
                <td className="px-5 py-3.5 font-mono font-medium tabular-nums text-light-primary">
                  {result.product_a.metrics.suitability.suitability_score}/100{" "}
                  <span className="font-body text-xs text-stone-grey">
                    · {result.product_a.metrics.suitability.verdict}
                  </span>
                </td>
                <td className="px-5 py-3.5 font-mono font-medium tabular-nums text-light-primary">
                  {result.product_b.metrics.suitability.suitability_score}/100{" "}
                  <span className="font-body text-xs text-stone-grey">
                    · {result.product_b.metrics.suitability.verdict}
                  </span>
                </td>
              </tr>
              <tr>
                <td className="px-5 py-3.5 text-light-on-surface-variant">Hype vs. reality gap</td>
                <td className="px-5 py-3.5 font-mono tabular-nums">
                  {result.product_a.metrics.divergence.divergence_pts}%
                </td>
                <td className="px-5 py-3.5 font-mono tabular-nums">
                  {result.product_b.metrics.divergence.divergence_pts}%
                </td>
              </tr>
              {comparisonAspects.map((key) => {
                const a = result.product_a.metrics.aspects[key];
                const b = result.product_b.metrics.aspects[key];
                const aScore = a?.score ?? null;
                const bScore = b?.score ?? null;
                const aWin = aScore !== null && bScore !== null && aScore > bScore;
                const bWin = aScore !== null && bScore !== null && bScore > aScore;
                return (
                  <tr key={key}>
                    <td className="px-5 py-3.5 text-light-on-surface-variant">
                      {ASPECT_LABELS[key] || key}
                    </td>
                    <td className={`px-5 py-3.5 font-mono tabular-nums ${aWin ? "font-medium text-light-primary" : ""}`}>
                      {a ? (
                        <>
                          {a.score ?? 0}%{" "}
                          <span className="ml-1.5 inline-flex items-center gap-0.5 font-body text-[11px] text-stone-grey">
                            {a.evidence_tier !== "verified_owners" && <Sparkles className="h-3 w-3" />}
                            {a.badge_label}
                          </span>
                        </>
                      ) : (
                        <span className="text-stone-grey">—</span>
                      )}
                    </td>
                    <td className={`px-5 py-3.5 font-mono tabular-nums ${bWin ? "font-medium text-light-primary" : ""}`}>
                      {b ? (
                        <>
                          {b.score ?? 0}%{" "}
                          <span className="ml-1.5 inline-flex items-center gap-0.5 font-body text-[11px] text-stone-grey">
                            {b.evidence_tier !== "verified_owners" && <Sparkles className="h-3 w-3" />}
                            {b.badge_label}
                          </span>
                        </>
                      ) : (
                        <span className="text-stone-grey">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="py-12 text-center font-mono text-sm text-stone-grey">Loading comparison…</div>}>
      <CompareContent />
    </Suspense>
  );
}
