"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ASPECT_LABELS,
  Category,
  CATEGORY_ASPECTS,
  CATEGORY_LABELS,
  fetchRecommendations,
  PresetKey,
  PRIORITY_LABELS,
  PriorityLevel,
  Product,
} from "@/lib/api";

interface RankedItem {
  product: Product;
  suitability: {
    suitability_score: number | null;
    verdict: string;
    compromises: string[];
  };
  independent_sources: number;
}

const PRESET_PRIORITIES: Record<PresetKey, Record<string, PriorityLevel>> = {
  balanced: Object.fromEntries(Object.keys(ASPECT_LABELS).map((k) => [k, "medium"])),
  music_lover: {
    sound_quality: "essential",
    anc: "high",
    comfort: "medium",
    battery_longevity: "medium",
    mic_quality: "low",
    build_durability: "medium",
    after_sales_service: "low",
    display_quality: "medium",
    camera_quality: "low",
    performance_thermals: "medium",
    software_updates: "medium",
    keyboard_trackpad: "low",
    health_accuracy: "low",
    stylus_accessories: "low",
  },
  office_calls: {
    sound_quality: "medium",
    anc: "high",
    comfort: "essential",
    battery_longevity: "high",
    mic_quality: "essential",
    build_durability: "medium",
    after_sales_service: "medium",
    display_quality: "high",
    camera_quality: "medium",
    performance_thermals: "high",
    software_updates: "high",
    keyboard_trackpad: "essential",
    health_accuracy: "medium",
    stylus_accessories: "medium",
  },
  traveller: {
    sound_quality: "medium",
    anc: "essential",
    comfort: "high",
    battery_longevity: "essential",
    mic_quality: "medium",
    build_durability: "high",
    after_sales_service: "medium",
    display_quality: "medium",
    camera_quality: "high",
    performance_thermals: "medium",
    software_updates: "medium",
    keyboard_trackpad: "medium",
    health_accuracy: "essential",
    stylus_accessories: "low",
  },
  creator_power: {
    sound_quality: "high",
    anc: "high",
    comfort: "medium",
    battery_longevity: "high",
    mic_quality: "high",
    build_durability: "high",
    after_sales_service: "high",
    display_quality: "essential",
    camera_quality: "essential",
    performance_thermals: "essential",
    software_updates: "high",
    keyboard_trackpad: "high",
    health_accuracy: "medium",
    stylus_accessories: "essential",
  },
};

const CATEGORY_MAX_PRICE: Record<"all" | Category, number> = {
  all: 150000,
  earbuds: 12000,
  headphones: 30000,
  smartphones: 80000,
  laptops: 150000,
  smartwatches: 35000,
  tablets: 45000,
};

const LEVELS: PriorityLevel[] = ["low", "medium", "high", "essential"];

