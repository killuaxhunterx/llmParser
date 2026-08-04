import { matchToPesquisa } from '../resultSources/matchToPesquisa';
import { normalizeProtocolo } from '../resultSources/normalizeProtocolo';
import { resolveCanonicalSource } from '../resultSources/resolveCanonicalSource';
import type { ResultCandidate, ResultSourceAdapter } from '../resultSources/resultCandidate';
import type { PesquisasStore } from './pesquisasStore';

/**
 * Polls every given result-source adapter for candidates published since
 * `after` and matches each against the pesquisas still waiting for a result,
 * the same way discoverAndMatchResults does for a single adapter. When more
 * than one adapter reports a candidate for the same protocolo in this pass,
 * resolveCanonicalSource picks the one that gets persisted; the other is
 * logged as a consistency cross-check rather than silently dropped or
 * allowed to overwrite the canonical record. Returns how many pesquisas were
 * matched.
 */
export async function discoverAndMatchAllResults(
  store: PesquisasStore,
  adapters: readonly ResultSourceAdapter[],
  after: Date,
): Promise<number> {
  const [candidatesByAdapter, pending] = await Promise.all([
    Promise.all(adapters.map((adapter) => adapter.discoverCandidates(after))),
    store.findPendingResult(),
  ]);

  const canonicalByProtocolo = new Map<string, ResultCandidate>();
  for (const candidate of candidatesByAdapter.flat()) {
    const key = normalizeProtocolo(candidate.protocolo);
    const existing = canonicalByProtocolo.get(key);
    if (!existing) {
      canonicalByProtocolo.set(key, candidate);
      continue;
    }

    const { canonical, crossCheck } = resolveCanonicalSource(existing, candidate);
    canonicalByProtocolo.set(key, canonical);
    console.log(
      `discoverAndMatchAllResults: protocolo ${crossCheck.protocolo} also reported by ${crossCheck.sourceName}; ` +
        `keeping ${canonical.sourceName} as canonical` +
        (crossCheck.pdfUrl !== canonical.pdfUrl ? ' (PDF URLs disagree — flagged mismatch)' : ' (consistency cross-check)'),
    );
  }

  let matchedCount = 0;
  for (const candidate of canonicalByProtocolo.values()) {
    const match = matchToPesquisa(candidate, pending);
    if (!match) {
      console.warn(
        `discoverAndMatchAllResults: candidate protocolo ${candidate.protocolo} from ${candidate.sourceName} matched no pending pesquisa; discarding`,
      );
      continue;
    }
    await store.markMatched(match.protocolo, candidate.sourceName, candidate.pdfUrl);
    matchedCount++;
  }
  return matchedCount;
}
