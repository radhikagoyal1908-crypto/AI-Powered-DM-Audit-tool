import * as cheerio from 'cheerio';
import type {
  BrokenLinkCheck,
  CrawlData,
  LinkSample,
  PageSpeedData,
  RobotsTxtData,
  SitemapXmlData,
} from '../src/types/audit.ts';
import { normalizeAndValidateUrl, safeFetchText, sanitizeExternalHref } from './security.ts';

const STOP_WORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'all', 'also', 'and', 'any', 'are', 'because',
  'been', 'before', 'being', 'below', 'between', 'both', 'but', 'can', 'could', 'did', 'does',
  'doing', 'down', 'during', 'each', 'few', 'for', 'from', 'further', 'get', 'had', 'has', 'have',
  'having', 'her', 'here', 'hers', 'herself', 'him', 'himself', 'his', 'how', 'into', 'its',
  'itself', 'just', 'like', 'make', 'more', 'most', 'not', 'now', 'off', 'once', 'only', 'other',
  'our', 'ours', 'ourselves', 'out', 'over', 'own', 'same', 'she', 'should', 'some', 'such',
  'than', 'that', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'these',
  'they', 'this', 'those', 'through', 'time', 'too', 'under', 'until', 'very', 'was', 'were',
  'what', 'when', 'where', 'which', 'while', 'who', 'whom', 'why', 'will', 'with', 'would',
  'you', 'your', 'yours', 'yourself', 'yourselves', 'home', 'page', 'click', 'read', 'learn',
  'view', 'menu', 'skip', 'content', 'privacy', 'terms', 'rights', 'reserved', 'copyright',
  'cookies', 'sign', 'login', 'contact', 'follow', 'news', 'blog', 'free', 'new', 'best', 'one',
  'two', 'use', 'using', 'used', 'work', 'help', 'need', 'want', 'way', 'well', 'back', 'even',
]);

function countSyllables(word: string): number {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!cleaned) return 0;
  if (cleaned.length <= 3) return 1;
  const trimmed = cleaned.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return matches ? Math.max(1, matches.length) : 1;
}

function computeReadability(text: string): {
  score: number | null;
  label: string;
  sentenceCount: number;
} {
  const words = text
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9'-]/g, ''))
    .filter((w) => w.length > 0 && /[a-zA-Z]/.test(w));

  const sentences = text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.split(/\s+/).length >= 3);

  if (words.length < 30 || sentences.length === 0) {
    return {
      score: null,
      label: 'Data unavailable (insufficient prose)',
      sentenceCount: sentences.length,
    };
  }

  let syllables = 0;
  for (const w of words) {
    syllables += countSyllables(w);
  }

  // Standard Flesch Reading Ease formula
  const raw = 206.835 - 1.015 * (words.length / sentences.length) - 84.6 * (syllables / words.length);
  const score = Math.round(Math.max(0, Math.min(100, raw)));

  let label = 'Standard';
  if (score >= 80) label = 'Very easy to read';
  else if (score >= 70) label = 'Easy to read';
  else if (score >= 60) label = 'Plain English';
  else if (score >= 50) label = 'Fairly difficult';
  else if (score >= 30) label = 'Difficult (academic)';
  else label = 'Very difficult';

  return { score, label, sentenceCount: sentences.length };
}

function extractTopTerms(text: string, limit = 12): { term: string; count: number }[] {
  const counts = new Map<string, number>();
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/);

  for (const raw of tokens) {
    const token = raw.replace(/^-+|-+$/g, '');
    if (token.length < 4 || /^\d+$/.test(token) || STOP_WORDS.has(token)) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([term, count]) => ({ term, count }));
}

