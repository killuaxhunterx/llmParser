export interface ExtractedQuesito {
  candidatoNomeExtraido: string;
  partido: string | null;
  percentual: number;
  confidenceScore: number;
}

/**
 * Reads a result PDF natively (no pre-OCR'd text dump) and extracts quesito
 * records. Kept as an interface so the pipeline can be tested against a fake
 * — see OpenAiLlmExtractor for the real implementation.
 */
export interface LlmExtractor {
  extractEstimulada(pdf: Buffer): Promise<ExtractedQuesito[]>;
}
