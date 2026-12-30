import type {
  AuditIssue,
  ChecklistItem,
  CrawlData,
  PillarScore,
  ScoreCriterion,
  ScoreLabel,
  TransparentScoreBreakdown,
} from '../src/types/audit.ts';

function labelForScore(score: number): ScoreLabel {
  if (score >= 75) return 'Good';
  if (score >= 50) return 'Needs Improvement';
  return 'Critical';
}

function finalizePillar(weight: number, criteria: ScoreCriterion[]): PillarScore {
  const measurable = criteria.filter((c) => c.status !== 'Unavailable');
  const earnedPoints = measurable.reduce((sum, c) => sum + c.points, 0);
  const maxPoints = measurable.reduce((sum, c) => sum + c.maxPoints, 0);
  const score = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;
  return {
    score,
    label: labelForScore(score),
    weight,
    earnedPoints,
    maxPoints,
    criteria,
  };
}

export function calculateTransparentScores(crawl: CrawlData): TransparentScoreBreakdown {
  // 1. SEO Pillar (30% weight)
  const seoCriteria: ScoreCriterion[] = [
    (() => {
      if (!crawl.title) {
        return { id: 'title', label: 'Title Tag', points: 0, maxPoints: 20, status: 'Failed', detail: 'Missing <title> tag.' };
      }
      if (crawl.titleLength >= 30 && crawl.titleLength <= 60) {
        return {
          id: 'title',
          label: 'Title Tag',
          points: 20,
          maxPoints: 20,
          status: 'Passed',
          detail: `Optimal length (${crawl.titleLength} chars).`,
        };
      }
      return {
        id: 'title',
        label: 'Title Tag',
        points: 12,
        maxPoints: 20,
        status: 'Partial',
        detail: `${crawl.titleLength} chars (recommended 30–60 chars).`,
      };
    })(),
    (() => {
      if (!crawl.metaDescription) {
        return {
          id: 'meta-desc',
          label: 'Meta Description',
          points: 0,
          maxPoints: 18,
          status: 'Failed',
          detail: 'Missing meta description tag.',
        };
      }
      if (crawl.metaDescriptionLength >= 120 && crawl.metaDescriptionLength <= 165) {
        return {
          id: 'meta-desc',
          label: 'Meta Description',
          points: 18,
          maxPoints: 18,
          status: 'Passed',
          detail: `Well-sized (${crawl.metaDescriptionLength} chars).`,
        };
      }
      return {
        id: 'meta-desc',
        label: 'Meta Description',
        points: 10,
        maxPoints: 18,
        status: 'Partial',
        detail: `${crawl.metaDescriptionLength} chars (recommended 120–160 chars).`,
      };
    })(),
    (() => {
      if (crawl.headings.h1.length === 1) {
        return {
          id: 'h1',
          label: 'Primary H1 Heading',
          points: 15,
          maxPoints: 15,
          status: 'Passed',
          detail: 'Single clear H1 heading present.',
        };
      }
      if (crawl.headings.h1.length > 1) {
        return {
          id: 'h1',
          label: 'Primary H1 Heading',
          points: 8,
          maxPoints: 15,
          status: 'Partial',
          detail: `${crawl.headings.h1.length} H1 tags found (prefer one primary H1).`,
        };
      }
      return {
        id: 'h1',
        label: 'Primary H1 Heading',
        points: 0,
        maxPoints: 15,
        status: 'Failed',
        detail: 'No H1 heading detected on the page.',
      };
    })(),
    (() => {
      if (crawl.images.total === 0) {
        return {
          id: 'img-alt',
          label: 'Image ALT Coverage',
          points: 0,
          maxPoints: 15,
          status: 'Unavailable',
          detail: 'No <img> elements detected on the page.',
        };
      }
      const ratio = (crawl.images.total - crawl.images.missingAlt) / crawl.images.total;
      const pts = Math.round(ratio * 15);
      return {
        id: 'img-alt',
        label: 'Image ALT Coverage',
        points: pts,
        maxPoints: 15,
        status: ratio === 1 ? 'Passed' : ratio >= 0.7 ? 'Partial' : 'Failed',
        detail: `${crawl.images.total - crawl.images.missingAlt} of ${crawl.images.total} images include an alt attribute.`,
      };
    })(),
    {
      id: 'internal-links',
      label: 'Internal Linking',
      points: crawl.links.internal >= 5 ? 12 : crawl.links.internal >= 1 ? 7 : 0,
      maxPoints: 12,
      status: crawl.links.internal >= 5 ? 'Passed' : crawl.links.internal >= 1 ? 'Partial' : 'Failed',
      detail: `${crawl.links.internal} internal link(s) detected.`,
    },
    {
      id: 'og-social',
      label: 'Open Graph Metadata',
      points:
        crawl.openGraph.title && crawl.openGraph.description && crawl.openGraph.image
          ? 10
          : crawl.openGraph.title || crawl.openGraph.image
            ? 5
            : 0,
      maxPoints: 10,
      status:
        crawl.openGraph.title && crawl.openGraph.description && crawl.openGraph.image
          ? 'Passed'
          : crawl.openGraph.title || crawl.openGraph.image
            ? 'Partial'
            : 'Failed',
      detail:
        crawl.openGraph.title && crawl.openGraph.image
          ? 'OG title, description, and image tags configured.'
          : 'Incomplete Open Graph social preview tags.',
    },
    {
      id: 'url-clean',
      label: 'URL Structure',
      points: crawl.technical.urlSlugIssues.length === 0 ? 10 : crawl.technical.urlSlugIssues.length === 1 ? 6 : 3,
      maxPoints: 10,
      status: crawl.technical.urlSlugIssues.length === 0 ? 'Passed' : 'Partial',
      detail:
        crawl.technical.urlSlugIssues.length === 0
          ? 'Clean lowercase URL structure without problematic parameters.'
          : crawl.technical.urlSlugIssues.join('; '),
    },
  ];

  // 2. Content Quality Pillar (25% weight)
  const contentCriteria: ScoreCriterion[] = [
    (() => {
      const wc = crawl.content.wordCount;
      if (wc >= 600) {
        return {
          id: 'word-count',
          label: 'Content Depth',
          points: 30,
          maxPoints: 30,
          status: 'Passed',
          detail: `${wc.toLocaleString()} words extracted.`,
        };
      }
      if (wc >= 300) {
        return {
          id: 'word-count',
          label: 'Content Depth',
          points: 20,
          maxPoints: 30,
          status: 'Partial',
          detail: `${wc.toLocaleString()} words (600+ words often strengthens topical depth).`,
        };
      }
      if (wc >= 100) {
        return {
          id: 'word-count',
          label: 'Content Depth',
          points: 10,
          maxPoints: 30,
          status: 'Partial',
          detail: `${wc.toLocaleString()} words extracted (thin page copy).`,
        };
      }
      return {
        id: 'word-count',
        label: 'Content Depth',
        points: 3,
        maxPoints: 30,
        status: 'Failed',
        detail: `Only ${wc.toLocaleString()} words visible in initial HTML.`,
      };
    })(),
    (() => {
      const score = crawl.content.readabilityScore;
      if (score === null) {
        return {
          id: 'readability',
          label: 'Readability (Flesch)',
          points: 0,
          maxPoints: 20,
          status: 'Unavailable',
          detail: 'Insufficient prose sentences to calculate Flesch Reading Ease.',
        };
      }
      if (score >= 55 && score <= 85) {
        return {
          id: 'readability',
          label: 'Readability (Flesch)',
          points: 20,
          maxPoints: 20,
          status: 'Passed',
          detail: `Score ${score}/100 (${crawl.content.readabilityLabel}).`,
        };
      }
      if (score >= 40) {
        return {
          id: 'readability',
          label: 'Readability (Flesch)',
          points: 13,
          maxPoints: 20,
          status: 'Partial',
          detail: `Score ${score}/100 (${crawl.content.readabilityLabel}).`,
        };
      }
      return {
        id: 'readability',
        label: 'Readability (Flesch)',
        points: 7,
        maxPoints: 20,
        status: 'Failed',
        detail: `Score ${score}/100 (${crawl.content.readabilityLabel}).`,
      };
    })(),
    {
      id: 'heading-structure',
      label: 'Subheading Hierarchy (H2/H3)',
      points:
        crawl.headings.h2.length >= 2 && !crawl.headings.skippedLevels
          ? 20
          : crawl.headings.h2.length >= 1
            ? 12
            : 0,
      maxPoints: 20,
      status:
        crawl.headings.h2.length >= 2 && !crawl.headings.skippedLevels
          ? 'Passed'
          : crawl.headings.h2.length >= 1
            ? 'Partial'
            : 'Failed',
      detail: `${crawl.headings.h2.length} H2 and ${crawl.headings.h3.length} H3 headings${crawl.headings.skippedLevels ? ' (heading level jump detected)' : ''}.`,
    },
    {
      id: 'formatting',
      label: 'Scannable Formatting',
      points:
        crawl.content.listCount >= 1 && crawl.content.paragraphCount >= 3
          ? 15
          : crawl.content.paragraphCount >= 2 || crawl.content.listCount >= 1
            ? 9
            : 2,
      maxPoints: 15,
      status: crawl.content.listCount >= 1 && crawl.content.paragraphCount >= 3 ? 'Passed' : 'Partial',
      detail: `${crawl.content.paragraphCount} paragraphs, ${crawl.content.listCount} lists, ${crawl.content.tableCount} tables.`,
    },
    {
      id: 'lang-meta',
      label: 'Document Language Declaration',
      points: crawl.langAttr ? 15 : 0,
      maxPoints: 15,
      status: crawl.langAttr ? 'Passed' : 'Failed',
      detail: crawl.langAttr ? `Declared html lang="${crawl.langAttr}".` : 'Missing lang attribute on <html>.',
    },
  ];

  // 3. Technical SEO Pillar (25% weight)
  const brokenCount = crawl.links.brokenChecks.filter((l) => !l.ok).length;
  const technicalCriteria: ScoreCriterion[] = [
    {
      id: 'https',
      label: 'HTTPS Encryption',
      points: crawl.technical.isHttps ? 18 : 0,
      maxPoints: 18,
      status: crawl.technical.isHttps ? 'Passed' : 'Failed',
      detail: crawl.technical.isHttps ? 'Served securely over HTTPS.' : 'Website is not using HTTPS.',
    },
    {
      id: 'robots',
      label: 'robots.txt Accessibility',
      points:
        crawl.technical.robotsTxt.available && crawl.technical.robotsTxt.allowsCrawling !== false
          ? 12
          : crawl.technical.robotsTxt.available
            ? 4
            : 0,
      maxPoints: 12,
      status:
        crawl.technical.robotsTxt.available && crawl.technical.robotsTxt.allowsCrawling !== false
          ? 'Passed'
          : crawl.technical.robotsTxt.allowsCrawling === false
            ? 'Failed'
            : 'Partial',
      detail: crawl.technical.robotsTxt.available
        ? crawl.technical.robotsTxt.allowsCrawling === false
          ? 'robots.txt disallows crawling for wildcard user-agent.'
          : 'robots.txt is accessible and allows crawling.'
        : 'robots.txt was not found or returned an error.',
    },
    {
      id: 'sitemap',
      label: 'XML Sitemap',
      points: crawl.technical.sitemapXml.available ? 12 : 0,
      maxPoints: 12,
      status: crawl.technical.sitemapXml.available ? 'Passed' : 'Failed',
      detail: crawl.technical.sitemapXml.available
        ? `Found with ${crawl.technical.sitemapXml.urlCount ?? 0} URL entries.`
        : 'No XML sitemap detected at standard paths or robots.txt.',
    },
    {
      id: 'canonical',
      label: 'Canonical Tag',
      points: crawl.technical.hasCanonical ? 12 : 0,
      maxPoints: 12,
      status: crawl.technical.hasCanonical ? 'Passed' : 'Failed',
      detail: crawl.technical.hasCanonical ? `Canonical: ${crawl.canonicalUrl}` : 'Missing canonical link element.',
    },
    {
      id: 'viewport',
      label: 'Mobile Viewport Meta',
      points: crawl.technical.hasViewportMeta ? 12 : 0,
      maxPoints: 12,
      status: crawl.technical.hasViewportMeta ? 'Passed' : 'Failed',
      detail: crawl.technical.hasViewportMeta
        ? 'Responsive width=device-width viewport declared.'
        : 'Missing responsive viewport meta tag.',
    },
    {
      id: 'indexability',
      label: 'Indexability (Robots Meta)',
      points: crawl.technical.isNoIndex ? 0 : 10,
      maxPoints: 10,
      status: crawl.technical.isNoIndex ? 'Failed' : 'Passed',
      detail: crawl.technical.isNoIndex
        ? `Blocking directive found (${crawl.robotsMeta}).`
        : 'No blocking noindex meta directive detected.',
    },
    {
      id: 'ttfb',
      label: 'Server Response Time',
      points: crawl.responseTimeMs < 800 ? 12 : crawl.responseTimeMs < 1800 ? 8 : 3,
      maxPoints: 12,
      status: crawl.responseTimeMs < 800 ? 'Passed' : crawl.responseTimeMs < 1800 ? 'Partial' : 'Failed',
      detail: `${crawl.responseTimeMs.toLocaleString()} ms HTML fetch time.`,
    },
    {
      id: 'broken-links',
      label: 'Sampled Link Health',
      points:
        crawl.links.brokenChecks.length === 0
          ? 0
          : brokenCount === 0
            ? 12
            : brokenCount === 1
              ? 6
              : 0,
      maxPoints: 12,
      status:
        crawl.links.brokenChecks.length === 0
          ? 'Unavailable'
          : brokenCount === 0
            ? 'Passed'
            : brokenCount === 1
              ? 'Partial'
              : 'Failed',
      detail:
        crawl.links.brokenChecks.length === 0
          ? 'No links available to sample.'
          : `${brokenCount} broken link(s) out of ${crawl.links.brokenChecks.length} sampled.`,
    },
    crawl.pageSpeed.available && crawl.pageSpeed.performanceScore !== null
      ? {
          id: 'pagespeed',
          label: 'PageSpeed Performance (Mobile)',
          points: Math.round((crawl.pageSpeed.performanceScore / 100) * 15),
          maxPoints: 15,
          status:
            crawl.pageSpeed.performanceScore >= 75
              ? 'Passed'
              : crawl.pageSpeed.performanceScore >= 50
                ? 'Partial'
                : 'Failed',
          detail: `Lighthouse mobile performance score: ${crawl.pageSpeed.performanceScore}/100.`,
        }
      : {
          id: 'pagespeed',
          label: 'Core Web Vitals (PageSpeed)',
          points: 0,
          maxPoints: 15,
          status: 'Unavailable',
          detail: 'PageSpeed API key not configured — excluded from score denominator.',
        },
  ];

  // 4. AI Search Optimization (AEO & GEO) Pillar (20% weight)
  const trustSignalsCount =
    (crawl.content.authorSignals ? 1 : 0) +
    (crawl.content.publishedDateFound ? 1 : 0) +
    (crawl.content.contactInfoFound ? 1 : 0) +
    (crawl.content.socialLinksFound.length > 0 ? 1 : 0);

  const aiSearchCriteria: ScoreCriterion[] = [
    {
      id: 'schema',
      label: 'Structured Data (Schema.org)',
      points: crawl.technical.hasStructuredData ? 25 : 0,
      maxPoints: 25,
      status: crawl.technical.hasStructuredData ? 'Passed' : 'Failed',
      detail: crawl.technical.hasStructuredData
        ? `Detected: ${crawl.technical.schemaTypes.join(', ')}`
        : 'No JSON-LD or microdata schema markup detected.',
    },
    {
      id: 'faq-aeo',
      label: 'FAQ / Direct Q&A Structure',
      points: crawl.content.hasFaqSection ? 20 : crawl.content.questionHeadings.length > 0 ? 10 : 0,
      maxPoints: 20,
      status: crawl.content.hasFaqSection
        ? 'Passed'
        : crawl.content.questionHeadings.length > 0
          ? 'Partial'
          : 'Failed',
      detail: crawl.content.hasFaqSection
        ? 'FAQ section or FAQ schema markup detected.'
        : `${crawl.content.questionHeadings.length} question-style heading(s) found.`,
    },
    {
      id: 'question-headings',
      label: 'Conversational Question Headings',
      points:
        crawl.content.questionHeadings.length >= 2
          ? 15
          : crawl.content.questionHeadings.length === 1
            ? 8
            : 0,
      maxPoints: 15,
      status:
        crawl.content.questionHeadings.length >= 2
          ? 'Passed'
          : crawl.content.questionHeadings.length === 1
            ? 'Partial'
            : 'Failed',
      detail: `${crawl.content.questionHeadings.length} question-format heading(s) detected.`,
    },
    {
      id: 'extractability',
      label: 'Entity & Extractable Formatting',
      points:
        crawl.content.listCount >= 1 && crawl.headings.h2.length >= 2 && crawl.content.wordCount >= 300
          ? 20
          : crawl.headings.h2.length >= 1
            ? 10
            : 0,
      maxPoints: 20,
      status:
        crawl.content.listCount >= 1 && crawl.headings.h2.length >= 2 && crawl.content.wordCount >= 300
          ? 'Passed'
          : crawl.headings.h2.length >= 1
            ? 'Partial'
            : 'Failed',
      detail: `${crawl.headings.h2.length} H2 sections, ${crawl.content.listCount} lists, ${crawl.content.tableCount} tables.`,
    },
    {
      id: 'eeat',
      label: 'Trust & Attribution Signals',
      points: Math.round((trustSignalsCount / 4) * 20),
      maxPoints: 20,
      status: trustSignalsCount >= 3 ? 'Passed' : trustSignalsCount >= 1 ? 'Partial' : 'Failed',
      detail: `${trustSignalsCount} of 4 baseline trust signals found (author, date, contact info, social profiles).`,
    },
  ];

  const seo = finalizePillar(0.3, seoCriteria);
  const content = finalizePillar(0.25, contentCriteria);
  const technical = finalizePillar(0.25, technicalCriteria);
  const aiSearch = finalizePillar(0.2, aiSearchCriteria);

  const overallScore = Math.round(
    seo.score * seo.weight +
      content.score * content.weight +
      technical.score * technical.weight +
      aiSearch.score * aiSearch.weight
  );

  return {
    overall: {
      score: overallScore,
      label: labelForScore(overallScore),
      formulaSummary:
        'SEO (30%) + Content Quality (25%) + Technical SEO (25%) + AI Search Readiness (20%). Unmeasurable criteria are excluded from denominators.',
    },
    seo,
    content,
    technical,
    aiSearch,
  };
}

