import crypto from 'crypto';
import express from 'express';
import multer from 'multer';
import { getModelBundle, predictWithModel } from '../model/trainer.ts';
import { cleanExtractedText } from '../rag/chunking.ts';
import { generateRagChatAnswer } from '../rag/generation.ts';
import { extractTextFromBuffer } from '../rag/ingestion.ts';
import { ensureKnowledgeBaseSeeded } from '../rag/seed.ts';
import {
  deleteStoredDocument,
  getDocumentChunks,
  ingestDocumentToVectorStore,
  listStoredDocuments,
} from '../rag/vector_store.ts';
import {
  analyzeContributingFactors,
  generatePersonalizedRecommendations,
} from '../services/causes_and_recommendations.ts';
import {
  computeHistoricalAnalytics,
  deleteAssessmentById,
  getAssessmentById,
  getAssessmentHistory,
  saveAssessmentRecord,
} from '../services/history_and_analytics.ts';
import {
  computeSleepHealthScore,
  extractModelSupportedFeatures,
  validateAssessmentInput,
} from '../services/sleep_assessment.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
});

export function createApiRouter(): express.Router {
  const router = express.Router();

  // Health check
  router.get('/health', (_req, res) => {
    const bundle = getModelBundle();
    const docs = listStoredDocuments();
    const history = getAssessmentHistory(1);
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      mlModelReady: true,
      selectedAlgorithm: bundle.selectedAlgorithm,
      knowledgeBaseDocuments: docs.length,
      storedAssessmentsCount: getAssessmentHistory(1000).length,
      latestAssessmentAt: history[0]?.createdAt ?? null,
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
    });
  });

  // ML model info & real evaluation metrics
  router.get('/model-info', (_req, res) => {
    try {
      const bundle = getModelBundle();
      res.json({
        version: bundle.version,
        trainedAt: bundle.trainedAt,
        selectedAlgorithm: bundle.selectedAlgorithm,
        datasetSummary: bundle.datasetSummary,
        preprocessing: {
          featureNames: bundle.preprocessing.featureNames,
          numericMedians: bundle.preprocessing.numericMedians,
          categoricalModes: bundle.preprocessing.categoricalModes,
          outlierBounds: bundle.preprocessing.outlierBounds,
          missingValuesImputedTrain: bundle.preprocessing.missingValuesImputedTrain,
          missingValuesImputedTest: bundle.preprocessing.missingValuesImputedTest,
        },
        evaluations: bundle.evaluations,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load model information.',
      });
    }
  });

  // Predict sleep quality, calculate Sleep Health Score, analyze causes, retrieve RAG recommendations, save to SQLite
  router.post('/predict', async (req, res) => {
    try {
      const validation = validateAssessmentInput(req.body);
      if (!validation.valid || !validation.data) {
        res.status(400).json({
          error: 'Validation failed',
          details: validation.errors,
        });
        return;
      }

      const input = validation.data;
      const mlFeatures = extractModelSupportedFeatures(input);
      const prediction = predictWithModel(mlFeatures);
      const sleepScore = computeSleepHealthScore(input);

      // Ensure baseline KB is indexed if key is available
      if (listStoredDocuments().length === 0) {
        await ensureKnowledgeBaseSeeded().catch(() => undefined);
      }

      const factors = await analyzeContributingFactors(input);
      const recommendations = await generatePersonalizedRecommendations(input, factors);

      const saved = saveAssessmentRecord({
        input,
        prediction,
        sleepScore,
        factors,
        recommendations,
      });

      res.json(saved);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Prediction failed.',
      });
    }
  });

  // RAG Chat Assistant
  router.post('/rag/chat', async (req, res) => {
    try {
      const { question, history, assessmentId } = req.body ?? {};
      if (typeof question !== 'string' || question.trim().length < 2) {
        res.status(400).json({ error: 'Please provide a valid question.' });
        return;
      }

      if (listStoredDocuments().length === 0) {
        await ensureKnowledgeBaseSeeded();
      }

      let assessmentContext = null;
      if (typeof assessmentId === 'string' && assessmentId.trim()) {
        const rec = getAssessmentById(assessmentId.trim());
        if (rec) {
          assessmentContext = {
            predictedCategory: rec.prediction.predictedCategory,
            sleepHealthScore: rec.sleepScore.overallScore,
            sleepDuration: rec.input.sleepDuration,
            stressLevel: rec.input.stressLevel,
            caffeineCups: rec.input.caffeineCups,
            screenTimeMinutes: rec.input.screenTimeBeforeBedMin,
            sleepInterruptions: rec.input.sleepInterruptions,
            physicalActivityMinutes: rec.input.physicalActivityMinutes,
            sleepConsistency: rec.input.sleepConsistency,
          };
        }
      }

      const chatRes = await generateRagChatAnswer({
        question: question.trim(),
        history: Array.isArray(history) ? history : [],
        assessmentContext,
      });

      res.json(chatRes);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'RAG chat request failed.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  // RAG Document Ingestion (supports multipart file upload OR JSON text ingestion)
  router.post('/rag/ingest', upload.single('file'), async (req, res) => {
    try {
      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const source = typeof body.source === 'string' ? body.source.trim() : '';
      const author = typeof body.author === 'string' ? body.author.trim() : 'Authorized Healthcare Contributor';
      const publicationDate =
        typeof body.publicationDate === 'string' && body.publicationDate.trim()
          ? body.publicationDate.trim()
          : undefined;
      const pageNumber =
        typeof body.pageNumber === 'string' && body.pageNumber.trim() ? body.pageNumber.trim() : undefined;
      const category =
        typeof body.category === 'string' && body.category.trim()
          ? body.category.trim()
          : 'General Sleep Health';

      const chunkSize = body.chunkSize ? Number(body.chunkSize) : 650;
      const chunkOverlap = body.chunkOverlap ? Number(body.chunkOverlap) : 120;
      const replaceIfTitleExists = body.replaceIfTitleExists === 'true' || body.replaceIfTitleExists === true;

      if (!title || !source) {
        res.status(400).json({ error: 'Document title and source are required metadata fields.' });
        return;
      }

      let extractedText = '';
      let format: 'pdf' | 'txt' | 'docx' | 'html' | 'md' = 'txt';
      let contentHash = '';
      let detectedPage = pageNumber;

      if (req.file) {
        const extracted = await extractTextFromBuffer(
          req.file.buffer,
          req.file.originalname,
          req.file.mimetype
        );
        extractedText = extracted.text;
        format = extracted.format;
        contentHash = extracted.contentHash;
        if (!detectedPage && extracted.detectedPages) {
          detectedPage = `1-${extracted.detectedPages}`;
        }
      } else if (typeof body.content === 'string' && body.content.trim().length >= 20) {
        extractedText = cleanExtractedText(body.content);
        format =
          body.format === 'md' || body.format === 'html' || body.format === 'txt' ? body.format : 'txt';
        contentHash = crypto.createHash('sha256').update(extractedText).digest('hex');
      } else {
        res.status(400).json({
          error: 'Upload a supported file (PDF, TXT, DOCX, HTML, MD) or provide at least 20 characters of text.',
        });
        return;
      }

      const result = await ingestDocumentToVectorStore({
        text: extractedText,
        format,
        contentHash,
        metadata: {
          title,
          source,
          author,
          publicationDate,
          pageNumber: detectedPage,
          category,
        },
        chunkSize,
        chunkOverlap,
        replaceIfTitleExists,
      });

      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Document ingestion failed.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 400;
      res.status(status).json({ error: msg });
    }
  });

  // List knowledge-base sources
  router.get('/rag/sources', async (_req, res) => {
    try {
      let docs = listStoredDocuments();
      if (docs.length === 0) {
        await ensureKnowledgeBaseSeeded().catch(() => undefined);
        docs = listStoredDocuments();
      }
      res.json({ documents: docs });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list sources.' });
    }
  });

  // Inspect chunks of a specific document
  router.get('/rag/sources/:documentId/chunks', (req, res) => {
    try {
      const chunks = getDocumentChunks(req.params.documentId);
      res.json({ documentId: req.params.documentId, chunks });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch chunks.' });
    }
  });

  // Delete knowledge-base source & vectors
  router.delete('/rag/sources/:documentId', (req, res) => {
    try {
      const deleted = deleteStoredDocument(req.params.documentId);
      if (!deleted) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }
      res.json({ deleted: true, documentId: req.params.documentId });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete document.' });
    }
  });

  // Re-index default knowledge base
  router.post('/rag/seed', async (_req, res) => {
    try {
      const result = await ensureKnowledgeBaseSeeded();
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Seeding failed.' });
    }
  });

  // Prediction history
  router.get('/history', (_req, res) => {
    try {
      const records = getAssessmentHistory(200);
      res.json({ records });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load history.' });
    }
  });

  router.delete('/history/:id', (req, res) => {
    try {
      const ok = deleteAssessmentById(req.params.id);
      if (!ok) {
        res.status(404).json({ error: 'Assessment record not found.' });
        return;
      }
      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete record.' });
    }
  });

  // Real historical analytics
  router.get('/analytics', (_req, res) => {
    try {
      res.json(computeHistoricalAnalytics());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to compute analytics.' });
    }
  });

  // Recommendations endpoint (returns latest assessment recommendations or null state)
  router.get('/recommendations', (req, res) => {
    try {
      const id = typeof req.query.assessmentId === 'string' ? req.query.assessmentId : null;
      const target = id ? getAssessmentById(id) : getAssessmentHistory(1)[0] ?? null;
      if (!target) {
        res.json({ hasAssessment: false, recommendations: [], factors: [] });
        return;
      }
      res.json({
        hasAssessment: true,
        assessmentId: target.id,
        createdAt: target.createdAt,
        predictedCategory: target.prediction.predictedCategory,
        sleepHealthScore: target.sleepScore.overallScore,
        factors: target.factors,
        recommendations: target.recommendations,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch recommendations.' });
    }
  });

  return router;
}
