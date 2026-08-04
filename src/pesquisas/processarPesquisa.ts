import type { LlmExtractor } from '../llm/llmExtractor';
import { fetchPdf } from './fetchPdf';
import type { PesquisasStore } from './pesquisasStore';
import type { QuesitosStore } from './quesitosStore';

/**
 * The primary extraction orchestration seam. Given a pesquisa whose
 * fonte_resultado and result PDF are already matched (see
 * discoverAndMatchResults), fetches the PDF, extracts every quesito present
 * (estimulada, espontânea, rejeição, 2º turno cenário) via the LLM, persists
 * them tagged with their tipo, and marks the pesquisa extracted.
 */
export async function processarPesquisa(
  protocolo: string,
  store: PesquisasStore,
  quesitosStore: QuesitosStore,
  extractor: LlmExtractor,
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

  await quesitosStore.insertMany(
    pesquisa.id,
    extracted.map((quesito) => ({
      tipo: quesito.tipo,
      candidatoNomeExtraido: quesito.candidatoNomeExtraido,
      partido: quesito.partido,
      percentual: quesito.percentual,
      candidatoId: null,
      confidenceScore: quesito.confidenceScore,
      reviewStatus: 'auto_published' as const,
      adversarioNomeExtraido: quesito.adversarioNomeExtraido,
    })),
  );

  await store.markExtracted(protocolo);
}
