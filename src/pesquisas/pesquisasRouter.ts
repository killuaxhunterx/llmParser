import { Router } from 'express';
import { normalizeProtocolo } from '../resultSources/normalizeProtocolo';
import type { PesquisasStore } from './pesquisasStore';
import type { QuesitosStore } from './quesitosStore';

export function createPesquisasRouter(pesquisasStore: PesquisasStore, quesitosStore: QuesitosStore): Router {
  const router = Router();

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

    // Ticket #3 only ever produces estimulada quesitos; #4 broadens
    // extraction to the other tipos and should drop this filter then.
    const quesitos = (await quesitosStore.findByPesquisaId(pesquisa.id)).filter(
      (quesito) => quesito.tipo === 'estimulada',
    );

    res.status(200).json({
      protocolo: pesquisa.protocolo,
      instituto: pesquisa.instituto,
      contratante: pesquisa.contratante,
      pagante: pesquisa.pagante,
      cargo: pesquisa.cargo,
      uf: pesquisa.uf,
      abrangencia: pesquisa.abrangencia,
      dataInicioCampo: pesquisa.dataInicioCampo,
      dataFimCampo: pesquisa.dataFimCampo,
      dataRegistro: pesquisa.dataRegistro,
      status: pesquisa.status,
      fonteResultado: pesquisa.fonteResultado,
      quesitos: quesitos.map((quesito) => ({
        tipo: quesito.tipo,
        candidatoNomeExtraido: quesito.candidatoNomeExtraido,
        partido: quesito.partido,
        percentual: quesito.percentual,
        candidatoId: quesito.candidatoId,
        confidenceScore: quesito.confidenceScore,
        reviewStatus: quesito.reviewStatus,
      })),
    });
  });

  return router;
}
