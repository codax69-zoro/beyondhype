"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search, Wand2 } from "lucide-react";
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
      return p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q);
    });
  }, [products, query, category]);

  return (
    <div className="space-y-12">
      {/* Asymmetric 7:5 Editorial Opening */}
      <header className="grid grid-cols-12 items-end gap-8 border-b border-light-outline-variant pb-10">
        <div className="col-span-12 space-y-3 lg:col-span-7">
          <p className="font-mono text-xs text-sage-accent">
            Independent audio archive · India market
          </p>
          <h1 className="font-display text-[36px] leading-[1.12] tracking-[-0.02em] text-light-on-surface sm:text-[52px]">
            See how gadgets actually hold up after months of real use.
          </h1>
        </div>
        <div className="col-span-12 space-y-4 lg:col-span-5">
          <p className="max-w-[44ch] text-base text-light-on-surface-variant">
            We compare Day-1 YouTube hype against months-later owner experiences—and use quiet AI forecasts to fill gaps on newer models.
          </p>
          <Link
            href="/predict"
            className="inline-flex items-center gap-2 rounded-[6px] bg-light-primary px-4 py-2 text-sm font-bold text-white transition duration-[140ms] hover:bg-sage-accent"
          >
            <Wand2 className="h-4 w-4" /> Predict a new gadget
          </Link>
        </div>
      </header>

      {/* Search & Filter Bar */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-stone-grey" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Sony WH-CH720N, OnePlus Buds 3, CMF..."
            className="w-full rounded-[6px] border border-light-outline-variant bg-light-surface-lowest py-2.5 pr-4 pl-10 text-sm text-light-on-surface outline-none transition duration-[140ms] focus:border-light-primary"
          />
        </div>
        <div className="flex gap-2">
          {(["all", "earbuds", "headphones"] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`rounded-[6px] px-4 py-2 text-sm capitalize transition duration-[140ms] ${
                category === cat
                  ? "bg-light-primary font-bold text-white"
                  : "border border-light-outline-variant bg-light-surface-low text-light-on-surface-variant hover:bg-light-surface-container"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="rounded-[6px] border border-terracotta-accent bg-light-surface-low p-4 text-sm text-light-secondary">
          {error}
        </div>
      )}

      {/* Tonal Product Grid */}
      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((product) => {
          const info = ranked[product.id];
          const divPts = info?.divergence.divergence_pts ?? 0;
          const matchScore = info?.suitability.suitability_score;

          let gapLabel = "Matches launch hype";
          let gapColor = "text-light-primary";
          if (divPts <= -15) {
            gapLabel = `${Math.abs(divPts)}% lower later`;
            gapColor = "text-light-secondary";
          } else if (divPts < -3) {
            gapLabel = `${Math.abs(divPts)}% slight dip`;
            gapColor = "text-light-tertiary";
          }

          return (
            <Link
              key={product.id}
              href={`/products/${product.id}`}
              className="group flex flex-col justify-between rounded-[8px] border border-light-outline-variant bg-light-surface-low p-6 transition duration-[140ms] hover:border-light-outline hover:bg-light-surface-container"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2 border-b border-light-outline-variant/60 pb-3">
                  <span className="font-mono text-xs capitalize text-stone-grey">
                    {product.category} · {product.brand}
                  </span>
                  <span className="font-mono text-xs font-medium tabular-nums text-light-on-surface">
                    ₹{product.price_inr.toLocaleString("en-IN")}
                  </span>
                </div>

                <h2 className="mt-4 font-display text-[26px] leading-tight tracking-[-0.01em] text-light-on-surface">
                  {product.name}
                </h2>

                <div className="mt-5 grid grid-cols-2 gap-3 rounded-[6px] bg-light-surface p-3.5">
                  <div>
                    <p className="text-xs text-stone-grey">Months later</p>
                    <p className={`mt-0.5 text-sm font-bold ${gapColor}`}>{gapLabel}</p>
                  </div>
                  <div>
                    <p className="text-xs text-stone-grey">Overall score</p>
                    <p className="mt-0.5 font-mono text-sm font-medium tabular-nums text-light-on-surface">
                      {matchScore !== null && matchScore !== undefined ? `${matchScore}/100` : "—"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between pt-2 text-xs text-light-on-surface-variant">
                <span className="font-mono">
                  {info?.suitability.verdict ?? "Read report"} · {info?.independent_sources ?? 0} reviews
                </span>
                <ArrowRight className="h-4 w-4 text-light-primary transition duration-[140ms] group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
