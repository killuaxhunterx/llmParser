import { discoverAndMatchAllResults } from './discoverAndMatchAllResults';
import type { ResultSourceAdapter } from '../resultSources/resultCandidate';
import type { PesquisasStore } from './pesquisasStore';

/**
 * Polls a single result-source adapter for candidates published since
 * `after`, and matches each one against the pesquisas still waiting for a
 * result. A thin single-adapter convenience over discoverAndMatchAllResults
 * — with only one adapter there's nothing for resolveCanonicalSource to
 * resolve. Returns how many pesquisas were matched.
 */
export function discoverAndMatchResults(store: PesquisasStore, adapter: ResultSourceAdapter, after: Date): Promise<number> {
  return discoverAndMatchAllResults(store, [adapter], after);
}
