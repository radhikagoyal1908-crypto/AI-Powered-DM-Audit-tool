import { GoogleGenAI } from '@google/genai';
import type {
  AiAnalysis,
  AuditIssue,
  ContentOutline,
  CrawlData,
  KeywordSuggestion,
  RecommendationItem,
} from '../src/types/audit.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function runJsonInteraction<T>(params: {
  systemInstruction: string;
  prompt: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium';
}): Promise<T> {
  const ai = getGeminiClient();
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: params.prompt,
        system_instruction: params.systemInstruction,
        generation_config: {
          thinking_level: params.thinkingLevel ?? 'low',
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: params.schema,
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        throw new Error('Gemini returned an empty response.');
      }
      return JSON.parse(raw) as T;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : '';
      if (/401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
        break;
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  }

  const errMsg = lastError instanceof Error ? lastError.message : 'Failed to connect to Gemini API.';
  throw new Error(errMsg);
}

function buildCrawlDigest(crawl: CrawlData, issues: AuditIssue[]): string {
  return JSON.stringify(
    {
      url: crawl.finalUrl,
      hostname: crawl.hostname,
      title: crawl.title,
      metaDescription: crawl.metaDescription,
      h1: crawl.headings.h1,
      h2: crawl.headings.h2.slice(0, 12),
      h3: crawl.headings.h3.slice(0, 12),
      wordCount: crawl.content.wordCount,
      readabilityScore: crawl.content.readabilityScore,
      hasFaqSection: crawl.content.hasFaqSection,
      questionHeadings: crawl.content.questionHeadings,
      topTerms: crawl.content.topTerms,
      schemaTypes: crawl.technical.schemaTypes,
      isHttps: crawl.technical.isHttps,
      hasCanonical: crawl.technical.hasCanonical,
      hasViewportMeta: crawl.technical.hasViewportMeta,
      robotsAvailable: crawl.technical.robotsTxt.available,
      sitemapAvailable: crawl.technical.sitemapXml.available,
      responseTimeMs: crawl.responseTimeMs,
      imagesTotal: crawl.images.total,
      imagesMissingAlt: crawl.images.missingAlt,
      internalLinks: crawl.links.internal,
      externalLinks: crawl.links.external,
      authorSignals: crawl.content.authorSignals,
      contactInfoFound: crawl.content.contactInfoFound,
      publishedDateFound: crawl.content.publishedDateFound,
      socialLinksFound: crawl.content.socialLinksFound,
      measuredIssues: issues.slice(0, 14).map((i) => ({
        category: i.category,
        severity: i.severity,
        title: i.title,
        evidence: i.evidence,
      })),
      contentSample: crawl.content.textSample.slice(0, 2600),
    },
    null,
    2
  );
}

const KEYWORD_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    keyword: { type: 'string' },
    category: {
      type: 'string',
      enum: [
        'Primary',
        'Secondary',
        'Long-tail',
        'Commercial',
        'Informational',
        'Local SEO',
        'Question-based',
      ],
    },
    searchIntent: {
      type: 'string',
      enum: ['Informational', 'Commercial', 'Transactional', 'Navigational'],
    },
    tailType: { type: 'string', enum: ['Short-tail', 'Long-tail'] },
    suggestedContentType: { type: 'string' },
    competitionEstimate: { type: 'string', enum: ['Low', 'Medium', 'High'] },
    priority: { type: 'string', enum: ['High', 'Medium', 'Low'] },
    rationale: { type: 'string' },
  },
  required: [
    'keyword',
    'category',
    'searchIntent',
    'tailType',
    'suggestedContentType',
    'competitionEstimate',
    'priority',
    'rationale',
  ],
};

const RECOMMENDATION_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    problem: { type: 'string' },
    whyItMatters: { type: 'string' },
    suggestedAction: { type: 'string' },
    expectedBenefit: { type: 'string' },
    priority: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
    difficulty: { type: 'string', enum: ['Easy', 'Moderate', 'Complex'] },
    category: { type: 'string' },
  },
  required: [
    'problem',
    'whyItMatters',
    'suggestedAction',
    'expectedBenefit',
    'priority',
    'difficulty',
    'category',
  ],
};

