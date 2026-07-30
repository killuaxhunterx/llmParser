import { Router } from 'express';
import type { Queryable } from '../db/queryable';

export function createHealthRouter(db: Queryable): Router {
  const router = Router();

  router.get('/health', async (_req, res) => {
    try {
      await db.query('SELECT 1');
      res.status(200).json({ status: 'ok' });
    } catch (error) {
      console.error('Health check failed: database is unreachable', error);
      res.status(503).json({ status: 'error' });
    }
  });

  return router;
}