export default function FinderPage() {
  const [category, setCategory] = useState<"all" | Category>("smartphones");
  const [preset, setPreset] = useState<PresetKey>("balanced");
  const [priorities, setPriorities] = useState<Record<string, PriorityLevel>>(
    PRESET_PRIORITIES.balanced
  );
  const [maxBudget, setMaxBudget] = useState<number>(80000);
  const [results, setResults] = useState<RankedItem[]>([]);

  function selectCategory(nextCat: "all" | Category) {
    setCategory(nextCat);
    setMaxBudget(CATEGORY_MAX_PRICE[nextCat]);
  }

  function selectPreset(nextPreset: PresetKey) {
    setPreset(nextPreset);
    setPriorities({ ...PRESET_PRIORITIES[nextPreset] });
  }

  const sliderCap = CATEGORY_MAX_PRICE[category];
  const visibleAspects =
    category === "all"
      ? [
          "display_quality",
          "performance_thermals",
          "battery_longevity",
          "sound_quality",
          "camera_quality",
          "build_durability",
          "after_sales_service",
        ]
      : CATEGORY_ASPECTS[category];

  useEffect(() => {
    fetchRecommendations({
      preset,
      priorities,
      category,
      maxPriceInr: maxBudget < sliderCap ? maxBudget : undefined,
    })
      .then(setResults)
      .catch(() => {});
  }, [category, preset, priorities, maxBudget, sliderCap]);

  return (
    <div className="space-y-10">
      <section className="rounded-[8px] border border-light-outline-variant bg-light-surface-low p-6 sm:p-8">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs text-sage-accent">Personal match studio</p>
          <h1 className="font-display text-[34px] leading-tight tracking-[-0.02em] text-light-on-surface sm:text-[42px]">
            Find your best fit
          </h1>
          <p className="text-sm text-light-on-surface-variant">
            Choose a category and tap what matters most—rankings update quietly using owner reviews and AI forecasts.
          </p>
        </div>

        {/* Category Selector */}
        <div className="mt-5 flex flex-wrap gap-2 border-b border-light-outline-variant/60 pb-5">
          {(["all", "smartphones", "laptops", "earbuds", "headphones", "smartwatches", "tablets"] as const).map(
            (cat) => (
              <button
                key={cat}
                onClick={() => selectCategory(cat)}
                className={`rounded-[6px] px-3.5 py-1.5 text-xs transition duration-[140ms] ${
                  category === cat
                    ? "bg-light-primary font-bold text-white"
                    : "border border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container"
                }`}
              >
                {cat === "all" ? "All categories" : CATEGORY_LABELS[cat]}
              </button>
            )
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {(
            [
              ["balanced", "Everyday user"],
              ["creator_power", "Creator & power"],
              ["office_calls", "Office & calls"],
              ["traveller", "Traveller"],
              ["music_lover", "Music lover"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => selectPreset(key)}
              className={`rounded-[6px] px-3.5 py-2 text-xs transition duration-[140ms] ${
                preset === key
                  ? "bg-light-primary font-bold text-white"
                  : "border border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container"
              }`}
            >
              {label}
            </button>
          ))}

          <div className="ml-auto flex items-center gap-3 rounded-[6px] border border-light-outline-variant bg-light-surface px-4 py-2 text-xs">
            <span className="font-mono text-light-on-surface">
              Max budget: {maxBudget >= sliderCap ? "Any price" : `₹${maxBudget.toLocaleString("en-IN")}`}
            </span>
            <input
              type="range"
              min={2000}
              max={sliderCap}
              step={sliderCap > 40000 ? 2500 : 500}
              value={Math.min(maxBudget, sliderCap)}
              onChange={(e) => setMaxBudget(Number(e.target.value))}
              className="w-32 accent-light-primary"
            />
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {visibleAspects.map((key) => (
            <div
              key={key}
              className="rounded-[6px] border border-light-outline-variant/70 bg-light-surface p-3.5"
            >
              <p className="text-xs font-bold text-light-on-surface">
                {ASPECT_LABELS[key] || key}
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-1">
                {LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setPriorities((prev) => ({ ...prev, [key]: lvl }))}
                    className={`rounded-[4px] px-2 py-1 text-[11px] transition duration-[140ms] ${
                      priorities[key] === lvl
                        ? "bg-light-primary font-bold text-white"
                        : "bg-light-surface-low text-light-on-surface-variant hover:bg-light-surface-container"
                    }`}
                  >
                    {PRIORITY_LABELS[lvl]}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        {results.map((item, idx) => (
          <Link
            key={item.product.id}
            href={`/products/${item.product.id}`}
            className="flex flex-wrap items-center justify-between gap-4 rounded-[8px] border border-light-outline-variant bg-light-surface-low p-5 transition duration-[140ms] hover:border-light-outline hover:bg-light-surface-container"
          >
            <div>
              <p className="font-mono text-xs text-stone-grey">
                #{idx + 1} · {CATEGORY_LABELS[item.product.category]} · {item.product.brand} · ₹
                {item.product.price_inr.toLocaleString("en-IN")} · {item.independent_sources} reviews
              </p>
              <h2 className="mt-1 font-display text-[24px] leading-snug text-light-on-surface">
                {item.product.name}
              </h2>
              {item.suitability.compromises.length > 0 && (
                <p className="mt-1 text-xs text-light-secondary">
                  Trade-offs: {item.suitability.compromises.join(", ")}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="font-mono text-xl font-medium tabular-nums text-light-primary">
                {item.suitability.suitability_score !== null
                  ? `${item.suitability.suitability_score}/100`
                  : "—"}
              </p>
              <p className="text-xs text-light-on-surface-variant">{item.suitability.verdict}</p>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