const FULL_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    businessSummary: {
      type: 'object',
      properties: {
        category: { type: 'string' },
        valueProposition: { type: 'string' },
        targetAudience: { type: 'string' },
        detectedTone: { type: 'string' },
        primaryTopics: { type: 'array', items: { type: 'string' } },
      },
      required: ['category', 'valueProposition', 'targetAudience', 'detectedTone', 'primaryTopics'],
    },
    offPageAssessment: {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        actionableSteps: { type: 'array', items: { type: 'string' } },
      },
      required: ['summary', 'actionableSteps'],
    },
    keywords: {
      type: 'array',
      items: KEYWORD_ITEM_SCHEMA,
    },
    contentAudit: {
      type: 'object',
      properties: {
        relevanceSummary: { type: 'string' },
        readabilityFeedback: { type: 'string' },
        keywordOptimizationFeedback: { type: 'string' },
        depthAssessment: { type: 'string' },
        intentAlignment: { type: 'string' },
        duplicationNote: { type: 'string' },
        suggestedBlogTopics: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              targetKeyword: { type: 'string' },
              angle: { type: 'string' },
              format: { type: 'string' },
            },
            required: ['title', 'targetKeyword', 'angle', 'format'],
          },
        },
        contentGaps: { type: 'array', items: { type: 'string' } },
        suggestedFaqs: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              question: { type: 'string' },
              answer: { type: 'string' },
            },
            required: ['question', 'answer'],
          },
        },
        metaTitleRecommendations: { type: 'array', items: { type: 'string' } },
        metaDescriptionRecommendations: { type: 'array', items: { type: 'string' } },
        suggestedH1s: { type: 'array', items: { type: 'string' } },
        contentImprovements: { type: 'array', items: { type: 'string' } },
        internalLinkingIdeas: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'relevanceSummary',
        'readabilityFeedback',
        'keywordOptimizationFeedback',
        'depthAssessment',
        'intentAlignment',
        'duplicationNote',
        'suggestedBlogTopics',
        'contentGaps',
        'suggestedFaqs',
        'metaTitleRecommendations',
        'metaDescriptionRecommendations',
        'suggestedH1s',
        'contentImprovements',
        'internalLinkingIdeas',
      ],
    },
    aeo: {
      type: 'object',
      properties: {
        readinessSummary: { type: 'string' },
        faqEvaluation: { type: 'string' },
        questionHeadingsEvaluation: { type: 'string' },
        directAnswerEvaluation: { type: 'string' },
        snippetOpportunities: { type: 'array', items: { type: 'string' } },
        structuredDataRecommendations: { type: 'array', items: { type: 'string' } },
        conversationalOptimization: { type: 'array', items: { type: 'string' } },
        recommendations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              description: { type: 'string' },
              impact: { type: 'string', enum: ['High', 'Medium', 'Low'] },
              action: { type: 'string' },
            },
            required: ['title', 'description', 'impact', 'action'],
          },
        },
      },
      required: [
        'readinessSummary',
        'faqEvaluation',
        'questionHeadingsEvaluation',
        'directAnswerEvaluation',
        'snippetOpportunities',
        'structuredDataRecommendations',
        'conversationalOptimization',
        'recommendations',
      ],
    },
    geo: {
      type: 'object',
      properties: {
        readinessSummary: { type: 'string' },
        clarityEvaluation: { type: 'string' },
        topicalAuthorityEvaluation: { type: 'string' },
        entityConsistencyEvaluation: { type: 'string' },
        citationSignalsEvaluation: { type: 'string' },
        authorTrustEvaluation: { type: 'string' },
        extractabilityEvaluation: { type: 'string' },
        recommendations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              description: { type: 'string' },
              impact: { type: 'string', enum: ['High', 'Medium', 'Low'] },
              action: { type: 'string' },
            },
            required: ['title', 'description', 'impact', 'action'],
          },
        },
      },
      required: [
        'readinessSummary',
        'clarityEvaluation',
        'topicalAuthorityEvaluation',
        'entityConsistencyEvaluation',
        'citationSignalsEvaluation',
        'authorTrustEvaluation',
        'extractabilityEvaluation',
        'recommendations',
      ],
    },
    recommendations: {
      type: 'object',
      properties: {
        quickWins: { type: 'array', items: RECOMMENDATION_ITEM_SCHEMA },
        mediumTerm: { type: 'array', items: RECOMMENDATION_ITEM_SCHEMA },
        longTerm: { type: 'array', items: RECOMMENDATION_ITEM_SCHEMA },
      },
      required: ['quickWins', 'mediumTerm', 'longTerm'],
    },
  },
  required: [
    'businessSummary',
    'offPageAssessment',
    'keywords',
    'contentAudit',
    'aeo',
    'geo',
    'recommendations',
  ],
};

