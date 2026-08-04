import type { Quesito } from './quesito.entity';

export function toQuesitoDto(quesito: Quesito) {
  return {
    tipo: quesito.tipo,
    candidatoNomeExtraido: quesito.candidatoNomeExtraido,
    partido: quesito.partido,
    percentual: quesito.percentual,
    candidatoId: quesito.candidatoId,
    confidenceScore: quesito.confidenceScore,
    reviewStatus: quesito.reviewStatus,
    adversarioNomeExtraido: quesito.adversarioNomeExtraido,
  };
}
