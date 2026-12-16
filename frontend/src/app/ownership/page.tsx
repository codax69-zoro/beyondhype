"use client";

import { useEffect, useState } from "react";
import {
  fetchOwnershipFeedback,
  fetchProducts,
  Product,
  submitOwnershipFeedback,
} from "@/lib/api";

interface FeedbackRow {
  id: string;
  product_id: string;
  stage_day: number;
  price_paid_inr?: number;
  issues_text?: string;
}

export default function OwnershipPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState("sony-wh-ch720n");
  const [stageDay, setStageDay] = useState(180);
  const [pricePaid, setPricePaid] = useState("");
  const [issuesText, setIssuesText] = useState("");
  const [submissions, setSubmissions] = useState<FeedbackRow[]>([]);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchProducts().then(setProducts).catch(() => {});
    fetchOwnershipFeedback().then(setSubmissions).catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavedMsg(null);
    const created = await submitOwnershipFeedback({
      product_id: productId,
      stage_day: stageDay,
      price_paid_inr: pricePaid ? Number(pricePaid) : undefined,
      aspect_ratings: {},
      issues_text: issuesText,
    });
    setSubmissions((prev) => [created, ...prev]);
    setIssuesText("");
    setSavedMsg("Thank you—your review now updates the live product scores.");
  }

  return (
    <div className="grid grid-cols-12 gap-6">
      <section className="col-span-12 rounded-[8px] border border-light-outline-variant bg-light-surface-low p-6 lg:col-span-6">
        <p className="font-mono text-xs text-sage-accent">Community field notes</p>
        <h1 className="mt-1 font-display text-[32px] leading-tight tracking-[-0.02em] text-light-on-surface">
          Share your long-term review
        </h1>
        <p className="mt-1.5 text-sm text-light-on-surface-variant">
          Tell future buyers what changed after weeks or months of real daily use.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block text-sm">
            <span className="font-bold text-light-on-surface">Which gadget do you own?</span>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="mt-1.5 w-full rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-bold text-light-on-surface">How long have you owned it?</span>
              <select
                value={stageDay}
                onChange={(e) => setStageDay(Number(e.target.value))}
                className="mt-1.5 w-full rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2"
              >
                <option value={0}>Just bought (Day 1)</option>
                <option value={30}>About 1 month</option>
                <option value={90}>3 months</option>
                <option value={180}>6 months</option>
                <option value={365}>1 year or more</option>
              </select>
            </label>

            <label className="block text-sm">
              <span className="font-bold text-light-on-surface">Price paid (₹ optional)</span>
              <input
                type="number"
                value={pricePaid}
                onChange={(e) => setPricePaid(e.target.value)}
                placeholder="e.g. 8499"
                className="mt-1.5 w-full rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3 py-2"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="font-bold text-light-on-surface">How is it holding up?</span>
            <textarea
              rows={4}
              value={issuesText}
              onChange={(e) => setIssuesText(e.target.value)}
              placeholder="Battery backup, call mic in traffic, comfort, build durability, or customer service…"
              className="mt-1.5 w-full rounded-[6px] border border-light-outline-variant bg-light-surface-lowest p-3 outline-none focus:border-light-primary"
              required
            />
          </label>

          <button
            type="submit"
            className="rounded-[6px] bg-light-primary px-5 py-2.5 text-sm font-bold text-white transition duration-[140ms] hover:bg-sage-accent"
          >
            Post my experience
          </button>

          {savedMsg && <p className="text-sm font-bold text-light-primary">{savedMsg}</p>}
        </form>
      </section>

      <section className="col-span-12 rounded-[8px] border border-light-outline-variant bg-light-surface-container p-6 lg:col-span-6">
        <h2 className="font-display text-[26px] text-light-on-surface">Recent owner check-ins</h2>
        <div className="mt-4 space-y-3">
          {submissions.length > 0 ? (
            submissions.map((item) => (
              <div
                key={item.id}
                className="rounded-[6px] border border-light-outline-variant bg-light-surface p-4 text-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-light-on-surface">{item.product_id}</span>
                  <span className="rounded-[4px] bg-light-surface-container px-2 py-0.5 font-mono text-xs text-stone-grey">
                    Owned {item.stage_day === 0 ? "Day 1" : `${item.stage_day} days`}
                  </span>
                </div>
                <p className="mt-2 text-light-on-surface-variant">{item.issues_text}</p>
              </div>
            ))
          ) : (
            <p className="text-sm text-stone-grey">No owner check-ins shared yet—be the first.</p>
          )}
        </div>
      </section>
    </div>
  );
}