export async function generateFullAiAnalysis(
  crawl: CrawlData,
  issues: AuditIssue[]
): Promise<AiAnalysis> {
  const systemInstruction = `You are a senior SEO strategist, content director, and digital marketing analyst for MarketLens AI.
Analyze ONLY the real crawled website data provided in the user prompt.
CRITICAL ACCURACY RULES:
1. NEVER fabricate search volume, CPC, keyword difficulty scores, backlink counts, referring domains, or Domain Authority numbers.
2. NEVER claim the website is already cited by ChatGPT, Gemini, Perplexity, or other AI platforms.
3. For keywords, provide 21 well-tailored suggestions covering ALL 7 categories (3 keywords each for: Primary, Secondary, Long-tail, Commercial, Informational, Local SEO, Question-based). Competition is strictly an AI estimate (Low/Medium/High).
4. Ground every recommendation in the specific measured title, headings, schema, content sample, and issues provided.
5. Keep prose concise, direct, professional, and actionable.
6. Provide 3 items each in metaTitleRecommendations (30-60 chars), metaDescriptionRecommendations (120-160 chars), suggestedH1s, 4 suggestedBlogTopics, 4 suggestedFaqs, 4 AEO recommendations, 4 GEO recommendations, and 3-4 items each in quickWins, mediumTerm, and longTerm recommendations.`;

  const digest = buildCrawlDigest(crawl, issues);
  const prompt = `Analyze this real crawled website dataset and return the complete structured marketing audit JSON:\n\n${digest}`;

  const raw = await runJsonInteraction<
    Omit<AiAnalysis, 'generatedAt' | 'disclaimer' | 'offPageAssessment' | 'keywords' | 'recommendations'> & {
      offPageAssessment: { summary: string; actionableSteps: string[] };
      keywords: Omit<KeywordSuggestion, 'id'>[];
      recommendations: {
        quickWins: Omit<RecommendationItem, 'id'>[];
        mediumTerm: Omit<RecommendationItem, 'id'>[];
        longTerm: Omit<RecommendationItem, 'id'>[];
      };
    }
  >({
    systemInstruction,
    prompt,
    schema: FULL_ANALYSIS_SCHEMA,
    thinkingLevel: 'low',
  });

  return {
    ...raw,
    offPageAssessment: {
      summary: raw.offPageAssessment.summary,
      providerRequiredNote:
        'Verified backlink counts, referring domains, brand mention volume, and Domain Authority require connecting an external backlink intelligence provider (e.g., Ahrefs, Semrush, or Moz API). No backlink metrics are fabricated here.',
      actionableSteps: raw.offPageAssessment.actionableSteps,
    },
    keywords: raw.keywords.map((kw, idx) => ({
      ...kw,
      id: `kw-${Date.now()}-${idx}`,
    })),
    recommendations: {
      quickWins: raw.recommendations.quickWins.map((r, idx) => ({ ...r, id: `qw-${idx}` })),
      mediumTerm: raw.recommendations.mediumTerm.map((r, idx) => ({ ...r, id: `mt-${idx}` })),
      longTerm: raw.recommendations.longTerm.map((r, idx) => ({ ...r, id: `lt-${idx}` })),
    },
    generatedAt: new Date().toISOString(),
    disclaimer:
      'AI-generated interpretations, keyword competition levels, and content recommendations are strategic estimates based solely on extracted HTML data — not verified Google search volume, CPC, backlink, or AI citation metrics.',
  };
}

export async function expandSeedKeywords(params: {
  seedKeyword: string;
  businessCategory: string;
  websiteUrl?: string;
}): Promise<KeywordSuggestion[]> {
  const systemInstruction = `You are a senior SEO keyword strategist. Generate 12 targeted keyword ideas expanded from the user's seed keyword and website context. Cover diverse categories (Primary, Secondary, Long-tail, Commercial, Informational, Local SEO, Question-based). Never invent search volume numbers, difficulty scores, or CPC values — only qualitative AI-estimated competition (Low/Medium/High).`;

  const prompt = `Seed keyword: "${params.seedKeyword}"
Business category: "${params.businessCategory || 'General website'}"
Website URL: "${params.websiteUrl || 'Not specified'}"

Return 12 distinct, high-value keyword opportunities.`;

  const raw = await runJsonInteraction<Omit<KeywordSuggestion, 'id'>[]>({
    systemInstruction,
    prompt,
    schema: {
      type: 'array',
      items: KEYWORD_ITEM_SCHEMA,
    },
    thinkingLevel: 'minimal',
  });

  return raw.map((item, idx) => ({
    ...item,
    id: `kw-seed-${Date.now()}-${idx}`,
  }));
}

