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
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-light-on-surface-variant hover:text-light-on-surface">
          <ArrowLeft className="h-4 w-4" /> Back to products
        </Link>
        <div className="rounded-[6px] border border-terracotta-accent bg-light-surface-low p-4 text-sm text-light-secondary">
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return <div className="py-16 text-center font-mono text-sm text-stone-grey">Loading buyer report…</div>;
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
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-light-on-surface-variant hover:text-light-on-surface"
        >
          <ArrowLeft className="h-4 w-4" /> Back to products
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-stone-grey">Show score for:</span>
          {(
            [
              ["balanced", "Everyday user"],
              ["creator_power", "Creator & power"],
              ["music_lover", "Music lover"],
              ["office_calls", "Office & calls"],
              ["traveller", "Traveller"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setPreset(key)}
              className={`rounded-[6px] px-3 py-1.5 text-xs transition duration-[140ms] ${
                preset === key
                  ? "bg-light-primary font-bold text-white"
                  : "border border-light-outline-variant bg-light-surface-low text-light-on-surface-variant hover:bg-light-surface-container"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Editorial Product Header */}
      <header className="space-y-6 border-b border-light-outline-variant pb-8">
        <div className="grid grid-cols-12 items-start gap-6">
          <div className="col-span-12 space-y-2 lg:col-span-8">
            <p className="font-mono text-xs capitalize text-sage-accent">
              {metrics.product.category} · {metrics.product.brand} · ₹
              {metrics.product.price_inr.toLocaleString("en-IN")} · {metrics.independent_sources} reviews analyzed
            </p>
            <h1 className="font-display text-[36px] leading-[1.12] tracking-[-0.02em] text-light-on-surface sm:text-[48px]">
              {metrics.product.name}
            </h1>
          </div>

          <div className="col-span-12 flex flex-col gap-2.5 lg:col-span-4 lg:items-end">
            <div className="w-full rounded-[8px] border border-light-outline-variant bg-light-surface-low p-4 lg:text-right">
              <p className="font-mono text-xs text-stone-grey">Your match score</p>
              <p className="mt-0.5 font-mono text-3xl font-medium tabular-nums text-light-primary">
                {suitability.suitability_score !== null ? `${suitability.suitability_score}/100` : "—"}
              </p>
              <p className="text-xs font-bold text-light-on-surface">{suitability.verdict}</p>
            </div>
            <Link
              href={`/compare?a=${metrics.product.id}`}
              className="inline-flex items-center justify-center rounded-[6px] border border-light-outline-variant bg-light-surface-lowest px-3.5 py-2 text-xs font-bold text-light-on-surface transition duration-[140ms] hover:bg-light-surface-low"
            >
              Compare with another product →
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-[8px] bg-light-surface-low p-5">
            <p className="text-xs text-stone-grey">Launch hype (YouTubers)</p>
            <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-light-on-surface">
              {divergence.creator_positive_pct}%
            </p>
            <p className="mt-0.5 font-mono text-xs text-stone-grey">
              {divergence.creator_author_count} launch review{divergence.creator_author_count === 1 ? "" : "s"}
            </p>
          </div>
          <div className="rounded-[8px] bg-light-surface-low p-5">
            <p className="text-xs text-stone-grey">Real owner score</p>
            <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-light-primary">
              {divergence.owner_positive_pct}%
            </p>
            <p className="mt-0.5 font-mono text-xs text-stone-grey">
              {divergence.owner_author_count} everyday owner{divergence.owner_author_count === 1 ? "" : "s"}
            </p>
          </div>
          <div className="rounded-[8px] bg-light-surface-container p-5">
            <p className="text-xs text-stone-grey">Hype vs. reality gap</p>
            <p
              className={`mt-1 font-display text-2xl ${
                divergence.divergence_pts <= -15 ? "text-light-secondary" : "text-light-primary"
              }`}
            >
              {gapHeadline}
            </p>
            <p className="mt-0.5 text-xs text-stone-grey">Change after months of use</p>
          </div>
        </div>
      </header>

      {/* Quick Takeaways */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-[28px] tracking-[-0.01em] text-light-on-surface">
            The real story
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-light-outline-variant bg-light-surface-low px-2.5 py-1 font-mono text-xs text-light-primary">
            <CheckCircle2 className="h-3.5 w-3.5" /> Backed by real quotes
          </span>
        </div>
        <ul className="space-y-3">
          {summary.bullets.map((b, idx) => (
            <li
              key={idx}
              className="rounded-[8px] border border-light-outline-variant bg-light-surface-low p-4 text-base text-light-on-surface"
            >
              <p className="max-w-[66ch]">{b.text}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {b.evidence_ids.map((eid) => {
                  const ev = metrics.evidence_lookup[eid];
                  if (!ev) return null;
                  return (
                    <button
                      key={eid}
                      onClick={() => setSelectedEvidence(ev)}
                      className="inline-flex items-center gap-1 rounded-[4px] border border-light-outline-variant bg-light-surface-lowest px-2.5 py-1 font-mono text-xs text-light-on-surface-variant transition duration-[140ms] hover:border-light-primary hover:text-light-primary"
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

      {/* 7:5 Asymmetric Split: Chart + Watch Out For */}
      <section className="grid grid-cols-12 gap-6">
        <div className="col-span-12 rounded-[8px] border border-light-outline-variant bg-light-surface-low p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[26px] leading-tight text-light-on-surface">
                {chartTab === "timeline" ? "How it holds up over time" : "Feature scores at a glance"}
              </h2>
              <p className="text-xs text-stone-grey">
                {chartTab === "timeline"
                  ? "Owner happiness from Day 1 to 6+ months"
                  : "Overall rating per feature (owner reviews + AI estimates)"}
              </p>
            </div>
            <div className="flex rounded-[6px] border border-light-outline-variant bg-light-surface p-0.5 text-xs">
              <button
                onClick={() => setChartTab("timeline")}
                className={`rounded-[4px] px-2.5 py-1 transition duration-[140ms] ${
                  chartTab === "timeline"
                    ? "bg-light-primary font-bold text-white"
                    : "text-light-on-surface-variant"
                }`}
              >
                Over time
              </button>
              <button
                onClick={() => setChartTab("features")}
                className={`rounded-[4px] px-2.5 py-1 transition duration-[140ms] ${
                  chartTab === "features"
                    ? "bg-light-primary font-bold text-white"
                    : "text-light-on-surface-variant"
                }`}
              >
                By feature
              </button>
            </div>
          </div>

          <div className="mt-5 h-64 w-full">
            {chartTab === "timeline" ? (
              cohortChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={cohortChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE4DC" />
                    <XAxis dataKey="stage" tick={{ fontSize: 11, fill: "#434842" }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#434842" }} unit="%" />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="positivePct"
                      name="Happy buyers %"
                      stroke="#5F7561"
                      strokeWidth={3}
                      dot={{ r: 5, fill: "#3D5340" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="pt-12 text-center text-sm text-stone-grey">
                  More time-tracked reviews coming soon.
                </p>
              )
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={featureChartData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DFE4DC" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "#434842" }} unit="%" />
                  <YAxis type="category" dataKey="feature" width={115} tick={{ fontSize: 11, fill: "#434842" }} />
                  <Tooltip />
                  <Bar dataKey="score" name="Score %" fill="#5F7561" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="col-span-12 rounded-[8px] border border-light-outline-variant bg-light-surface-container p-6 lg:col-span-5">
          <h2 className="flex items-center gap-2 font-display text-[26px] leading-tight text-light-on-surface">
            <AlertTriangle className="h-5 w-5 text-terracotta-accent" />
            Watch out for
          </h2>
          <p className="mt-1 text-xs text-stone-grey">
            Issues real owners hit that launch reviews often skip
          </p>
          {dealbreakers.length > 0 ? (
            <div className="mt-4 space-y-3">
              {dealbreakers.map((db) => (
                <div
                  key={db.aspect}
                  className="rounded-[6px] border border-terracotta-accent/40 bg-light-surface p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-light-on-surface">
                      {ASPECT_LABELS[db.aspect] || db.aspect}
                    </span>
                    <span className="rounded-[4px] bg-light-surface-container px-2 py-0.5 font-mono text-[11px] font-medium text-light-secondary">
                      {db.severity_label || "Watch out"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-light-on-surface-variant">{db.summary_note}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {db.evidence_ids.map((eid) => {
                      const ev = metrics.evidence_lookup[eid];
                      if (!ev) return null;
                      return (
                        <button
                          key={eid}
                          onClick={() => setSelectedEvidence(ev)}
                          className="rounded-[4px] border border-light-outline-variant bg-light-surface-lowest px-2 py-0.5 font-mono text-[11px] text-light-on-surface-variant hover:border-terracotta-accent"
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
            <p className="mt-6 text-sm text-stone-grey">
              No major recurring complaints found in owner reviews so far.
            </p>
          )}
        </div>
      </section>

      {/* Scorecard by Feature */}
      <section className="space-y-4 border-t border-light-outline-variant pt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-[28px] tracking-[-0.01em] text-light-on-surface">
              Scorecard by feature
            </h2>
            <p className="text-xs text-stone-grey">
              When fewer owner reviews exist for a feature, our AI model predicts the gap from similar models
            </p>
          </div>
          <div className="flex gap-1.5 text-xs">
            {(
              [
                ["all", "All features"],
                ["verified", "Owner verified"],
                ["ai", "AI-assisted"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                onClick={() => setFeatureFilter(val)}
                className={`rounded-[6px] px-3 py-1 transition duration-[140ms] ${
                  featureFilter === val
                    ? "bg-light-primary font-bold text-white"
                    : "border border-light-outline-variant bg-light-surface-low text-light-on-surface-variant"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {filteredAspects.map(([aspectKey, info]) => {
            const tier = info.evidence_tier || "verified_owners";
            const badgeStyle =
              tier === "verified_owners"
                ? "border-sage-accent/40 bg-light-surface text-light-primary"
                : tier === "early_estimate"
                  ? "border-terracotta-accent/40 bg-light-surface text-light-secondary"
                  : "border-earthy-beige bg-light-surface text-light-tertiary";

            const barColor =
              tier === "verified_owners"
                ? "bg-viz-sage"
                : tier === "early_estimate"
                  ? "bg-viz-moss"
                  : "bg-viz-sand";

            return (
              <div
                key={aspectKey}
                className="rounded-[8px] border border-light-outline-variant bg-light-surface-low p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-bold text-light-on-surface">
                      {ASPECT_LABELS[aspectKey] || aspectKey}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 font-mono text-[11px] ${badgeStyle}`}
                    >
                      {tier !== "verified_owners" && <Sparkles className="h-3 w-3" />}
                      {info.badge_label || "Verified"}
                    </span>
                  </div>
                  <span className="font-mono text-sm font-medium tabular-nums text-light-on-surface">
                    {info.score ?? 0}%
                  </span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-[2px] bg-light-surface-high">
                  <div
                    className={`h-full rounded-[2px] transition-all ${barColor}`}
                    style={{ width: `${info.score ?? 0}%` }}
                  />
                </div>
                {info.evidence_ids.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {info.evidence_ids.slice(0, 3).map((eid) => {
                      const ev = metrics.evidence_lookup[eid];
                      if (!ev) return null;
                      return (
                        <button
                          key={eid}
                          onClick={() => setSelectedEvidence(ev)}
                          className="rounded-[4px] border border-light-outline-variant bg-light-surface-lowest px-2 py-0.5 font-mono text-[11px] text-light-on-surface-variant hover:border-light-primary hover:text-light-primary"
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

      {/* Sponsored or Genuine */}
      <section className="space-y-4 border-t border-light-outline-variant pt-8">
        <div>
          <h2 className="font-display text-[28px] tracking-[-0.01em] text-light-on-surface">
            Sponsored or genuine?
          </h2>
          <p className="text-xs text-stone-grey">
            Commercial disclosures and recurring talking points across creator videos
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="rounded-[8px] border border-light-outline-variant bg-light-surface-low p-5">
            <h3 className="text-sm font-bold text-light-on-surface">Reviewer disclosures</h3>
            <div className="mt-3 space-y-2 text-sm">
              {Object.keys(metrics.commercial_breakdown).length > 0 ? (
                Object.entries(metrics.commercial_breakdown).map(([k, v]) => (
                  <div key={k} className="flex justify-between border-b border-light-outline-variant/50 pb-1.5">
                    <span className="text-light-on-surface-variant">{DISCLOSURE_LABELS[k] || k}</span>
                    <span className="font-mono text-xs font-medium tabular-nums text-light-on-surface">
                      {v} videos
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-stone-grey">No YouTube reviews analyzed yet.</p>
              )}
            </div>
          </div>

          <div className="rounded-[8px] border border-light-outline-variant bg-light-surface-container p-5">
            <h3 className="text-sm font-bold text-light-on-surface">Phrases many reviewers repeated</h3>
            {metrics.repeated_talking_points.length > 0 ? (
              <ul className="mt-3 space-y-2.5 text-xs">
                {metrics.repeated_talking_points.map((tp) => (
                  <li
                    key={tp.id}
                    className="rounded-[6px] border border-light-outline-variant bg-light-surface p-3"
                  >
                    <p className="font-display text-base italic text-light-on-surface">
                      &ldquo;{tp.representative_phrase}&rdquo;
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-stone-grey">
                      Repeated in {tp.creator_count}/{tp.total_creators} videos ·{" "}
                      {tp.matches_official_spec ? "Matches brand ad copy" : "Shared phrase"}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-stone-grey">No identical phrases repeated across videos.</p>
            )}
          </div>
        </div>
      </section>

      {/* Behind the Numbers */}
      <section className="rounded-[8px] border border-light-outline-variant bg-light-surface-low px-5 py-4">
        <button
          onClick={() => setShowTechDetails((prev) => !prev)}
          className="flex w-full items-center justify-between text-left text-sm font-bold text-light-on-surface-variant"
        >
          <span>Behind the numbers (methodology &amp; confidence)</span>
          {showTechDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {showTechDetails && (
          <div className="mt-3 grid gap-3 border-t border-light-outline-variant pt-3 font-mono text-xs text-light-on-surface-variant sm:grid-cols-3">
            <div>
              <span className="font-bold text-light-on-surface">Owner 95% CI:</span>{" "}
              {divergence.owner_ci_95[0]}% – {divergence.owner_ci_95[1]}%
            </div>
            <div>
              <span className="font-bold text-light-on-surface">Weight sensitivity:</span>{" "}
              ±{divergence.sensitivity_delta_pts} pts (Weighted {divergence.owner_weighted_positive_pct}%)
            </div>
            <div>
              <span className="font-bold text-light-on-surface">Sparse prior model:</span>{" "}
              Ridge + BayesianRidge (k=5)
            </div>
          </div>
        )}
      </section>

      {/* Editorial Evidence Modal */}
      {selectedEvidence && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reviewer quote details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/50 p-4"
        >
          <div className="w-full max-w-lg rounded-[8px] border border-light-outline-variant bg-light-surface p-6">
            <div className="flex items-start justify-between">
              <div>
                <span className="rounded-[4px] border border-light-outline-variant bg-light-surface-low px-2 py-0.5 font-mono text-xs text-light-primary">
                  {PLATFORM_LABELS[selectedEvidence.platform] || selectedEvidence.platform}
                </span>
                <p className="mt-1.5 font-mono text-xs text-stone-grey">
                  Time owned:{" "}
                  {DURATION_LABELS[selectedEvidence.ownership_duration_bucket] || "Not stated"}
                </p>
              </div>
              <button
                onClick={() => setSelectedEvidence(null)}
                className="rounded-[6px] p-1 text-stone-grey hover:bg-light-surface-container hover:text-light-on-surface"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <blockquote className="mt-4 rounded-[6px] border-l-2 border-sage-accent bg-light-surface-low p-4 font-display text-lg italic text-light-on-surface">
              &ldquo;{selectedEvidence.quote}&rdquo;
            </blockquote>
            <div className="mt-4 flex items-center justify-between font-mono text-xs text-stone-grey">
              <span>
                Disclosure:{" "}
                {DISCLOSURE_LABELS[selectedEvidence.commercial_disclosure] ||
                  selectedEvidence.commercial_disclosure}
              </span>
              <a
                href={selectedEvidence.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-bold text-light-primary hover:underline"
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
