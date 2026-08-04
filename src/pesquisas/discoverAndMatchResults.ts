import { matchToPesquisa } from '../resultSources/matchToPesquisa';
import type { ResultSourceAdapter } from '../resultSources/resultCandidate';
import type { PesquisasStore } from './pesquisasStore';

/**
 * Polls a single result-source adapter for candidates published since
 * `after`, and matches each one against the pesquisas still waiting for a
 * result. A candidate matching no pending pesquisa is discarded, not
 * persisted on its own — the TSE catalog remains the sole source of truth
 * for which pesquisas exist. Returns how many pesquisas were matched.
 */
export async function discoverAndMatchResults(
  store: PesquisasStore,
  adapter: ResultSourceAdapter,
  after: Date,
): Promise<number> {
  const [candidates, pending] = await Promise.all([adapter.discoverCandidates(after), store.findPendingResult()]);

  let matchedCount = 0;
  for (const candidate of candidates) {
    const match = matchToPesquisa(candidate, pending);
    if (!match) {
      console.warn(
        `discoverAndMatchResults: candidate protocolo ${candidate.protocolo} from ${candidate.sourceName} matched no pending pesquisa; discarding`,
      );
      continue;
    }
    await store.markMatched(match.protocolo, candidate.sourceName, candidate.pdfUrl);
    matchedCount++;
  }
  return matchedCount;
}
