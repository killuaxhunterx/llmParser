import type { CandidatoMatcher } from '../candidatos/candidatoMatcher';
import type { LlmExtractor } from '../llm/llmExtractor';
import type { ResultSourceAdapter } from '../resultSources/resultCandidate';
import type { TseCatalogEntry } from '../tse/tseCatalogEntry';
import { discoverAndMatchAllResults } from './discoverAndMatchAllResults';
import type { ExtractionWriter } from './extractionWriter';
import { errorMessage, isolatedStep } from './isolatedStep';
import { partitionByCycle } from './partitionByCycle';
import { processarPesquisa } from './processarPesquisa';
import type { PendingPesquisa, PesquisasStore } from './pesquisasStore';
import { registerNewPesquisas } from './registerNewPesquisas';

// How many historical (non-current-cycle) pesquisas get an extraction
// attempt per run, once every current-cycle one already has — backfill's
// "distinct lower pace" (see issue #9): a large historical backlog degrades
// gracefully across many runs instead of dominating a single one's cost/time.
export const DEFAULT_BACKFILL_BATCH_SIZE = 20;

export interface DailyPipelineDeps {
  pesquisasStore: PesquisasStore;
  extractionWriter: ExtractionWriter;
  extractor: LlmExtractor;
  candidatoMatcher: CandidatoMatcher;
  adapters: readonly ResultSourceAdapter[];
  fetchCatalog: () => Promise<readonly TseCatalogEntry[]>;
  downloadPdf?: (url: string) => Promise<Buffer>;
  backfillBatchSize?: number;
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
 *
 * Retryable pesquisas from cycleYear (the current election cycle) are always
 * extracted first and without limit; only once every one of those is done
 * does backfill's historical backlog get a look-in, capped at
 * backfillBatchSize per run (see DEFAULT_BACKFILL_BATCH_SIZE) — the current
 * cycle's daily processing is never slowed down by how large the historical
 * backlog is.
 */
export async function runDailyPipeline(deps: DailyPipelineDeps, after: Date, cycleYear: number): Promise<DailyPipelineResult> {
  const errors: string[] = [];

  const [registeredEntries, catalogError] = await isolatedStep('TSE catalog discovery failed', async () => {
    const catalog = await deps.fetchCatalog();
    return registerNewPesquisas(deps.pesquisasStore, catalog);
  });
  if (catalogError) errors.push(catalogError);
  const registered = registeredEntries?.length ?? 0;

  const [matchedCount, discoveryError] = await isolatedStep('Result-source discovery failed', () =>
    discoverAndMatchAllResults(deps.pesquisasStore, deps.adapters, after),
  );
  if (discoveryError) errors.push(discoveryError);
  const matched = matchedCount ?? 0;

  const [retryableResult, retryableError] = await isolatedStep('Fetching retryable pesquisas failed', () =>
    deps.pesquisasStore.findRetryable(),
  );
  if (retryableError) errors.push(retryableError);
  const retryable: PendingPesquisa[] = retryableResult ?? [];

  const { currentCycle, historical } = partitionByCycle(retryable, cycleYear);
  const backfillBatchSize = deps.backfillBatchSize ?? DEFAULT_BACKFILL_BATCH_SIZE;
  const toExtract = [...currentCycle, ...historical.slice(0, backfillBatchSize)];

  const extracted: string[] = [];
  const failed: Array<{ protocolo: string; reason: string }> = [];
  for (const pesquisa of toExtract) {
    try {
      await processarPesquisa(
        pesquisa.protocolo,
        deps.pesquisasStore,
        deps.extractionWriter,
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
