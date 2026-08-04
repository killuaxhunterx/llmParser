import { Router } from 'express';
import type { QuesitoCorrection, QuesitosStore } from './quesitosStore';
import { toQuesitoDto } from './quesitoDto';

/**
 * The read/write review surface for quesitos whose extraction confidence
 * fell below the auto-publish threshold (see reviewStatusForConfidence) —
 * lists them, and lets a reviewer apply a correction against the source PDF,
 * marking the record reviewed.
 */
export function createNeedsReviewRouter(quesitosStore: QuesitosStore): Router {
  const router = Router();

  router.get('/quesitos/needs-review', async (_req, res) => {
    const quesitos = await quesitosStore.findNeedsReview();
    res.status(200).json(
      quesitos.map((quesito) => ({
        id: quesito.id,
        pesquisaId: quesito.pesquisaId,
        ...toQuesitoDto(quesito),
      })),
    );
  });

  router.patch('/quesitos/:id/correction', async (req, res) => {
    const quesitoId = Number(req.params.id);
    if (!Number.isInteger(quesitoId)) {
      res.status(400).json({ error: 'quesito id must be an integer' });
      return;
    }

    const correction = parseCorrection(req.body);
    if (!correction) {
      res.status(400).json({
        error: 'correction must include at least one of candidatoNomeExtraido, partido, percentual, candidatoId',
      });
      return;
    }

    const updated = await quesitosStore.applyCorrection(quesitoId, correction);
    if (!updated) {
      res.status(404).json({ error: 'quesito not found' });
      return;
    }
    res.status(204).send();
  });

  return router;
}

function parseCorrection(body: unknown): QuesitoCorrection | null {
  if (typeof body !== 'object' || body === null) return null;
  const { candidatoNomeExtraido, partido, percentual, candidatoId } = body as Record<string, unknown>;
  const correction: QuesitoCorrection = {};
  let hasField = false;

  if (candidatoNomeExtraido !== undefined) {
    if (typeof candidatoNomeExtraido !== 'string' || candidatoNomeExtraido.length === 0) return null;
    correction.candidatoNomeExtraido = candidatoNomeExtraido;
    hasField = true;
  }

  if (partido !== undefined) {
    if (partido !== null && typeof partido !== 'string') return null;
    correction.partido = partido;
    hasField = true;
  }

  if (percentual !== undefined) {
    if (typeof percentual !== 'number' || Number.isNaN(percentual)) return null;
    correction.percentual = percentual;
    hasField = true;
  }

  if (candidatoId !== undefined) {
    if (candidatoId === null) {
      correction.candidatoId = null;
    } else if (typeof candidatoId === 'number' && Number.isInteger(candidatoId)) {
      correction.candidatoId = candidatoId;
    } else {
      return null;
    }
    hasField = true;
  }

  return hasField ? correction : null;
}
