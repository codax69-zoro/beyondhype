"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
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
    <div className="grid grid-cols-12 gap-6">
      <section className="col-span-12 rounded-[8px] border border-light-outline-variant bg-light-surface-low p-6 lg:col-span-5">
        <p className="font-mono text-xs text-sage-accent">Forecast studio</p>
        <h1 className="mt-1 font-display text-[32px] leading-tight tracking-[-0.02em] text-light-on-surface">
          Predict a new gadget
        </h1>
        <p className="mt-1.5 text-sm text-light-on-surface-variant">
          Considering a brand-new release with few reviews? Our supervised AI estimates how it will hold up based on similar models.
        </p>

        <div className="mt-6 space-y-4">
          <label className="block text-sm">
            <span className="font-bold text-light-on-surface">Gadget name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2 text-light-on-surface outline-none focus:border-light-primary"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="font-bold text-light-on-surface">Brand</span>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2"
              >
                {BRANDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="font-bold text-light-on-surface">Type</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="mt-1.5 w-full rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2"
              >
                <option value="earbuds">Earbuds</option>
                <option value="headphones">Headphones</option>
              </select>
            </label>
          </div>

          <div>
            <div className="flex justify-between text-sm">
              <span className="font-bold text-light-on-surface">Expected price</span>
              <span className="font-mono font-medium tabular-nums text-light-primary">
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
              className="mt-2 w-full accent-light-primary"
            />
          </div>

          <div>
            <p className="text-sm font-bold text-light-on-surface">Advertised features</p>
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
                  className={`rounded-[6px] border px-3 py-2 text-left transition duration-[140ms] ${
                    state
                      ? "border-light-primary bg-light-primary font-bold text-white"
                      : "border-light-outline-variant bg-light-surface text-light-on-surface-variant"
                  }`}
                >
                  {label as string}
                </button>
              ))}
            </div>
          </div>

          <label className="block text-sm">
            <span className="font-bold text-light-on-surface">Who is buying?</span>
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value as PresetKey)}
              className="mt-1.5 w-full rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2"
            >
              <option value="balanced">Everyday user</option>
              <option value="music_lover">Music lover</option>
              <option value="office_calls">Office &amp; calls</option>
              <option value="traveller">Traveller</option>
            </select>
          </label>
        </div>
      </section>

      <section className="col-span-12 space-y-6 lg:col-span-7">
        {result && (
          <>
            <div className="rounded-[8px] border border-light-outline-variant bg-light-surface-low p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-light-outline-variant pb-4">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-[4px] border border-earthy-beige bg-light-surface px-2.5 py-0.5 font-mono text-xs text-light-tertiary">
                    <Sparkles className="h-3 w-3" /> Live AI forecast
                  </span>
                  <h2 className="mt-2 font-display text-[28px] leading-tight text-light-on-surface">
                    {result.product.name}
                  </h2>
                  <p className="font-mono text-xs text-stone-grey">
                    Learned from {result.cv_metrics.cv_products ?? 12} similar tested models
                  </p>
                </div>
                <div className="rounded-[6px] border border-light-outline-variant bg-light-surface px-4 py-3 text-right">
                  <p className="font-mono text-xs text-stone-grey">Predicted fit</p>
                  <p className="font-mono text-2xl font-medium tabular-nums text-light-primary">
                    {result.suitability.suitability_score}/100
                  </p>
                  <p className="text-xs font-bold text-light-on-surface">{result.suitability.verdict}</p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {Object.entries(result.aspects).map(([key, info]) => (
                  <div key={key} className="rounded-[6px] bg-light-surface p-3.5">
                    <div className="flex justify-between text-sm">
                      <span className="font-bold text-light-on-surface">
                        {ASPECT_LABELS[key] || key}
                      </span>
                      <span className="font-mono font-medium tabular-nums text-light-primary">
                        {info.score}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-[2px] bg-light-surface-high">
                      <div
                        className="h-full rounded-[2px] bg-viz-sage transition-all"
                        style={{ width: `${info.score ?? 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[8px] border border-light-outline-variant bg-light-surface-container p-6">
              <h3 className="font-display text-[22px] text-light-on-surface">
                Closest real models already tested
              </h3>
              <p className="text-xs text-stone-grey">
                Open any model below to read verified owner experiences
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {result.closest_existing_models.map((m) => (
                  <Link
                    key={m.id}
                    href={`/products/${m.id}`}
                    className="rounded-[6px] border border-light-outline-variant bg-light-surface p-3.5 transition duration-[140ms] hover:border-light-primary"
                  >
                    <p className="font-display text-lg text-light-on-surface">{m.name}</p>
                    <p className="font-mono text-xs text-stone-grey">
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
