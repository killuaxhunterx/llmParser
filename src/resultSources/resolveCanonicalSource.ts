import type { ResultCandidate } from './resultCandidate';

export interface CanonicalResolution {
  canonical: ResultCandidate;
  crossCheck: ResultCandidate;
}

/**
 * A native result source (AtlasIntel, Paraná Pesquisas, Ipsos-Ipec) is the
 * source of truth for its own polls; Poder360 is a secondary mirror that
 * exists to cover institutes without a native adapter. Everything else — the
 * three native sources against each other — is an unexpected coincidence
 * worth flagging, not adjudicating, so ties keep the first-seen candidate.
 */
function precedenceRank(candidate: ResultCandidate): number {
  return candidate.sourceName === 'poder360' ? 0 : 1;
}

/**
 * Decides which of two candidates matched to the same protocolo is
 * canonical. Pure: no I/O, no logging — the caller is responsible for
 * persisting only the canonical candidate and logging the other as a
 * consistency cross-check (or a flagged mismatch, if their PDF URLs
 * disagree). Order-independent: a native source always wins over Poder360
 * regardless of which one is passed as `a` or `b`.
 */
export function resolveCanonicalSource(a: ResultCandidate, b: ResultCandidate): CanonicalResolution {
  if (precedenceRank(b) > precedenceRank(a)) {
    return { canonical: b, crossCheck: a };
  }
  return { canonical: a, crossCheck: b };
}
