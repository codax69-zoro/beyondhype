"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search, Wand2 } from "lucide-react";
import { Category, CATEGORY_LABELS, fetchProducts, fetchRecommendations, Product } from "@/lib/api";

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

const CATEGORY_TABS: Array<{ key: "all" | Category; label: string }> = [
  { key: "all", label: "All tech" },
  { key: "smartphones", label: "Smartphones" },
  { key: "laptops", label: "Laptops" },
  { key: "earbuds", label: "Earbuds" },
  { key: "headphones", label: "Headphones" },
  { key: "smartwatches", label: "Smartwatches" },
  { key: "tablets", label: "Tablets" },
];

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [ranked, setRanked] = useState<Record<string, RankedEntry>>({});
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | Category>("all");
  const [brandFilter, setBrandFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"score" | "price_asc" | "price_desc" | "hype_gap">("score");
  const [loading, setLoading] = useState(true);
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
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const brands = useMemo(() => {
    const relevant =
      category === "all" ? products : products.filter((p) => p.category === category);
    return Array.from(new Set(relevant.map((p) => p.brand))).sort();
  }, [products, category]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      if (brandFilter !== "all" && p.brand !== brandFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortBy === "price_asc") return a.price_inr - b.price_inr;
      if (sortBy === "price_desc") return b.price_inr - a.price_inr;
      if (sortBy === "hype_gap") {
        const ga = ranked[a.id]?.divergence.divergence_pts ?? 0;
        const gb = ranked[b.id]?.divergence.divergence_pts ?? 0;
        return ga - gb;
      }
      const sa = ranked[a.id]?.suitability.suitability_score ?? 0;
      const sb = ranked[b.id]?.suitability.suitability_score ?? 0;
      return sb - sa;
    });

    return list;
  }, [products, query, category, brandFilter, sortBy, ranked]);

  return (
    <div className="space-y-10">
      {/* Asymmetric 7:5 Editorial Opening */}
      <header className="grid grid-cols-12 items-end gap-8 border-b border-light-outline-variant pb-10">
        <div className="col-span-12 space-y-3 lg:col-span-7">
          <p className="font-mono text-xs text-sage-accent">
            Independent tech archive · {products.length || 42} devices · {brands.length || 21} brands
          </p>
          <h1 className="font-display text-[36px] leading-[1.12] tracking-[-0.02em] text-light-on-surface sm:text-[50px]">
            See how tech actually holds up after months of real use.
          </h1>
        </div>
        <div className="col-span-12 space-y-4 lg:col-span-5">
          <p className="max-w-[44ch] text-base text-light-on-surface-variant">
            From laptops and smartphones to earbuds, watches, and tablets—we separate Day-1 hype from long-term owner reality.
          </p>
          <Link
            href="/predict"
            className="inline-flex items-center gap-2 rounded-[6px] bg-light-primary px-4 py-2 text-sm font-bold text-white transition duration-[140ms] hover:bg-sage-accent"
          >
            <Wand2 className="h-4 w-4" /> Predict a new gadget
          </Link>
        </div>
      </header>

      {/* Category & Brand Filter Studio */}
      <section className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => {
                setCategory(tab.key);
                setBrandFilter("all");
              }}
              className={`rounded-[6px] px-3.5 py-1.5 text-sm transition duration-[140ms] ${
                category === tab.key
                  ? "bg-light-primary font-bold text-white"
                  : "border border-light-outline-variant bg-light-surface-low text-light-on-surface-variant hover:bg-light-surface-container"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-stone-grey" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search MacBook, iPhone, Pixel, ThinkPad, OnePlus, Sony..."
              className="w-full rounded-[6px] border border-light-outline-variant bg-light-surface-lowest py-2.5 pr-4 pl-10 text-sm text-light-on-surface outline-none transition duration-[140ms] focus:border-light-primary"
            />
          </div>
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2.5 text-sm text-light-on-surface"
          >
            <option value="all">All brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2.5 text-sm text-light-on-surface"
          >
            <option value="score">Sort: Best score</option>
            <option value="price_asc">Price: Low to high</option>
            <option value="price_desc">Price: High to low</option>
            <option value="hype_gap">Biggest hype drop</option>
          </select>
        </div>

        <p className="font-mono text-xs text-stone-grey">
          {loading
            ? "Loading researched devices…"
            : `Showing ${filtered.length} of ${products.length} researched devices`}
        </p>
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
                  <span className="font-mono text-xs text-stone-grey">
                    {CATEGORY_LABELS[product.category] || product.category} · {product.brand}
                  </span>
                  <span className="font-mono text-xs font-medium tabular-nums text-light-on-surface">
                    ₹{product.price_inr.toLocaleString("en-IN")}
                  </span>
                </div>

                <h2 className="mt-4 font-display text-[25px] leading-tight tracking-[-0.01em] text-light-on-surface">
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
