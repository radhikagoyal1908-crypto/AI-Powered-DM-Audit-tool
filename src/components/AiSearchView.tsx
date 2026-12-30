import { useState } from 'react';
import { CheckCircle2, Info, MinusCircle, XCircle } from 'lucide-react';
import type { AuditResult } from '../types/audit.ts';
import { EmptyAuditState } from './StatusText.tsx';

interface AiSearchViewProps {
  audit: AuditResult | null;
  onStartAudit: () => void;
}

export function AiSearchView({ audit, onStartAudit }: AiSearchViewProps) {
  const [activeTab, setActiveTab] = useState<'aeo' | 'geo'>('aeo');

  if (!audit) {
    return (
      <EmptyAuditState
        title="AI search analysis awaiting website crawl"
        description="Analyse a website using the banner above to evaluate Answer Engine Optimization (AEO) and Generative Engine Optimization (GEO) readiness across FAQ structure, direct answers, schema markup, entity consistency, and trust signals."
        onStartAudit={onStartAudit}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            AI Search Optimization (AEO & GEO)
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Structural readiness for answer engines and generative AI search experiences on{' '}
            <span className="font-mono text-[#5EEAD4]">{audit.crawl.hostname}</span>.
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">AI Search Readiness Score</p>
          <p className="font-display text-2xl font-bold text-[#2DD4BF] tabular-nums">
            {audit.scores.aiSearch.score}/100
          </p>
        </div>
      </div>

      {/* Strict Citation Honesty Notice */}
      <div className="bg-[#09192A] border border-white/10 rounded-xl px-4 py-3 text-xs text-slate-300">
        <span className="font-semibold text-white">Citation Verification Notice:</span>{' '}
        MarketLens AI evaluates observable structural signals that improve eligibility for answer
        and generative engines. It does not claim that this website is currently cited by ChatGPT,
        Gemini, Perplexity, or other AI platforms unless verified citation data is connected.
      </div>

      {/* Measured AI Search Readiness Criteria */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10">
          <h3 className="font-display text-base font-semibold text-white">
            Measured Structural Readiness Criteria
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-[#09192A]/60 text-left text-xs font-medium text-slate-400">
                <th className="px-5 py-2.5">Signal</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Measured Finding</th>
                <th className="px-5 py-2.5 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {audit.scores.aiSearch.criteria.map((c) => (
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
                        <MinusCircle className="w-3.5 h-3.5" /> Unavailable
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-300">{c.detail}</td>
                  <td className="px-5 py-3 text-right font-mono text-xs text-slate-200 tabular-nums whitespace-nowrap">
                    {c.points} / {c.maxPoints}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Segmented Switch: AEO vs GEO */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#09192A] border border-white/10 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('aeo')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'aeo'
              ? 'bg-[#2563EB] text-white'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          A. Answer Engine Optimization (AEO)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('geo')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'geo'
              ? 'bg-[#2563EB] text-white'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          B. Generative Engine Optimization (GEO)
        </button>
      </div>

      {audit.ai ? (
        activeTab === 'aeo' ? (
          <div className="space-y-6">
            <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5 lg:p-6">
              <h3 className="font-display text-base font-semibold text-white">
                AEO Readiness Summary
              </h3>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                {audit.ai.aeo.readinessSummary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-5 pt-5 border-t border-white/10 text-sm">
                <div>
                  <h4 className="text-xs font-semibold text-slate-400">FAQ Content Availability</h4>
                  <p className="text-slate-200 mt-1 leading-relaxed">{audit.ai.aeo.faqEvaluation}</p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-400">Question-Based Headings</h4>
                  <p className="text-slate-200 mt-1 leading-relaxed">
                    {audit.ai.aeo.questionHeadingsEvaluation}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-400">Direct-Answer Structure</h4>
                  <p className="text-slate-200 mt-1 leading-relaxed">
                    {audit.ai.aeo.directAnswerEvaluation}
                  </p>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
                <h4 className="font-display text-sm font-semibold text-white mb-2.5">
                  Featured Snippet Opportunities
                </h4>
                <ul className="list-disc pl-5 text-xs text-slate-300 space-y-2">
                  {audit.ai.aeo.snippetOpportunities.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </section>
              <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
                <h4 className="font-display text-sm font-semibold text-white mb-2.5">
                  Structured Data Suggestions
                </h4>
                <ul className="list-disc pl-5 text-xs text-slate-300 space-y-2">
                  {audit.ai.aeo.structuredDataRecommendations.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </section>
              <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
                <h4 className="font-display text-sm font-semibold text-white mb-2.5">
                  Conversational Optimization
                </h4>
                <ul className="list-disc pl-5 text-xs text-slate-300 space-y-2">
                  {audit.ai.aeo.conversationalOptimization.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </section>
            </div>

            <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
              <h3 className="font-display text-base font-semibold text-white pb-3 border-b border-white/10">
                Actionable AEO Recommendations
              </h3>
              <div className="divide-y divide-white/10 mt-1">
                {audit.ai.aeo.recommendations.map((rec, i) => (
                  <div key={i} className="py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-semibold text-white">{rec.title}</h4>
                      <span
                        className={`text-xs font-semibold ${
                          rec.impact === 'High'
                            ? 'text-[#2DD4BF]'
                            : rec.impact === 'Medium'
                              ? 'text-[#60A5FA]'
                              : 'text-slate-400'
                        }`}
                      >
                        {rec.impact} impact
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">{rec.description}</p>
                    <p className="text-xs text-slate-100 mt-1.5">
                      <span className="font-semibold text-[#5EEAD4]">Action:</span> {rec.action}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <div className="space-y-6">
            <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5 lg:p-6">
              <h3 className="font-display text-base font-semibold text-white">
                GEO Readiness Summary
              </h3>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                {audit.ai.geo.readinessSummary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-5 pt-5 border-t border-white/10 text-sm">
                {[
                  { label: 'Clarity & Factual Grounding', text: audit.ai.geo.clarityEvaluation },
                  { label: 'Topical Authority Indicators', text: audit.ai.geo.topicalAuthorityEvaluation },
                  { label: 'Entity & Brand Consistency', text: audit.ai.geo.entityConsistencyEvaluation },
                  { label: 'Citations & Supporting Data', text: audit.ai.geo.citationSignalsEvaluation },
                  { label: 'Author & Trust Signals', text: audit.ai.geo.authorTrustEvaluation },
                  { label: 'Structure & Extractability', text: audit.ai.geo.extractabilityEvaluation },
                ].map((block) => (
                  <div key={block.label}>
                    <h4 className="text-xs font-semibold text-slate-400">{block.label}</h4>
                    <p className="text-slate-200 mt-1 leading-relaxed">{block.text}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
              <h3 className="font-display text-base font-semibold text-white pb-3 border-b border-white/10">
                Actionable GEO Recommendations
              </h3>
              <div className="divide-y divide-white/10 mt-1">
                {audit.ai.geo.recommendations.map((rec, i) => (
                  <div key={i} className="py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-semibold text-white">{rec.title}</h4>
                      <span
                        className={`text-xs font-semibold ${
                          rec.impact === 'High'
                            ? 'text-[#2DD4BF]'
                            : rec.impact === 'Medium'
                              ? 'text-[#60A5FA]'
                              : 'text-slate-400'
                        }`}
                      >
                        {rec.impact} impact
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">{rec.description}</p>
                    <p className="text-xs text-slate-100 mt-1.5">
                      <span className="font-semibold text-[#5EEAD4]">Action:</span> {rec.action}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )
      ) : (
        <div className="bg-[#0E2238] border border-white/10 rounded-xl p-6 text-sm text-slate-300">
          AI-assisted AEO and GEO evaluations were unavailable for this audit. Review the measured
          structural readiness criteria above to prioritize schema, FAQ, heading, and trust signals.
        </div>
      )}
    </div>
  );
}
