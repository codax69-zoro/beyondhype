"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import {
  ASPECT_LABELS,
  Category,
  CATEGORY_LABELS,
  predictNewProduct,
  PredictProductResponse,
  PresetKey,
} from "@/lib/api";

const BRANDS = [
  "Apple",
  "Samsung",
  "OnePlus",
  "Google",
  "Nothing",
  "Sony",
  "Lenovo",
  "ASUS",
  "HP",
  "Dell",
  "Acer",
  "Xiaomi",
  "iQOO",
  "Motorola",
  "POCO",
  "Realme",
  "OPPO",
  "Sennheiser",
  "JBL",
  "Soundcore",
  "Amazfit",
  "Noise",
  "boAt",
  "CMF by Nothing",
  "Other",
];

const CATEGORY_DEFAULTS: Record<Category, { sampleName: string; brand: string; price: number; min: number; max: number; step: number }> = {
  smartphones: { sampleName: "Nothing Phone (3) (Upcoming)", brand: "Nothing", price: 34999, min: 10000, max: 140000, step: 1000 },
  laptops: { sampleName: "Lenovo Yoga Slim 7 (Upcoming)", brand: "Lenovo", price: 89990, min: 35000, max: 180000, step: 2500 },
  earbuds: { sampleName: "OnePlus Buds 4 (Upcoming)", brand: "OnePlus", price: 5999, min: 1500, max: 25000, step: 500 },
  headphones: { sampleName: "Sony WH-1000XM6 (Upcoming)", brand: "Sony", price: 29990, min: 2000, max: 45000, step: 500 },
  smartwatches: { sampleName: "Samsung Galaxy Watch 7", brand: "Samsung", price: 24999, min: 3000, max: 50000, step: 500 },
  tablets: { sampleName: "Xiaomi Pad 7 (Upcoming)", brand: "Xiaomi", price: 29999, min: 12000, max: 90000, step: 1000 },
};

