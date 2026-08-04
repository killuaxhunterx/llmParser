export interface CandidatoMatchCandidate {
  candidatoId: number;
  nome: string;
  similarity: number;
}

export interface CandidatoMatch {
  candidatoId: number;
  confidence: number;
}

// pg_trgm similarity is 0..1; below this, a "best" candidate is still too
// likely to be a false positive to auto-match, so it's left unresolved.
export const CANDIDATO_MATCH_CONFIDENCE_THRESHOLD = 0.5;

/**
 * Given candidates already ranked by similarity (highest first — the query
 * that produces them does the ranking), accepts the top one only if it
 * clears the confidence threshold. Otherwise the candidato is unresolved.
 */
export function pickBestCandidatoMatch(candidates: readonly CandidatoMatchCandidate[]): CandidatoMatch | null {
  const best = candidates[0];
  if (!best || best.similarity < CANDIDATO_MATCH_CONFIDENCE_THRESHOLD) {
    return null;
  }
  return { candidatoId: best.candidatoId, confidence: best.similarity };
}
