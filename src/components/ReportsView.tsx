import { Download, FileJson, FileSpreadsheet, FileText } from 'lucide-react';
import type { AuditResult, KeywordSuggestion } from '../types/audit.ts';
import { EmptyAuditState } from './StatusText.tsx';

interface ReportsViewProps {
  audit: AuditResult | null;
  allKeywords: KeywordSuggestion[];
  manualChecks: Record<string, boolean>;
  onDownloadPdf: () => void;
  onExportKeywordsCsv: () => void;
  onExportIssuesCsv: () => void;
  onExportJson: () => void;
  onStartAudit: () => void;
}

export function ReportsView({
  audit,
  allKeywords,
  manualChecks,
  onDownloadPdf,
  onExportKeywordsCsv,
  onExportIssuesCsv,
  onExportJson,
  onStartAudit,
}: ReportsViewProps) {
  if (!audit) {
    return (
      <EmptyAuditState
        title="No audit report ready yet"
        description="Complete a website audit using the banner above to generate and download branded PDF reports, keyword CSV spreadsheets, issue trackers, and raw JSON exports."
        onStartAudit={onStartAudit}
      />
    );
  }

  const reviewedCount = Object.values(manualChecks).filter(Boolean).length;
  const criticalCount = audit.issues.filter((i) => i.severity === 'Critical').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Reports & Exports</h2>
          <p className="text-sm text-slate-300 mt-1">
            Download client-ready reports populated with live audit data for{' '}
            <span className="font-mono text-[#5EEAD4]">{audit.crawl.hostname}</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadPdf}
          className="px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Download Report (PDF)
        </button>
      </div>

      {/* Export Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0E2238] border border-white/10 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <FileText className="w-5 h-5 text-[#60A5FA]" />
            <h3 className="font-display text-sm font-semibold text-white mt-3">
              Executive Audit PDF
            </h3>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Full branded report including overview, score bars, SEO issues, keywords, content tips, checklist, AEO/GEO, and action plan.
            </p>
          </div>
          <button
            type="button"
            onClick={onDownloadPdf}
            className="mt-4 w-full py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Download PDF
          </button>
        </div>

        <div className="bg-[#0E2238] border border-white/10 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <FileSpreadsheet className="w-5 h-5 text-[#2DD4BF]" />
            <h3 className="font-display text-sm font-semibold text-white mt-3">
              Keyword Suggestions CSV
            </h3>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              {allKeywords.length} keyword idea(s) with category, search intent, content type, AI-estimated competition, and priority.
            </p>
          </div>
          <button
            type="button"
            disabled={allKeywords.length === 0}
            onClick={onExportKeywordsCsv}
            className="mt-4 w-full py-2 rounded-lg border border-white/15 hover:bg-white/8 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Export Keywords CSV
          </button>
        </div>

        <div className="bg-[#0E2238] border border-white/10 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <FileSpreadsheet className="w-5 h-5 text-[#60A5FA]" />
            <h3 className="font-display text-sm font-semibold text-white mt-3">
              Audit Issues CSV
            </h3>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              {audit.issues.length} measured issue(s) sorted by severity with evidence, explanations, and recommended fixes.
            </p>
          </div>
          <button
            type="button"
            onClick={onExportIssuesCsv}
            className="mt-4 w-full py-2 rounded-lg border border-white/15 hover:bg-white/8 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Export Issues CSV
          </button>
        </div>

        <div className="bg-[#0E2238] border border-white/10 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <FileJson className="w-5 h-5 text-slate-300" />
            <h3 className="font-display text-sm font-semibold text-white mt-3">
              Structured Audit JSON
            </h3>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Complete raw crawl object, transparent scoring criteria, checklist state, and AI analysis payload.
            </p>
          </div>
          <button
            type="button"
            onClick={onExportJson}
            className="mt-4 w-full py-2 rounded-lg border border-white/15 hover:bg-white/8 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Export JSON
          </button>
        </div>
      </div>

      {/* Report Contents Preview */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl overflow-hidden">
        <div className="bg-gradient-to-r from-[#0F2A45] to-[#0B1F33] text-white px-6 py-5 border-b border-[#14B8A6]/40">
          <p className="font-display text-lg font-bold">MarketLens AI – Executive Report Preview</p>
          <p className="text-xs text-[#5EEAD4] mt-1 font-mono">{audit.crawl.finalUrl}</p>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            Audited {new Date(audit.crawl.fetchedAt).toLocaleString()}
          </p>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {[
              { label: 'Overall Health', val: audit.scores.overall.score },
              { label: 'SEO Score', val: audit.scores.seo.score },
              { label: 'Content Quality', val: audit.scores.content.score },
              { label: 'Technical SEO', val: audit.scores.technical.score },
              { label: 'AI Search (AEO/GEO)', val: audit.scores.aiSearch.score },
            ].map((s) => (
              <div key={s.label} className="pb-3 border-b border-white/10">
                <p className="text-xs text-slate-400">{s.label}</p>
                <p className="font-display text-2xl font-bold text-white tabular-nums mt-0.5">
                  {s.val}
                  <span className="text-xs font-normal text-slate-400">/100</span>
                </p>
              </div>
            ))}
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-white mb-3">
              Included Report Sections (10)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 text-xs text-slate-300">
              <p>01. Website Overview — Metadata, headings, images, links, crawl files</p>
              <p>06. Technical SEO Checklist — {audit.checklist.length} items ({reviewedCount} manually reviewed)</p>
              <p>02. Overall Digital Marketing Score — Weighted transparent rubric</p>
              <p>07. AEO Recommendations — {audit.ai?.aeo.recommendations.length ?? 0} answer engine actions</p>
              <p>03. SEO Audit Results — {audit.scores.seo.criteria.length} evaluated criteria</p>
              <p>08. GEO Recommendations — {audit.ai?.geo.recommendations.length ?? 0} generative engine actions</p>
              <p>04. Keyword Suggestions — {allKeywords.length} strategic keywords</p>
              <p>09. Critical & Measured Issues — {audit.issues.length} total ({criticalCount} critical)</p>
              <p>05. Content Recommendations — Meta, H1, blog topics, FAQs, gaps</p>
              <p>10. Prioritized Action Plan — Quick wins, medium & long term</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