function extractSchemaTypes($: cheerio.CheerioAPI): string[] {
  const types = new Set<string>();

  const collect = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) collect(item);
      return;
    }
    const obj = node as Record<string, unknown>;
    if (typeof obj['@type'] === 'string') {
      types.add(obj['@type']);
    } else if (Array.isArray(obj['@type'])) {
      for (const t of obj['@type']) {
        if (typeof t === 'string') types.add(t);
      }
    }
    if (Array.isArray(obj['@graph'])) {
      collect(obj['@graph']);
    }
  };

  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).html()?.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      collect(parsed);
    } catch {
      // Ignore malformed JSON-LD block
    }
  });

  // Also detect microdata itemtype
  $('[itemtype]').each((_, el) => {
    const attr = $(el).attr('itemtype');
    if (attr && attr.includes('schema.org/')) {
      const part = attr.split('schema.org/')[1]?.split('/')[0];
      if (part) types.add(part);
    }
  });

  return Array.from(types).slice(0, 15);
}

async function fetchRobotsTxt(origin: string): Promise<RobotsTxtData> {
  try {
    const robotsUrl = new URL('/robots.txt', origin);
    const result = await safeFetchText(robotsUrl, {
      timeoutMs: 6000,
      maxBytes: 100_000,
      accept: 'text/plain,*/*;q=0.8',
    });

    const ok = result.response.status >= 200 && result.response.status < 300;
    const text = result.bodyText.trim();
    const looksLikeHtml = /<!doctype html|<html/i.test(text.slice(0, 200));

    if (!ok || !text || looksLikeHtml) {
      return {
        available: false,
        statusCode: result.response.status,
        allowsCrawling: null,
        sitemapDirectiveFound: false,
        sitemapUrls: [],
        snippet: null,
      };
    }

    const lines = text.split(/\r?\n/);
    const sitemapUrls: string[] = [];
    let inWildcardAgent = false;
    let blocksAll = false;

    for (const rawLine of lines) {
      const line = rawLine.split('#')[0].trim();
      if (!line) continue;
      const lower = line.toLowerCase();
      if (lower.startsWith('sitemap:')) {
        const val = line.slice(8).trim();
        const safe = sanitizeExternalHref(val);
        if (safe) sitemapUrls.push(safe);
      } else if (lower.startsWith('user-agent:')) {
        const agent = line.slice(11).trim();
        inWildcardAgent = agent === '*';
      } else if (inWildcardAgent && lower.startsWith('disallow:')) {
        const path = line.slice(9).trim();
        if (path === '/') blocksAll = true;
      } else if (inWildcardAgent && lower.startsWith('allow:')) {
        const path = line.slice(6).trim();
        if (path === '/') blocksAll = false;
      }
    }

    return {
      available: true,
      statusCode: result.response.status,
      allowsCrawling: !blocksAll,
      sitemapDirectiveFound: sitemapUrls.length > 0,
      sitemapUrls: sitemapUrls.slice(0, 5),
      snippet: text.slice(0, 800),
    };
  } catch {
    return {
      available: false,
      statusCode: null,
      allowsCrawling: null,
      sitemapDirectiveFound: false,
      sitemapUrls: [],
      snippet: null,
    };
  }
}

async function fetchSitemapXml(origin: string, robotsSitemaps: string[]): Promise<SitemapXmlData> {
  const candidates = Array.from(
    new Set([...robotsSitemaps, `${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`])
  ).slice(0, 3);

  for (const candidate of candidates) {
    try {
      const url = normalizeAndValidateUrl(candidate);
      const result = await safeFetchText(url, {
        timeoutMs: 6000,
        maxBytes: 500_000,
        accept: 'application/xml,text/xml,*/*;q=0.8',
      });

      if (result.response.status >= 200 && result.response.status < 300) {
        const body = result.bodyText;
        if (/<urlset|<sitemapindex/i.test(body)) {
          const matches = body.match(/<loc>\s*[^<]+\s*<\/loc>/gi);
          return {
            available: true,
            statusCode: result.response.status,
            urlCount: matches ? matches.length : 0,
            checkedUrl: url.toString(),
          };
        }
      }
    } catch {
      // Try next candidate
    }
  }

  return {
    available: false,
    statusCode: null,
    urlCount: null,
    checkedUrl: `${origin}/sitemap.xml`,
  };
}