export function generateMeasuredIssues(crawl: CrawlData): AuditIssue[] {
  const issues: AuditIssue[] = [];

  if (!crawl.technical.isHttps) {
    issues.push({
      id: 'issue-no-https',
      category: 'Technical SEO',
      title: 'Website is not served over HTTPS',
      severity: 'Critical',
      source: 'Measured',
      explanation: 'HTTPS protects visitor data and is a confirmed Google ranking signal. Browsers flag HTTP pages as "Not Secure."',
      recommendation: 'Install an SSL/TLS certificate and redirect all HTTP traffic permanently (301) to HTTPS.',
      priority: 'Immediate',
      evidence: `Final URL protocol: ${crawl.protocol}`,
    });
  }

  if (crawl.technical.isNoIndex) {
    issues.push({
      id: 'issue-noindex',
      category: 'Technical SEO',
      title: 'Blocking noindex directive detected',
      severity: 'Critical',
      source: 'Measured',
      explanation: 'A noindex directive instructs search engines not to show this page in organic search results.',
      recommendation: 'Remove noindex from the robots meta tag if this page should rank organically.',
      priority: 'Immediate',
      evidence: `robots meta: "${crawl.robotsMeta}"`,
    });
  }

  if (!crawl.title) {
    issues.push({
      id: 'issue-missing-title',
      category: 'On-Page SEO',
      title: 'Missing HTML title tag',
      severity: 'Critical',
      source: 'Measured',
      explanation: 'The title tag is one of the strongest on-page ranking factors and the primary headline displayed in search results.',
      recommendation: 'Add a unique, keyword-focused <title> tag between 30 and 60 characters.',
      priority: 'Immediate',
      evidence: 'No <title> element found.',
    });
  } else if (crawl.titleLength < 30 || crawl.titleLength > 60) {
    issues.push({
      id: 'issue-title-length',
      category: 'On-Page SEO',
      title: crawl.titleLength < 30 ? 'Title tag is shorter than recommended' : 'Title tag may truncate in search results',
      severity: 'Medium',
      source: 'Measured',
      explanation:
        crawl.titleLength < 30
          ? 'Short titles may miss valuable keyword context and fail to entice clicks.'
          : 'Google typically truncates titles longer than ~60 characters, hiding key words.',
      recommendation: 'Refine the <title> tag to stay within 30–60 characters with the primary topic near the front.',
      priority: 'Medium',
      evidence: `${crawl.titleLength} characters: "${crawl.title}"`,
    });
  }

  if (!crawl.metaDescription) {
    issues.push({
      id: 'issue-missing-meta-desc',
      category: 'On-Page SEO',
      title: 'Missing meta description',
      severity: 'High',
      source: 'Measured',
      explanation: 'Without a meta description, search engines auto-generate snippets that may poorly summarize your value proposition.',
      recommendation: 'Write a compelling 120–160 character meta description aligned with page search intent.',
      priority: 'High',
      evidence: 'No <meta name="description"> tag found.',
    });
  } else if (crawl.metaDescriptionLength < 110 || crawl.metaDescriptionLength > 165) {
    issues.push({
      id: 'issue-meta-desc-length',
      category: 'On-Page SEO',
      title: 'Meta description length outside optimal range',
      severity: 'Low',
      source: 'Measured',
      explanation: 'Meta descriptions that are too short under-utilize SERP space; overly long ones get truncated.',
      recommendation: 'Adjust the meta description to 120–160 characters with a clear benefit and call to action.',
      priority: 'Low',
      evidence: `${crawl.metaDescriptionLength} characters`,
    });
  }

  if (crawl.headings.h1.length === 0) {
    issues.push({
      id: 'issue-missing-h1',
      category: 'On-Page SEO',
      title: 'Missing H1 heading',
      severity: 'High',
      source: 'Measured',
      explanation: 'The H1 tag defines the primary topic of the page for both users and search engine crawlers.',
      recommendation: 'Add a single descriptive H1 heading summarizing the core page offering.',
      priority: 'High',
      evidence: '0 <h1> elements found.',
    });
  } else if (crawl.headings.h1.length > 1) {
    issues.push({
      id: 'issue-multiple-h1',
      category: 'On-Page SEO',
      title: 'Multiple H1 headings found',
      severity: 'Medium',
      source: 'Measured',
      explanation: 'Using multiple H1 tags can dilute topical hierarchy and make document outlining less clear.',
      recommendation: 'Reserve one H1 for the main headline and convert secondary titles to H2 headings.',
      priority: 'Medium',
      evidence: `${crawl.headings.h1.length} H1 tags detected.`,
    });
  }

  if (crawl.headings.skippedLevels) {
    issues.push({
      id: 'issue-heading-skip',
      category: 'Accessibility',
      title: 'Skipped heading hierarchy levels',
      severity: 'Low',
      source: 'Measured',
      explanation: 'Jumping directly from H1 to H3 or H2 to H4 weakens semantic structure for assistive technologies and AI extraction.',
      recommendation: 'Maintain sequential heading order (H1 → H2 → H3) throughout the page.',
      priority: 'Low',
      evidence: 'Detected at least one heading level jump.',
    });
  }

  if (crawl.images.missingAlt > 0) {
    issues.push({
      id: 'issue-missing-alt',
      category: 'Accessibility',
      title: `${crawl.images.missingAlt} image(s) missing ALT attributes`,
      severity: crawl.images.missingAlt >= 5 ? 'High' : 'Medium',
      source: 'Measured',
      explanation: 'ALT text helps search engines index visual content and enables screen readers to describe images.',
      recommendation: 'Add descriptive alt attributes to meaningful images and empty alt="" only to decorative graphics.',
      priority: crawl.images.missingAlt >= 5 ? 'High' : 'Medium',
      evidence: `${crawl.images.missingAlt} of ${crawl.images.total} images lack an alt attribute.`,
    });
  }

  if (!crawl.technical.hasCanonical) {
    issues.push({
      id: 'issue-missing-canonical',
      category: 'Technical SEO',
      title: 'Missing canonical URL tag',
      severity: 'High',
      source: 'Measured',
      explanation: 'Canonical tags prevent duplicate content dilution when pages are reachable via multiple URL variants.',
      recommendation: 'Add a self-referencing <link rel="canonical" href="..."> element pointing to the preferred URL.',
      priority: 'High',
      evidence: 'No canonical link tag found.',
    });
  }

  if (!crawl.technical.hasViewportMeta) {
    issues.push({
      id: 'issue-missing-viewport',
      category: 'Technical SEO',
      title: 'Missing responsive mobile viewport tag',
      severity: 'Critical',
      source: 'Measured',
      explanation: 'Mobile-first indexing requires pages to scale cleanly on smartphone viewports.',
      recommendation: 'Add <meta name="viewport" content="width=device-width, initial-scale=1.0"> in <head>.',
      priority: 'Immediate',
      evidence: crawl.viewportMeta ? `Found: ${crawl.viewportMeta}` : 'Not present.',
    });
  }

  if (!crawl.technical.robotsTxt.available) {
    issues.push({
      id: 'issue-missing-robots',
      category: 'Technical SEO',
      title: 'robots.txt not accessible',
      severity: 'Medium',
      source: 'Measured',
      explanation: 'A valid robots.txt helps guide search engine crawlers and declare XML sitemap locations.',
      recommendation: 'Publish a valid /robots.txt file at the site root referencing your XML sitemap.',
      priority: 'Medium',
      evidence: `Status: ${crawl.technical.robotsTxt.statusCode ?? 'Unavailable'}`,
    });
  } else if (crawl.technical.robotsTxt.allowsCrawling === false) {
    issues.push({
      id: 'issue-robots-disallow',
      category: 'Technical SEO',
      title: 'robots.txt blocks all crawlers',
      severity: 'Critical',
      source: 'Measured',
      explanation: 'Wildcard Disallow: / stops compliant search engines from crawling the site.',
      recommendation: 'Update robots.txt rules immediately to allow crawling of public pages.',
      priority: 'Immediate',
      evidence: 'Wildcard user-agent contains Disallow: /',
    });
  }

  if (!crawl.technical.sitemapXml.available) {
    issues.push({
      id: 'issue-missing-sitemap',
      category: 'Technical SEO',
      title: 'XML sitemap not detected',
      severity: 'Medium',
      source: 'Measured',
      explanation: 'XML sitemaps accelerate URL discovery and indexing, especially for newer or larger websites.',
      recommendation: 'Generate an XML sitemap, publish it at /sitemap.xml, and link it in robots.txt.',
      priority: 'Medium',
      evidence: `Checked ${crawl.technical.sitemapXml.checkedUrl}`,
    });
  }

  const broken = crawl.links.brokenChecks.filter((b) => !b.ok);
  if (broken.length > 0) {
    issues.push({
      id: 'issue-broken-links',
      category: 'Technical SEO',
      title: `${broken.length} broken link(s) detected in sample`,
      severity: 'High',
      source: 'Measured',
      explanation: 'Broken links degrade user experience and waste crawl budget.',
      recommendation: 'Update or remove broken destination URLs identified in the Website Audit tab.',
      priority: 'High',
      evidence: broken.map((b) => `${b.url} (${b.status ?? 'error'})`).join(', '),
    });
  }

  if (!crawl.technical.hasStructuredData) {
    issues.push({
      id: 'issue-missing-schema',
      category: 'AEO',
      title: 'No structured data (Schema.org) markup found',
      severity: 'Medium',
      source: 'Measured',
      explanation: 'JSON-LD schema markup clarifies entities, FAQs, products, and organizations for both search engines and AI answer engines.',
      recommendation: 'Implement Organization, WebSite, and page-specific schema (FAQPage, Article, Product, or Service) in JSON-LD.',
      priority: 'High',
      evidence: '0 JSON-LD/microdata types detected.',
    });
  }

  if (!crawl.content.hasFaqSection) {
    issues.push({
      id: 'issue-missing-faq',
      category: 'AEO',
      title: 'No FAQ section detected on page',
      severity: 'Medium',
      source: 'Measured',
      explanation: 'Concise question-and-answer blocks improve eligibility for featured snippets and AI-generated direct answers.',
      recommendation: 'Add a relevant FAQ section answering 4–6 buyer or user questions directly.',
      priority: 'Medium',
      evidence: 'No FAQ heading or FAQPage schema found.',
    });
  }

  if (crawl.content.wordCount < 300) {
    issues.push({
      id: 'issue-thin-content',
      category: 'Content',
      title: 'Low visible word count extracted',
      severity: crawl.content.wordCount < 100 ? 'High' : 'Medium',
      source: 'Measured',
      explanation: 'Pages with sparse HTML content provide fewer semantic signals for ranking and generative engine citation.',
      recommendation: 'Expand core copy with clear value propositions, supporting details, and semantic subheadings (or ensure SSR if JS-rendered).',
      priority: crawl.content.wordCount < 100 ? 'High' : 'Medium',
      evidence: `${crawl.content.wordCount} words extracted from initial HTML.`,
    });
  }

  if (!crawl.openGraph.title || !crawl.openGraph.image) {
    issues.push({
      id: 'issue-og-incomplete',
      category: 'On-Page SEO',
      title: 'Incomplete Open Graph social tags',
      severity: 'Low',
      source: 'Measured',
      explanation: 'Missing og:title, og:description, or og:image reduces link preview quality across LinkedIn, Slack, and social platforms.',
      recommendation: 'Add og:title, og:description, og:url, and og:image tags in the document <head>.',
      priority: 'Low',
      evidence: `og:title=${Boolean(crawl.openGraph.title)}, og:image=${Boolean(crawl.openGraph.image)}`,
    });
  }

  if (!crawl.content.authorSignals && !crawl.content.contactInfoFound) {
    issues.push({
      id: 'issue-trust-signals',
      category: 'GEO',
      title: 'Limited trust and entity attribution signals',
      severity: 'Medium',
      source: 'Measured',
      explanation: 'Generative engines favor pages displaying verifiable brand contact info, author expertise, and clear entity identity.',
      recommendation: 'Expose visible contact details, author attribution on articles, and consistent brand/entity bios.',
      priority: 'Medium',
      evidence: 'Neither author markup nor direct contact email/phone was found on this page.',
    });
  }

  if (crawl.responseTimeMs > 1800) {
    issues.push({
      id: 'issue-slow-response',
      category: 'Technical SEO',
      title: 'Slow initial HTML response time',
      severity: 'High',
      source: 'Measured',
      explanation: 'High time-to-first-byte delays page rendering, hurts Core Web Vitals, and lowers crawl efficiency.',
      recommendation: 'Enable server-side caching, CDN edge delivery, and optimize slow backend queries.',
      priority: 'High',
      evidence: `${crawl.responseTimeMs.toLocaleString()} ms fetch duration.`,
    });
  }

  if (!crawl.langAttr) {
    issues.push({
      id: 'issue-missing-lang',
      category: 'Accessibility',
      title: 'Missing HTML lang attribute',
      severity: 'Low',
      source: 'Measured',
      explanation: 'Declaring the document language helps search engines, browsers, and screen readers process content accurately.',
      recommendation: 'Add lang="en" (or the appropriate ISO code) to the root <html> tag.',
      priority: 'Low',
      evidence: 'No lang attribute on <html>.',
    });
  }

  const severityOrder = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  return issues.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}

