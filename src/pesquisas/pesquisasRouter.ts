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
