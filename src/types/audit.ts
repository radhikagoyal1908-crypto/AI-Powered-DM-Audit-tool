export type NavSection =
  | 'dashboard'
  | 'website-audit'
  | 'seo-analysis'
  | 'keyword-research'
  | 'content-analysis'
  | 'technical-seo'
  | 'ai-search'
  | 'reports'
  | 'settings';

export type ScoreLabel = 'Good' | 'Needs Improvement' | 'Critical';
export type SeverityLevel = 'Critical' | 'High' | 'Medium' | 'Low';
export type ChecklistStatus = 'Passed' | 'Failed' | 'Needs Attention' | 'Not Tested';

export type KeywordCategory =
  | 'Primary'
  | 'Secondary'
  | 'Long-tail'
  | 'Commercial'
  | 'Informational'
  | 'Local SEO'
  | 'Question-based';

export type SearchIntent = 'Informational' | 'Commercial' | 'Transactional' | 'Navigational';

export interface LinkSample {
  href: string;
  text: string;
}

export interface BrokenLinkCheck {
  url: string;
  status: number | null;
  ok: boolean;
  isInternal: boolean;
  error?: string;
}

export interface RobotsTxtData {
  available: boolean;
  statusCode: number | null;
  allowsCrawling: boolean | null;
  sitemapDirectiveFound: boolean;
  sitemapUrls: string[];
  snippet: string | null;
}

export interface SitemapXmlData {
  available: boolean;
  statusCode: number | null;
  urlCount: number | null;
  checkedUrl: string;
}

export interface PageSpeedData {
  available: boolean;
  providerMessage: string;
  performanceScore: number | null;
  seoScore: number | null;
  accessibilityScore: number | null;
  bestPracticesScore: number | null;
  lcp: string | null;
  inp: string | null;
  cls: string | null;
  fcp: string | null;
  tbt: string | null;
  speedIndex: string | null;
}

export interface SecurityHeaders {
  hsts: boolean;
  xContentTypeOptions: boolean;
  xFrameOptions: boolean;
  csp: boolean;
  referrerPolicy: boolean;
}

export interface CrawlData {
  url: string;
  finalUrl: string;
  protocol: string;
  hostname: string;
  pathname: string;
  fetchedAt: string;
  statusCode: number;
  responseTimeMs: number;
  contentLengthBytes: number;
  contentType: string;
  redirectChain: string[];
  title: string | null;
  titleLength: number;
  metaDescription: string | null;
  metaDescriptionLength: number;
  canonicalUrl: string | null;
  robotsMeta: string | null;
  viewportMeta: string | null;
  langAttr: string | null;
  charset: string | null;
  openGraph: {
    title: string | null;
    description: string | null;
    image: string | null;
    type: string | null;
    url: string | null;
  };
  twitterCard: {
    card: string | null;
    title: string | null;
    description: string | null;
    image: string | null;
  };
  headings: {
    h1: string[];
    h2: string[];
    h3: string[];
    h4Count: number;
    skippedLevels: boolean;
  };
  images: {
    total: number;
    missingAlt: number;
    emptyAlt: number;
    withDimensions: number;
    modernFormatCount: number;
    lazyLoadedCount: number;
    samplesMissingAlt: string[];
  };
  links: {
    total: number;
    internal: number;
    external: number;
    nofollow: number;
    emptyHref: number;
    sampleInternal: LinkSample[];
    sampleExternal: LinkSample[];
    brokenChecks: BrokenLinkCheck[];
  };
  content: {
    wordCount: number;
    paragraphCount: number;
    sentenceCount: number;
    textSample: string;
    readingTimeMinutes: number;
    readabilityScore: number | null;
    readabilityLabel: string;
    questionHeadings: string[];
    hasFaqSection: boolean;
    listCount: number;
    tableCount: number;
    authorSignals: boolean;
    publishedDateFound: string | null;
    copyrightYearFound: string | null;
    contactInfoFound: boolean;
    socialLinksFound: string[];
    topTerms: { term: string; count: number }[];
  };
  technical: {
    isHttps: boolean;
    hasViewportMeta: boolean;
    hasCanonical: boolean;
    hasFavicon: boolean;
    hasStructuredData: boolean;
    schemaTypes: string[];
    isNoIndex: boolean;
    isNoFollow: boolean;
    urlSlugIssues: string[];
    urlDepth: number;
    hasQueryParams: boolean;
    h1Count: number;
    robotsTxt: RobotsTxtData;
    sitemapXml: SitemapXmlData;
  };
  pageSpeed: PageSpeedData;
  securityHeaders: SecurityHeaders;
  fetchWarnings: string[];
}

export interface ScoreCriterion {
  id: string;
  label: string;
  points: number;
  maxPoints: number;
  status: 'Passed' | 'Partial' | 'Failed' | 'Unavailable';
  detail: string;
}

