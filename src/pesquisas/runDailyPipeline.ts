import type { CandidatoMatcher } from '../candidatos/candidatoMatcher';
import type { LlmExtractor } from '../llm/llmExtractor';
import type { ResultSourceAdapter } from '../resultSources/resultCandidate';
import type { TseCatalogEntry } from '../tse/tseCatalogEntry';
import { discoverAndMatchAllResults } from './discoverAndMatchAllResults';
import { processarPesquisa } from './processarPesquisa';
import type { PendingPesquisa, PesquisasStore } from './pesquisasStore';
import type { QuesitosStore } from './quesitosStore';
import { registerNewPesquisas } from './registerNewPesquisas';

export interface DailyPipelineDeps {
  pesquisasStore: PesquisasStore;
  quesitosStore: QuesitosStore;
  extractor: LlmExtractor;
  candidatoMatcher: CandidatoMatcher;
  adapters: readonly ResultSourceAdapter[];
  fetchCatalog: () => Promise<readonly TseCatalogEntry[]>;
  downloadPdf?: (url: string) => Promise<Buffer>;
}

export interface DailyPipelineResult {
  registered: number;
  matched: number;
  extracted: string[];
  failed: Array<{ protocolo: string; reason: string }>;
  // Run-level failures (TSE unreachable, etc.) — per-adapter failures are
  // already isolated and logged inside discoverAndMatchAllResults, so they
  // don't show up here as a run-level error.
  errors: string[];
}

/**
 * The daily scheduled job's full orchestration: registers newly discovered
 * TSE pesquisas, matches results across every given adapter, then attempts
 * extraction for every pesquisa due for one (pending_extraction, plus any
 * previously failed pesquisa — see PesquisasStore.findRetryable). A pesquisa
 * still unmatched (pending_result) after this run is left alone; it's
 * retried automatically on the next scheduled run simply by remaining
 * pending_result, not treated as a failure. Every step's failure is isolated
 * from the others and always yields a normal (never rejected) result — a TSE
 * outage, a failure to even list retryable pesquisas, or one pesquisa's own
 * extraction failure each degrade that part of the run rather than aborting
 * the rest of it.
 */
export async function runDailyPipeline(deps: DailyPipelineDeps, after: Date): Promise<DailyPipelineResult> {
  const errors: string[] = [];
  let registered = 0;
  let matched = 0;

  try {
    const catalog = await deps.fetchCatalog();
    registered = (await registerNewPesquisas(deps.pesquisasStore, catalog)).length;
  } catch (error) {
    errors.push(recordRunError('TSE catalog discovery failed', error));
  }

  try {
    matched = await discoverAndMatchAllResults(deps.pesquisasStore, deps.adapters, after);
  } catch (error) {
    errors.push(recordRunError('Result-source discovery failed', error));
  }

  let retryable: PendingPesquisa[] = [];
  try {
    retryable = await deps.pesquisasStore.findRetryable();
  } catch (error) {
    errors.push(recordRunError('Fetching retryable pesquisas failed', error));
  }

  const extracted: string[] = [];
  const failed: Array<{ protocolo: string; reason: string }> = [];
  for (const pesquisa of retryable) {
    try {
      await processarPesquisa(
        pesquisa.protocolo,
        deps.pesquisasStore,
        deps.quesitosStore,
        deps.extractor,
        deps.candidatoMatcher,
        deps.downloadPdf,
      );
      extracted.push(pesquisa.protocolo);
    } catch (error) {
      const reason = errorMessage(error);
      console.error(`runDailyPipeline: failed to process pesquisa ${pesquisa.protocolo}: ${reason}`);
      await deps.pesquisasStore.markFailed(pesquisa.protocolo, reason);
      failed.push({ protocolo: pesquisa.protocolo, reason });
    }
  }

  return { registered, matched, extracted, failed, errors };
}

function recordRunError(label: string, error: unknown): string {
  const message = `${label}: ${errorMessage(error)}`;
  console.error(`runDailyPipeline: ${message}`);
  return message;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
