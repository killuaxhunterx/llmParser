import type { PendingPesquisa } from './pesquisasStore';
import type { QuesitoToInsert } from './quesitosStore';

/**
 * Persists an extraction's quesitos and marks the pesquisa extracted as one
 * atomic operation — both happen together or neither does, so a crash
 * between the two can never leave a pesquisa retryable with some quesitos
 * already committed (see issue #20). Kept as an interface so the pipeline
 * can be tested against a fake — see TypeOrmExtractionWriter for the real,
 * transactional implementation.
 */
export interface ExtractionWriter {
  saveExtraction(pesquisa: PendingPesquisa, quesitos: readonly QuesitoToInsert[]): Promise<void>;
}
