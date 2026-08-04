import type { Quesito, QuesitoTipo, ReviewStatus } from './quesito.entity';

export interface QuesitoToInsert {
  tipo: QuesitoTipo;
  candidatoNomeExtraido: string;
  partido: string | null;
  percentual: number;
  candidatoId: number | null;
  confidenceScore: number | null;
  reviewStatus: ReviewStatus | null;
  adversarioNomeExtraido: string | null;
}

// A reviewer-supplied correction for a needs_review quesito — only the
// fields actually being corrected are included; applying one always marks
// the quesito reviewed regardless of which fields it touches.
export interface QuesitoCorrection {
  candidatoNomeExtraido?: string;
  partido?: string | null;
  percentual?: number;
  candidatoId?: number | null;
}

export interface QuesitosStore {
  insertMany(pesquisaId: number, quesitos: readonly QuesitoToInsert[]): Promise<void>;
  findByPesquisaId(pesquisaId: number): Promise<Quesito[]>;
  findUnresolvedCandidato(): Promise<Quesito[]>;
  // Returns false when no quesito matches quesitoId, so the caller can 404
  // instead of pretending a correction was applied.
  setCandidatoId(quesitoId: number, candidatoId: number): Promise<boolean>;
  findNeedsReview(): Promise<Quesito[]>;
  // Applies a correction and marks the quesito reviewed. Returns false when
  // no quesito matches quesitoId, so the caller can 404.
  applyCorrection(quesitoId: number, correction: QuesitoCorrection): Promise<boolean>;
}
