import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AuditIssue, AuditResult, ChecklistStatus, KeywordSuggestion } from '../types/audit.ts';

function csvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function slugHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/[^a-z0-9.-]/gi, '-').toLowerCase();
  } catch {
    return 'website';
  }
}

export function exportKeywordsCsv(keywords: KeywordSuggestion[], siteUrl: string): void {
  const headers = [
    'Keyword',
    'Category',
    'Search Intent',
    'Type',
    'Suggested Content Type',
    'Competition (AI-Estimated)',
    'Priority',
    'Rationale',
  ];
  const rows = keywords.map((kw) => [
    kw.keyword,
    kw.category,
    kw.searchIntent,
    kw.tailType,
    kw.suggestedContentType,
    kw.competitionEstimate,
    kw.priority,
    kw.rationale,
  ]);
  const note = [
    'Note: Competition levels are AI-estimated strategic indicators, not verified Google search volume or CPC metrics.',
  ];
  const csv = [
    note.map(csvCell).join(','),
    headers.map(csvCell).join(','),
    ...rows.map((r) => r.map(csvCell).join(',')),
  ].join('\r\n');

  triggerDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    `marketlens-keywords-${slugHost(siteUrl)}.csv`
  );
}

export function exportIssuesCsv(issues: AuditIssue[], siteUrl: string): void {
  const headers = [
    'Severity',
    'Category',
    'Source',
    'Priority',
    'Issue',
    'Evidence',
    'Explanation',
    'Recommended Solution',
  ];
  const rows = issues.map((issue) => [
    issue.severity,
    issue.category,
    issue.source,
    issue.priority,
    issue.title,
    issue.evidence,
    issue.explanation,
    issue.recommendation,
  ]);
  const csv = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join(
    '\r\n'
  );

  triggerDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    `marketlens-issues-${slugHost(siteUrl)}.csv`
  );
}

