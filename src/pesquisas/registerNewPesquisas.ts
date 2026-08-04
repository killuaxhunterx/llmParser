import { diffTseCatalog } from '../tse/diffTseCatalog';
import type { TseCatalogEntry } from '../tse/tseCatalogEntry';
import type { PesquisasStore } from './pesquisasStore';

/**
 * Registers every TSE catalog entry not already known to llmParser, as a new
 * `pending_result` pesquisa. Returns the entries that were registered.
 */
export async function registerNewPesquisas(
  store: PesquisasStore,
  catalog: readonly TseCatalogEntry[],
): Promise<TseCatalogEntry[]> {
  const known = await store.knownProtocolos();
  const newEntries = diffTseCatalog(known, catalog);
  if (newEntries.length > 0) {
    await store.upsertRegistrations(newEntries);
  }
  return newEntries;
}
