import type { Queryable } from '../db/queryable';
import { pickBestCandidatoMatch, type CandidatoMatch, type CandidatoMatchCandidate } from './candidatoMatch';
import type { CandidatoMatcher, CandidatoMatchScope } from './candidatoMatcher';

/**
 * Reuses know-hyper-cube's existing pg_trgm/unaccent fuzzy-match approach
 * (the same technique already used there for município matching) over a
 * read-only connection to its cubo_fato_candidato table.
 */
export class PgCandidatoMatcher implements CandidatoMatcher {
  constructor(private readonly cuboDb: Queryable) {}

  async findMatch(nomeExtraido: string, { cargo, uf, ano }: CandidatoMatchScope): Promise<CandidatoMatch | null> {
    const rows = (await this.cuboDb.query(
      `SELECT candidato_id AS "candidatoId",
              nome,
              similarity(unaccent(lower(nome)), unaccent(lower($1))) AS similarity
         FROM cubo_fato_candidato
        WHERE cargo = $2 AND uf = $3 AND ano = $4
        ORDER BY similarity DESC
        LIMIT 1`,
      [nomeExtraido, cargo, uf, ano],
    )) as CandidatoMatchCandidate[];

    return pickBestCandidatoMatch(rows);
  }
}
