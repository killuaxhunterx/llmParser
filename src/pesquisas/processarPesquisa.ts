import type { CandidatoMatcher } from '../candidatos/candidatoMatcher';
import type { LlmExtractor } from '../llm/llmExtractor';
import { anoFromProtocolo } from './anoFromProtocolo';
import type { ExtractionWriter } from './extractionWriter';
import { fetchPdf } from './fetchPdf';
import type { PesquisasStore } from './pesquisasStore';
import { reviewStatusForConfidence } from './quesitoReviewGate';
import { splitCargos } from './splitCargos';

/**
 * The primary extraction orchestration seam. Given a pesquisa whose
 * fonte_resultado and result PDF are already matched (see
 * discoverAndMatchResults), fetches the PDF, extracts every quesito present
 * (estimulada, espontânea, rejeição, 2º turno cenário) via the LLM, matches
 * each quesito's candidato against cubo_fato_candidato (leaving candidatoId
 * null when unresolved), and atomically persists them tagged with their tipo
 * and gated into auto_published or needs_review by extraction confidence
 * (see reviewStatusForConfidence) together with marking the pesquisa
 * extracted (see ExtractionWriter — the two writes can never land
 * separately, so a retry after a partial failure never duplicates quesitos).
 */
export async function processarPesquisa(
  protocolo: string,
  store: PesquisasStore,
  extractionWriter: ExtractionWriter,
  extractor: LlmExtractor,
  candidatoMatcher: CandidatoMatcher,
  downloadPdf: (url: string) => Promise<Buffer> = fetchPdf,
): Promise<void> {
  const pesquisa = await store.findByProtocolo(protocolo);
  if (!pesquisa) {
    throw new Error(`No pesquisa registered for protocolo ${protocolo}`);
  }
  if (!pesquisa.resultPdfUrl) {
    throw new Error(`Pesquisa ${protocolo} has no matched result PDF to process`);
  }

  const pdf = await downloadPdf(pesquisa.resultPdfUrl);
  const extracted = await extractor.extractQuesitos(pdf);
  const ano = anoFromProtocolo(pesquisa.protocolo);

  const scope = { cargos: splitCargos(pesquisa.cargo), uf: pesquisa.uf, ano };
  const quesitos = await Promise.all(
    extracted.map(async (quesito) => {
      const match = await candidatoMatcher.findMatch(quesito.candidatoNomeExtraido, scope);
      return {
        tipo: quesito.tipo,
        candidatoNomeExtraido: quesito.candidatoNomeExtraido,
        partido: quesito.partido,
        percentual: quesito.percentual,
        candidatoId: match?.candidatoId ?? null,
        confidenceScore: quesito.confidenceScore,
        reviewStatus: reviewStatusForConfidence(quesito.confidenceScore),
        adversarioNomeExtraido: quesito.adversarioNomeExtraido,
      };
    }),
  );

  await extractionWriter.saveExtraction(pesquisa, quesitos);
}
