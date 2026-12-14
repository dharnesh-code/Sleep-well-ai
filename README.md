# SleepWell AI — Smart Sleep Quality Predictor & Healthcare Assistant

> *Understand Your Sleep. Discover Possible Causes. Improve Your Sleep Health.*

SleepWell AI is an educational sleep-health analysis platform integrating supervised Machine Learning (ML), Retrieval-Augmented Generation (RAG), persistent SQLite assessment & vector storage, and interactive Recharts visualizations.

## Important Healthcare Disclaimer

This application provides educational sleep-health information and ML-based predictions. It is **not** a medical diagnostic tool, is **not** clinically validated, and cannot replace professional healthcare advice.

## Architecture Overview

- **Frontend (`src/`)**: React 19 + Vite + Tailwind CSS v4 + Motion + Recharts + Lucide React across 10 modular views (`Home Dashboard`, `Sleep Assessment`, `Prediction Results`, `Possible Causes`, `Personalized Recommendations`, `Sleep Analytics`, `SleepWell Assistant`, `Knowledge Base`, `Prediction History`, `About Project`).
- **Backend (`server.ts`, `backend/`)**: Express + TypeScript REST API on port 4000 with Vite middleware integration.
- **Machine Learning (`backend/preprocessing/`, `backend/model/`)**:
  - Dataset: `dataset/sleep_health_dataset.csv` (420 curated sleep & lifestyle records).
  - Leak-free preprocessing pipeline: training-fold-only median/mode imputation, IQR outlier analysis & Winsorization, feature engineering (`sleepStressRatio`, `stepsPerActivityMin`), categorical encoding, and Z-score standardization.
  - Transparent 6-category target mapping (`Insufficient Sleep`, `Very Poor`, `Poor`, `Average`, `Good`, `Excellent`) with zero target leakage (subjective `Quality of Sleep` is never passed as an ML input).
  - 4 evaluated classifiers: **Random Forest Classifier**, **Gradient Boosting Classifier**, **Decision Tree Classifier**, and **Multinomial Logistic Regression** evaluated via 5-fold stratified CV and an 80/20 held-out test split, persisted to `backend/model/sleep_model_bundle.json`.
- **RAG & Vector Store (`backend/rag/`, `knowledge_base/`)**:
  - Multi-format ingestion (`PDF`, `TXT`, `DOCX`, `HTML`, `Markdown`) with metadata preservation and SHA-256 duplicate prevention.
  - Context-aware sentence/paragraph chunking with configurable chunk size & overlap.
  - Gemini Embeddings (`gemini-embedding-2`) stored persistently in SQLite (`backend/database/sleepwell.sqlite`).
  - Prompt-injection-resistant generation via `gemini-4-hydrogen` wrapping retrieved passages in untrusted delimiters, enforcing strict source citations, and reporting insufficient evidence when unsupported.

## API Endpoints

- `GET /api/health` — Backend status, model readiness, and knowledge base counts.
- `GET /api/model-info` — Real held-out test metrics, 5-fold CV stats, confusion matrix, and category mapping rules.
- `POST /api/predict` — Validates assessment input, runs ML inference, calculates 0–100 Sleep Health Score, identifies RAG-grounded possible contributing factors & improvement plan, and saves to SQLite.
- `POST /api/rag/chat` — Semantic retrieval + grounded LLM response with `Sources Used`.
- `POST /api/rag/ingest` — Multipart file or text ingestion with metadata and chunking configuration.
- `GET /api/rag/sources` & `DELETE /api/rag/sources/:documentId` — Inspect and manage stored knowledge-base documents.
- `GET /api/history` & `DELETE /api/history/:id` — Manage saved assessments.
- `GET /api/analytics` — Real historical analytics computed from SQLite records.
- `GET /api/recommendations` — Latest assessment improvement plan.

## Running Locally

To run the frontend and API on separate ports, open two terminals:

```bash
# Terminal 1: API on http://localhost:4000
npm run dev:api
```

```bash
# Terminal 2: frontend on http://localhost:3000
npm run dev:web
```

The Vite development server proxies `/api` requests to the backend on port 4000.

To run the frontend and API together on port 4000 instead:

```bash
npm install
npm run dev
```

For production builds:

```bash
npm run build
npm start
```

## Render Deployment

The included `render.yaml` configures a Node web service with a persistent disk for the SQLite database. The paid service and disk may incur charges.

Before deploying, set `APP_USERNAME` and `APP_PASSWORD` as secret environment variables in Render. Set `GEMINI_API_KEY` there as well to enable Gemini features; never commit these values or share them in chat. Production startup fails if the app login credentials are missing.

Production uses one shared login, and all authorized visitors share the same assessment history and knowledge base. Keep the credentials private. `/healthz` is intentionally public for Render's health check and returns only a basic status.