async function checkSampleLinks(
  internalSamples: LinkSample[],
  externalSamples: LinkSample[]
): Promise<BrokenLinkCheck[]> {
  const targets: { url: string; isInternal: boolean }[] = [];
  const seen = new Set<string>();

  for (const item of internalSamples) {
    if (targets.length >= 4) break;
    if (!seen.has(item.href)) {
      seen.add(item.href);
      targets.push({ url: item.href, isInternal: true });
    }
  }

  for (const item of externalSamples) {
    if (targets.length >= 6) break;
    if (!seen.has(item.href)) {
      seen.add(item.href);
      targets.push({ url: item.href, isInternal: false });
    }
  }

  const checks = await Promise.all(
    targets.map(async (target): Promise<BrokenLinkCheck> => {
      try {
        const parsed = normalizeAndValidateUrl(target.url);
        let res = await safeFetchText(parsed, { method: 'HEAD', timeoutMs: 4000, maxRedirects: 3 });
        if (res.response.status === 405 || res.response.status === 403) {
          res = await safeFetchText(parsed, {
            method: 'GET',
            timeoutMs: 4500,
            maxRedirects: 3,
            maxBytes: 16_000,
          });
        }
        const status = res.response.status;
        // Consider 404, 410, 5xx as broken; 403/429 can be bot blocks
        const ok = status < 400 || status === 403 || status === 429;
        return {
          url: target.url,
          status,
          ok,
          isInternal: target.isInternal,
        };
      } catch (err) {
        return {
          url: target.url,
          status: null,
          ok: false,
          isInternal: target.isInternal,
          error: err instanceof Error ? err.message : 'Unable to reach URL',
        };
      }
    })
  );

  return checks;
}

async function fetchPageSpeedInsights(targetUrl: string): Promise<PageSpeedData> {
  const apiKey = process.env.PAGESPEED_API_KEY?.trim();
  if (!apiKey) {
    return {
      available: false,
      providerMessage:
        'Google PageSpeed Insights API key is not configured on the server. Core Web Vitals (LCP, INP, CLS) require PAGESPEED_API_KEY.',
      performanceScore: null,
      seoScore: null,
      accessibilityScore: null,
      bestPracticesScore: null,
      lcp: null,
      inp: null,
      cls: null,
      fcp: null,
      tbt: null,
      speedIndex: null,
    };
  }

  try {
    const endpoint = new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed');
    endpoint.searchParams.set('url', targetUrl);
    endpoint.searchParams.set('strategy', 'mobile');
    endpoint.searchParams.append('category', 'performance');
    endpoint.searchParams.append('category', 'seo');
    endpoint.searchParams.append('category', 'accessibility');
    endpoint.searchParams.append('category', 'best-practices');
    endpoint.searchParams.set('key', apiKey);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    const res = await fetch(endpoint.toString(), { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        available: false,
        providerMessage: `PageSpeed Insights returned status ${res.status}. Verify API quota or URL accessibility.`,
        performanceScore: null,
        seoScore: null,
        accessibilityScore: null,
        bestPracticesScore: null,
        lcp: null,
        inp: null,
        cls: null,
        fcp: null,
        tbt: null,
        speedIndex: null,
      };
    }

    const data = (await res.json()) as {
      lighthouseResult?: {
        categories?: Record<string, { score?: number }>;
        audits?: Record<string, { displayValue?: string }>;
      };
      loadingExperience?: {
        metrics?: Record<string, { percentile?: number }>;
      };
    };

    const categories = data.lighthouseResult?.categories ?? {};
    const audits = data.lighthouseResult?.audits ?? {};
    const fieldInp = data.loadingExperience?.metrics?.INTERACTION_TO_NEXT_PAINT?.percentile;

    const toScore = (val?: number) => (typeof val === 'number' ? Math.round(val * 100) : null);

    return {
      available: true,
      providerMessage: 'Live mobile Lighthouse & Core Web Vitals data retrieved from Google PageSpeed Insights.',
      performanceScore: toScore(categories.performance?.score),
      seoScore: toScore(categories.seo?.score),
      accessibilityScore: toScore(categories.accessibility?.score),
      bestPracticesScore: toScore(categories['best-practices']?.score),
      lcp: audits['largest-contentful-paint']?.displayValue ?? null,
      inp: typeof fieldInp === 'number' ? `${fieldInp} ms` : null,
      cls: audits['cumulative-layout-shift']?.displayValue ?? null,
      fcp: audits['first-contentful-paint']?.displayValue ?? null,
      tbt: audits['total-blocking-time']?.displayValue ?? null,
      speedIndex: audits['speed-index']?.displayValue ?? null,
    };
  } catch (err) {
    return {
      available: false,
      providerMessage:
        err instanceof Error && err.name === 'AbortError'
          ? 'PageSpeed Insights request timed out.'
          : 'Unable to retrieve PageSpeed Insights metrics at this time.',
      performanceScore: null,
      seoScore: null,
      accessibilityScore: null,
      bestPracticesScore: null,
      lcp: null,
      inp: null,
      cls: null,
      fcp: null,
      tbt: null,
      speedIndex: null,
    };
  }
}

