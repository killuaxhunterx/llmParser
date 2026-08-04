import { normalizeProtocolo } from './normalizeProtocolo';
import type { ResultCandidate } from './resultCandidate';

/**
 * Exact-match join between a discovered result candidate and one of the
 * TSE-registered pesquisas still waiting for a result. Treated as reliable
 * without a confidence score or review queue — the protocolo is a
 * structured official identifier, not free text like a candidato name.
 */
export function matchToPesquisa<T extends { protocolo: string }>(
  candidate: Pick<ResultCandidate, 'protocolo'>,
  pendingPesquisas: readonly T[],
): T | null {
  const target = normalizeProtocolo(candidate.protocolo);
  return pendingPesquisas.find((pesquisa) => normalizeProtocolo(pesquisa.protocolo) === target) ?? null;
}
