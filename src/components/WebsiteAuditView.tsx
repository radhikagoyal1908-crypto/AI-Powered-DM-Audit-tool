import { AlertTriangle, CheckCircle2, ExternalLink, XCircle } from 'lucide-react';
import type { AuditResult } from '../types/audit.ts';
import { EmptyAuditState } from './StatusText.tsx';

interface WebsiteAuditViewProps {
  audit: AuditResult | null;
  onStartAudit: () => void;
}

export function WebsiteAuditView({ audit, onStartAudit }: WebsiteAuditViewProps) {
  if (!audit) {
    return (
      <EmptyAuditState
        title="No website crawled yet"
        description="Run a website audit using the banner above to inspect live HTML metadata, heading hierarchy, image ALT attributes, internal and external links, robots.txt, sitemap.xml, and security headers."
        onStartAudit={onStartAudit}
      />
    );
  }

  const { crawl } = audit;

  const metaRows = [
    { label: 'Requested URL', value: crawl.url, mono: true },
    { label: 'Final Resolved URL', value: crawl.finalUrl, mono: true },
    { label: 'HTTP Status', value: `${crawl.statusCode} · ${crawl.responseTimeMs.toLocaleString()} ms`, mono: true },
    {
      label: 'Document Size',
      value: `${(crawl.contentLengthBytes / 1024).toFixed(1)} KB · ${crawl.contentType}`,
      mono: true,
    },
    {
      label: 'Title Tag',
      value: crawl.title ? `${crawl.title} (${crawl.titleLength} chars)` : 'Data unavailable',
    },
    {
      label: 'Meta Description',
      value: crawl.metaDescription
        ? `${crawl.metaDescription} (${crawl.metaDescriptionLength} chars)`
        : 'Data unavailable',
    },
    { label: 'Canonical URL', value: crawl.canonicalUrl ?? 'Missing', mono: Boolean(crawl.canonicalUrl) },
    { label: 'Robots Meta Tag', value: crawl.robotsMeta ?? 'Not set (defaults to index, follow)' },
    { label: 'Viewport Meta', value: crawl.viewportMeta ?? 'Missing' },
    { label: 'HTML Lang Attribute', value: crawl.langAttr ?? 'Missing' },
    { label: 'Charset Declaration', value: crawl.charset ?? 'Not declared in HTML' },
    {
      label: 'Redirect Chain',
      value:
        crawl.redirectChain.length === 0
          ? 'No redirects (direct response)'
          : `${crawl.redirectChain.length} hop(s): ${crawl.redirectChain.join(' → ')}`,
    },
  ];

  const securityItems = [
    { label: 'Strict-Transport-Security (HSTS)', ok: crawl.securityHeaders.hsts },
    { label: 'X-Content-Type-Options', ok: crawl.securityHeaders.xContentTypeOptions },
    { label: 'X-Frame-Options', ok: crawl.securityHeaders.xFrameOptions },
    { label: 'Content-Security-Policy (CSP)', ok: crawl.securityHeaders.csp },
    { label: 'Referrer-Policy', ok: crawl.securityHeaders.referrerPolicy },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white">Website Audit</h2>
        <p className="text-sm text-slate-300 mt-1">
          Raw measured data extracted directly from{' '}
          <span className="font-mono text-[#5EEAD4]">{crawl.finalUrl}</span> on{' '}
          {new Date(crawl.fetchedAt).toLocaleString()}.
        </p>
      </div>

      {crawl.fetchWarnings.length > 0 && (
        <div className="bg-amber-950/40 border border-amber-500/30 rounded-xl p-4 space-y-1.5">
          {crawl.fetchWarnings.map((warning) => (
            <div key={warning} className="flex items-start gap-2 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>{warning}</span>
            </div>
          ))}
        </div>
      )}

      {/* Core Metadata Table */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10">
          <h3 className="font-display text-base font-semibold text-white">
            Metadata & Crawl Headers
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-white/10">
              {metaRows.map((row) => (
                <tr key={row.label} className="hover:bg-white/4">
                  <th className="w-56 px-5 py-3 text-left text-xs font-semibold text-slate-300 bg-[#09192A]/60 align-top whitespace-nowrap">
                    {row.label}
                  </th>
                  <td
                    className={`px-5 py-3 text-slate-100 break-words ${
                      row.mono ? 'font-mono text-xs' : 'text-sm'
                    }`}
                  >
                    {row.value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Heading Structure */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <h3 className="font-display text-base font-semibold text-white">
            Heading Hierarchy (H1 – H3)
          </h3>
          <p className="text-xs text-slate-400 tabular-nums">
            H1: {crawl.headings.h1.length} · H2: {crawl.headings.h2.length} · H3:{' '}
            {crawl.headings.h3.length} · H4: {crawl.headings.h4Count}
            {crawl.headings.skippedLevels ? ' · Level jump detected' : ''}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-4">
          {[
            { tag: 'H1 Headings', list: crawl.headings.h1, empty: 'No H1 found' },
            { tag: 'H2 Headings', list: crawl.headings.h2, empty: 'No H2 headings found' },
            { tag: 'H3 Headings', list: crawl.headings.h3, empty: 'No H3 headings found' },
          ].map((col) => (
            <div key={col.tag}>
              <h4 className="text-xs font-semibold text-slate-400 mb-2">{col.tag}</h4>
              {col.list.length > 0 ? (
                <ul className="space-y-1.5 text-sm text-slate-200">
                  {col.list.map((h, i) => (
                    <li key={`${col.tag}-${i}`} className="py-1 border-b border-white/8 last:border-0">
                      {h}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500 italic">{col.empty}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Images & Links Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-white pb-3 border-b border-white/10">
            Images & ALT Coverage
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-4">
            <div>
              <p className="text-xs text-slate-400">Total Images</p>
              <p className="font-display text-xl font-bold text-white tabular-nums mt-0.5">
                {crawl.images.total}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Missing ALT</p>
              <p
                className={`font-display text-xl font-bold tabular-nums mt-0.5 ${
                  crawl.images.missingAlt > 0 ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {crawl.images.missingAlt}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Empty ALT</p>
              <p className="font-display text-xl font-bold text-slate-200 tabular-nums mt-0.5">
                {crawl.images.emptyAlt}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">With Dimensions</p>
              <p className="font-display text-xl font-bold text-white tabular-nums mt-0.5">
                {crawl.images.withDimensions}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">WebP / AVIF</p>
              <p className="font-display text-xl font-bold text-[#2DD4BF] tabular-nums mt-0.5">
                {crawl.images.modernFormatCount}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Lazy Loaded</p>
              <p className="font-display text-xl font-bold text-[#60A5FA] tabular-nums mt-0.5">
                {crawl.images.lazyLoadedCount}
              </p>
            </div>
          </div>

          {crawl.images.samplesMissingAlt.length > 0 && (
            <div className="mt-4 pt-4 border-t border-white/10">
              <p className="text-xs font-semibold text-red-400 mb-2">
                Sample image paths missing ALT attribute:
              </p>
              <ul className="space-y-1 text-xs font-mono text-slate-300 break-all">
                {crawl.images.samplesMissingAlt.map((src, i) => (
                  <li key={`${src}-${i}`}>{src}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-white pb-3 border-b border-white/10">
            Links & Sample Health Check
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4">
            <div>
              <p className="text-xs text-slate-400">Total Links</p>
              <p className="font-display text-xl font-bold text-white tabular-nums mt-0.5">
                {crawl.links.total}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Internal</p>
              <p className="font-display text-xl font-bold text-[#60A5FA] tabular-nums mt-0.5">
                {crawl.links.internal}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">External</p>
              <p className="font-display text-xl font-bold text-[#2DD4BF] tabular-nums mt-0.5">
                {crawl.links.external}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Nofollow</p>
              <p className="font-display text-xl font-bold text-slate-200 tabular-nums mt-0.5">
                {crawl.links.nofollow}
              </p>
            </div>
          </div>

          {crawl.links.brokenChecks.length > 0 && (
            <div className="mt-4 pt-4 border-t border-white/10">
              <p className="text-xs font-semibold text-slate-300 mb-2">
                Live link checks ({crawl.links.brokenChecks.length} sampled)
              </p>
              <div className="space-y-1.5">
                {crawl.links.brokenChecks.map((chk) => (
                  <div
                    key={chk.url}
                    className="flex items-center justify-between gap-3 text-xs py-1 border-b border-white/6 last:border-0"
                  >
                    <a
                      href={chk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-300 hover:text-[#60A5FA] truncate inline-flex items-center gap-1"
                    >
                      <span className="truncate font-mono">{chk.url}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <span
                      className={`font-mono font-semibold shrink-0 tabular-nums ${
                        chk.ok ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {chk.status ?? 'Error'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Crawlability & Security Headers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-white pb-3 border-b border-white/10">
            robots.txt & XML Sitemap
          </h3>
          <div className="space-y-3 mt-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">robots.txt</span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  crawl.technical.robotsTxt.available ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {crawl.technical.robotsTxt.available ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Available (HTTP {crawl.technical.robotsTxt.statusCode})
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4" />
                    Not available
                  </>
                )}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-300">XML Sitemap</span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  crawl.technical.sitemapXml.available ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {crawl.technical.sitemapXml.available ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Found ({crawl.technical.sitemapXml.urlCount ?? 0} URLs)
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4" />
                    Not detected
                  </>
                )}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Schema.org Types</span>
              <span className="text-xs font-mono text-slate-200">
                {crawl.technical.schemaTypes.length > 0
                  ? crawl.technical.schemaTypes.join(', ')
                  : 'None detected'}
              </span>
            </div>
          </div>

          {crawl.technical.robotsTxt.snippet && (
            <pre className="mt-4 p-3 bg-[#06111D] border border-white/10 rounded-lg text-[11px] font-mono text-slate-300 overflow-x-auto max-h-40 whitespace-pre-wrap">
              {crawl.technical.robotsTxt.snippet}
            </pre>
          )}
        </section>

        <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-white pb-3 border-b border-white/10">
            HTTP Security Headers
          </h3>
          <div className="divide-y divide-white/10 mt-2">
            {securityItems.map((item) => (
              <div key={item.label} className="py-2.5 flex items-center justify-between text-sm">
                <span className="text-slate-200 font-mono text-xs">{item.label}</span>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    item.ok ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {item.ok ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Present
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      Missing
                    </>
                  )}
                </span>
              </div>
            ))}
          </div>

          <h4 className="text-xs font-semibold text-slate-400 mt-5 mb-2">Open Graph Tags</h4>
          <div className="space-y-1 text-xs text-slate-300">
            <p>
              <span className="font-mono text-slate-400">og:title:</span>{' '}
              {crawl.openGraph.title ?? 'Missing'}
            </p>
            <p>
              <span className="font-mono text-slate-400">og:description:</span>{' '}
              {crawl.openGraph.description ?? 'Missing'}
            </p>
            <p className="break-all">
              <span className="font-mono text-slate-400">og:image:</span>{' '}
              {crawl.openGraph.image ?? 'Missing'}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
