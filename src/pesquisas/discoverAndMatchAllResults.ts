import { matchToPesquisa } from '../resultSources/matchToPesquisa';
import { normalizeProtocolo } from '../resultSources/normalizeProtocolo';
import { resolveCanonicalSource } from '../resultSources/resolveCanonicalSource';
import type { ResultCandidate, ResultSourceAdapter } from '../resultSources/resultCandidate';
import type { PesquisasStore } from './pesquisasStore';

/**
 * Polls every given adapter for candidates and matches each against pending
 * pesquisas. When more than one adapter reports the same protocolo in this
 * pass, resolveCanonicalSource picks which one gets persisted, logging the
 * other as a cross-check rather than overwriting the canonical record.
 * Precedence is only resolved within one call — a pesquisa already matched
 * in a prior run has left `findPendingResult`'s result set, so a native
 * source discovering it in a later run won't retroactively override an
 * earlier Poder360 match. Each adapter's failure is isolated — one source
 * being unreachable is logged (console.error) and treated as zero
 * candidates from it, rather than aborting the whole run. Returns how many
 * pesquisas were matched.
 */
export async function discoverAndMatchAllResults(
  store: PesquisasStore,
  adapters: readonly ResultSourceAdapter[],
  after: Date,
): Promise<number> {
  const [settledByAdapter, pending] = await Promise.all([
    Promise.allSettled(adapters.map((adapter) => adapter.discoverCandidates(after))),
    store.findPendingResult(),
  ]);

  const candidatesByAdapter = settledByAdapter.map((settled, index) => {
    if (settled.status === 'fulfilled') return settled.value;
    // One source being unreachable shouldn't block matching against every
    // other adapter's candidates — logged so an operator notices the gap.
    console.error(`discoverAndMatchAllResults: adapter ${adapters[index].sourceName} failed`, settled.reason);
    return [];
  });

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
    await store.markMatched(match.protocolo, candidate.sourceName, candidate.pdfUrl, candidate.publishedAt);
    matchedCount++;
  }
  return matchedCount;
}
