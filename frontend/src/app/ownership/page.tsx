"use client";

import { useEffect, useState } from "react";
import { ClipboardCheck } from "lucide-react";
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
    setSavedMsg("Ownership check-in saved to database.");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <ClipboardCheck className="h-6 w-6" /> My Ownership Check-In
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Log how your earbuds or headphones hold up at Day 0, 30, 90, 180, or 365 to grow the first-party reliability dataset.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Product</span>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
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
              <span className="font-medium text-slate-700">Ownership Milestone</span>
              <select
                value={stageDay}
                onChange={(e) => setStageDay(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                <option value={0}>Day 0 — Purchase</option>
                <option value={30}>Day 30 — Initial Experience</option>
                <option value={90}>Day 90 — Regular Usage</option>
                <option value={180}>Day 180 — Long-Term</option>
                <option value={365}>Day 365 — 1 Year Reliability</option>
              </select>
            </label>

            <label className="block text-sm">
              <span className="font-medium text-slate-700">Price Paid (₹ optional)</span>
              <input
                type="number"
                value={pricePaid}
                onChange={(e) => setPricePaid(e.target.value)}
                placeholder="e.g. 8499"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">What changed or broke over time?</span>
            <textarea
              rows={4}
              value={issuesText}
              onChange={(e) => setIssuesText(e.target.value)}
              placeholder="Battery backup, mic in traffic, hinge wear, service center experience..."
              className="mt-1 w-full rounded-xl border border-slate-300 p-3"
              required
            />
          </label>

          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Submit Check-In
          </button>

          {savedMsg && <p className="text-sm font-medium text-emerald-700">{savedMsg}</p>}
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Recent Ownership Logs</h2>
        <div className="mt-4 space-y-3">
          {submissions.length > 0 ? (
            submissions.map((item) => (
              <div key={item.id} className="rounded-xl bg-slate-50 p-3.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{item.product_id}</span>
                  <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-medium">
                    Day {item.stage_day}
                  </span>
                </div>
                <p className="mt-1.5 text-slate-700">{item.issues_text}</p>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">No first-party check-ins submitted yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