export async function generateContentOutline(params: {
  targetKeyword: string;
  industry: string;
  contentType: string;
  websiteUrl?: string;
  audience?: string;
}): Promise<ContentOutline> {
  const systemInstruction = `You are an expert SEO content architect specializing in both organic search rankings and AEO/GEO extractability. Create a practical, ready-to-write content outline with clear H2/H3 sections, direct-answer tips for featured snippets, target FAQs, and internal linking ideas. Never fabricate search volume or performance claims.`;

  const prompt = `Create an SEO content outline for:
- Target keyword: "${params.targetKeyword}"
- Industry / business: "${params.industry || 'General'}"
- Content format: "${params.contentType || 'Comprehensive guide'}"
- Target audience: "${params.audience || 'Decision makers and researchers'}"
- Website context: "${params.websiteUrl || 'Not specified'}"`;

  return runJsonInteraction<ContentOutline>({
    systemInstruction,
    prompt,
    schema: {
      type: 'object',
      properties: {
        targetKeyword: { type: 'string' },
        seoTitle: { type: 'string' },
        metaDescription: { type: 'string' },
        suggestedSlug: { type: 'string' },
        targetWordCount: { type: 'string' },
        searchIntent: { type: 'string' },
        audience: { type: 'string' },
        sections: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              heading: { type: 'string' },
              level: { type: 'string', enum: ['H2', 'H3'] },
              keyPoints: { type: 'array', items: { type: 'string' } },
              targetAnswerTip: { type: 'string' },
            },
            required: ['heading', 'level', 'keyPoints', 'targetAnswerTip'],
          },
        },
        faqs: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              question: { type: 'string' },
              answer: { type: 'string' },
            },
            required: ['question', 'answer'],
          },
        },
        internalLinkSuggestions: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'targetKeyword',
        'seoTitle',
        'metaDescription',
        'suggestedSlug',
        'targetWordCount',
        'searchIntent',
        'audience',
        'sections',
        'faqs',
        'internalLinkSuggestions',
      ],
    },
    thinkingLevel: 'low',
  });
}

export async function regenerateRecommendations(params: {
  crawl: CrawlData;
  issues: AuditIssue[];
  focusArea?: string;
}): Promise<{
  quickWins: RecommendationItem[];
  mediumTerm: RecommendationItem[];
  longTerm: RecommendationItem[];
}> {
  const systemInstruction = `You are a senior digital marketing strategist. Regenerate a fresh, sharply prioritized marketing action plan grouped into quickWins (3-4 items), mediumTerm (3-4 items), and longTerm (3-4 items) strictly grounded in the provided crawled website metrics and detected issues. Emphasize practical impact, clear rationale, and realistic implementation effort.`;

  const digest = buildCrawlDigest(params.crawl, params.issues);
  const prompt = `${params.focusArea ? `Extra emphasis requested: ${params.focusArea}\n\n` : ''}Website audit snapshot:\n${digest}`;

  const raw = await runJsonInteraction<{
    quickWins: Omit<RecommendationItem, 'id'>[];
    mediumTerm: Omit<RecommendationItem, 'id'>[];
    longTerm: Omit<RecommendationItem, 'id'>[];
  }>({
    systemInstruction,
    prompt,
    schema: {
      type: 'object',
      properties: {
        quickWins: { type: 'array', items: RECOMMENDATION_ITEM_SCHEMA },
        mediumTerm: { type: 'array', items: RECOMMENDATION_ITEM_SCHEMA },
        longTerm: { type: 'array', items: RECOMMENDATION_ITEM_SCHEMA },
      },
      required: ['quickWins', 'mediumTerm', 'longTerm'],
    },
    thinkingLevel: 'low',
  });

  const ts = Date.now();
  return {
    quickWins: raw.quickWins.map((r, idx) => ({ ...r, id: `qw-${ts}-${idx}` })),
    mediumTerm: raw.mediumTerm.map((r, idx) => ({ ...r, id: `mt-${ts}-${idx}` })),
    longTerm: raw.longTerm.map((r, idx) => ({ ...r, id: `lt-${ts}-${idx}` })),
  };
}
