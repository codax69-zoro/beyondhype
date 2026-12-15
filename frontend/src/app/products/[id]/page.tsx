"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  Info,
  X,
} from "lucide-react";
import {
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
  DURATION_LABELS,
  EvidenceItem,
  fetchProductReport,
  PresetKey,
  ProductReportResponse,
} from "@/lib/api";

export default function ProductSignalReportPage() {
  const params = useParams<{ id: string }>();
  const productId = params?.id;

  const [preset, setPreset] = useState<PresetKey>("balanced");
  const [data, setData] = useState<ProductReportResponse | null>(null);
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
        if (active) setError(err instanceof Error ? err.message : "Failed to load report");
      });
    return () => {
      active = false;
    };
  }, [productId, preset]);

  if (error) {
    return (
      <div className="space-y-4">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Back to catalog
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading Signal Report...</div>;
  }

  const { metrics, summary } = data;
  const { divergence, lifecycle_cohorts, aspects, dealbreakers, suitability } = metrics;

  const cohortChartData = lifecycle_cohorts
    .filter((c) => c.positive_pct !== null)
    .map((c) => ({
      stage: DURATION_LABELS[c.bucket] || c.bucket,
      positivePct: c.positive_pct,
      authors: c.sample_authors,
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to catalog
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Profile perspective:</span>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as PresetKey)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
          >
            <option value="balanced">Balanced</option>
            <option value="music_lover">Music Lover</option>
            <option value="office_calls">Office &amp; Calls</option>
            <option value="traveller">Traveller</option>
          </select>
        </div>
      </div>

      {/* Header & Divergence KPI */}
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
              {metrics.independent_sources} independent sources ({metrics.deduplicated_removed} duplicates removed)
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
              <p className="text-xs font-medium text-slate-500">Personal Fit ({preset.replace("_", " ")})</p>
              <p className="text-2xl font-bold tabular-nums text-slate-900">
                {suitability.suitability_score !== null ? `${suitability.suitability_score}/100` : "Insufficient Data"}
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

        <div className="mt-6 grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">Creator Positive Rate</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {divergence.creator_positive_pct}%
            </p>
            <p className="text-xs text-slate-500">{divergence.creator_author_count} creators sampled</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">Owner Positive Rate</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {divergence.owner_positive_pct}%
            </p>
            <p className="text-xs text-slate-500">
              95% CI [{divergence.owner_ci_95[0]}%, {divergence.owner_ci_95[1]}%] · {divergence.owner_author_count} owners
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">Creator–Owner Divergence</p>
            <p
              className={`mt-1 text-2xl font-bold tabular-nums ${
                divergence.divergence_pts < -10 ? "text-amber-600" : "text-emerald-700"
              }`}
            >
              {divergence.divergence_pts > 0 ? `+${divergence.divergence_pts}` : divergence.divergence_pts} pts
            </p>
            <p className="text-xs text-slate-500">Observed sentiment gap</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">Sensitivity Check</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              ±{divergence.sensitivity_delta_pts} pts
            </p>
            <p className="text-xs text-slate-500">
              Weighted ({divergence.owner_weighted_positive_pct}%) vs. Unweighted
            </p>
          </div>
        </div>
      </section>

      {/* Grounded Synthesis */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            Grounded Signal Summary
          </h2>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            {summary.validated ? "100% Citation Grounded" : "Validation Warning"} · {summary.mode}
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
                      <FileText className="h-3 w-3" /> {eid}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Ownership Lifecycle Chart */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Ownership Lifecycle Trajectory</h2>
          <p className="text-xs text-slate-500">
            Sentiment across sampled duration cohorts (Launch → 180+ Days)
          </p>
          {cohortChartData.length > 0 ? (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={cohortChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="stage" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="positivePct"
                    name="Positive %"
                    stroke="#0f172a"
                    strokeWidth={3}
                    dot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="mt-6 text-sm text-slate-500">Insufficient longitudinal cohort data yet.</p>
          )}
        </section>

        {/* Silent Dealbreakers */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Silent Dealbreakers
          </h2>
          <p className="text-xs text-slate-500">
            Ranked by D = F × S × R × C (observed share in sampled threads, not failure rate)
          </p>
          {dealbreakers.length > 0 ? (
            <div className="mt-4 space-y-3">
              {dealbreakers.map((db) => (
                <div key={db.aspect} className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">
                      {ASPECT_LABELS[db.aspect] || db.aspect}
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-amber-800">
                      Risk Index: {db.dealbreaker_score}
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
                          View {eid}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-6 text-sm text-slate-500">No recurring negative dealbreakers detected in sampled evidence.</p>
          )}
        </section>
      </div>

      {/* 7-Aspect Battlefield */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Aspect-Level Intelligence</h2>
        <p className="text-xs text-slate-500">
          Aspects with fewer than 8 independent sampled authors are marked Insufficient Data
        </p>
        <div className="mt-4 space-y-3">
          {Object.entries(aspects).map(([aspectKey, info]) => (
            <div key={aspectKey} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  {ASPECT_LABELS[aspectKey] || aspectKey}
                </span>
                {info.status === "ok" && info.score !== null ? (
                  <span className="text-sm font-bold tabular-nums text-slate-900">
                    {info.score}%{" "}
                    <span className="text-xs font-normal text-slate-500">
                      (n={info.sample_authors} authors, CI [{info.ci_95?.[0]}–{info.ci_95?.[1]}%])
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    <Info className="h-3 w-3" /> Insufficient Data (n={info.sample_authors}/8)
                  </span>
                )}
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-slate-900 transition-all"
                  style={{ width: `${info.status === "ok" && info.score ? info.score : 0}%` }}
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
                        Evidence: {eid}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Marketing Transparency & Repeated Talking Points */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">
          Marketing Transparency &amp; Repeated Talking Points
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Shared wording indicates overlap or official spec references, not proof of coordinated reviews.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <h3 className="text-sm font-semibold text-slate-800">Creator Commercial Disclosures</h3>
            <div className="mt-2 space-y-1.5 text-sm">
              {Object.keys(metrics.commercial_breakdown).length > 0 ? (
                Object.entries(metrics.commercial_breakdown).map(([k, v]) => (
                  <div key={k} className="flex justify-between">
                    <span className="capitalize text-slate-600">{k.replaceAll("_", " ")}</span>
                    <span className="font-semibold tabular-nums text-slate-900">{v} videos</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">No creator video sources sampled yet.</p>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <h3 className="text-sm font-semibold text-slate-800">Repeated Creator Talking Points</h3>
            {metrics.repeated_talking_points.length > 0 ? (
              <ul className="mt-2 space-y-2 text-xs">
                {metrics.repeated_talking_points.map((tp) => (
                  <li key={tp.id} className="rounded-lg border border-slate-200 bg-white p-2.5">
                    <p className="font-medium text-slate-800">&ldquo;{tp.representative_phrase}&rdquo;</p>
                    <p className="mt-1 text-slate-500">
                      Seen in {tp.creator_count}/{tp.total_creators} creators ·{" "}
                      {tp.matches_official_spec ? "Matches official brand copy" : "Shared phrasing"}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-500">No repeated talking-point clusters flagged.</p>
            )}
          </div>
        </div>
      </section>

      {/* Evidence Modal */}
      {selectedEvidence && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Source evidence details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold uppercase text-slate-700">
                  {selectedEvidence.platform} · {selectedEvidence.id}
                </span>
                <p className="mt-1 text-xs text-slate-500">
                  Type: {selectedEvidence.evidence_type.replaceAll("_", " ")} · Window:{" "}
                  {DURATION_LABELS[selectedEvidence.ownership_duration_bucket] ||
                    selectedEvidence.ownership_duration_bucket}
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
              <span>Disclosure: {selectedEvidence.commercial_disclosure.replaceAll("_", " ")}</span>
              <a
                href={selectedEvidence.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:underline"
              >
                Open source <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
