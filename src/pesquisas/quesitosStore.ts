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

export interface QuesitosStore {
  insertMany(pesquisaId: number, quesitos: readonly QuesitoToInsert[]): Promise<void>;
  findByPesquisaId(pesquisaId: number): Promise<Quesito[]>;
  findUnresolvedCandidato(): Promise<Quesito[]>;
  // Returns false when no quesito matches quesitoId, so the caller can 404
  // instead of pretending a correction was applied.
  setCandidatoId(quesitoId: number, candidatoId: number): Promise<boolean>;
}
