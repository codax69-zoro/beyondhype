"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Headphones, Search, ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import { fetchProducts, fetchRecommendations, Product } from "@/lib/api";

interface RankedEntry {
  product: Product;
  suitability: {
    suitability_score: number | null;
    verdict: string;
  };
  divergence: {
    creator_positive_pct: number;
    owner_positive_pct: number;
    divergence_pts: number;
    owner_author_count: number;
  };
  independent_sources: number;
}

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [ranked, setRanked] = useState<Record<string, RankedEntry>>({});
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | "earbuds" | "headphones">("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [items, recs] = await Promise.all([
          fetchProducts(),
          fetchRecommendations({ preset: "balanced" }),
        ]);
        if (!active) return;
        setProducts(items);
        const map: Record<string, RankedEntry> = {};
        for (const r of recs) {
          map[r.product.id] = r;
        }
        setRanked(map);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? `${err.message}. Make sure the backend server is running.`
            : "Could not load products."
        );
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
      );
    });
  }, [products, query, category]);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Real Buyer Reviews · Smart AI Forecasts
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              See how gadgets actually hold up after months of real use.
            </h1>
            <p className="text-slate-600">
              We compare Day-1 YouTube hype against months-later owner reviews—and use smart AI predictions to fill in the gaps on newer models.
            </p>
          </div>
          <Link
            href="/predict"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Wand2 className="h-4 w-4" /> Predict a New Gadget
          </Link>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Sony WH-CH720N, OnePlus Buds 3, CMF..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 outline-none focus:border-slate-900 focus:bg-white"
            />
          </div>
          <div className="flex gap-2">
            {(["all", "earbuds", "headphones"] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-xl px-4 py-2 text-sm font-medium capitalize transition ${
                  category === cat
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((product) => {
          const info = ranked[product.id];
          const divPts = info?.divergence.divergence_pts ?? 0;
          const matchScore = info?.suitability.suitability_score;

          let gapLabel = "Matches the hype";
          let gapColor = "text-emerald-700";
          if (divPts <= -15) {
            gapLabel = `${Math.abs(divPts)}% lower later`;
            gapColor = "text-amber-600";
          } else if (divPts < -3) {
            gapLabel = `${Math.abs(divPts)}% slight dip`;
            gapColor = "text-slate-700";
          }

          return (
            <Link
              key={product.id}
              href={`/products/${product.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-400 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-700">
                    <Headphones className="h-3 w-3" />
                    {product.category}
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-slate-900">
                    ₹{product.price_inr.toLocaleString("en-IN")}
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-bold text-slate-900 group-hover:text-slate-700">
                  {product.name}
                </h2>
                <p className="text-xs text-slate-500">{product.brand}</p>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                  <div>
                    <p className="text-slate-500">After Months of Use</p>
                    <p className={`mt-0.5 text-sm font-bold ${gapColor}`}>{gapLabel}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Overall Score</p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">
                      {matchScore !== null && matchScore !== undefined ? `${matchScore}/100` : "—"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5 text-slate-500" />
                  {info?.suitability.verdict ?? "See Review Story"} · {info?.independent_sources ?? 0} reviews
                </span>
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
