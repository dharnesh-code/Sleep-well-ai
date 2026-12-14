import 'dotenv/config';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createBasicAuthMiddleware, createSameOriginWriteGuard } from './backend/security.ts';
import { getDb } from './backend/database/db.ts';
import { getModelBundle } from './backend/model/trainer.ts';
import { ensureKnowledgeBaseSeeded } from './backend/rag/seed.ts';
import { createApiRouter } from './backend/routes/api.ts';

const PORT = Number(process.env.PORT || 4000);
const isProduction = process.env.NODE_ENV === 'production';
const apiOnly = process.argv.includes('--api-only');
const authEnabled = isProduction || Boolean(process.env.APP_USERNAME || process.env.APP_PASSWORD);
const authUsername = process.env.APP_USERNAME ?? '';
const authPassword = process.env.APP_PASSWORD ?? '';

const failedAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
});

async function startServer() {
  if (authEnabled && (!authUsername || !authPassword)) {
    throw new Error('APP_USERNAME and APP_PASSWORD must be configured when authentication is enabled.');
  }

  const app = express();
  app.disable('x-powered-by');
  if (isProduction) {
    app.set('trust proxy', 1);
  }

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.get('/healthz', (_req, res) => {
    res.json({ status: 'ok' });
  });

  if (authEnabled) {
    app.use(failedAuthLimiter);
    app.use(createBasicAuthMiddleware(authUsername, authPassword));
    app.use(createSameOriginWriteGuard());
  }

  app.use(express.json({ limit: '4mb' }));

  // Initialize SQLite and load persisted ML model bundle
  getDb();
  const modelBundle = getModelBundle();
  console.log(
    `[SleepWell AI] ML bundle ready (${modelBundle.selectedAlgorithm}, ${modelBundle.datasetSummary.totalRows} dataset rows).`
  );

  // Seed healthcare knowledge base asynchronously if GEMINI_API_KEY is present
  ensureKnowledgeBaseSeeded()
    .then((res) => {
      if (res.error) {
        console.log(`[SleepWell AI] Knowledge base notice: ${res.error}`);
      } else {
        console.log(
          `[SleepWell AI] Knowledge base ready (newly indexed: ${res.seededCount}, existing: ${res.skippedCount}).`
        );
      }
    })
    .catch((err) => {
      console.warn('[SleepWell AI] Knowledge base seed deferred:', err instanceof Error ? err.message : err);
    });

  // Mount backend REST API
  app.use(
    '/api',
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    apiLimiter,
    createApiRouter()
  );

  if (!isProduction && !apiOnly) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SleepWell AI] Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[SleepWell AI] Fatal startup error:', err);
  process.exit(1);
});
