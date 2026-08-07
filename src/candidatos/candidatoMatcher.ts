import type { CandidatoMatch } from './candidatoMatch';

// The race(s) a candidato is being matched within — cargos, uf, and ano
// always travel together to scope a cubo_fato_candidato lookup, so they're
// bundled rather than passed as positional params (which invites a
// cargo/uf transposition). cargos is an array because a single pesquisa can
// cover a joint race (e.g. "Governador, Senador") — see ADR-0001. A real
// candidato only ever runs for one cargo per uf/ano, so matching against any
// of the pesquisa's cargos still resolves unambiguously in the common case.
export interface CandidatoMatchScope {
  cargos: string[];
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