export interface PillarScore {
  score: number;
  label: ScoreLabel;
  weight: number;
  earnedPoints: number;
  maxPoints: number;
  criteria: ScoreCriterion[];
}

export interface TransparentScoreBreakdown {
  overall: {
    score: number;
    label: ScoreLabel;
    formulaSummary: string;
  };
  seo: PillarScore;
  content: PillarScore;
  technical: PillarScore;
  aiSearch: PillarScore;
}

export interface AuditIssue {
  id: string;
  category: 'On-Page SEO' | 'Content' | 'Technical SEO' | 'AEO' | 'GEO' | 'Accessibility';
  title: string;
  severity: SeverityLevel;
  source: 'Measured' | 'AI-Assisted';
  explanation: string;
  recommendation: string;
  priority: 'Immediate' | 'High' | 'Medium' | 'Low';
  evidence: string;
}

export interface ChecklistItem {
  id: string;
  title: string;
  category: 'Security' | 'Crawlability' | 'Indexability' | 'Performance' | 'On-Page' | 'Structured Data';
  status: ChecklistStatus;
  measuredValue: string;
  description: string;
  whyItMatters: string;
  solution: string;
  manualReviewable: boolean;
}

export interface KeywordSuggestion {
  id: string;
  keyword: string;
  category: KeywordCategory;
  searchIntent: SearchIntent;
  tailType: 'Short-tail' | 'Long-tail';
  suggestedContentType: string;
  competitionEstimate: 'Low' | 'Medium' | 'High';
  priority: 'High' | 'Medium' | 'Low';
  rationale: string;
}

export interface BlogTopicSuggestion {
  title: string;
  targetKeyword: string;
  angle: string;
  format: string;
}

export interface FaqSuggestion {
  question: string;
  answer: string;
}

export interface SearchOptimizationRecommendation {
  title: string;
  description: string;
  impact: 'High' | 'Medium' | 'Low';
  action: string;
}

export interface RecommendationItem {
  id: string;
  problem: string;
  whyItMatters: string;
  suggestedAction: string;
  expectedBenefit: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  difficulty: 'Easy' | 'Moderate' | 'Complex';
  category: string;
}

export interface AiAnalysis {
  businessSummary: {
    category: string;
    valueProposition: string;
    targetAudience: string;
    detectedTone: string;
    primaryTopics: string[];
  };
  offPageAssessment: {
    summary: string;
    providerRequiredNote: string;
    actionableSteps: string[];
  };
  keywords: KeywordSuggestion[];
  contentAudit: {
    relevanceSummary: string;
    readabilityFeedback: string;
    keywordOptimizationFeedback: string;
    depthAssessment: string;
    intentAlignment: string;
    duplicationNote: string;
    suggestedBlogTopics: BlogTopicSuggestion[];
    contentGaps: string[];
    suggestedFaqs: FaqSuggestion[];
    metaTitleRecommendations: string[];
    metaDescriptionRecommendations: string[];
    suggestedH1s: string[];
    contentImprovements: string[];
    internalLinkingIdeas: string[];
  };
  aeo: {
    readinessSummary: string;
    faqEvaluation: string;
    questionHeadingsEvaluation: string;
    directAnswerEvaluation: string;
    snippetOpportunities: string[];
    structuredDataRecommendations: string[];
    conversationalOptimization: string[];
    recommendations: SearchOptimizationRecommendation[];
  };
  geo: {
    readinessSummary: string;
    clarityEvaluation: string;
    topicalAuthorityEvaluation: string;
    entityConsistencyEvaluation: string;
    citationSignalsEvaluation: string;
    authorTrustEvaluation: string;
    extractabilityEvaluation: string;
    recommendations: SearchOptimizationRecommendation[];
  };
  recommendations: {
    quickWins: RecommendationItem[];
    mediumTerm: RecommendationItem[];
    longTerm: RecommendationItem[];
  };
  generatedAt: string;
  disclaimer: string;
}

export interface ContentOutline {
  targetKeyword: string;
  seoTitle: string;
  metaDescription: string;
  suggestedSlug: string;
  targetWordCount: string;
  searchIntent: string;
  audience: string;
  sections: {
    heading: string;
    level: 'H2' | 'H3';
    keyPoints: string[];
    targetAnswerTip: string;
  }[];
  faqs: FaqSuggestion[];
  internalLinkSuggestions: string[];
}

export interface AuditResult {
  id: string;
  crawl: CrawlData;
  scores: TransparentScoreBreakdown;
  issues: AuditIssue[];
  checklist: ChecklistItem[];
  ai: AiAnalysis | null;
  aiError?: string;
}

export interface ServerIntegrationStatus {
  geminiConfigured: boolean;
  pageSpeedConfigured: boolean;
  backlinkApiConfigured: boolean;
  keywordApiConfigured: boolean;
}

export interface UserProfilePrefs {
  name: string;
  role: string;
  agencyName: string;
  email: string;
  notificationsEnabled: boolean;
  autoRunAi: boolean;
}
