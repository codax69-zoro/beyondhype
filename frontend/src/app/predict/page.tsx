"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, Wand2 } from "lucide-react";
import {
  ASPECT_LABELS,
  Category,
  predictNewProduct,
  PredictProductResponse,
  PresetKey,
} from "@/lib/api";

const BRANDS = [
  "OnePlus",
  "Sony",
  "Nothing",
  "CMF by Nothing",
  "Realme",
  "Samsung",
  "JBL",
  "Sennheiser",
  "Soundcore",
  "OPPO",
  "boAt",
  "Other",
];

export default function PredictNewProductPage() {
  const [name, setName] = useState("OnePlus Buds 4 (Upcoming)");
  const [brand, setBrand] = useState("OnePlus");
  const [category, setCategory] = useState<Category>("earbuds");
  const [priceInr, setPriceInr] = useState(5999);
  const [hasAnc, setHasAnc] = useState(true);
  const [hasLdac, setHasLdac] = useState(true);
  const [hasDualDriver, setHasDualDriver] = useState(true);
  const [hasLongBattery, setHasLongBattery] = useState(true);
  const [preset, setPreset] = useState<PresetKey>("balanced");
  const [result, setResult] = useState<PredictProductResponse | null>(null);

  useEffect(() => {
    if (!name.trim()) return;
    predictNewProduct({
      name: name.trim(),
      brand,
      category,
      price_inr: priceInr,
      has_anc: hasAnc,
      has_ldac: hasLdac,
      has_dual_driver: hasDualDriver,
      has_long_battery: hasLongBattery,
      preset,
    })
      .then(setResult)
      .catch(() => {});
  }, [name, brand, category, priceInr, hasAnc, hasLdac, hasDualDriver, hasLongBattery, preset]);

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Wand2 className="h-6 w-6" /> Predict a New Gadget
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Thinking of buying a newly launched model with few owner reviews? Our supervised AI predicts how it will perform based on similar products.
        </p>

        <div className="mt-5 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Gadget Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Brand</span>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                {BRANDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="font-medium text-slate-700">Type</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                <option value="earbuds">Earbuds</option>
                <option value="headphones">Headphones</option>
              </select>
            </label>
          </div>

          <div>
            <div className="flex justify-between text-sm">
              <span className="font-medium text-slate-700">Expected Price</span>
              <span className="font-bold tabular-nums text-slate-900">
                ₹{priceInr.toLocaleString("en-IN")}
              </span>
            </div>
            <input
              type="range"
              min={1500}
              max={20000}
              step={500}
              value={priceInr}
              onChange={(e) => setPriceInr(Number(e.target.value))}
              className="mt-2 w-full accent-slate-900"
            />
          </div>

          <div>
            <p className="text-sm font-medium text-slate-700">Advertised Features</p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              {[
                ["Active Noise Cancellation", hasAnc, setHasAnc],
                ["Hi-Res / LDAC Audio", hasLdac, setHasLdac],
                ["Dual / Hi-Fi Drivers", hasDualDriver, setHasDualDriver],
                ["40h+ Claimed Battery", hasLongBattery, setHasLongBattery],
              ].map(([label, state, setter]) => (
                <button
                  key={label as string}
                  type="button"
                  onClick={() => (setter as (v: boolean) => void)(!(state as boolean))}
                  className={`rounded-xl border px-3 py-2 text-left font-medium transition ${
                    state
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  {label as string}
                </button>
              ))}
            </div>
          </div>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">Who is buying?</span>
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value as PresetKey)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value="balanced">Everyday User</option>
              <option value="music_lover">Music Lover</option>
              <option value="office_calls">Office &amp; Calls</option>
              <option value="traveller">Traveller</option>
            </select>
          </label>
        </div>
      </section>

      <section className="space-y-6 lg:col-span-3">
        {result && (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    <Sparkles className="h-3 w-3" /> Live AI Prediction
                  </span>
                  <h2 className="mt-2 text-2xl font-bold text-slate-900">{result.product.name}</h2>
                  <p className="text-xs text-slate-500">
                    Predicted from {result.cv_metrics.cv_products ?? 12} similar tested models
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 px-4 py-3 text-right">
                  <p className="text-xs text-slate-500">Predicted Fit</p>
                  <p className="text-2xl font-bold tabular-nums text-slate-900">
                    {result.suitability.suitability_score}/100
                  </p>
                  <p className="text-xs font-semibold text-slate-700">{result.suitability.verdict}</p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {Object.entries(result.aspects).map(([key, info]) => (
                  <div key={key} className="rounded-xl bg-slate-50 p-3">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-slate-800">
                        {ASPECT_LABELS[key] || key}
                      </span>
                      <span className="font-bold tabular-nums text-indigo-700">{info.score}%</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${info.score ?? 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-bold text-slate-900">
                Closest Real Models Already Tested
              </h3>
              <p className="text-xs text-slate-500">
                Click any model below to see real long-term owner reviews
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {result.closest_existing_models.map((m) => (
                  <Link
                    key={m.id}
                    href={`/products/${m.id}`}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 hover:border-slate-400"
                  >
                    <p className="text-sm font-bold text-slate-900">{m.name}</p>
                    <p className="text-xs text-slate-500">
                      ₹{m.price_inr.toLocaleString("en-IN")}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
