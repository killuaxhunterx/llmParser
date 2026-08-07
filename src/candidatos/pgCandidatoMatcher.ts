import type { Queryable } from '../db/queryable';
import { pickBestCandidatoMatch, type CandidatoMatch, type CandidatoMatchCandidate } from './candidatoMatch';
import type { CandidatoMatcher, CandidatoMatchScope } from './candidatoMatcher';

// Raw shape of a row as the pg driver actually returns it: sq_candidato is a
// bigint cast, which node-postgres always returns as a string (not a number)
// to avoid silent precision loss — see the Number() coercion below.
interface CuboCandidatoRow {
  candidatoId: string;
  nome: string;
  similarity: number;
}

/**
 * Reuses know-hyper-cube's existing pg_trgm/unaccent fuzzy-match approach
 * (the same technique already used there for município matching) over a
 * read-only connection to its cubo_fato_candidato table.
 */
export class PgCandidatoMatcher implements CandidatoMatcher {
  constructor(private readonly cuboDb: Queryable) {}

  async findMatch(nomeExtraido: string, { cargos, uf, ano }: CandidatoMatchScope): Promise<CandidatoMatch | null> {
    const rows = (await this.cuboDb.query(
      `SELECT sq_candidato::bigint AS "candidatoId",
              nm_urna_candidato AS nome,
              similarity(unaccent(lower(nm_urna_candidato)), unaccent(lower($1))) AS similarity
         FROM cubo_fato_candidato
        WHERE ds_cargo = ANY($2) AND sg_uf = $3 AND ano = $4
        ORDER BY similarity DESC
        LIMIT 1`,
      [nomeExtraido, cargos, uf, ano],
    )) as CuboCandidatoRow[];

    // sq_candidato values run up to ~280 billion (12 digits) — safely inside
    // Number.MAX_SAFE_INTEGER, so converting away from the driver's string
    // representation loses no precision.
    const candidates: CandidatoMatchCandidate[] = rows.map((row) => ({
      candidatoId: Number(row.candidatoId),
      nome: row.nome,
      similarity: row.similarity,
    }));

    return pickBestCandidatoMatch(candidates);
  }
}
