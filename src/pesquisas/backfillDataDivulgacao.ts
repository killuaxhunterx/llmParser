import { normalizeProtocolo } from '../resultSources/normalizeProtocolo';
import type { ResultCandidate, ResultSourceAdapter } from '../resultSources/resultCandidate';
import { isolatedStep } from './isolatedStep';
import type { PesquisasStore } from './pesquisasStore';

// Every adapter's discoverCandidates(after) already re-fetches its source's
// own live content — passing the epoch asks for everything still visible
// there today, which is exactly backfill's join pool. Coverage is
// necessarily whatever each source's own live archive/listing still carries:
// a pesquisa whose article was taken down, or whose source never surfaces
// items this old (e.g. a listing that only shows current content), simply
// won't appear in that pool and is left unresolved.
const EPOCH = new Date(0);

function groupByProtocolo(candidates: readonly ResultCandidate[]): Map<string, ResultCandidate[]> {
  const byProtocolo = new Map<string, ResultCandidate[]>();
  for (const candidate of candidates) {
    const key = normalizeProtocolo(candidate.protocolo);
    const group = byProtocolo.get(key);
    if (group) group.push(candidate);
    else byProtocolo.set(key, [candidate]);
  }
  return byProtocolo;
}

export interface BackfillDataDivulgacaoResult {
  backfilled: number;
  unresolved: number;
  errors: string[];
}

/**
 * One-off, best-effort backfill of data_divulgacao for pesquisas matched
 * before this field was captured (see discoverAndMatchAllResults, which now
 * threads it through for every pesquisa matched from here on). Per adapter:
 * finds this source's pesquisas still missing the field, re-runs discovery
 * from the epoch, and joins the two by protocolo. One pass, no retry: a
 * pesquisa left unmatched (its source no longer surfaces the protocolo) or
 * ambiguously matched (more than one candidate reports it) is logged with
 * which case it was and left NULL, mirroring how the Quaest adapter already
 * logs its own zero/ambiguous PDF matches instead of dropping them silently.
 * Each source is isolated — one adapter failing doesn't block backfilling
 * the others.
 */
export async function backfillDataDivulgacao(
  store: PesquisasStore,
  adapters: readonly ResultSourceAdapter[],
): Promise<BackfillDataDivulgacaoResult> {
  let backfilled = 0;
  let unresolved = 0;
  const errors: string[] = [];

  for (const adapter of adapters) {
    const pending = await store.findMissingDataDivulgacao(adapter.sourceName);
    if (pending.length === 0) continue;

    const [candidates, error] = await isolatedStep(
      `backfillDataDivulgacao: ${adapter.sourceName} discovery failed`,
      () => adapter.discoverCandidates(EPOCH),
    );
    if (error) {
      errors.push(error);
      continue;
    }

    const byProtocolo = groupByProtocolo(candidates!);
    for (const pesquisa of pending) {
      const matches = byProtocolo.get(normalizeProtocolo(pesquisa.protocolo)) ?? [];
      if (matches.length === 0) {
        console.warn(
          `backfillDataDivulgacao: ${adapter.sourceName} no longer surfaces protocolo ${pesquisa.protocolo}; leaving data_divulgacao NULL`,
        );
        unresolved++;
        continue;
      }
      if (matches.length > 1) {
        console.warn(
          `backfillDataDivulgacao: ${adapter.sourceName} reports ${matches.length} ambiguous candidates for protocolo ${pesquisa.protocolo}; leaving data_divulgacao NULL`,
        );
        unresolved++;
        continue;
      }
      await store.setDataDivulgacao(pesquisa.protocolo, matches[0].publishedAt);
      backfilled++;
    }
  }

  return { backfilled, unresolved, errors };
}
