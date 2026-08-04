import express, { type Express } from 'express';
import type { Queryable } from './db/queryable';
import { createHealthRouter } from './health/createHealthRouter';
import { createPesquisasRouter } from './pesquisas/pesquisasRouter';
import type { PesquisasStore } from './pesquisas/pesquisasStore';
import type { QuesitosStore } from './pesquisas/quesitosStore';

export interface AppDependencies {
  db: Queryable;
  pesquisasStore: PesquisasStore;
  quesitosStore: QuesitosStore;
}

export function createApp(deps: AppDependencies): Express {
  const app = express();
  app.use(createHealthRouter(deps.db));
  app.use(createPesquisasRouter(deps.pesquisasStore, deps.quesitosStore));
  return app;
}