export function exportAuditJson(audit: AuditResult): void {
  const blob = new Blob([JSON.stringify(audit, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `marketlens-audit-${slugHost(audit.crawl.finalUrl)}.json`);
}

function getScoreRgb(score: number): [number, number, number] {
  if (score >= 75) return [20, 184, 166]; // Teal / good
  if (score >= 50) return [217, 119, 6]; // Amber
  return [220, 38, 38]; // Crimson
}

export function generateAuditPdf(
  audit: AuditResult,
  manualChecks: Record<string, boolean>
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;

  const ensureSpace = (needed: number, currentY: number): number => {
    if (currentY + needed > pageHeight - 52) {
      doc.addPage();
      return 48;
    }
    return currentY;
  };

  const sectionHeading = (num: string, title: string, y: number): number => {
    const startY = ensureSpace(56, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(11, 31, 51);
    doc.text(`${num}. ${title}`, margin, startY);
    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(1.5);
    doc.line(margin, startY + 6, margin + 42, startY + 6);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.75);
    doc.line(margin + 42, startY + 6, margin + contentWidth, startY + 6);
    return startY + 22;
  };

  // --- COVER / HEADER BANNER ---
  doc.setFillColor(11, 31, 51);
  doc.rect(0, 0, pageWidth, 128, 'F');

  doc.setFillColor(20, 184, 166);
  doc.rect(0, 128, pageWidth, 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.text('MarketLens AI', margin, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(203, 213, 225);
  doc.text('Digital Marketing, SEO & AI Search Optimization Audit Report', margin, 68);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  const urlLine = doc.splitTextToSize(`Audited URL: ${audit.crawl.finalUrl}`, contentWidth - 20);
  doc.text(urlLine, margin, 95);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Audit Date: ${new Date(audit.crawl.fetchedAt).toLocaleString()}   |   HTTP ${audit.crawl.statusCode}   |   Response: ${audit.crawl.responseTimeMs} ms`,
    margin,
    112
  );

  // --- 1. WEBSITE OVERVIEW ---
  let y = sectionHeading('1', 'Website Overview', 162);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [241, 245, 249], textColor: [11, 31, 51], fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { textColor: [30, 41, 59], fontSize: 8.5, cellPadding: 6 },
    columnStyles: { 0: { cellWidth: 140, fontStyle: 'bold', fillColor: [248, 250, 252] } },
    body: [
      ['Page Title', `${audit.crawl.title ?? 'Data unavailable'} (${audit.crawl.titleLength} chars)`],
      [
        'Meta Description',
        `${audit.crawl.metaDescription ?? 'Data unavailable'} (${audit.crawl.metaDescriptionLength} chars)`,
      ],
      ['Canonical URL', audit.crawl.canonicalUrl ?? 'Missing'],
      ['Heading Structure', `H1: ${audit.crawl.headings.h1.length} · H2: ${audit.crawl.headings.h2.length} · H3: ${audit.crawl.headings.h3.length}`],
      ['Content Volume', `${audit.crawl.content.wordCount.toLocaleString()} words · Readability: ${audit.crawl.content.readabilityScore !== null ? `${audit.crawl.content.readabilityScore}/100 (${audit.crawl.content.readabilityLabel})` : 'Data unavailable'}`],
      ['Images & Links', `${audit.crawl.images.total} images (${audit.crawl.images.missingAlt} missing ALT) · ${audit.crawl.links.internal} internal / ${audit.crawl.links.external} external links`],
      ['Technical Files', `robots.txt: ${audit.crawl.technical.robotsTxt.available ? 'Available' : 'Not found'} · sitemap.xml: ${audit.crawl.technical.sitemapXml.available ? `Available (${audit.crawl.technical.sitemapXml.urlCount ?? 0} URLs)` : 'Not found'}`],
      ['Business Category', audit.ai?.businessSummary.category ?? 'AI summary unavailable'],
    ],
  });

  // --- 2. OVERALL DIGITAL MARKETING SCORE ---
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 28;
  y = sectionHeading('2', 'Overall Digital Marketing Scores', y);

  const scoreCards = [
    { label: 'Overall Health', score: audit.scores.overall.score, sub: audit.scores.overall.label },
    { label: 'SEO (30%)', score: audit.scores.seo.score, sub: audit.scores.seo.label },
    { label: 'Content (25%)', score: audit.scores.content.score, sub: audit.scores.content.label },
    { label: 'Technical (25%)', score: audit.scores.technical.score, sub: audit.scores.technical.label },
    { label: 'AI Search (20%)', score: audit.scores.aiSearch.score, sub: audit.scores.aiSearch.label },
  ];

  const cardGap = 8;
  const cardWidth = (contentWidth - cardGap * 4) / 5;

  scoreCards.forEach((sc, idx) => {
    const cx = margin + idx * (cardWidth + cardGap);
    const rgb = getScoreRgb(sc.score);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(cx, y, cardWidth, 68, 4, 4, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(sc.label, cx + cardWidth / 2, y + 18, { align: 'center' });

    doc.setFontSize(20);
    doc.setTextColor(rgb[0], rgb[1], rgb[2]);
    doc.text(`${sc.score}`, cx + cardWidth / 2, y + 42, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(sc.sub, cx + cardWidth / 2, y + 56, { align: 'center' });

    // Bar
    doc.setFillColor(226, 232, 240);
    doc.rect(cx + 8, y + 61, cardWidth - 16, 3, 'F');
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.rect(cx + 8, y + 61, ((cardWidth - 16) * Math.max(0, Math.min(100, sc.score))) / 100, 3, 'F');
  });

  y += 84;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(audit.scores.overall.formulaSummary, margin, y);
  y += 22;

  // --- 3. SEO AUDIT RESULTS & CRITICAL ISSUES ---
  y = sectionHeading('3', 'SEO Audit & Critical Issues', y);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Severity', 'Category', 'Issue', 'Recommended Action']],
    body:
      audit.issues.length > 0
        ? audit.issues.map((i) => [i.severity, i.category, `${i.title}\n${i.evidence}`, i.recommendation])
        : [['Info', 'General', 'No measurable issues detected.', 'Maintain ongoing monitoring.']],
    headStyles: { fillColor: [11, 31, 51], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 7.5, cellPadding: 5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 55, fontStyle: 'bold' },
      1: { cellWidth: 75 },
      2: { cellWidth: 185 },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 0) {
        const val = String(data.cell.raw);
        if (val === 'Critical') data.cell.styles.textColor = [185, 28, 28];
        else if (val === 'High') data.cell.styles.textColor = [194, 65, 12];
        else if (val === 'Medium') data.cell.styles.textColor = [180, 83, 9];
        else data.cell.styles.textColor = [71, 85, 105];
      }
    },
  });

  // --- 4. KEYWORD SUGGESTIONS ---
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
  y = sectionHeading('4', 'Keyword Suggestions (AI-Estimated)', y);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Disclaimer: Competition levels are AI-estimated strategic indicators, not verified Google search volume or CPC data.',
    margin,
    y - 4
  );

  autoTable(doc, {
    startY: y + 4,
    margin: { left: margin, right: margin },
    head: [['Keyword', 'Category', 'Intent', 'Type', 'Est. Comp.', 'Priority']],
    body:
      audit.ai && audit.ai.keywords.length > 0
        ? audit.ai.keywords.map((k) => [
            k.keyword,
            k.category,
            k.searchIntent,
            k.tailType,
            k.competitionEstimate,
            k.priority,
          ])
        : [['AI keyword analysis unavailable', '-', '-', '-', '-', '-']],
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, cellPadding: 4.5, textColor: [30, 41, 59] },
  });

  // --- 5. CONTENT RECOMMENDATIONS ---
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
  y = sectionHeading('5', 'Content Audit & Recommendations', y);

  if (audit.ai) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Optimization Area', 'Recommendation']],
      body: [
        ['Suggested H1 Headings', audit.ai.contentAudit.suggestedH1s.join('\n• ')],
        ['Meta Titles (30–60 chars)', audit.ai.contentAudit.metaTitleRecommendations.join('\n• ')],
        [
          'Meta Descriptions (120–160 chars)',
          audit.ai.contentAudit.metaDescriptionRecommendations.join('\n• '),
        ],
        ['Content Gaps', audit.ai.contentAudit.contentGaps.join('\n• ')],
        [
          'Suggested Blog Topics',
          audit.ai.contentAudit.suggestedBlogTopics
            .map((t) => `${t.title} (${t.targetKeyword})`)
            .join('\n• '),
        ],
      ],
      headStyles: { fillColor: [11, 31, 51], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 7.5, cellPadding: 5, textColor: [30, 41, 59] },
      columnStyles: { 0: { cellWidth: 135, fontStyle: 'bold' } },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('AI content recommendations were not available for this audit.', margin, y);
    y += 22;
  }

  // --- 6. TECHNICAL SEO CHECKLIST ---
  y = sectionHeading('6', 'Technical SEO Checklist', y);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Check', 'Category', 'Status', 'Measured Result', 'Solution']],
    body: audit.checklist.map((item) => {
      const effectiveStatus: ChecklistStatus = manualChecks[item.id] ? 'Passed' : item.status;
      return [
        item.title,
        item.category,
        manualChecks[item.id] ? 'Passed (Reviewed)' : effectiveStatus,
        item.measuredValue,
        item.solution,
      ];
    }),
    headStyles: { fillColor: [11, 31, 51], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.2, cellPadding: 4.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 105, fontStyle: 'bold' },
      1: { cellWidth: 65 },
      2: { cellWidth: 72 },
      3: { cellWidth: 115 },
    },
  });

  // --- 7 & 8. AEO & GEO RECOMMENDATIONS ---
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
  y = sectionHeading('7', 'AEO – Answer Engine Optimization', y);

  if (audit.ai) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Recommendation', 'Impact', 'Action']],
      body: audit.ai.aeo.recommendations.map((r) => [r.title, r.impact, r.action]),
      headStyles: { fillColor: [20, 184, 166], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 7.5, cellPadding: 5, textColor: [30, 41, 59] },
      columnStyles: { 0: { cellWidth: 145, fontStyle: 'bold' }, 1: { cellWidth: 50 } },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;

    y = sectionHeading('8', 'GEO – Generative Engine Optimization', y);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Note: MarketLens AI does not claim existing citations inside ChatGPT, Gemini, or other AI platforms without verified citation data.',
      margin,
      y - 4
    );
    autoTable(doc, {
      startY: y + 4,
      margin: { left: margin, right: margin },
      head: [['Recommendation', 'Impact', 'Action']],
      body: audit.ai.geo.recommendations.map((r) => [r.title, r.impact, r.action]),
      headStyles: { fillColor: [11, 31, 51], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 7.5, cellPadding: 5, textColor: [30, 41, 59] },
      columnStyles: { 0: { cellWidth: 145, fontStyle: 'bold' }, 1: { cellWidth: 50 } },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;

    // --- 9. PRIORITIZED ACTION PLAN ---
    y = sectionHeading('9', 'Prioritized Action Plan', y);
    const planRows = [
      ...audit.ai.recommendations.quickWins.map((r) => ['Quick Win', r.priority, r.problem, r.suggestedAction]),
      ...audit.ai.recommendations.mediumTerm.map((r) => ['Medium-Term', r.priority, r.problem, r.suggestedAction]),
      ...audit.ai.recommendations.longTerm.map((r) => ['Long-Term', r.priority, r.problem, r.suggestedAction]),
    ];

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Horizon', 'Priority', 'Problem Identified', 'Suggested Action']],
      body: planRows,
      headStyles: { fillColor: [37, 99, 235], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 7.4, cellPadding: 4.5, textColor: [30, 41, 59] },
      columnStyles: {
        0: { cellWidth: 68, fontStyle: 'bold' },
        1: { cellWidth: 52 },
        2: { cellWidth: 155 },
      },
    });
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('AI-powered AEO, GEO, and action plan sections were unavailable for this audit.', margin, y);
  }

  // Footers across all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 36, pageWidth - margin, pageHeight - 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`MarketLens AI · ${audit.crawl.hostname}`, margin, pageHeight - 22);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 22, { align: 'right' });
  }

  doc.save(`MarketLens-Audit-${slugHost(audit.crawl.finalUrl)}.pdf`);
}
