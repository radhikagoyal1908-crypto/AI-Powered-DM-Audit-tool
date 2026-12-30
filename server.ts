import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crawlWebsite } from './server/crawler.ts';
import {
  expandSeedKeywords,
  generateContentOutline,
  generateFullAiAnalysis,
  regenerateRecommendations,
} from './server/gemini.ts';
import {
  buildTechnicalChecklist,
  calculateTransparentScores,
  generateMeasuredIssues,
} from './server/scoring.ts';
import type { AuditIssue, AuditResult, CrawlData, ServerIntegrationStatus } from './src/types/audit.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT) || 3000;

const app = express();
app.use(express.json({ limit: '2mb' }));

// Health & integration status (never returns secret values)
app.get('/api/config/status', (_req, res) => {
  const status: ServerIntegrationStatus = {
    geminiConfigured: Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    ),
    pageSpeedConfigured: Boolean(process.env.PAGESPEED_API_KEY?.trim()),
    backlinkApiConfigured: false,
    keywordApiConfigured: false,
  };
  res.json(status);
});

// Full website audit: real HTTP crawl + deterministic scoring + Gemini interpretation
app.post('/api/audit', async (req, res) => {
  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  const runAi = req.body?.runAi !== false;

  if (!url) {
    res.status(400).json({ error: 'Please enter a website URL to analyse.' });
    return;
  }

  let crawl: CrawlData;
  try {
    crawl = await crawlWebsite(url);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to fetch the requested website.';
    res.status(422).json({ error: message });
    return;
  }

  const scores = calculateTransparentScores(crawl);
  const issues = generateMeasuredIssues(crawl);
  const checklist = buildTechnicalChecklist(crawl);

  let ai = null;
  let aiError: string | undefined;

  if (runAi) {
    try {
      ai = await generateFullAiAnalysis(crawl, issues);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini AI analysis failed.';
      aiError = msg;
    }
  }

  const result: AuditResult = {
    id: `audit-${Date.now()}`,
    crawl,
    scores,
    issues,
    checklist,
    ai,
    aiError,
  };

  res.json(result);
});

// Expand keywords from a seed phrase
app.post('/api/keywords/expand', async (req, res) => {
  const seedKeyword =
    typeof req.body?.seedKeyword === 'string' ? req.body.seedKeyword.trim().slice(0, 120) : '';
  const businessCategory =
    typeof req.body?.businessCategory === 'string'
      ? req.body.businessCategory.trim().slice(0, 160)
      : '';
  const websiteUrl =
    typeof req.body?.websiteUrl === 'string' ? req.body.websiteUrl.trim().slice(0, 240) : '';

  if (!seedKeyword) {
    res.status(400).json({ error: 'Please enter a seed keyword.' });
    return;
  }

  try {
    const keywords = await expandSeedKeywords({ seedKeyword, businessCategory, websiteUrl });
    res.json({ keywords });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate keywords.';
    res.status(502).json({ error: message });
  }
});

// Generate SEO content outline
app.post('/api/content/outline', async (req, res) => {
  const targetKeyword =
    typeof req.body?.targetKeyword === 'string' ? req.body.targetKeyword.trim().slice(0, 140) : '';
  const industry =
    typeof req.body?.industry === 'string' ? req.body.industry.trim().slice(0, 140) : '';
  const contentType =
    typeof req.body?.contentType === 'string' ? req.body.contentType.trim().slice(0, 100) : '';
  const websiteUrl =
    typeof req.body?.websiteUrl === 'string' ? req.body.websiteUrl.trim().slice(0, 240) : '';
  const audience =
    typeof req.body?.audience === 'string' ? req.body.audience.trim().slice(0, 160) : '';

  if (!targetKeyword) {
    res.status(400).json({ error: 'Please enter a target keyword for the content outline.' });
    return;
  }

  try {
    const outline = await generateContentOutline({
      targetKeyword,
      industry,
      contentType,
      websiteUrl,
      audience,
    });
    res.json({ outline });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate content outline.';
    res.status(502).json({ error: message });
  }
});

// Regenerate prioritized recommendations
app.post('/api/recommendations/regenerate', async (req, res) => {
  const crawl = req.body?.crawl as CrawlData | undefined;
  const issues = (Array.isArray(req.body?.issues) ? req.body.issues : []) as AuditIssue[];
  const focusArea =
    typeof req.body?.focusArea === 'string' ? req.body.focusArea.trim().slice(0, 160) : undefined;

  if (!crawl || typeof crawl.finalUrl !== 'string') {
    res.status(400).json({ error: 'Valid audit crawl data is required to regenerate recommendations.' });
    return;
  }

  try {
    const recommendations = await regenerateRecommendations({ crawl, issues, focusArea });
    res.json({ recommendations, generatedAt: new Date().toISOString() });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to regenerate recommendations.';
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`MarketLens AI server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
