import { Router } from 'express';
import { toPesquisaDto } from './pesquisaDto';
import type { PesquisasStore } from './pesquisasStore';
import type { QuesitosStore } from './quesitosStore';

export function createCandidatosRouter(pesquisasStore: PesquisasStore, quesitosStore: QuesitosStore): Router {
  const router = Router();

  router.get('/candidatos/:candidatoId/pesquisas', async (req, res) => {
    const candidatoId = Number(req.params.candidatoId);
    if (!Number.isInteger(candidatoId)) {
      res.status(400).json({ error: 'candidato_id must be an integer' });
      return;
    }

    const pesquisas = await pesquisasStore.findMany({ candidatoId });
    const dtos = await Promise.all(
      pesquisas.map(async (pesquisa) => {
        const quesitos = await quesitosStore.findByPesquisaId(pesquisa.id);
        // Scoped to this candidato's own trajectory, not every candidate's
        // numbers in the pesquisa — see toPesquisaDtos for the "full
        // pesquisa detail" variant used by GET /pesquisas.
        return toPesquisaDto(pesquisa, quesitos.filter((quesito) => quesito.candidatoId === candidatoId));
      }),
    );
    res.status(200).json(dtos);
  });

  return router;
}
