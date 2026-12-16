"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Sparkles,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ASPECT_LABELS,
  DISCLOSURE_LABELS,
  DURATION_LABELS,
  EvidenceItem,
  fetchProductReport,
  PLATFORM_LABELS,
  PresetKey,
  ProductReportResponse,
} from "@/lib/api";

export default function ProductSignalReportPage() {
  const params = useParams<{ id: string }>();
  const productId = params?.id;

  const [preset, setPreset] = useState<PresetKey>("balanced");
  const [data, setData] = useState<ProductReportResponse | null>(null);
  const [chartTab, setChartTab] = useState<"timeline" | "features">("timeline");
  const [featureFilter, setFeatureFilter] = useState<"all" | "verified" | "ai">("all");
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [selectedEvidence, setSelectedEvidence] = useState<EvidenceItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!productId) return;
    let active = true;
    fetchProductReport(productId, preset)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load product report");
      });
    return () => {
      active = false;
    };
  }, [productId, preset]);

  if (error) {
    return (
      <div className="space-y-4">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Back to products
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading buyer report...</div>;
  }

  const { metrics, summary } = data;
  const { divergence, lifecycle_cohorts, aspects, dealbreakers, suitability } = metrics;

  const cohortChartData = lifecycle_cohorts
    .filter((c) => c.positive_pct !== null)
    .map((c) => ({
      stage: DURATION_LABELS[c.bucket] || c.bucket,
      positivePct: c.positive_pct,
      owners: c.sample_authors,
    }));

  const featureChartData = Object.entries(aspects).map(([k, info]) => ({
    feature: ASPECT_LABELS[k] || k,
    score: info.score ?? 0,
  }));

  const gapAbs = Math.abs(divergence.divergence_pts);
  const gapHeadline =
    divergence.divergence_pts <= -15
      ? `${gapAbs}% drop later`
      : divergence.divergence_pts >= 10
        ? `${gapAbs}% better later`
        : "Matches launch hype";

  const filteredAspects = Object.entries(aspects).filter(([, info]) => {
    if (featureFilter === "verified") return info.evidence_tier === "verified_owners";
    if (featureFilter === "ai") {
      return info.evidence_tier === "early_estimate" || info.evidence_tier === "ai_forecast";
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to products
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Show score for:</span>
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
              onClick={() => setPreset(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                preset === key
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Product Header & Plain-English KPIs */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-slate-700">
              {metrics.product.category}
            </span>
            <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
              {metrics.product.name}
            </h1>
            <p className="text-sm text-slate-500">
              {metrics.product.brand} · ₹{metrics.product.price_inr.toLocaleString("en-IN")} ·{" "}
              {metrics.independent_sources} reviews analyzed
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
              <p className="text-xs font-medium text-slate-500">Your Match Score</p>
              <p className="text-2xl font-bold tabular-nums text-slate-900">
                {suitability.suitability_score !== null ? `${suitability.suitability_score}/100` : "—"}
              </p>
              <p className="text-xs font-semibold text-slate-700">{suitability.verdict}</p>
            </div>
            <Link
              href={`/compare?a=${metrics.product.id}`}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Compare with another product →
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">Launch Hype (YouTubers)</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {divergence.creator_positive_pct}%
            </p>
            <p className="text-xs text-slate-500">
              From {divergence.creator_author_count} launch review{divergence.creator_author_count === 1 ? "" : "s"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">Real Owner Score</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {divergence.owner_positive_pct}%
            </p>
            <p className="text-xs text-slate-500">
              From {divergence.owner_author_count} everyday owner{divergence.owner_author_count === 1 ? "" : "s"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">Hype vs. Reality Gap</p>
            <p
              className={`mt-1 text-2xl font-bold ${
                divergence.divergence_pts <= -15 ? "text-amber-600" : "text-emerald-700"
              }`}
            >
              {gapHeadline}
            </p>
            <p className="text-xs text-slate-500">How ratings change after months of use</p>
          </div>
        </div>
      </section>

      {/* Quick Takeaways */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            The Real Story (Quick Takeaways)
          </h2>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            Backed by real quotes
          </span>
        </div>
        <ul className="mt-4 space-y-3">
          {summary.bullets.map((b, idx) => (
            <li key={idx} className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-800">
              <p>{b.text}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {b.evidence_ids.map((eid) => {
                  const ev = metrics.evidence_lookup[eid];
                  if (!ev) return null;
                  return (
                    <button
                      key={eid}
                      onClick={() => setSelectedEvidence(ev)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 hover:border-slate-400"
                    >
                      <FileText className="h-3 w-3" /> Read quote
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Interactive Chart Switcher */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {chartTab === "timeline" ? "How It Holds Up Over Time" : "Feature Scores at a Glance"}
              </h2>
              <p className="text-xs text-slate-500">
                {chartTab === "timeline"
                  ? "Owner happiness from Day 1 to 6+ months"
                  : "Overall rating per feature (real reviews + AI estimates)"}
              </p>
            </div>
            <div className="flex rounded-lg border border-slate-200 p-0.5 text-xs">
              <button
                onClick={() => setChartTab("timeline")}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  chartTab === "timeline" ? "bg-slate-900 text-white" : "text-slate-600"
                }`}
              >
                Over Time
              </button>
              <button
                onClick={() => setChartTab("features")}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  chartTab === "features" ? "bg-slate-900 text-white" : "text-slate-600"
                }`}
              >
                By Feature
              </button>
            </div>
          </div>

          <div className="mt-4 h-64 w-full">
            {chartTab === "timeline" ? (
              cohortChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={cohortChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="positivePct"
                      name="Happy Buyers %"
                      stroke="#0f172a"
                      strokeWidth={3}
                      dot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="pt-12 text-center text-sm text-slate-500">More time-tracked reviews coming soon.</p>
              )
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={featureChartData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                  <YAxis type="category" dataKey="feature" width={115} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="score" name="Score %" fill="#0f172a" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Watch Out For (Common Complaints) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Watch Out For (Common Complaints)
          </h2>
          <p className="text-xs text-slate-500">
            Problems real owners ran into that quick launch reviews often skip
          </p>
          {dealbreakers.length > 0 ? (
            <div className="mt-4 space-y-3">
              {dealbreakers.map((db) => (
                <div key={db.aspect} className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">
                      {ASPECT_LABELS[db.aspect] || db.aspect}
                    </span>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      {db.severity_label || "Watch Out"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-700">{db.summary_note}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {db.evidence_ids.map((eid) => {
                      const ev = metrics.evidence_lookup[eid];
                      if (!ev) return null;
                      return (
                        <button
                          key={eid}
                          onClick={() => setSelectedEvidence(ev)}
                          className="rounded-md border border-amber-200 bg-white px-2 py-0.5 text-xs text-slate-700 hover:border-amber-400"
                        >
                          Read quote
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-6 text-sm text-slate-500">
              No major recurring complaints found in owner reviews so far.
            </p>
          )}
        </section>
      </div>

      {/* Scorecard by Feature (Verified + Early Estimate + AI Forecast) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Scorecard by Feature</h2>
            <p className="text-xs text-slate-500">
              When fewer owner reviews exist for a feature, our AI model predicts the gap from similar models
            </p>
          </div>
          <div className="flex gap-1.5 text-xs">
            {(
              [
                ["all", "All Features"],
                ["verified", "Owner Verified"],
                ["ai", "AI-Assisted"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                onClick={() => setFeatureFilter(val)}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  featureFilter === val
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {filteredAspects.map(([aspectKey, info]) => {
            const tier = info.evidence_tier || "verified_owners";
            const badgeStyle =
              tier === "verified_owners"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : tier === "early_estimate"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-indigo-50 text-indigo-700 border-indigo-200";

            return (
              <div key={aspectKey} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {ASPECT_LABELS[aspectKey] || aspectKey}
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeStyle}`}>
                      {tier !== "verified_owners" && <Sparkles className="h-3 w-3" />}
                      {info.badge_label || "Verified"}
                    </span>
                  </div>
                  <span className="text-sm font-bold tabular-nums text-slate-900">
                    {info.score ?? 0}%
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full transition-all ${
                      tier === "ai_forecast" ? "bg-indigo-600" : "bg-slate-900"
                    }`}
                    style={{ width: `${info.score ?? 0}%` }}
                  />
                </div>
                {info.evidence_ids.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {info.evidence_ids.slice(0, 3).map((eid) => {
                      const ev = metrics.evidence_lookup[eid];
                      if (!ev) return null;
                      return (
                        <button
                          key={eid}
                          onClick={() => setSelectedEvidence(ev)}
                          className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-slate-400 hover:text-slate-900"
                        >
                          Read quote
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Sponsored or Genuine? */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">
          Sponsored or Genuine?
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Shows which reviews mention sponsorships or affiliate links, and common talking points across videos
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <h3 className="text-sm font-semibold text-slate-800">Reviewer Disclosures</h3>
            <div className="mt-2 space-y-1.5 text-sm">
              {Object.keys(metrics.commercial_breakdown).length > 0 ? (
                Object.entries(metrics.commercial_breakdown).map(([k, v]) => (
                  <div key={k} className="flex justify-between">
                    <span className="text-slate-600">{DISCLOSURE_LABELS[k] || k}</span>
                    <span className="font-semibold tabular-nums text-slate-900">{v} videos</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">No YouTube reviews analyzed yet.</p>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <h3 className="text-sm font-semibold text-slate-800">Phrases Many Reviewers Repeated</h3>
            {metrics.repeated_talking_points.length > 0 ? (
              <ul className="mt-2 space-y-2 text-xs">
                {metrics.repeated_talking_points.map((tp) => (
                  <li key={tp.id} className="rounded-lg border border-slate-200 bg-white p-2.5">
                    <p className="font-medium text-slate-800">&ldquo;{tp.representative_phrase}&rdquo;</p>
                    <p className="mt-1 text-slate-500">
                      Repeated in {tp.creator_count} of {tp.total_creators} videos ·{" "}
                      {tp.matches_official_spec ? "Matches official brand ad copy" : "Shared phrase"}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-500">No identical phrases repeated across videos.</p>
            )}
          </div>
        </div>
      </section>

      {/* Collapsible Behind-the-Numbers Accordion */}
      <section className="rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
        <button
          onClick={() => setShowTechDetails((prev) => !prev)}
          className="flex w-full items-center justify-between text-left text-sm font-semibold text-slate-700"
        >
          <span>Behind the Numbers (Methodology &amp; Confidence)</span>
          {showTechDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {showTechDetails && (
          <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600 sm:grid-cols-3">
            <div>
              <span className="font-semibold text-slate-800">Owner 95% Confidence Range:</span>{" "}
              {divergence.owner_ci_95[0]}% – {divergence.owner_ci_95[1]}%
            </div>
            <div>
              <span className="font-semibold text-slate-800">Weight Sensitivity Shift:</span>{" "}
              ±{divergence.sensitivity_delta_pts} pts (Weighted {divergence.owner_weighted_positive_pct}%)
            </div>
            <div>
              <span className="font-semibold text-slate-800">Sparse Feature Model:</span>{" "}
              Ridge + BayesianRidge Empirical-Bayes Shrinkage (k=5)
            </div>
          </div>
        )}
      </section>

      {/* Evidence Modal */}
      {selectedEvidence && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reviewer quote details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  {PLATFORM_LABELS[selectedEvidence.platform] || selectedEvidence.platform}
                </span>
                <p className="mt-1 text-xs text-slate-500">
                  Time owned:{" "}
                  {DURATION_LABELS[selectedEvidence.ownership_duration_bucket] || "Not stated"}
                </p>
              </div>
              <button
                onClick={() => setSelectedEvidence(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <blockquote className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-800">
              &ldquo;{selectedEvidence.quote}&rdquo;
            </blockquote>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>
                Disclosure:{" "}
                {DISCLOSURE_LABELS[selectedEvidence.commercial_disclosure] ||
                  selectedEvidence.commercial_disclosure}
              </span>
              <a
                href={selectedEvidence.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:underline"
              >
                Open original post <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
