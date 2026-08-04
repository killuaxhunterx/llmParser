import type { CandidatoMatch } from './candidatoMatch';

// The race a candidato is being matched within — cargo, uf, and ano always
// travel together to scope a cubo_fato_candidato lookup, so they're bundled
// rather than passed as three positional params (which invites a cargo/uf
// transposition).
export interface CandidatoMatchScope {
  cargo: string;
  uf: string;
  ano: number;
}

/**
 * Matches an extracted candidato name against know-hyper-cube's
 * cubo_fato_candidato registry, scoped to the race it was extracted from.
 * Kept as an interface so the pipeline can be tested against a fake — see
 * PgCandidatoMatcher for the real implementation.
 */
export interface CandidatoMatcher {
  findMatch(nomeExtraido: string, scope: CandidatoMatchScope): Promise<CandidatoMatch | null>;
}
