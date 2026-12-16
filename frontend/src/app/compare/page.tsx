"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { GitCompare, Sparkles } from "lucide-react";
import {
  ASPECT_LABELS,
  fetchComparison,
  fetchProducts,
  PresetKey,
  Product,
  ProductReportResponse,
} from "@/lib/api";

function CompareContent() {
  const searchParams = useSearchParams();
  const initialA = searchParams.get("a") || "sony-wh-ch720n";
  const initialB =
    searchParams.get("b") || (initialA === "oneplus-buds-3" ? "sony-wh-ch720n" : "oneplus-buds-3");

  const [products, setProducts] = useState<Product[]>([]);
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

  useEffect(() => {
    if (!productA || !productB) return;
    fetchComparison(productA, productB, preset).then(setResult).catch(() => {});
  }, [productA, productB, preset]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <GitCompare className="h-6 w-6" /> Compare Two Products
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          See price, real-world score changes, and feature-by-feature ratings side by side.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <select
            value={productA}
            onChange={(e) => setProductA(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (₹{p.price_inr.toLocaleString("en-IN")})
              </option>
            ))}
          </select>
          <select
            value={productB}
            onChange={(e) => setProductB(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (₹{p.price_inr.toLocaleString("en-IN")})
              </option>
            ))}
          </select>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as PresetKey)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="balanced">Everyday User</option>
            <option value="music_lover">Music Lover</option>
            <option value="office_calls">Office &amp; Calls</option>
            <option value="traveller">Traveller</option>
          </select>
        </div>
      </div>

      {result && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Feature</th>
                <th className="px-4 py-3">{result.product_a.metrics.product.name}</th>
                <th className="px-4 py-3">{result.product_b.metrics.product.name}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-3 font-medium text-slate-700">Price</td>
                <td className="px-4 py-3 tabular-nums">
                  ₹{result.product_a.metrics.product.price_inr.toLocaleString("en-IN")}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  ₹{result.product_b.metrics.product.price_inr.toLocaleString("en-IN")}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-slate-700">Your Match Score</td>
                <td className="px-4 py-3 font-bold tabular-nums">
                  {result.product_a.metrics.suitability.suitability_score}/100 ·{" "}
                  <span className="font-normal text-slate-500">
                    {result.product_a.metrics.suitability.verdict}
                  </span>
                </td>
                <td className="px-4 py-3 font-bold tabular-nums">
                  {result.product_b.metrics.suitability.suitability_score}/100 ·{" "}
                  <span className="font-normal text-slate-500">
                    {result.product_b.metrics.suitability.verdict}
                  </span>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-slate-700">Hype vs. Reality Gap</td>
                <td className="px-4 py-3 tabular-nums">
                  {result.product_a.metrics.divergence.divergence_pts}%
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {result.product_b.metrics.divergence.divergence_pts}%
                </td>
              </tr>
              {Object.entries(ASPECT_LABELS).map(([key, label]) => {
                const a = result.product_a.metrics.aspects[key];
                const b = result.product_b.metrics.aspects[key];
                const aWin = (a?.score ?? 0) > (b?.score ?? 0);
                const bWin = (b?.score ?? 0) > (a?.score ?? 0);
                return (
                  <tr key={key}>
                    <td className="px-4 py-3 font-medium text-slate-700">{label}</td>
                    <td className={`px-4 py-3 tabular-nums ${aWin ? "font-bold text-emerald-700" : ""}`}>
                      {a?.score ?? 0}%{" "}
                      <span className="ml-1 inline-flex items-center gap-0.5 text-[11px] font-normal text-slate-500">
                        {a?.evidence_tier !== "verified_owners" && <Sparkles className="h-3 w-3" />}
                        {a?.badge_label}
                      </span>
                    </td>
                    <td className={`px-4 py-3 tabular-nums ${bWin ? "font-bold text-emerald-700" : ""}`}>
                      {b?.score ?? 0}%{" "}
                      <span className="ml-1 inline-flex items-center gap-0.5 text-[11px] font-normal text-slate-500">
                        {b?.evidence_tier !== "verified_owners" && <Sparkles className="h-3 w-3" />}
                        {b?.badge_label}
                      </span>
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
    <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Loading comparison...</div>}>
      <CompareContent />
    </Suspense>
  );
}
