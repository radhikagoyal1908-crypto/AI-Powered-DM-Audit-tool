import { useState } from 'react';
import { ArrowRight, Clock, Download, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AuditResult, NavSection, RecommendationItem } from '../types/audit.ts';
import { ScoreRing } from './ScoreRing.tsx';
import { SeverityText } from './StatusText.tsx';

interface DashboardViewProps {
  audit: AuditResult | null;
  history: AuditResult[];
  onSelectAudit: (audit: AuditResult) => void;
  onNavigate: (section: NavSection) => void;
  onDownloadPdf: () => void;
  onRegenerateRecommendations: (focusArea?: string) => Promise<void>;
  isRegeneratingRecs: boolean;
}

function RecList({ items }: { items: RecommendationItem[] }) {
  if (items.length === 0) {
    return <p className="text-sm text-slate-400 py-4">No recommendations available in this horizon.</p>;
  }
  return (
    <div className="divide-y divide-white/10">
      {items.map((rec) => (
        <div key={rec.id} className="py-4 first:pt-2 last:pb-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-sm font-semibold text-white">{rec.problem}</h4>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>{rec.category}</span>
              <span aria-hidden="true">·</span>
              <SeverityText severity={rec.priority} />
              <span aria-hidden="true">·</span>
              <span>{rec.difficulty} effort</span>
            </div>
          </div>
          <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">{rec.suggestedAction}</p>
          <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-400">
            <p>
              <span className="font-semibold text-slate-200">Why it matters:</span> {rec.whyItMatters}
            </p>
            <p>
              <span className="font-semibold text-[#2DD4BF]">Expected benefit:</span>{' '}
              {rec.expectedBenefit}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardView({
  audit,
  history,
  onSelectAudit,
  onNavigate,
  onDownloadPdf,
  onRegenerateRecommendations,
  isRegeneratingRecs,
}: DashboardViewProps) {
  const [recTab, setRecTab] = useState<'quickWins' | 'mediumTerm' | 'longTerm'>('quickWins');
  const [focusInput, setFocusInput] = useState('');

  const criticalCount = audit?.issues.filter((i) => i.severity === 'Critical').length ?? 0;
  const highCount = audit?.issues.filter((i) => i.severity === 'High').length ?? 0;
  const mediumCount = audit?.issues.filter((i) => i.severity === 'Medium').length ?? 0;
  const lowCount = audit?.issues.filter((i) => i.severity === 'Low').length ?? 0;

  const totalRecommendations = audit?.ai
    ? audit.ai.recommendations.quickWins.length +
      audit.ai.recommendations.mediumTerm.length +
      audit.ai.recommendations.longTerm.length
    : 0;

  const pillarChartData = audit
    ? [
        { name: 'SEO', score: audit.scores.seo.score },
        { name: 'Content', score: audit.scores.content.score },
        { name: 'Technical', score: audit.scores.technical.score },
        { name: 'AI Search', score: audit.scores.aiSearch.score },
      ]
    : [];

  const severityChartData = audit
    ? [
        { name: 'Critical', count: criticalCount, color: '#EF4444' },
        { name: 'High', count: highCount, color: '#F97316' },
        { name: 'Medium', count: mediumCount, color: '#F59E0B' },
        { name: 'Low', count: lowCount, color: '#64748B' },
      ]
    : [];

  return (
    <div className="space-y-6">
      {audit ? (
        <>
          {/* Audited Website Metadata Summary Bar */}
          <div className="bg-[#0E2238] border border-white/10 rounded-xl px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
                <span className="font-mono text-[#5EEAD4] font-medium truncate max-w-md">
                  {audit.crawl.finalUrl}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">HTTP {audit.crawl.statusCode}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{audit.crawl.responseTimeMs.toLocaleString()} ms</span>
                <span aria-hidden="true">·</span>
                <span>{audit.crawl.technical.isHttps ? 'HTTPS' : 'HTTP'}</span>
              </div>
              <p className="font-display text-base font-semibold text-white mt-1 truncate">
                {audit.crawl.title ?? 'Title tag missing'}
              </p>
              {audit.ai && (
                <p className="text-xs text-slate-300 mt-0.5">
                  {audit.ai.businessSummary.category} · {audit.ai.businessSummary.valueProposition}
                </p>
              )}
              {audit.aiError && (
                <p className="text-xs text-amber-300 mt-1">
                  AI interpretation unavailable: {audit.aiError}. Measured crawl scores are still displayed accurately.
                </p>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('website-audit')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 text-slate-200 hover:bg-white/8 transition-colors whitespace-nowrap cursor-pointer"
              >
                Inspect Crawl Data
              </button>
              <button
                type="button"
                onClick={onDownloadPdf}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
            </div>
          </div>

          {/* 5 Major Score Rings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <ScoreRing
              score={audit.scores.overall.score}
              title="Overall Health"
              label={audit.scores.overall.label}
              subtitle="Weighted composite"
            />
            <ScoreRing
              score={audit.scores.seo.score}
              title="SEO Score"
              label={audit.scores.seo.label}
              subtitle={`${audit.scores.seo.earnedPoints}/${audit.scores.seo.maxPoints} pts · 30% weight`}
            />
            <ScoreRing
              score={audit.scores.content.score}
              title="Content Quality"
              label={audit.scores.content.label}
              subtitle={`${audit.scores.content.earnedPoints}/${audit.scores.content.maxPoints} pts · 25% weight`}
            />
            <ScoreRing
              score={audit.scores.technical.score}
              title="Technical SEO"
              label={audit.scores.technical.label}
              subtitle={`${audit.scores.technical.earnedPoints}/${audit.scores.technical.maxPoints} pts · 25% weight`}
            />
            <ScoreRing
              score={audit.scores.aiSearch.score}
              title="AI Search (AEO/GEO)"
              label={audit.scores.aiSearch.label}
              subtitle={`${audit.scores.aiSearch.earnedPoints}/${audit.scores.aiSearch.maxPoints} pts · 20% weight`}
            />
          </div>

          {/* Key Summary KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-[#0E2238] border border-white/10 rounded-xl p-4">
              <p className="text-xs text-slate-400">Total Issues Detected</p>
              <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                {audit.issues.length}
              </p>
              <p className="text-xs text-slate-400 mt-1">Measured from live HTML</p>
            </div>
            <div className="bg-[#0E2238] border border-white/10 rounded-xl p-4">
              <p className="text-xs text-slate-400">Critical Issues</p>
              <p className="font-display text-2xl font-bold text-red-400 tabular-nums mt-1">
                {criticalCount}
              </p>
              <p className="text-xs text-slate-400 mt-1">{highCount} high severity</p>
            </div>
            <div className="bg-[#0E2238] border border-white/10 rounded-xl p-4">
              <p className="text-xs text-slate-400">Improvements Recommended</p>
              <p className="font-display text-2xl font-bold text-[#60A5FA] tabular-nums mt-1">
                {totalRecommendations}
              </p>
              <p className="text-xs text-slate-400 mt-1">Across 3 action horizons</p>
            </div>
            <div className="bg-[#0E2238] border border-white/10 rounded-xl p-4">
              <p className="text-xs text-slate-400">Keyword Opportunities</p>
              <p className="font-display text-2xl font-bold text-[#2DD4BF] tabular-nums mt-1">
                {audit.ai ? audit.ai.keywords.length : '—'}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                {audit.ai ? 'AI-estimated strategy' : 'AI unavailable'}
              </p>
            </div>
            <div className="bg-[#0E2238] border border-white/10 rounded-xl p-4 col-span-2 lg:col-span-1">
              <p className="text-xs text-slate-400">Last Audit Date</p>
              <p className="font-display text-base font-semibold text-white tabular-nums mt-2 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                {new Date(audit.crawl.fetchedAt).toLocaleDateString()}
              </p>
              <p className="text-xs text-slate-400 mt-1 tabular-nums">
                {new Date(audit.crawl.fetchedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
          </div>

          {/* Score Distribution & Issue Severity Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Pillar Score Distribution
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Transparent weighted scores out of 100
                  </p>
                </div>
                <span className="text-xs text-slate-400">
                  Green ≥75 · Amber 50–74 · Red &lt;50
                </span>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pillarChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#CBD5E1', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      contentStyle={{
                        backgroundColor: '#09192A',
                        borderColor: 'rgba(255,255,255,0.15)',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#F1F5F9',
                      }}
                    />
                    <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={48}>
                      {pillarChartData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={
                            entry.score >= 75
                              ? '#14B8A6'
                              : entry.score >= 50
                                ? '#F59E0B'
                                : '#EF4444'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Issue Severity Breakdown
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Count of measured issues by priority tier
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('seo-analysis')}
                  className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] inline-flex items-center gap-1 cursor-pointer"
                >
                  View all issues
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={severityChartData} layout="vertical" margin={{ top: 8, right: 24, left: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fill: '#CBD5E1', fontSize: 12 }} width={64} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      contentStyle={{
                        backgroundColor: '#09192A',
                        borderColor: 'rgba(255,255,255,0.15)',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#F1F5F9',
                      }}
                    />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]} maxBarSize={32}>
                      {severityChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* AI-Powered Recommendation Engine */}
          {audit.ai && (
            <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5 lg:p-6">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    AI-Powered Action Plan
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Recommendations grounded in measured crawl findings for {audit.crawl.hostname}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={focusInput}
                    onChange={(e) => setFocusInput(e.target.value)}
                    placeholder="Optional focus (e.g., local SEO)"
                    aria-label="Recommendation focus area"
                    className="h-9 px-3 text-xs rounded-lg border border-white/15 bg-[#06111D] text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB] w-48"
                  />
                  <button
                    type="button"
                    disabled={isRegeneratingRecs}
                    onClick={() => onRegenerateRecommendations(focusInput)}
                    className="h-9 px-3.5 rounded-lg border border-white/15 hover:bg-white/8 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRegeneratingRecs ? 'animate-spin' : ''}`} />
                    {isRegeneratingRecs ? 'Regenerating...' : 'Regenerate Plan'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#06111D] border border-white/10 rounded-lg w-fit mt-4">
                {(
                  [
                    ['quickWins', `Quick Wins (${audit.ai.recommendations.quickWins.length})`],
                    ['mediumTerm', `Medium-Term (${audit.ai.recommendations.mediumTerm.length})`],
                    ['longTerm', `Long-Term (${audit.ai.recommendations.longTerm.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRecTab(key)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      recTab === key
                        ? 'bg-[#2563EB] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="mt-3">
                <RecList items={audit.ai.recommendations[recTab]} />
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              title: 'Live Technical & On-Page Crawl',
              body: 'Fetches real HTML, title tags, meta descriptions, heading hierarchy, image ALT attributes, internal/external links, canonicals, robots.txt, sitemap.xml, and sample link status codes.',
            },
            {
              title: 'Transparent Weighted Scoring',
              body: 'Every score out of 100 comes directly from auditable point criteria — SEO (30%), Content Quality (25%), Technical SEO (25%), and AI Search (20%). Unavailable metrics are excluded, never guessed.',
            },
            {
              title: 'Actionable AI & Exportable Reports',
              body: 'Generates structured keyword strategies, content outlines, AEO/GEO readiness guidance, and downloadable branded PDF and CSV reports grounded in real site findings.',
            },
          ].map((item) => (
            <div key={item.title} className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
              <h2 className="font-display text-base font-semibold text-white">{item.title}</h2>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      )}

      {/* Recent Audits History */}
      {history.length > 0 && (
        <section className="bg-[#0E2238] border border-white/10 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">Recent Audits</h2>
            <span className="text-xs text-slate-400 tabular-nums">{history.length} saved locally</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-xs font-medium text-slate-400 bg-[#09192A]/60">
                  <th className="px-5 py-2.5">Website</th>
                  <th className="px-4 py-2.5 text-right">Overall</th>
                  <th className="px-4 py-2.5 text-right">SEO</th>
                  <th className="px-4 py-2.5 text-right">Content</th>
                  <th className="px-4 py-2.5 text-right">Technical</th>
                  <th className="px-4 py-2.5 text-right">AI Search</th>
                  <th className="px-5 py-2.5 text-right">Audited</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {history.map((item) => {
                  const isActive = audit?.id === item.id;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => onSelectAudit(item)}
                      className={`cursor-pointer transition-colors ${
                        isActive ? 'bg-[#2563EB]/15' : 'hover:bg-white/5'
                      }`}
                    >
                      <td className="px-5 py-3">
                        <span className="font-medium text-white">{item.crawl.hostname}</span>
                        <span className="block text-xs text-slate-400 truncate max-w-xs">
                          {item.crawl.title ?? item.crawl.finalUrl}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-[#2DD4BF] tabular-nums">
                        {item.scores.overall.score}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-200 tabular-nums">
                        {item.scores.seo.score}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-200 tabular-nums">
                        {item.scores.content.score}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-200 tabular-nums">
                        {item.scores.technical.score}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-200 tabular-nums">
                        {item.scores.aiSearch.score}
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-slate-400 tabular-nums whitespace-nowrap">
                        {new Date(item.crawl.fetchedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
