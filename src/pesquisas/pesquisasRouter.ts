import { Router } from 'express';
import { normalizeProtocolo } from '../resultSources/normalizeProtocolo';
import { parsePesquisaFilters } from './parsePesquisaFilters';
import { toPesquisaDto, toPesquisaDtos } from './pesquisaDto';
import type { PesquisasStore } from './pesquisasStore';
import type { QuesitosStore } from './quesitosStore';

export function createPesquisasRouter(pesquisasStore: PesquisasStore, quesitosStore: QuesitosStore): Router {
  const router = Router();

  router.get('/pesquisas', async (req, res) => {
    const parsed = parsePesquisaFilters(req.query as Record<string, unknown>);
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const pesquisas = await pesquisasStore.findMany(parsed.filters);
    res.status(200).json(await toPesquisaDtos(pesquisas, quesitosStore));
  });

  // Registered before /pesquisas/:protocolo so "failed" is never captured as
  // a protocolo value by that route instead.
  router.get('/pesquisas/failed', async (_req, res) => {
    const pesquisas = await pesquisasStore.findFailed();
    res.status(200).json(await toPesquisaDtos(pesquisas, quesitosStore));
  });

  // Resets a failed pesquisa back to pending_extraction so it's picked up
  // sooner than waiting for the next scheduled run's own retry sweep (see
  // PesquisasStore.findRetryable) — doesn't re-run extraction inline here,
  // keeping this handler as thin as every other one in this router.
  router.post('/pesquisas/:protocolo/retry', async (req, res) => {
    const protocolo = normalizeProtocolo(req.params.protocolo);
    const retried = await pesquisasStore.retryFailed(protocolo);
    if (!retried) {
      res.status(404).json({ error: 'no failed pesquisa matches that protocolo' });
      return;
    }
    res.status(204).send();
  });

  // The protocolo is stored (and matched, see matchToPesquisa) in its
  // separator-free TSE form, so a caller passing the hyphen/slash form
  // (URL-encoding the slash as %2F) still resolves correctly here.
  router.get('/pesquisas/:protocolo', async (req, res) => {
    const protocolo = normalizeProtocolo(req.params.protocolo);
    const pesquisa = await pesquisasStore.findByProtocolo(protocolo);
    if (!pesquisa) {
      res.status(404).json({ error: 'pesquisa not found' });
      return;
    }

    const quesitos = await quesitosStore.findByPesquisaId(pesquisa.id);
    res.status(200).json(toPesquisaDto(pesquisa, quesitos));
  });

  return router;
}
