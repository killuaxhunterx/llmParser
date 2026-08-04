import type { QuesitoTipo } from '../pesquisas/quesito.entity';

export interface ExtractedQuesito {
  tipo: QuesitoTipo;
  candidatoNomeExtraido: string;
  partido: string | null;
  percentual: number;
  confidenceScore: number;
  // Only set for tipo 'segundo_turno_cenario' — the opposing candidato in
  // that simulated pairing. Null for every other tipo.
  adversarioNomeExtraido: string | null;
}

/**
 * Reads a result PDF natively (no pre-OCR'd text dump) and extracts every
 * quesito present — estimulada, espontânea, rejeição, and each 2º turno
 * cenário — tagged with its tipo. Kept as an interface so the pipeline can
 * be tested against a fake — see OpenAiLlmExtractor for the real
 * implementation.
 */
export interface LlmExtractor {
  extractQuesitos(pdf: Buffer): Promise<ExtractedQuesito[]>;
}