export function buildTechnicalChecklist(crawl: CrawlData): ChecklistItem[] {
  const brokenCount = crawl.links.brokenChecks.filter((l) => !l.ok).length;
  const imgModernRatio =
    crawl.images.total > 0 ? Math.round((crawl.images.modernFormatCount / crawl.images.total) * 100) : null;

  return [
    {
      id: 'chk-https',
      title: 'HTTPS Security',
      category: 'Security',
      status: crawl.technical.isHttps ? 'Passed' : 'Failed',
      measuredValue: crawl.technical.isHttps ? 'HTTPS active' : 'Insecure HTTP',
      description: 'Verifies whether the website loads over encrypted HTTPS.',
      whyItMatters: 'HTTPS protects user privacy, builds trust, and serves as a Google ranking signal.',
      solution: 'Provision a TLS certificate and enforce permanent 301 redirects from HTTP to HTTPS.',
      manualReviewable: true,
    },
    {
      id: 'chk-sitemap',
      title: 'XML Sitemap Availability',
      category: 'Crawlability',
      status: crawl.technical.sitemapXml.available ? 'Passed' : 'Failed',
      measuredValue: crawl.technical.sitemapXml.available
        ? `Found (${crawl.technical.sitemapXml.urlCount ?? 0} URLs)`
        : 'Not detected',
      description: 'Checks robots.txt declarations and standard /sitemap.xml endpoints.',
      whyItMatters: 'Helps search engines discover and prioritize important URLs efficiently.',
      solution: 'Generate an XML sitemap, keep it updated automatically, and submit it in Search Console.',
      manualReviewable: true,
    },
    {
      id: 'chk-robots',
      title: 'robots.txt Availability',
      category: 'Crawlability',
      status: !crawl.technical.robotsTxt.available
        ? 'Needs Attention'
        : crawl.technical.robotsTxt.allowsCrawling === false
          ? 'Failed'
          : 'Passed',
      measuredValue: !crawl.technical.robotsTxt.available
        ? 'Not found'
        : crawl.technical.robotsTxt.allowsCrawling === false
          ? 'Blocks wildcard crawling'
          : 'Accessible & crawlable',
      description: 'Confirms /robots.txt exists and does not inadvertently block search crawlers.',
      whyItMatters: 'Prevents accidental de-indexing and guides crawler budget toward valuable pages.',
      solution: 'Host a valid /robots.txt at root allowing public pages and pointing to your sitemap.',
      manualReviewable: true,
    },
    {
      id: 'chk-canonical',
      title: 'Canonical Tag',
      category: 'Indexability',
      status: crawl.technical.hasCanonical ? 'Passed' : 'Failed',
      measuredValue: crawl.canonicalUrl ? crawl.canonicalUrl : 'Missing',
      description: 'Checks for a valid <link rel="canonical"> tag specifying the preferred URL.',
      whyItMatters: 'Consolidates ranking signals and avoids duplicate content dilution.',
      solution: 'Add self-referencing canonical tags on all indexable pages.',
      manualReviewable: true,
    },
    {
      id: 'chk-mobile',
      title: 'Mobile-Friendly Viewport Indicator',
      category: 'On-Page',
      status: crawl.technical.hasViewportMeta ? 'Passed' : 'Failed',
      measuredValue: crawl.viewportMeta ? crawl.viewportMeta : 'Missing viewport meta',
      description: 'Checks for width=device-width viewport configuration required for responsive rendering.',
      whyItMatters: 'Google uses mobile-first indexing; missing viewport scaling harms mobile usability.',
      solution: 'Include <meta name="viewport" content="width=device-width, initial-scale=1.0"> in <head>.',
      manualReviewable: true,
    },
    {
      id: 'chk-performance',
      title: 'Page Loading Response Time',
      category: 'Performance',
      status:
        crawl.responseTimeMs < 800
          ? 'Passed'
          : crawl.responseTimeMs < 1800
            ? 'Needs Attention'
            : 'Failed',
      measuredValue: `${crawl.responseTimeMs.toLocaleString()} ms HTML response`,
      description: 'Measures server fetch duration for the initial HTML document.',
      whyItMatters: 'Fast server responses improve user retention and Core Web Vitals (LCP/FCP).',
      solution: 'Use edge caching/CDN, enable compression (Brotli/Gzip), and reduce server processing time.',
      manualReviewable: true,
    },
    {
      id: 'chk-images',
      title: 'Image Optimization Signals',
      category: 'Performance',
      status:
        crawl.images.total === 0
          ? 'Not Tested'
          : crawl.images.missingAlt === 0 && (imgModernRatio ?? 0) >= 50
            ? 'Passed'
            : 'Needs Attention',
      measuredValue:
        crawl.images.total === 0
          ? 'No images on page'
          : `${crawl.images.modernFormatCount}/${crawl.images.total} WebP/AVIF, ${crawl.images.lazyLoadedCount} lazy-loaded, ${crawl.images.missingAlt} missing ALT`,
      description: 'Evaluates modern image formats, lazy loading, dimensions, and ALT attributes.',
      whyItMatters: 'Unoptimized images are a leading cause of slow LCP and cumulative layout shifts.',
      solution: 'Serve WebP/AVIF images, specify width/height attributes, lazy-load offscreen media, and add descriptive ALT text.',
      manualReviewable: true,
    },
    {
      id: 'chk-broken-links',
      title: 'Broken Link Detection (Sampled)',
      category: 'Crawlability',
      status:
        crawl.links.brokenChecks.length === 0
          ? 'Not Tested'
          : brokenCount === 0
            ? 'Passed'
            : 'Failed',
      measuredValue:
        crawl.links.brokenChecks.length === 0
          ? 'No links sampled'
          : `${brokenCount} broken of ${crawl.links.brokenChecks.length} tested`,
      description: 'Performs live HTTP checks on up to 6 sampled internal and external links.',
      whyItMatters: 'Dead links frustrate visitors and waste search crawler requests.',
      solution: 'Fix or remove 404/5xx URLs and run a full-site crawl periodically.',
      manualReviewable: true,
    },
    {
      id: 'chk-redirects',
      title: 'Redirect Chain Hygiene',
      category: 'Crawlability',
      status:
        crawl.redirectChain.length <= 1
          ? 'Passed'
          : crawl.redirectChain.length <= 2
            ? 'Needs Attention'
            : 'Failed',
      measuredValue:
        crawl.redirectChain.length === 0
          ? 'Direct 200 response (0 hops)'
          : `${crawl.redirectChain.length} redirect hop(s)`,
      description: 'Tracks how many redirects occurred before reaching the final URL.',
      whyItMatters: 'Long redirect chains slow load speed and dilute PageRank transfer.',
      solution: 'Point links directly to the final canonical destination URL.',
      manualReviewable: true,
    },
    {
      id: 'chk-schema',
      title: 'Structured Data / Schema Markup',
      category: 'Structured Data',
      status: crawl.technical.hasStructuredData ? 'Passed' : 'Needs Attention',
      measuredValue: crawl.technical.hasStructuredData
        ? crawl.technical.schemaTypes.join(', ')
        : 'None detected',
      description: 'Scans for JSON-LD and microdata Schema.org declarations.',
      whyItMatters: 'Enables rich search results and helps AI answer engines verify entities.',
      solution: 'Add relevant JSON-LD schema (Organization, WebSite, FAQPage, Product, Article).',
      manualReviewable: true,
    },
    {
      id: 'chk-indexability',
      title: 'Indexability Indicators',
      category: 'Indexability',
      status: crawl.technical.isNoIndex ? 'Failed' : 'Passed',
      measuredValue: crawl.robotsMeta ? crawl.robotsMeta : 'Indexable (no blocking tag)',
      description: 'Inspects robots meta directives for noindex or none restrictions.',
      whyItMatters: 'A stray noindex directive prevents the page from appearing in search results.',
      solution: 'Keep public landing pages free of noindex tags unless intentionally hidden.',
      manualReviewable: true,
    },
    {
      id: 'chk-cwv',
      title: 'Core Web Vitals (LCP, INP, CLS)',
      category: 'Performance',
      status: !crawl.pageSpeed.available
        ? 'Not Tested'
        : crawl.pageSpeed.performanceScore !== null && crawl.pageSpeed.performanceScore >= 75
          ? 'Passed'
          : crawl.pageSpeed.performanceScore !== null && crawl.pageSpeed.performanceScore >= 50
            ? 'Needs Attention'
            : 'Failed',
      measuredValue: crawl.pageSpeed.available
        ? `LCP: ${crawl.pageSpeed.lcp ?? 'N/A'} · INP: ${crawl.pageSpeed.inp ?? 'N/A'} · CLS: ${crawl.pageSpeed.cls ?? 'N/A'}`
        : 'Requires PAGESPEED_API_KEY',
      description: 'Pulls real Core Web Vitals and Lighthouse scores from Google PageSpeed Insights API when configured.',
      whyItMatters: 'Core Web Vitals directly measure loading, interactivity, and visual stability.',
      solution: crawl.pageSpeed.available
        ? 'Optimize largest hero media (LCP), reduce long JavaScript tasks (INP), and reserve layout dimensions (CLS).'
        : 'Configure PAGESPEED_API_KEY on the server or test manually at PageSpeed Insights.',
      manualReviewable: true,
    },
    {
      id: 'chk-security-headers',
      title: 'HTTP Security Headers',
      category: 'Security',
      status:
        Object.values(crawl.securityHeaders).filter(Boolean).length >= 3
          ? 'Passed'
          : 'Needs Attention',
      measuredValue: `${Object.values(crawl.securityHeaders).filter(Boolean).length}/5 headers present`,
      description: 'Checks for HSTS, X-Content-Type-Options, X-Frame-Options, CSP, and Referrer-Policy.',
      whyItMatters: 'Strong HTTP headers harden security posture and browser trust.',
      solution: 'Enable missing security headers in your CDN or web server configuration.',
      manualReviewable: true,
    },
  ];
}
