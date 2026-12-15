"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sliders } from "lucide-react";
import {
  ASPECT_LABELS,
  fetchRecommendations,
  PresetKey,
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
  balanced: {
    sound_quality: "medium",
    anc: "medium",
    comfort: "medium",
    battery_longevity: "medium",
    mic_quality: "medium",
    build_durability: "medium",
    after_sales_service: "medium",
  },
  music_lover: {
    sound_quality: "essential",
    anc: "high",
    comfort: "medium",
    battery_longevity: "medium",
    mic_quality: "low",
    build_durability: "medium",
    after_sales_service: "low",
  },
  office_calls: {
    sound_quality: "medium",
    anc: "high",
    comfort: "essential",
    battery_longevity: "high",
    mic_quality: "essential",
    build_durability: "medium",
    after_sales_service: "medium",
  },
  traveller: {
    sound_quality: "medium",
    anc: "essential",
    comfort: "high",
    battery_longevity: "essential",
    mic_quality: "medium",
    build_durability: "high",
    after_sales_service: "medium",
  },
};

export default function FinderPage() {
  const [preset, setPreset] = useState<PresetKey>("balanced");
  const [priorities, setPriorities] = useState<Record<string, PriorityLevel>>(
    PRESET_PRIORITIES.balanced
  );
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [results, setResults] = useState<RankedItem[]>([]);

  function selectPreset(nextPreset: PresetKey) {
    setPreset(nextPreset);
    setPriorities({ ...PRESET_PRIORITIES[nextPreset] });
  }

  useEffect(() => {
    fetchRecommendations({
      preset,
      priorities,
      maxPriceInr: maxPrice ? Number(maxPrice) : undefined,
    })
      .then(setResults)
      .catch(() => {});
  }, [preset, priorities, maxPrice]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Sliders className="h-6 w-6" /> Personalized Audio Finder
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Rank products by what actually matters to you—factoring in evidence sufficiency and long-term compromises.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {(["balanced", "music_lover", "office_calls", "traveller"] as PresetKey[]).map((p) => (
            <button
              key={p}
              onClick={() => selectPreset(p)}
              className={`rounded-xl px-3.5 py-1.5 text-sm font-medium capitalize ${
                preset === p
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              {p.replace("_", " ")}
            </button>
          ))}
          <input
            type="number"
            placeholder="Max budget (₹)"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="ml-auto rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(ASPECT_LABELS).map(([key, label]) => (
            <label key={key} className="rounded-xl bg-slate-50 p-3 text-xs">
              <span className="font-semibold text-slate-700">{label}</span>
              <select
                value={priorities[key]}
                onChange={(e) =>
                  setPriorities((prev) => ({
                    ...prev,
                    [key]: e.target.value as PriorityLevel,
                  }))
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="essential">Essential</option>
              </select>
            </label>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        {results.map((item, idx) => (
          <Link
            key={item.product.id}
            href={`/products/${item.product.id}`}
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-slate-400"
          >
            <div>
              <p className="text-xs font-semibold text-slate-500">
                #{idx + 1} · {item.product.brand} · ₹{item.product.price_inr.toLocaleString("en-IN")}
              </p>
              <h2 className="text-lg font-bold text-slate-900">{item.product.name}</h2>
              {item.suitability.compromises.length > 0 && (
                <p className="mt-1 text-xs text-amber-700">
                  Compromises: {item.suitability.compromises.join(", ")}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-xl font-bold tabular-nums text-slate-900">
                {item.suitability.suitability_score !== null
                  ? `${item.suitability.suitability_score}/100`
                  : "Insufficient Data"}
              </p>
              <p className="text-xs text-slate-500">{item.suitability.verdict}</p>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
