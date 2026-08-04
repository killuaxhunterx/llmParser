import express, { type Express } from 'express';
import { createApiKeyAuth } from './auth/apiKeyAuth';
import type { Queryable } from './db/queryable';
import { createHealthRouter } from './health/createHealthRouter';
import { createCandidatosRouter } from './pesquisas/candidatosRouter';
import { createNeedsReviewRouter } from './pesquisas/needsReviewRouter';
import { createPesquisasRouter } from './pesquisas/pesquisasRouter';
import type { PesquisasStore } from './pesquisas/pesquisasStore';
import type { QuesitosStore } from './pesquisas/quesitosStore';
import { createUnresolvedCandidatosRouter } from './pesquisas/unresolvedCandidatosRouter';

export interface AppDependencies {
  db: Queryable;
  pesquisasStore: PesquisasStore;
  quesitosStore: QuesitosStore;
  apiKey: string;
}

export function createApp(deps: AppDependencies): Express {
  const app = express();
  app.use(express.json());
  // /health is deliberately unauthenticated — infra/orchestrator health
  // checks don't carry the shared API key.
  app.use(createHealthRouter(deps.db));
  app.use(createApiKeyAuth(deps.apiKey));
  app.use(createPesquisasRouter(deps.pesquisasStore, deps.quesitosStore));
  app.use(createCandidatosRouter(deps.pesquisasStore, deps.quesitosStore));
  app.use(createUnresolvedCandidatosRouter(deps.quesitosStore));
  app.use(createNeedsReviewRouter(deps.quesitosStore));
  return app;
}
