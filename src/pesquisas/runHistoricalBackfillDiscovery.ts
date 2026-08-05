import type { TseCatalogEntry } from '../tse/tseCatalogEntry';
import { isolatedStep } from './isolatedStep';
import type { PesquisasStore } from './pesquisasStore';
import { registerNewPesquisas } from './registerNewPesquisas';

export interface HistoricalBackfillResult {
  registered: number;
  errors: string[];
}

/**
 * Backfill's discovery half: registers every historical TSE pesquisa not
 * already known (idempotent — see registerNewPesquisas/diffTseCatalog),
 * without touching result-source matching or extraction at all. Those are
 * left to the existing daily pipeline, which already matches and extracts
 * against every pending pesquisa regardless of cycle — a historical
 * pesquisa registered here simply joins that same pool. Runs on its own,
 * less-frequent schedule (see startDailyScheduler in main.ts) since
 * historical TSE data essentially never changes once published, unlike the
 * current cycle's daily-checked catalog.
 */
export async function runHistoricalBackfillDiscovery(
  store: PesquisasStore,
  fetchHistoricalCatalog: () => Promise<readonly TseCatalogEntry[]>,
): Promise<HistoricalBackfillResult> {
  const [registeredEntries, error] = await isolatedStep('Historical TSE catalog discovery failed', async () => {
    const catalog = await fetchHistoricalCatalog();
    return registerNewPesquisas(store, catalog);
  });

  return { registered: registeredEntries?.length ?? 0, errors: error ? [error] : [] };
}