export async function crawlWebsite(rawUrl: string): Promise<CrawlData> {
  const initialUrl = normalizeAndValidateUrl(rawUrl);
  const fetchWarnings: string[] = [];

  const mainResult = await safeFetchText(initialUrl, {
    timeoutMs: 14000,
    maxRedirects: 5,
    maxBytes: 2_000_000,
  });

  const statusCode = mainResult.response.status;
  if (statusCode === 403 || statusCode === 429) {
    throw new Error(
      `The website (${initialUrl.hostname}) blocked automated requests (HTTP ${statusCode}). Try a publicly crawlable page.`
    );
  }
  if (statusCode >= 400) {
    throw new Error(`The website returned HTTP ${statusCode}. Verify the URL is live and publicly accessible.`);
  }

  const contentType = mainResult.response.headers.get('content-type') ?? 'unknown';
  if (!contentType.toLowerCase().includes('html') && !mainResult.bodyText.toLowerCase().includes('<html')) {
    throw new Error('The URL did not return an HTML webpage. Please enter a website homepage or article URL.');
  }

  const finalParsed = new URL(mainResult.finalUrl);
  const origin = finalParsed.origin;
  const hostname = finalParsed.hostname.toLowerCase();
  const baseHost = hostname.replace(/^www\./, '');

  const $ = cheerio.load(mainResult.bodyText);

  // Extract metadata before stripping non-content elements
  const title = $('title').first().text().replace(/\s+/g, ' ').trim() || null;
  const metaDescription =
    $('meta[name="description" i]').first().attr('content')?.replace(/\s+/g, ' ').trim() || null;
  const canonicalRaw = $('link[rel="canonical" i]').first().attr('href')?.trim() || null;
  let canonicalUrl: string | null = null;
  if (canonicalRaw) {
    try {
      canonicalUrl = sanitizeExternalHref(new URL(canonicalRaw, finalParsed).toString());
    } catch {
      canonicalUrl = null;
    }
  }

  const robotsMeta = $('meta[name="robots" i]').first().attr('content')?.trim() || null;
  const viewportMeta = $('meta[name="viewport" i]').first().attr('content')?.trim() || null;
  const langAttr = $('html').attr('lang')?.trim() || null;
  const charset =
    $('meta[charset]').attr('charset')?.trim() ||
    $('meta[http-equiv="content-type" i]').attr('content')?.match(/charset=([^\s;]+)/i)?.[1] ||
    null;

  const hasFavicon =
    $('link[rel="icon" i], link[rel="shortcut icon" i], link[rel="apple-touch-icon" i]').length > 0;

  const openGraph = {
    title: $('meta[property="og:title" i]').attr('content')?.trim() || null,
    description: $('meta[property="og:description" i]').attr('content')?.trim() || null,
    image: $('meta[property="og:image" i]').attr('content')?.trim() || null,
    type: $('meta[property="og:type" i]').attr('content')?.trim() || null,
    url: $('meta[property="og:url" i]').attr('content')?.trim() || null,
  };

  const twitterCard = {
    card: $('meta[name="twitter:card" i]').attr('content')?.trim() || null,
    title: $('meta[name="twitter:title" i]').attr('content')?.trim() || null,
    description: $('meta[name="twitter:description" i]').attr('content')?.trim() || null,
    image: $('meta[name="twitter:image" i]').attr('content')?.trim() || null,
  };

  const schemaTypes = extractSchemaTypes($);

  // Headings
  const h1: string[] = [];
  const h2: string[] = [];
  const h3: string[] = [];
  let h4Count = 0;
  let lastLevel = 0;
  let skippedLevels = false;

  $('h1, h2, h3, h4, h5, h6').each((_, el) => {
    const tag = el.tagName.toLowerCase();
    const level = Number(tag[1]);
    const text = $(el).text().replace(/\s+/g, ' ').trim();
    if (!text) return;
    if (lastLevel > 0 && level > lastLevel + 1) {
      skippedLevels = true;
    }
    lastLevel = level;
    if (tag === 'h1') h1.push(text.slice(0, 180));
    else if (tag === 'h2') h2.push(text.slice(0, 180));
    else if (tag === 'h3') h3.push(text.slice(0, 180));
    else if (tag === 'h4') h4Count++;
  });

  // Images
  let totalImages = 0;
  let missingAlt = 0;
  let emptyAlt = 0;
  let withDimensions = 0;
  let modernFormatCount = 0;
  let lazyLoadedCount = 0;
  const samplesMissingAlt: string[] = [];

  $('img').each((_, el) => {
    totalImages++;
    const $img = $(el);
    const altAttr = $img.attr('alt');
    const src = $img.attr('src') || $img.attr('data-src') || '';
    if (altAttr === undefined) {
      missingAlt++;
      if (samplesMissingAlt.length < 6 && src) {
        samplesMissingAlt.push(src.slice(0, 140));
      }
    } else if (altAttr.trim() === '') {
      emptyAlt++;
    }
    if ($img.attr('width') && $img.attr('height')) {
      withDimensions++;
    }
    if (/\.(webp|avif)(\?|$)/i.test(src)) {
      modernFormatCount++;
    }
    if (($img.attr('loading') || '').toLowerCase() === 'lazy') {
      lazyLoadedCount++;
    }
  });

  // Links & social links
  let totalLinks = 0;
  let internalLinks = 0;
  let externalLinks = 0;
  let nofollowLinks = 0;
  let emptyHref = 0;
  const sampleInternal: LinkSample[] = [];
  const sampleExternal: LinkSample[] = [];
  const socialLinksFound = new Set<string>();
  const SOCIAL_DOMAINS = [
    'linkedin.com',
    'twitter.com',
    'x.com',
    'facebook.com',
    'instagram.com',
    'youtube.com',
    'tiktok.com',
    'github.com',
  ];

  $('a').each((_, el) => {
    const $a = $(el);
    const rawHref = $a.attr('href')?.trim();
    const rel = ($a.attr('rel') || '').toLowerCase();
    const anchorText = $a.text().replace(/\s+/g, ' ').trim().slice(0, 80);

    if (!rawHref || rawHref === '#' || rawHref.toLowerCase().startsWith('javascript:')) {
      emptyHref++;
      return;
    }
    if (/^(mailto:|tel:|sms:)/i.test(rawHref)) {
      return;
    }

    let resolved: URL;
    try {
      resolved = new URL(rawHref, finalParsed);
    } catch {
      emptyHref++;
      return;
    }
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return;
    }

    totalLinks++;
    if (rel.includes('nofollow')) nofollowLinks++;

    const linkHost = resolved.hostname.toLowerCase().replace(/^www\./, '');
    const isInternal = linkHost === baseHost;
    const cleanHref = resolved.toString();

    if (isInternal) {
      internalLinks++;
      if (sampleInternal.length < 15 && !sampleInternal.some((s) => s.href === cleanHref)) {
        sampleInternal.push({ href: cleanHref, text: anchorText || resolved.pathname });
      }
    } else {
      externalLinks++;
      if (sampleExternal.length < 15 && !sampleExternal.some((s) => s.href === cleanHref)) {
        sampleExternal.push({ href: cleanHref, text: anchorText || resolved.hostname });
      }
      for (const sd of SOCIAL_DOMAINS) {
        if (linkHost === sd || linkHost.endsWith(`.${sd}`)) {
          socialLinksFound.add(sd);
        }
      }
    }
  });

  // Author, date, FAQ, contact signals from original DOM before stripping scripts/footer
  const rawBodyText = $('body').text().replace(/\s+/g, ' ').trim();
  const hasFaqSection =
    schemaTypes.some((t) => t.toLowerCase().includes('faq')) ||
    [...h2, ...h3].some((h) => /\b(faq|frequently asked questions|common questions)\b/i.test(h)) ||
    $('details summary').length >= 2;

  const questionHeadings = [...h1, ...h2, ...h3].filter(
    (h) => h.includes('?') || /^(how|what|why|when|where|who|which|can|does|is|are)\b/i.test(h.trim())
  );

  const authorSignals =
    Boolean($('meta[name="author" i]').attr('content')) ||
    $('[rel="author"], .author, [itemprop="author"]').length > 0 ||
    schemaTypes.some((t) => ['Person', 'Author'].includes(t));

  const publishedDateFound =
    $('meta[property="article:published_time" i]').attr('content')?.trim() ||
    $('time[datetime]').first().attr('datetime')?.trim() ||
    null;

  const copyrightMatch = rawBodyText.match(/(?:©|copyright)\s*(?:\d{4}\s*[-–]\s*)?(20\d{2})/i);
  const copyrightYearFound = copyrightMatch ? copyrightMatch[1] : null;

  const contactInfoFound =
    $('a[href^="mailto:"], a[href^="tel:"]').length > 0 ||
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(rawBodyText);

  const listCount = $('main ul, main ol, article ul, article ol, body ul, body ol').length;
  const tableCount = $('table').length;

  // Clean body copy for word count & readability
  const $contentClone = cheerio.load(mainResult.bodyText);
  $contentClone('script, style, noscript, svg, template, iframe, nav, footer').remove();
  const paragraphCount = $contentClone('p').filter((_, el) => $contentClone(el).text().trim().length > 25).length;
  const cleanText = $contentClone('body').text().replace(/\s+/g, ' ').trim();
  const words = cleanText.split(/\s+/).filter((w) => w.length > 0 && /[a-zA-Z0-9]/.test(w));
  const wordCount = words.length;
  const readingTimeMinutes = Math.max(1, Math.round(wordCount / 225));
  const readability = computeReadability(cleanText);
  const topTerms = extractTopTerms(cleanText, 12);

  if (wordCount < 100) {
    fetchWarnings.push(
      'Limited visible text extracted from the HTML. This site may rely heavily on client-side JavaScript rendering.'
    );
  }

  // URL structure analysis
  const pathname = finalParsed.pathname;
  const urlSlugIssues: string[] = [];
  if (pathname !== pathname.toLowerCase()) urlSlugIssues.push('Contains uppercase characters');
  if (pathname.includes('_')) urlSlugIssues.push('Uses underscores instead of hyphens');
  if (pathname.length > 90) urlSlugIssues.push('Path exceeds 90 characters');
  if (finalParsed.search && finalParsed.search.length > 1) urlSlugIssues.push('Contains query parameters');
  const urlDepth = pathname.split('/').filter(Boolean).length;

  // Security headers
  const headers = mainResult.response.headers;
  const securityHeaders = {
    hsts: Boolean(headers.get('strict-transport-security')),
    xContentTypeOptions: Boolean(headers.get('x-content-type-options')),
    xFrameOptions: Boolean(headers.get('x-frame-options')),
    csp: Boolean(headers.get('content-security-policy')),
    referrerPolicy: Boolean(headers.get('referrer-policy')),
  };

  // Run robots.txt, broken link checks, and PageSpeed Insights in parallel
  const [robotsTxt, brokenChecks, pageSpeed] = await Promise.all([
    fetchRobotsTxt(origin),
    checkSampleLinks(sampleInternal, sampleExternal),
    fetchPageSpeedInsights(mainResult.finalUrl),
  ]);

  const sitemapXml = await fetchSitemapXml(origin, robotsTxt.sitemapUrls);

  const robotsLower = (robotsMeta || '').toLowerCase();
  const isNoIndex = robotsLower.includes('noindex') || robotsLower.includes('none');
  const isNoFollow = robotsLower.includes('nofollow') || robotsLower.includes('none');

  if (mainResult.byteLength >= 2_000_000) {
    fetchWarnings.push('HTML response exceeded 2 MB and was truncated during analysis.');
  }

  return {
    url: initialUrl.toString(),
    finalUrl: mainResult.finalUrl,
    protocol: finalParsed.protocol,
    hostname: finalParsed.hostname,
    pathname,
    fetchedAt: new Date().toISOString(),
    statusCode,
    responseTimeMs: mainResult.responseTimeMs,
    contentLengthBytes: mainResult.byteLength,
    contentType,
    redirectChain: mainResult.redirectChain,
    title,
    titleLength: title ? title.length : 0,
    metaDescription,
    metaDescriptionLength: metaDescription ? metaDescription.length : 0,
    canonicalUrl,
    robotsMeta,
    viewportMeta,
    langAttr,
    charset,
    openGraph,
    twitterCard,
    headings: {
      h1,
      h2: h2.slice(0, 20),
      h3: h3.slice(0, 20),
      h4Count,
      skippedLevels,
    },
    images: {
      total: totalImages,
      missingAlt,
      emptyAlt,
      withDimensions,
      modernFormatCount,
      lazyLoadedCount,
      samplesMissingAlt,
    },
    links: {
      total: totalLinks,
      internal: internalLinks,
      external: externalLinks,
      nofollow: nofollowLinks,
      emptyHref,
      sampleInternal,
      sampleExternal,
      brokenChecks,
    },
    content: {
      wordCount,
      paragraphCount,
      sentenceCount: readability.sentenceCount,
      textSample: cleanText.slice(0, 4000),
      readingTimeMinutes,
      readabilityScore: readability.score,
      readabilityLabel: readability.label,
      questionHeadings: questionHeadings.slice(0, 12),
      hasFaqSection,
      listCount,
      tableCount,
      authorSignals,
      publishedDateFound,
      copyrightYearFound,
      contactInfoFound,
      socialLinksFound: Array.from(socialLinksFound),
      topTerms,
    },
    technical: {
      isHttps: finalParsed.protocol === 'https:',
      hasViewportMeta: Boolean(viewportMeta && viewportMeta.toLowerCase().includes('width=device-width')),
      hasCanonical: Boolean(canonicalUrl),
      hasFavicon,
      hasStructuredData: schemaTypes.length > 0,
      schemaTypes,
      isNoIndex,
      isNoFollow,
      urlSlugIssues,
      urlDepth,
      hasQueryParams: Boolean(finalParsed.search && finalParsed.search.length > 1),
      h1Count: h1.length,
      robotsTxt,
      sitemapXml,
    },
    pageSpeed,
    securityHeaders,
    fetchWarnings,
  };
}
