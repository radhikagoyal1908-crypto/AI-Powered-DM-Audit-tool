import { useState } from 'react';
import { Check, Copy, FileText, Loader2 } from 'lucide-react';
import type { AuditResult, ContentOutline } from '../types/audit.ts';
import { EmptyAuditState } from './StatusText.tsx';

interface ContentAnalysisViewProps {
  audit: AuditResult | null;
  onStartAudit: () => void;
}

function CopyableRow({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="flex items-start justify-between gap-3 py-2.5 border-b border-white/10 last:border-0">
      <p className="text-sm text-slate-200 leading-snug">{text}</p>
      <button
        type="button"
        onClick={handleCopy}
        aria-label="Copy suggestion"
        className="p-1.5 text-slate-400 hover:text-[#60A5FA] shrink-0 transition-colors cursor-pointer"
      >
        {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
      </button>
    </div>
  );
}

export function ContentAnalysisView({ audit, onStartAudit }: ContentAnalysisViewProps) {
  const [targetKeyword, setTargetKeyword] = useState('');
  const [contentType, setContentType] = useState('Comprehensive Guide');
  const [audience, setAudience] = useState('');
  const [isGeneratingOutline, setIsGeneratingOutline] = useState(false);
  const [outlineError, setOutlineError] = useState<string | null>(null);
  const [outline, setOutline] = useState<ContentOutline | null>(null);

  if (!audit) {
    return (
      <EmptyAuditState
        title="Content audit awaiting website crawl"
        description="Run a website audit using the banner above to analyze readability, content depth, search intent alignment, meta recommendations, FAQ ideas, and generate SEO-ready content outlines."
        onStartAudit={onStartAudit}
      />
    );
  }

  const handleGenerateOutline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetKeyword.trim()) return;
    setIsGeneratingOutline(true);
    setOutlineError(null);
    try {
      const res = await fetch('/api/content/outline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetKeyword: targetKeyword.trim(),
          industry: audit.ai?.businessSummary.category ?? audit.crawl.hostname,
          contentType,
          websiteUrl: audit.crawl.finalUrl,
          audience: audience.trim() || audit.ai?.businessSummary.targetAudience || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate outline.');
      setOutline(data.outline);
    } catch (err) {
      setOutlineError(err instanceof Error ? err.message : 'Unable to generate outline.');
    } finally {
      setIsGeneratingOutline(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white">Content Analysis</h2>
        <p className="text-sm text-slate-300 mt-1">
          Measured readability and depth signals paired with AI content recommendations and outline generation.
        </p>
      </div>

      {/* Measured Content Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#0E2238] border border-white/10 rounded-xl p-4">
          <p className="text-xs text-slate-400">Content Score</p>
          <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
            {audit.scores.content.score}/100
          </p>
          <p className="text-xs text-slate-400 mt-0.5">{audit.scores.content.label}</p>
        </div>
        <div className="bg-[#0E2238] border border-white/10 rounded-xl p-4">
          <p className="text-xs text-slate-400">Word Count</p>
          <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
            {audit.crawl.content.wordCount.toLocaleString()}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">~{audit.crawl.content.readingTimeMinutes} min read</p>
        </div>
        <div className="bg-[#0E2238] border border-white/10 rounded-xl p-4">
          <p className="text-xs text-slate-400">Readability (Flesch)</p>
          <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
            {audit.crawl.content.readabilityScore !== null
              ? audit.crawl.content.readabilityScore
              : 'N/A'}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">{audit.crawl.content.readabilityLabel}</p>
        </div>
        <div className="bg-[#0E2238] border border-white/10 rounded-xl p-4">
          <p className="text-xs text-slate-400">Paragraphs / Lists</p>
          <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
            {audit.crawl.content.paragraphCount} / {audit.crawl.content.listCount}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">{audit.crawl.content.tableCount} table(s)</p>
        </div>
        <div className="bg-[#0E2238] border border-white/10 rounded-xl p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-400">FAQ Section</p>
          <p className="font-display text-lg font-bold text-white mt-2">
            {audit.crawl.content.hasFaqSection ? 'Detected' : 'Not detected'}
          </p>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            {audit.crawl.content.questionHeadings.length} question heading(s)
          </p>
        </div>
      </div>

      {/* Extracted Top Terms */}
      {audit.crawl.content.topTerms.length > 0 && (
        <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold text-white mb-2">
            Top Extracted Page Terms
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            {audit.crawl.content.topTerms.map((t, idx) => (
              <span key={t.term}>
                <span className="font-medium text-white">{t.term}</span>{' '}
                <span className="font-mono text-slate-400 tabular-nums">({t.count})</span>
                {idx < audit.crawl.content.topTerms.length - 1 && (
                  <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                )}
              </span>
            ))}
          </p>
        </section>
      )}

      {/* AI Content Assistant — Outline Generator */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5 lg:p-6">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#60A5FA]" />
          <h3 className="font-display text-base font-semibold text-white">
            AI Content Outline Generator
          </h3>
        </div>
        <p className="text-xs text-slate-400 mt-1">
          Build an SEO- and answer-engine-ready content outline tailored to your industry and target keyword.
        </p>

        <form onSubmit={handleGenerateOutline} className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={targetKeyword}
            onChange={(e) => setTargetKeyword(e.target.value)}
            placeholder="Target keyword (e.g., technical SEO checklist)"
            required
            className="md:col-span-5 h-10 px-3.5 rounded-lg border border-white/15 bg-[#06111D] text-white placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
          <select
            value={contentType}
            onChange={(e) => setContentType(e.target.value)}
            aria-label="Content format"
            className="md:col-span-3 h-10 px-3 rounded-lg border border-white/15 bg-[#06111D] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          >
            <option>Comprehensive Guide</option>
            <option>How-To Tutorial</option>
            <option>Comparison Article</option>
            <option>Landing Page</option>
            <option>Case Study</option>
          </select>
          <input
            type="text"
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            placeholder="Audience (optional)"
            className="md:col-span-2 h-10 px-3 rounded-lg border border-white/15 bg-[#06111D] text-white placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
          <button
            type="submit"
            disabled={isGeneratingOutline || !targetKeyword.trim()}
            className="md:col-span-2 h-10 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {isGeneratingOutline ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Building...
              </>
            ) : (
              'Create Outline'
            )}
          </button>
        </form>
        {outlineError && <p className="text-xs text-red-400 mt-2">{outlineError}</p>}

        {outline && (
          <div className="mt-5 pt-5 border-t border-white/10 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-[#09192A] rounded-lg p-4 border border-white/10">
              <div>
                <p className="text-slate-400">Suggested SEO Title</p>
                <p className="font-semibold text-white text-sm mt-0.5">{outline.seoTitle}</p>
              </div>
              <div>
                <p className="text-slate-400">URL Slug · Target Length · Intent</p>
                <p className="font-mono text-[#5EEAD4] mt-0.5">
                  /{outline.suggestedSlug} · {outline.targetWordCount} · {outline.searchIntent}
                </p>
              </div>
              <div className="md:col-span-2">
                <p className="text-slate-400">Suggested Meta Description</p>
                <p className="text-slate-200 mt-0.5">{outline.metaDescription}</p>
              </div>
            </div>

            <div className="divide-y divide-white/10">
              {outline.sections.map((sec, idx) => (
                <div key={idx} className="py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#60A5FA]">{sec.level}</span>
                    <h4 className="font-display text-sm font-semibold text-white">
                      {sec.heading}
                    </h4>
                  </div>
                  <ul className="mt-1.5 list-disc pl-6 text-xs text-slate-300 space-y-1">
                    {sec.keyPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                  <p className="mt-1.5 text-xs text-[#2DD4BF]">
                    <span className="font-semibold">Snippet tip:</span> {sec.targetAnswerTip}
                  </p>
                </div>
              ))}
            </div>

            {outline.faqs.length > 0 && (
              <div className="pt-3 border-t border-white/10">
                <h4 className="text-xs font-semibold text-slate-200 mb-2">Recommended FAQs</h4>
                <div className="space-y-2">
                  {outline.faqs.map((faq, idx) => (
                    <div key={idx} className="text-xs">
                      <p className="font-semibold text-white">{faq.question}</p>
                      <p className="text-slate-300 mt-0.5">{faq.answer}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* AI Content Diagnostics & Optimization Suggestions */}
      {audit.ai && (
        <>
          <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5 lg:p-6">
            <h3 className="font-display text-base font-semibold text-white pb-3 border-b border-white/10">
              Content Quality Evaluation
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-4 text-sm">
              {[
                { label: 'Relevance', text: audit.ai.contentAudit.relevanceSummary },
                { label: 'Readability Feedback', text: audit.ai.contentAudit.readabilityFeedback },
                { label: 'Keyword Optimization', text: audit.ai.contentAudit.keywordOptimizationFeedback },
                { label: 'Content Depth', text: audit.ai.contentAudit.depthAssessment },
                { label: 'Search Intent Alignment', text: audit.ai.contentAudit.intentAlignment },
                { label: 'Duplication Indicators', text: audit.ai.contentAudit.duplicationNote },
              ].map((item) => (
                <div key={item.label}>
                  <h4 className="text-xs font-semibold text-slate-400">{item.label}</h4>
                  <p className="text-sm text-slate-200 mt-1 leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Suggested Meta Titles, Descriptions & H1s */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
              <h3 className="font-display text-sm font-semibold text-white mb-2">
                Meta Title Recommendations
              </h3>
              {audit.ai.contentAudit.metaTitleRecommendations.map((t, i) => (
                <CopyableRow key={i} text={t} />
              ))}
            </section>
            <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
              <h3 className="font-display text-sm font-semibold text-white mb-2">
                Meta Description Recommendations
              </h3>
              {audit.ai.contentAudit.metaDescriptionRecommendations.map((t, i) => (
                <CopyableRow key={i} text={t} />
              ))}
            </section>
            <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
              <h3 className="font-display text-sm font-semibold text-white mb-2">
                Suggested H1 Headings
              </h3>
              {audit.ai.contentAudit.suggestedH1s.map((t, i) => (
                <CopyableRow key={i} text={t} />
              ))}
            </section>
          </div>

          {/* Blog Topics & Content Gaps */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
              <h3 className="font-display text-base font-semibold text-white pb-3 border-b border-white/10">
                Suggested Blog Topics & SEO Titles
              </h3>
              <div className="divide-y divide-white/10 mt-1">
                {audit.ai.contentAudit.suggestedBlogTopics.map((topic, i) => (
                  <div key={i} className="py-3">
                    <h4 className="text-sm font-semibold text-white">{topic.title}</h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Target: <span className="font-medium text-[#60A5FA]">{topic.targetKeyword}</span> ·{' '}
                      {topic.format}
                    </p>
                    <p className="text-xs text-slate-300 mt-1">{topic.angle}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5 space-y-5">
              <div>
                <h3 className="font-display text-base font-semibold text-white pb-2 border-b border-white/10">
                  Content Gap Opportunities
                </h3>
                <ul className="mt-2.5 list-disc pl-5 text-sm text-slate-300 space-y-1.5">
                  {audit.ai.contentAudit.contentGaps.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-white pb-2 border-b border-white/10">
                  Internal Linking Opportunities
                </h3>
                <ul className="mt-2.5 list-disc pl-5 text-sm text-slate-300 space-y-1.5">
                  {audit.ai.contentAudit.internalLinkingIdeas.map((idea, i) => (
                    <li key={i}>{idea}</li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          {/* Suggested FAQs */}
          <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
            <h3 className="font-display text-base font-semibold text-white pb-3 border-b border-white/10">
              Suggested FAQs (Featured Snippet & AEO Ready)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-4">
              {audit.ai.contentAudit.suggestedFaqs.map((faq, i) => (
                <div key={i} className="space-y-1">
                  <h4 className="text-sm font-semibold text-white">{faq.question}</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
