import express, { type Express } from 'express';
import type { Queryable } from './db/queryable';
import { createHealthRouter } from './health/createHealthRouter';

export function createApp(db: Queryable): Express {
  const app = express();
  app.use(createHealthRouter(db));
  return app;
}