export default function PredictNewProductPage() {
  const [category, setCategory] = useState<Category>("smartphones");
  const [name, setName] = useState(CATEGORY_DEFAULTS.smartphones.sampleName);
  const [brand, setBrand] = useState(CATEGORY_DEFAULTS.smartphones.brand);
  const [priceInr, setPriceInr] = useState(CATEGORY_DEFAULTS.smartphones.price);

  const [hasAnc, setHasAnc] = useState(false);
  const [hasLdac, setHasLdac] = useState(false);
  const [hasDualDriver, setHasDualDriver] = useState(false);
  const [hasLongBattery, setHasLongBattery] = useState(true);
  const [hasOledDisplay, setHasOledDisplay] = useState(true);
  const [hasHighRefresh, setHasHighRefresh] = useState(true);
  const [hasFastCharge, setHasFastCharge] = useState(true);
  const [hasMetalBuild, setHasMetalBuild] = useState(false);
  const [hasDedicatedGpu, setHasDedicatedGpu] = useState(false);
  const [hasFlagshipChip, setHasFlagshipChip] = useState(true);
  const [hasStylusSupport, setHasStylusSupport] = useState(false);

  const [preset, setPreset] = useState<PresetKey>("balanced");
  const [result, setResult] = useState<PredictProductResponse | null>(null);

  function handleCategoryChange(nextCat: Category) {
    setCategory(nextCat);
    const d = CATEGORY_DEFAULTS[nextCat];
    setName(d.sampleName);
    setBrand(d.brand);
    setPriceInr(d.price);
    setHasAnc(nextCat === "earbuds" || nextCat === "headphones");
    setHasOledDisplay(nextCat === "smartphones" || nextCat === "smartwatches");
    setHasHighRefresh(nextCat === "smartphones" || nextCat === "laptops" || nextCat === "tablets");
    setHasDedicatedGpu(false);
    setHasStylusSupport(nextCat === "tablets");
  }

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
      has_oled_display: hasOledDisplay,
      has_high_refresh: hasHighRefresh,
      has_fast_charge: hasFastCharge,
      has_metal_build: hasMetalBuild,
      has_dedicated_gpu: hasDedicatedGpu,
      has_flagship_chip: hasFlagshipChip,
      has_stylus_support: hasStylusSupport,
      preset,
    })
      .then(setResult)
      .catch(() => {});
  }, [
    name,
    brand,
    category,
    priceInr,
    hasAnc,
    hasLdac,
    hasDualDriver,
    hasLongBattery,
    hasOledDisplay,
    hasHighRefresh,
    hasFastCharge,
    hasMetalBuild,
    hasDedicatedGpu,
    hasFlagshipChip,
    hasStylusSupport,
    preset,
  ]);

  const catSpec = CATEGORY_DEFAULTS[category];
  const featureToggles: Array<[string, boolean, (v: boolean) => void]> = [
    ...(category === "earbuds" || category === "headphones"
      ? [
          ["Active Noise Cancellation", hasAnc, setHasAnc] as [string, boolean, (v: boolean) => void],
          ["Hi-Res / LDAC Audio", hasLdac, setHasLdac] as [string, boolean, (v: boolean) => void],
          ["Dual / Hi-Fi Drivers", hasDualDriver, setHasDualDriver] as [string, boolean, (v: boolean) => void],
        ]
      : []),
    ...(category === "smartphones" || category === "laptops" || category === "smartwatches" || category === "tablets"
      ? [
          ["OLED / AMOLED Display", hasOledDisplay, setHasOledDisplay] as [string, boolean, (v: boolean) => void],
          ["120Hz+ Smooth Screen", hasHighRefresh, setHasHighRefresh] as [string, boolean, (v: boolean) => void],
          ["Metal / Aluminum Build", hasMetalBuild, setHasMetalBuild] as [string, boolean, (v: boolean) => void],
        ]
      : []),
    ...(category === "smartphones" || category === "laptops" || category === "tablets"
      ? [
          ["Flagship Processor", hasFlagshipChip, setHasFlagshipChip] as [string, boolean, (v: boolean) => void],
          ["Fast Charging", hasFastCharge, setHasFastCharge] as [string, boolean, (v: boolean) => void],
        ]
      : []),
    ...(category === "laptops"
      ? [["Dedicated RTX GPU", hasDedicatedGpu, setHasDedicatedGpu] as [string, boolean, (v: boolean) => void]]
      : []),
    ...(category === "tablets"
      ? [["Stylus / Pencil Support", hasStylusSupport, setHasStylusSupport] as [string, boolean, (v: boolean) => void]]
      : []),
    ["Long Battery Life", hasLongBattery, setHasLongBattery],
  ];

  return (
    <div className="grid grid-cols-12 gap-6">
      <section className="col-span-12 rounded-[8px] border border-light-outline-variant bg-light-surface-low p-6 lg:col-span-5">
        <p className="font-mono text-xs text-sage-accent">Cross-category forecast studio</p>
        <h1 className="mt-1 font-display text-[32px] leading-tight tracking-[-0.02em] text-light-on-surface">
          Predict a new gadget
        </h1>
        <p className="mt-1.5 text-sm text-light-on-surface-variant">
          Forecast how any newly announced phone, laptop, watch, tablet, or audio device will perform over months of ownership.
        </p>

        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-3 gap-1.5 text-xs">
            {(Object.keys(CATEGORY_LABELS) as Category[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`rounded-[6px] px-2.5 py-1.5 transition duration-[140ms] ${
                  category === cat
                    ? "bg-light-primary font-bold text-white"
                    : "border border-light-outline-variant bg-light-surface text-light-on-surface-variant"
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          <label className="block text-sm">
            <span className="font-bold text-light-on-surface">Device name</span>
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
              <span className="font-bold text-light-on-surface">Who is buying?</span>
              <select
                value={preset}
                onChange={(e) => setPreset(e.target.value as PresetKey)}
                className="mt-1.5 w-full rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2"
              >
                <option value="balanced">Everyday user</option>
                <option value="creator_power">Creator &amp; power</option>
                <option value="office_calls">Office &amp; calls</option>
                <option value="traveller">Traveller</option>
                <option value="music_lover">Music lover</option>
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
              min={catSpec.min}
              max={catSpec.max}
              step={catSpec.step}
              value={Math.min(Math.max(priceInr, catSpec.min), catSpec.max)}
              onChange={(e) => setPriceInr(Number(e.target.value))}
              className="mt-2 w-full accent-light-primary"
            />
          </div>

          <div>
            <p className="text-sm font-bold text-light-on-surface">Advertised features</p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              {featureToggles.map(([label, state, setter]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setter(!state)}
                  className={`rounded-[6px] border px-3 py-2 text-left transition duration-[140ms] ${
                    state
                      ? "border-light-primary bg-light-primary font-bold text-white"
                      : "border-light-outline-variant bg-light-surface text-light-on-surface-variant"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="col-span-12 space-y-6 lg:col-span-7">
        {result && (
          <>
            <div className="rounded-[8px] border border-light-outline-variant bg-light-surface-low p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-light-outline-variant pb-4">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-[4px] border border-earthy-beige bg-light-surface px-2.5 py-0.5 font-mono text-xs text-light-tertiary">
                    <Sparkles className="h-3 w-3" /> Live AI forecast · {CATEGORY_LABELS[category]}
                  </span>
                  <h2 className="mt-2 font-display text-[28px] leading-tight text-light-on-surface">
                    {result.product.name}
                  </h2>
                  <p className="font-mono text-xs text-stone-grey">
                    Learned from {result.cv_metrics.cv_products ?? 42} tested devices across 6 categories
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
