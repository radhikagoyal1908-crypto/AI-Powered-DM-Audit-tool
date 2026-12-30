import { useState } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import type { AuditResult, ChecklistStatus } from '../types/audit.ts';
import { ChecklistStatusText, EmptyAuditState } from './StatusText.tsx';

interface TechnicalSeoViewProps {
  audit: AuditResult | null;
  manualChecks: Record<string, boolean>;
  onToggleManualCheck: (itemId: string) => void;
  onStartAudit: () => void;
}

const FILTERS: ('All' | ChecklistStatus)[] = [
  'All',
  'Passed',
  'Failed',
  'Needs Attention',
  'Not Tested',
];

export function TechnicalSeoView({
  audit,
  manualChecks,
  onToggleManualCheck,
  onStartAudit,
}: TechnicalSeoViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | ChecklistStatus>('All');

  if (!audit) {
    return (
      <EmptyAuditState
        title="Technical SEO checklist awaiting audit"
        description="Run a website audit using the banner above to check HTTPS security, XML sitemap, robots.txt, canonicals, viewport responsiveness, response speed, broken links, redirects, structured data, and Core Web Vitals."
        onStartAudit={onStartAudit}
      />
    );
  }

  const getEffectiveStatus = (id: string, original: ChecklistStatus): ChecklistStatus =>
    manualChecks[id] ? 'Passed' : original;

  const filteredItems =
    statusFilter === 'All'
      ? audit.checklist
      : audit.checklist.filter((item) => getEffectiveStatus(item.id, item.status) === statusFilter);

  const passedCount = audit.checklist.filter(
    (item) => getEffectiveStatus(item.id, item.status) === 'Passed'
  ).length;
  const completionPct = Math.round((passedCount / Math.max(1, audit.checklist.length)) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Technical SEO</h2>
          <p className="text-sm text-slate-300 mt-1">
            Interactive technical checklist for{' '}
            <span className="font-mono text-[#5EEAD4]">{audit.crawl.hostname}</span>. Mark items
            as reviewed once verified manually.
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">Technical Score</p>
          <p className="font-display text-2xl font-bold text-white tabular-nums">
            {audit.scores.technical.score}/100
          </p>
        </div>
      </div>

      {/* Checklist Progress Bar */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-white">
            Checklist Completion ({passedCount} of {audit.checklist.length} passed or reviewed)
          </span>
          <span className="font-mono font-semibold text-[#2DD4BF] tabular-nums">
            {completionPct}%
          </span>
        </div>
        <div className="h-2 bg-[#06111D] rounded-full overflow-hidden mt-3">
          <div
            className="h-full bg-[#14B8A6] transition-all duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </section>

      {/* Google PageSpeed Insights / Core Web Vitals Panel */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <h3 className="font-display text-base font-semibold text-white">
            Core Web Vitals & PageSpeed Insights (Mobile)
          </h3>
          <span
            className={`text-xs font-medium ${
              audit.crawl.pageSpeed.available ? 'text-emerald-400' : 'text-slate-400'
            }`}
          >
            {audit.crawl.pageSpeed.available ? 'Live Google API data' : 'API key not configured'}
          </span>
        </div>

        <p className="text-xs text-slate-300 mt-3">{audit.crawl.pageSpeed.providerMessage}</p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mt-4">
          {[
            { label: 'Performance', value: audit.crawl.pageSpeed.performanceScore !== null ? `${audit.crawl.pageSpeed.performanceScore}/100` : 'Unavailable' },
            { label: 'LCP', value: audit.crawl.pageSpeed.lcp ?? 'Unavailable' },
            { label: 'INP', value: audit.crawl.pageSpeed.inp ?? 'Unavailable' },
            { label: 'CLS', value: audit.crawl.pageSpeed.cls ?? 'Unavailable' },
            { label: 'FCP', value: audit.crawl.pageSpeed.fcp ?? 'Unavailable' },
            { label: 'Speed Index', value: audit.crawl.pageSpeed.speedIndex ?? 'Unavailable' },
          ].map((m) => (
            <div key={m.label} className="bg-[#09192A] border border-white/10 rounded-lg p-3">
              <p className="text-[11px] text-slate-400">{m.label}</p>
              <p className="font-mono text-sm font-semibold text-white tabular-nums mt-1">
                {m.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Checklist */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-white">
            Technical Audit Checklist
          </h3>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#06111D] border border-white/10 rounded-lg">
            {FILTERS.map((f) => {
              const count =
                f === 'All'
                  ? audit.checklist.length
                  : audit.checklist.filter((i) => getEffectiveStatus(i.id, i.status) === f).length;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStatusFilter(f)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === f
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {f} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-white/10">
          {filteredItems.map((item) => {
            const isReviewed = Boolean(manualChecks[item.id]);
            return (
              <div key={item.id} className="p-5 hover:bg-white/3 transition-colors">
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleManualCheck(item.id)}
                      aria-label={`Mark ${item.title} as manually reviewed`}
                      className="mt-0.5 text-slate-400 hover:text-[#2DD4BF] transition-colors shrink-0 cursor-pointer"
                    >
                      {isReviewed ? (
                        <CheckSquare className="w-5 h-5 text-[#2DD4BF]" />
                      ) : (
                        <Square className="w-5 h-5" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h4 className="font-display text-sm font-semibold text-white">
                          {item.title}
                        </h4>
                        <span className="text-xs text-slate-600" aria-hidden="true">·</span>
                        <span className="text-xs text-slate-400">{item.category}</span>
                      </div>
                      <p className="text-xs font-mono text-slate-300 mt-1 break-words">
                        Measured: {item.measuredValue}
                      </p>
                      <p className="text-xs text-slate-400 mt-1.5">{item.description}</p>
                      <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-300">
                        <p>
                          <span className="font-semibold text-slate-100">Why it matters:</span>{' '}
                          {item.whyItMatters}
                        </p>
                        <p>
                          <span className="font-semibold text-[#60A5FA]">Recommended solution:</span>{' '}
                          {item.solution}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="pl-8 lg:pl-0 shrink-0">
                    <ChecklistStatusText status={item.status} manuallyReviewed={isReviewed} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
