import { Router } from 'express';
import type { QuesitosStore } from './quesitosStore';
import { toQuesitoDto } from './quesitoDto';

/**
 * The read/write review surface for quesitos whose candidato couldn't be
 * confidently matched against cubo_fato_candidato (see processarPesquisa +
 * CandidatoMatcher) — lists them, and lets a reviewer apply the correct
 * candidato_id.
 */
export function createUnresolvedCandidatosRouter(quesitosStore: QuesitosStore): Router {
  const router = Router();

  router.get('/quesitos/unresolved-candidato', async (_req, res) => {
    const quesitos = await quesitosStore.findUnresolvedCandidato();
    res.status(200).json(
      quesitos.map((quesito) => ({
        id: quesito.id,
        pesquisaId: quesito.pesquisaId,
        ...toQuesitoDto(quesito),
      })),
    );
  });

  router.patch('/quesitos/:id/candidato', async (req, res) => {
    const quesitoId = Number(req.params.id);
    const candidatoId = Number(req.body?.candidatoId);
    if (!Number.isInteger(quesitoId) || !Number.isInteger(candidatoId)) {
      res.status(400).json({ error: 'quesito id and candidatoId must both be integers' });
      return;
    }

    const updated = await quesitosStore.setCandidatoId(quesitoId, candidatoId);
    if (!updated) {
      res.status(404).json({ error: 'quesito not found' });
      return;
    }
    res.status(204).send();
  });

  return router;
}
