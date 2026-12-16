"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sliders } from "lucide-react";
import {
  ASPECT_LABELS,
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

const LEVELS: PriorityLevel[] = ["low", "medium", "high", "essential"];

export default function FinderPage() {
  const [preset, setPreset] = useState<PresetKey>("balanced");
  const [priorities, setPriorities] = useState<Record<string, PriorityLevel>>(
    PRESET_PRIORITIES.balanced
  );
  const [maxBudget, setMaxBudget] = useState<number>(15000);
  const [results, setResults] = useState<RankedItem[]>([]);

  function selectPreset(nextPreset: PresetKey) {
    setPreset(nextPreset);
    setPriorities({ ...PRESET_PRIORITIES[nextPreset] });
  }

  useEffect(() => {
    fetchRecommendations({
      preset,
      priorities,
      maxPriceInr: maxBudget < 15000 ? maxBudget : undefined,
    })
      .then(setResults)
      .catch(() => {});
  }, [preset, priorities, maxBudget]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Sliders className="h-6 w-6" /> Find Your Best Fit
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pick a lifestyle preset or tap what matters most—rankings update instantly using real owner reviews and AI forecasts.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {(
            [
              ["balanced", "Everyday User"],
              ["music_lover", "Music Lover"],
              ["office_calls", "Office & Calls"],
              ["traveller", "Traveller"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => selectPreset(key)}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                preset === key
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}

          <div className="ml-auto flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs">
            <span className="font-semibold text-slate-700">
              Max Budget: {maxBudget >= 15000 ? "Any Price" : `₹${maxBudget.toLocaleString("en-IN")}`}
            </span>
            <input
              type="range"
              min={2500}
              max={15000}
              step={500}
              value={maxBudget}
              onChange={(e) => setMaxBudget(Number(e.target.value))}
              className="w-32 accent-slate-900"
            />
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(ASPECT_LABELS).map(([key, label]) => (
            <div key={key} className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-semibold text-slate-800">{label}</p>
              <div className="mt-2 grid grid-cols-2 gap-1">
                {LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setPriorities((prev) => ({ ...prev, [key]: lvl }))}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                      priorities[key] === lvl
                        ? "bg-slate-900 text-white"
                        : "bg-white text-slate-600 hover:bg-slate-200"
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
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-400"
          >
            <div>
              <p className="text-xs font-semibold text-slate-500">
                #{idx + 1} · {item.product.brand} · ₹{item.product.price_inr.toLocaleString("en-IN")} ·{" "}
                {item.independent_sources} reviews
              </p>
              <h2 className="text-lg font-bold text-slate-900">{item.product.name}</h2>
              {item.suitability.compromises.length > 0 && (
                <p className="mt-1 text-xs text-amber-700">
                  Trade-offs: {item.suitability.compromises.join(", ")}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-xl font-bold tabular-nums text-slate-900">
                {item.suitability.suitability_score !== null
                  ? `${item.suitability.suitability_score}/100`
                  : "—"}
              </p>
              <p className="text-xs font-medium text-slate-600">{item.suitability.verdict}</p>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
