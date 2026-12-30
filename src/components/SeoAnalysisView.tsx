import { useState } from 'react';
import { CheckCircle2, Download, Info, MinusCircle, XCircle } from 'lucide-react';
import type { AuditResult, SeverityLevel } from '../types/audit.ts';
import { EmptyAuditState, SeverityText } from './StatusText.tsx';

interface SeoAnalysisViewProps {
  audit: AuditResult | null;
  onExportIssuesCsv: () => void;
  onStartAudit: () => void;
}

export function SeoAnalysisView({ audit, onExportIssuesCsv, onStartAudit }: SeoAnalysisViewProps) {
  const [severityFilter, setSeverityFilter] = useState<'All' | SeverityLevel>('All');

  if (!audit) {
    return (
      <EmptyAuditState
        title="SEO analysis awaiting website audit"
        description="Enter a website URL in the banner above to evaluate on-page SEO factors, title and meta optimization, heading hierarchy, image ALT attributes, and prioritized issue severities."
        onStartAudit={onStartAudit}
      />
    );
  }

  const filteredIssues =
    severityFilter === 'All'
      ? audit.issues
      : audit.issues.filter((i) => i.severity === severityFilter);

  const countBySeverity = (sev: SeverityLevel) => audit.issues.filter((i) => i.severity === sev).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">SEO Analysis</h2>
          <p className="text-sm text-slate-300 mt-1">
            Transparent on-page SEO scoring, prioritized issues, and off-page data transparency for{' '}
            <span className="font-mono text-[#5EEAD4]">{audit.crawl.hostname}</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={onExportIssuesCsv}
          className="px-4 py-2 rounded-lg border border-white/15 bg-[#0E2238] hover:bg-white/8 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export Issues CSV
        </button>
      </div>

      {/* SEO Score Summary & Transparent Criteria Breakdown */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              A. On-Page SEO Score Breakdown
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Earned {audit.scores.seo.earnedPoints} of {audit.scores.seo.maxPoints} measurable points
            </p>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-bold text-white tabular-nums">
              {audit.scores.seo.score}
            </span>
            <span className="text-xs text-slate-400">/ 100 · {audit.scores.seo.label}</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-[#09192A]/60 text-left text-xs font-medium text-slate-400">
                <th className="px-5 py-2.5">Criterion</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Measured Evidence</th>
                <th className="px-5 py-2.5 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {audit.scores.seo.criteria.map((c) => (
                <tr key={c.id} className="hover:bg-white/4">
                  <td className="px-5 py-3 font-medium text-white whitespace-nowrap">{c.label}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {c.status === 'Passed' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Passed
                      </span>
                    )}
                    {c.status === 'Partial' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                        <Info className="w-3.5 h-3.5" /> Partial
                      </span>
                    )}
                    {c.status === 'Failed' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400">
                        <XCircle className="w-3.5 h-3.5" /> Failed
                      </span>
                    )}
                    {c.status === 'Unavailable' && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                        <MinusCircle className="w-3.5 h-3.5" /> Data unavailable
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-300">{c.detail}</td>
                  <td className="px-5 py-3 text-right font-mono text-xs text-slate-200 tabular-nums whitespace-nowrap">
                    {c.status === 'Unavailable' ? 'Excluded' : `${c.points} / ${c.maxPoints}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Identified Issues List with Severity Filters */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Identified SEO & Audit Issues
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              {filteredIssues.length} issue(s) shown
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#06111D] border border-white/10 rounded-lg">
            {(
              [
                ['All', `All (${audit.issues.length})`],
                ['Critical', `Critical (${countBySeverity('Critical')})`],
                ['High', `High (${countBySeverity('High')})`],
                ['Medium', `Medium (${countBySeverity('Medium')})`],
                ['Low', `Low (${countBySeverity('Low')})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSeverityFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  severityFilter === key
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-white/10">
          {filteredIssues.length === 0 ? (
            <p className="px-5 py-8 text-sm text-slate-400 text-center">
              No issues match the selected severity filter.
            </p>
          ) : (
            filteredIssues.map((issue) => (
              <div key={issue.id} className="p-5 hover:bg-white/3 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <SeverityText severity={issue.severity} />
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-xs text-slate-400">{issue.category}</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-xs text-slate-400">Priority: {issue.priority}</span>
                  </div>
                  <span className="text-xs font-mono text-slate-400">{issue.source}</span>
                </div>
                <h4 className="font-display text-sm font-semibold text-white mt-1.5">
                  {issue.title}
                </h4>
                <p className="text-xs font-mono text-slate-400 mt-1 break-words">
                  Evidence: {issue.evidence}
                </p>
                <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-300">
                  <p>
                    <span className="font-semibold text-slate-100">Explanation:</span>{' '}
                    {issue.explanation}
                  </p>
                  <p>
                    <span className="font-semibold text-[#60A5FA]">Recommended solution:</span>{' '}
                    {issue.recommendation}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Off-Page SEO Transparent Assessment */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5 lg:p-6">
        <h3 className="font-display text-base font-semibold text-white">
          B. Off-Page SEO & Authority Assessment
        </h3>
        <p className="text-xs text-amber-200 bg-amber-950/40 border border-amber-500/30 rounded-lg px-4 py-2.5 mt-3">
          {audit.ai?.offPageAssessment.providerRequiredNote ??
            'External backlink provider required. MarketLens AI never fabricates backlink counts, referring domains, brand mentions, or Domain Authority scores.'}
        </p>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {[
            { label: 'Backlink Profile', val: 'Data unavailable' },
            { label: 'Referring Domains', val: 'Data unavailable' },
            { label: 'Brand Mentions', val: 'Data unavailable' },
            { label: 'Domain Authority', val: 'Data unavailable' },
          ].map((metric) => (
            <div key={metric.label} className="bg-[#09192A] border border-white/10 rounded-lg p-3.5">
              <p className="text-xs text-slate-400">{metric.label}</p>
              <p className="text-sm font-medium text-slate-200 mt-1">{metric.val}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">External API required</p>
            </div>
          ))}
        </div>

        {audit.ai && (
          <div className="mt-5 pt-4 border-t border-white/10">
            <h4 className="text-xs font-semibold text-slate-200 mb-1.5">Qualitative Assessment</h4>
            <p className="text-sm text-slate-300 leading-relaxed">
              {audit.ai.offPageAssessment.summary}
            </p>
            <h4 className="text-xs font-semibold text-slate-200 mt-4 mb-2">
              Recommended Off-Page Initiatives
            </h4>
            <ul className="space-y-1.5 text-sm text-slate-300 list-disc pl-5">
              {audit.ai.offPageAssessment.actionableSteps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
